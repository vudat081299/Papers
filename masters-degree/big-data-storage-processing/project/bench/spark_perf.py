"""Các phép đo Spark của ma trận thử. Mỗi phép in dòng BENCH {json}; bench/run_perf.sh gom lại thành CSV.

submit.sh /app/bench/spark_perf.py <phép> [tham số]
    silver  --parts 8 --root /data/tmp/m1      chạy nguyên job silver_events trên vài file Bronze, ghi ra gốc riêng (M1, F2)
    count   --sources tên=đường_dẫn,…          phép đếm chung: đường chuyền thành công theo đội và ô sân 6x5 (M2, M3, S1)
    rdd                                        cùng phép đếm bằng RDD Python (M9)
    small   --sources …                        đếm trên file gốc hay file gộp (M4)
    join                                       BQ2: join theo khoảng, join theo ô 5 giây (M6)
    kmeans                                     có và không cache (M14)
Mỗi lần đo đặt một jobGroup "<phép>|<cách>|<lần>" để parse_eventlog.py --by group tách riêng.
"""
import argparse
import json
import os
import sys
import time

sys.path.insert(0, "/app/jobs")
from pyspark.sql import functions as F

from common import BRONZE, SILVER, Hdfs, N, session

GRID = "concat_ws('|', team_id, least(cast(floor(x/20) as int),5), least(cast(floor(y/16) as int),4))"
SLIM = f"match_id long, type {N}, team {N}, location array<double>, pass struct<outcome:{N}>"
LIVE = "coalesce(subtype,'') not in ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')"


def out(variant, rep, **kv):
    print("BENCH " + json.dumps({"variant": variant, "rep": rep, **kv}, ensure_ascii=False), flush=True)


def ready(s, warm=None):
    """Đợi đủ executor rồi mới bấm giờ; chạy nháp warm() một lần, không ghi."""
    sc, want = s.sparkContext, int(s.conf.get("spark.executor.instances"))
    for _ in range(60):
        if sc._jsc.sc().getExecutorMemoryStatus().size() > want:
            break
        time.sleep(1)
    sc.setJobGroup("nháp", "nháp")
    s.range(0, 1000, 1, 12).selectExpr("sum(id)").collect()
    if warm:
        warm()
    print("APP", sc.applicationId, flush=True)


def timed(s, group, f):
    s.sparkContext.setJobGroup(group, group)
    t = time.time()
    r = f()
    return round(time.time() - t, 2), r


def passes(s, path):
    if "silver" in path:
        return s.read.parquet(path).where("type_name='Pass' and outcome='Complete'").select("team_id", "x", "y")
    d = s.read.schema(SLIM).option("multiLine", path.endswith(".json") or "raw" in path).json(path)
    return d.where("type.name='Pass' and pass.outcome is null").selectExpr("team.id team_id", "get(location,0) x", "get(location,1) y")


def tally(d):
    """(số khoá, tổng, dấu băm không phụ thuộc thứ tự): ba số này phải bằng nhau ở mọi cách làm"""
    g = d.groupBy(F.expr(GRID).alias("k")).agg(F.count("*").alias("n"))
    r = g.agg(F.count("*").alias("k"), F.sum("n").alias("n"), F.sum(F.xxhash64("k", "n").cast("decimal(38,0)")).alias("h")).first()
    return {"keys": r.k, "total": r.n, "hash": str(r.h)}


def silver(a):
    """Không đụng /data/silver: DATA_ROOT trỏ sang gốc tạm, chỉ đổi danh sách file đọc vào."""
    import silver_events
    from pyspark.sql import DataFrameReader
    orig = DataFrameReader.json
    files = [f"/data/bronze/events/part-{i:05d}.ndjson.gz" for i in range(a.parts)]
    DataFrameReader.json = lambda self, path, *x, **k: orig(self, files, *x, **k)
    first = silver_events.session

    def started(name):
        s = first(f"bench_silver_{a.parts}")
        ready(s)
        s.sparkContext.setJobGroup("silver", "silver")
        stop = s.stop

        def check():  # sau khi ghi xong, trước khi tắt: số dòng, trùng khoá, dấu băm để so giữa các lần
            d = s.read.parquet(f"{SILVER}/events")
            r = d.agg(F.count("*").alias("n"), F.countDistinct("event_id").alias("d"), F.sum(F.xxhash64(*sorted(d.columns)).cast("decimal(38,0)")).alias("h")).first()
            out(f"{a.parts}_file", a.rep, rows=r.n, duplicates=r.n - r.d, hash=str(r.h))
            stop()
        s.stop = check
        print("BEGIN", time.time(), flush=True)
        return s
    silver_events.session = started
    silver_events.main()


def count(a):
    s = session(f"bench_{a.tag}")
    src = [x.split("=", 1) for x in a.sources.split(",")]
    def path(p):  # a:b nghĩa là file a tới b-1 của Bronze
        return [f"/data/bronze/events/part-{i:05d}.ndjson.gz" for i in range(int(p[1:]))] if p[0] == "#" else p
    def one(p):
        if isinstance(p, list):
            d = s.read.schema(SLIM).json(p).where("type.name='Pass' and pass.outcome is null").selectExpr("team.id team_id", "get(location,0) x", "get(location,1) y")
            return tally(d)
        return tally(passes(s, p))
    ready(s, lambda: [one(path(p)) if "silver" in p else one(path("#1")) for _, p in src])
    for rep in range(1, a.reps + 1):
        for name, p in src:
            sec, r = timed(s, f"{a.tag}|{name}|{rep}", lambda: one(path(p)))
            out(name, rep, seconds=sec, **r)
    s.stop()


def rdd(a):
    s = session(f"bench_{a.tag}")
    ready(s)

    def mapper(line):
        if '"Pass"' not in line:
            return []
        e = json.loads(line)
        p = e.get("pass")
        if not p or "outcome" in p:
            return []
        x, y = e["location"][:2]
        return [(f"{e['team']['id']}|{min(int(x // 20), 5)}|{min(int(y // 16), 4)}", 1)]
    sec, r = timed(s, f"{a.tag}|rdd|{a.rep}", lambda: s.sparkContext.textFile(f"{BRONZE}/events").flatMap(mapper).reduceByKey(lambda x, y: x + y, 2).collect())
    d = s.createDataFrame(r, "k string, n long").agg(F.sum(F.xxhash64("k", "n").cast("decimal(38,0)"))).first()[0]
    out("rdd", a.rep, seconds=sec, keys=len(r), total=sum(v for _, v in r), hash=str(d))
    s.stop()


def small(a):
    s = session(f"bench_{a.tag}")
    src = [x.split("=", 1) for x in a.sources.split(",")]
    ready(s, lambda: [tally(passes(s, p)) for _, p in src])
    for rep in range(1, a.reps + 1):
        for name, p in src:
            sec, r = timed(s, f"{a.tag}|{name}|{rep}", lambda: tally(passes(s, p)))
            out(name, rep, seconds=sec, partitions=passes(s, p).rdd.getNumPartitions(), **r)
    s.stop()


def join(a):
    s = session("bench_m6")
    s.conf.set("spark.sql.autoBroadcastJoinThreshold", -1)  # hai cách cùng phải shuffle, so mới công bằng
    e = s.read.parquet(f"{SILVER}/events").where("period<=2")
    p = (e.where(f"type_name='Pass' and team_id=possession_team_id and x<80 and {LIVE}")
         .selectExpr("match_id", "period", "event_index", "ts_ms", "team_id", "x<30 low", "big4", "cast(floor(ts_ms/5000) as int) slot"))
    r = e.where("type_name='Pressure'").selectExpr("match_id", "period", "ts_ms p_ts", "team_id p_team", "cast(floor(ts_ms/5000) as int) s0")
    on = "p_team<>team_id and p_ts between ts_ms-5000 and ts_ms"
    pass_key = ["match_id", "period", "event_index", "ts_ms", "team_id", "low", "big4"]

    def plan(how):
        if how == "khoang":
            k, q, l = ["match_id", "period"], r.drop("s0"), p.drop("slot")
        else:
            k, l = ["match_id", "period", "slot"], p
            q = r.withColumn("slot", F.explode(F.expr("array(s0, s0+1)"))).drop("s0")
        q = q.select(*[F.col(c).alias("r_" + c) if c in k else F.col(c) for c in q.columns])
        cond = F.expr(" and ".join(f"{c}=r_{c}" for c in k) + " and " + on)
        return l.join(q, cond, "left").groupBy(*pass_key, *([] if how == "khoang" else ["slot"])).agg(F.max(F.expr("cast(p_ts is not null as int)")).alias("pressed"))

    def answer(how):
        x = plan(how).agg(F.count("*").alias("n"), F.expr("count_if(big4 and low and pressed=1)").alias("a"), F.expr("count_if(big4 and low and pressed=0)").alias("b"),
                          F.sum(F.xxhash64("match_id", "event_index", "pressed").cast("decimal(38,0)")).alias("h")).first()
        return {"passes": x.n, "pressed_low": x.a, "free_low": x.b, "hash": str(x.h)}

    def pairs(how):  # số cặp toán tử Join phải xét: tích số dòng hai bên ở từng khoá bằng
        k = ["match_id", "period"] + (["slot"] if how == "o_5_giay" else [])
        q = r if how == "khoang" else r.withColumn("slot", F.explode(F.expr("array(s0, s0+1)")))
        g = p.groupBy(*k).agg(F.count("*").alias("n")).join(q.groupBy(*k).agg(F.count("*").alias("m")), k)
        return g.agg(F.sum(F.expr("n*m"))).first()[0]
    ready(s, lambda: answer("o_5_giay"))
    s.sparkContext.setJobGroup("đếm cặp", "đếm cặp")
    for how in ("khoang", "o_5_giay"):
        out(how, 0, pairs=pairs(how))
        print(f"PLAN BEGIN {how}")
        plan(how).explain("formatted")
        print("PLAN END", flush=True)
    for rep in range(1, a.reps + 1):
        for how in ("khoang", "o_5_giay"):
            sec, x = timed(s, f"M6|{how}|{rep}", lambda: answer(how))
            out(how, rep, seconds=sec, **x)
    s.stop()


def kmeans(a):
    from pyspark.ml.clustering import KMeans
    from pyspark.ml.feature import VectorAssembler
    s = session("bench_m14")
    K, LOOPS = 8, 10
    src = lambda: s.read.parquet(f"{SILVER}/events").where("big4 and type_name='Ball Receipt*' and outcome='Complete' and x is not null").select("x", "y")
    n = src().count()
    start = [(x.x, x.y) for x in src().orderBy(F.xxhash64("x", "y", F.lit(7))).dropDuplicates(["x", "y"]).orderBy(F.xxhash64("x", "y", F.lit(7))).limit(K).collect()]

    def lloyd(cache, rep):
        d, c, t = src(), list(start), time.time()
        if cache:
            d = d.cache()
        name = "tay_cache" if cache else "tay_khong_cache"
        for i in range(1, LOOPS + 1):
            s.sparkContext.setJobGroup(f"M14|{name}|{rep}|{i}", name)
            t1 = time.time()
            dist = ", ".join(f"struct((x-({cx!r}D))*(x-({cx!r}D))+(y-({cy!r}D))*(y-({cy!r}D)) as d, {j} as j)" for j, (cx, cy) in enumerate(c))
            g = d.selectExpr("x", "y", f"least({dist}) m").groupBy("m.j").agg(F.avg("x").alias("x"), F.avg("y").alias("y"), F.sum("m.d").alias("sse")).collect()
            for v in g:
                c[v.j] = (v.x, v.y)
            out(name, rep, iteration=i, iter_seconds=round(time.time() - t1, 2))
        out(name, rep, seconds=round(time.time() - t, 2), points=n, sse=round(sum(v.sse for v in g), 3))
        if cache:
            d.unpersist(True)

    def mllib(cache, rep):
        d, name = VectorAssembler(inputCols=["x", "y"], outputCol="features").transform(src()).select("features"), "mllib_cache" if cache else "mllib_khong_cache"
        s.sparkContext.setJobGroup(f"M14|{name}|{rep}|0", name)
        t = time.time()
        if cache:
            d = d.cache()
        m = KMeans(k=K, maxIter=LOOPS, tol=0, seed=7).fit(d)
        out(name, rep, seconds=round(time.time() - t, 2), points=n, sse=round(m.summary.trainingCost, 3), iterations=m.summary.numIter)
        if cache:
            d.unpersist(True)
    ready(s, lambda: src().agg(F.avg("x")).first())
    for rep in range(1, a.reps + 1):
        for cache in (False, True):
            lloyd(cache, rep)
            mllib(cache, rep)
    s.stop()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=["silver", "count", "rdd", "small", "join", "kmeans"])
    ap.add_argument("--parts", type=int, default=32)
    ap.add_argument("--sources", default="")
    ap.add_argument("--tag", default="count")
    ap.add_argument("--rep", type=int, default=1)
    ap.add_argument("--reps", type=int, default=3)
    a = ap.parse_args()
    globals()[a.what](a)
