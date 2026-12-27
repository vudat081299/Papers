"""Kiểm chất lượng D1–D13 (docs/architecture.md mục 6). Ghi gold/dq_result, thoát mã 2 nếu luật chặn trượt.

submit.sh dq.py --run-id <mã> --stage silver                 D1–D9, D12: sau Silver
submit.sh dq.py --run-id <mã> --stage gold                   D10, D11: sau khi ghi Gold, trước khi công bố. Chưa có kết quả silver của mã này
                                                             thì chép từ lần kiểm mới nhất, với điều kiện Silver chưa đổi từ lúc ấy
submit.sh dq.py --run-id <mã> --stage stream --replay r1 --match 3754290     D13: sau một phiên phát (profile stream)
Thêm --counts để in lại các số Q01–Q30 của docs/eda.md từ Silver (dòng COUNT).

Quy ước để D10, D11 chạy được với bảng Gold:
- mọi bảng số trước trận có cột match_date (ngày trận sắp đấu) và max_input_date (ngày trận mới nhất đã dùng)
- bảng bq_evidence có cột bq, part, late; part của BQ1 là làn
"""
import argparse
import json
import sys

from pyspark.sql import Window
from pyspark.sql import functions as F

from common import GOLD, QUAR, SILVER, Hdfs, Timer, expected, is_full, manifest, metric, session

BLOCK, WARN = "chặn", "báo"
SCHEMA = "rule string, description string, severity string, status string, observed string, expected string, detail string"


class Report:
    def __init__(self):
        self.rows = []

    def add(self, rule, desc, sev, ok, obs, exp, detail=""):
        st = "BỎ QUA" if ok is None else "ĐẠT" if ok else "TRƯỢT"
        self.rows.append((rule, desc, sev, st, str(obs), str(exp), detail))
        print(f"{rule:4} {st:7} {sev:5} {desc} | có {obs} | mong đợi {exp} {detail}", flush=True)


def stats(h, name):
    return json.loads(h.read_text(f"{SILVER}/_stats/{name}.json"))


def silver_rules(s, h, r):
    full, X = is_full(s), expected()
    e, m = s.read.parquet(f"{SILVER}/events"), s.read.parquet(f"{SILVER}/matches").cache()

    def pin(k, other):  # số ghim chỉ đúng với bản đủ
        return X[k] if full else other

    # D1: danh sách phải có suy ra từ matches, không từ những gì có trên đĩa
    n_m, n_360 = m.count(), m.where("match_status_360='available'").count()
    man = {k: manifest(s, k) for k in ("events", "lineups", "three_sixty", "tracking")}
    for k, n in {"events": n_m, "lineups": n_m, "three_sixty": n_360}.items():
        got, bad = len(man[k]), [x["file"] for x in man[k] if "error" in x]
        held = [f for f in h.ls(f"{QUAR}/{k}") if f.endswith(".json")]
        r.add("D1", f"{k}: mỗi file gốc vào Bronze hoặc quarantine", BLOCK, got == n == pin(f"files_{k}", n) and len(held) == len(bad),
              f"{got - len(bad)} tốt + {len(bad)} cách ly", n, " ".join(bad))

    # D2
    st, rows = stats(h, "events"), e.count()
    src = sum(x["rows"] for x in man["events"])
    r.add("D2", "Dòng Bronze = Silver + cách ly", BLOCK, src == st["rows_in"] == rows + st["rejected"] and rows == pin("events", rows),
          f"{src} = {rows} + {st['rejected']}", pin("events", src), json.dumps(st["rejects"]))

    # D3
    a = e.agg(F.count("event_id").alias("k"), F.countDistinct("event_id").alias("d")).first()
    r.add("D3", "event_id rỗng hoặc trùng", BLOCK, a.k == rows == a.d, rows - a.d, 0)

    # D4
    g = e.where("period<5 and ((type_name='Shot' and outcome='Goal') or type_name='Own Goal For')").groupBy("match_id", "team_id").count()
    gh = g.select("match_id", F.col("team_id").alias("home_id"), F.col("count").alias("gh"))
    ga = g.select("match_id", F.col("team_id").alias("away_id"), F.col("count").alias("ga"))
    bad = (m.join(gh, ["match_id", "home_id"], "left").join(ga, ["match_id", "away_id"], "left")
           .where("coalesce(gh,0)<>home_score or coalesce(ga,0)<>away_score").select("match_id").collect())
    r.add("D4", "Trận có tổng bàn khác tỷ số", BLOCK, not bad, len(bad), 0, " ".join(str(x.match_id) for x in bad[:5]))

    # D5
    i = e.groupBy("match_id").agg(F.count("*").alias("n"), F.min("event_index").alias("lo"), F.max("event_index").alias("hi"), F.countDistinct("event_index").alias("d"))
    n, n_e = i.where("lo<>1 or hi<>n or d<>n").count(), i.count()
    r.add("D5", "Trận có event_index không liên tục từ 1", BLOCK, n == 0 and n_e == n_m, n, 0, f"{n_e}/{n_m} trận có sự kiện")

    # D6
    n = e.where("ts_fixed").count()
    r.add("D6", "Dòng sửa timestamp (Q01)", WARN, n == pin("ts_fixed", n), n, pin("ts_fixed", "–"))

    # D7
    n = e.where("x<0 or x>120 or y<0 or y>80 or end_x<0 or end_x>120 or end_y<0 or end_y>80").count()
    far = st["rejects"].get("outside_pitch", 0)
    c = e.agg(F.sum(F.col("loc_clamped").cast("int")).alias("a"), F.sum(F.col("end_clamped").cast("int")).alias("b")).first()
    r.add("D7", "Dòng lệch sân quá 1 đơn vị (đã cách ly)", WARN, n == 0 and far == 0, far, 0, f"kẹp {c.a} location, {c.b} end_location; còn ngoài sân {n}")

    # D8
    lost = e.join(F.broadcast(m.select("match_id")), "match_id", "left_anti").count()
    unk = sum(st["rejects"].get(k, 0) for k in ("unknown_match", "unknown_type"))
    types = e.select("type_id", "type_name").distinct().count()
    r.add("D8", "Dòng có trận lạ hoặc loại lạ", BLOCK, lost + unk == 0 and types <= X["event_types"], lost + unk, 0, f"{types} loại sự kiện")

    # D9
    z = stats(h, "freeze_frame")
    fr, om = z["frames_no_event"], len(z["orphan_matches"])
    r.add("D9", "Khung 360 không có sự kiện khớp (đã cách ly theo trận)", WARN, fr == pin("orphan_frames", fr) and om == pin("orphan_matches", om) and z["corrupt"] == 0,
          f"{fr} khung, {om} trận", f"{pin('orphan_frames', '–')} khung, {pin('orphan_matches', '–')} trận", f"{z['rejected']} dòng ở quarantine")

    # D12
    t = s.read.parquet(f"{SILVER}/tracking_frame").agg(F.count("*").alias("n"), F.count(F.expr("case when period is not null and n_players=0 then 1 end")).alias("k")).first()
    src = sum(x["rows"] for x in man["tracking"])
    r.add("D12", "Tracking đủ khung; khung rỗng được đếm", WARN, t.n == src == pin("tracking_frames", src) and t.k == pin("tracking_empty", t.k),
          f"{t.n} khung, {t.k} rỗng", f"{pin('tracking_frames', src)} khung, {pin('tracking_empty', '–')} rỗng")


def inherit_silver(s, h, run_id):
    """Nhiều bản Gold dùng chung một Silver đã kiểm. Chép kết quả D1–D9, D12 sang bản mới; Silver đổi sau lần kiểm ấy thì từ chối."""
    dst = f"{GOLD}/dq_result/run_id={run_id}/stage=silver"
    if h.exists(f"{dst}/_SUCCESS"):
        return
    runs = [(h.mtime(f"{GOLD}/dq_result/{d}/stage=silver/_SUCCESS"), d) for d in h.ls(f"{GOLD}/dq_result") if h.exists(f"{GOLD}/dq_result/{d}/stage=silver/_SUCCESS")]
    if not runs:
        sys.exit("chưa kiểm Silver lần nào: chạy dq.py --stage silver trước")
    d = s.read.parquet(f"{GOLD}/dq_result/{max(runs)[1]}/stage=silver")
    checked = d.selectExpr("unix_millis(min(checked_at))").first()[0]  # giờ kiểm thật, giữ nguyên qua các lần chép
    if h.newest(SILVER) > checked:
        sys.exit("Silver đã đổi sau lần kiểm gần nhất: chạy lại dq.py --stage silver")
    d.coalesce(1).write.mode("overwrite").parquet(dst)
    print(f"dùng lại kết quả kiểm Silver của {max(runs)[1]}", flush=True)


def gold_rules(s, h, r, run_id):
    X, full, n, seen = expected(), is_full(s), 0, []
    for t in h.ls(GOLD):
        p = f"{GOLD}/{t}/run_id={run_id}"
        if t.startswith("_") or t == "dq_result" or not h.exists(p):
            continue
        d = s.read.parquet(p)
        if "max_input_date" in d.columns:
            seen.append(t)
            n += d.where("max_input_date is null or max_input_date>=match_date").count()
    r.add("D10", "Dòng trước trận dùng dữ liệu của tương lai", BLOCK, n == 0 if seen else None, n if seen else "chưa có bảng nào có max_input_date", 0, " ".join(seen))
    p = f"{GOLD}/bq_evidence/run_id={run_id}"
    if not h.exists(p):
        r.add("D11", "Số neo BQ khớp bq.md", BLOCK, None, "chưa có bq_evidence", X["bq_evidence"])
        return
    b = s.read.parquet(p)
    got = dict(sorted((x["bq"], x["count"]) for x in b.groupBy("bq").count().collect()))
    lanes = sorted(x["count"] for x in b.where("bq='BQ1'").groupBy("part").count().collect())
    if full:
        r.add("D11", "Số dòng bằng chứng từng BQ", BLOCK, got == X["bq_evidence"], got, X["bq_evidence"])
        r.add("D11", "BQ1: lượt vào vòng cấm theo năm làn", BLOCK, lanes == sorted(X["bq1_lanes"]), lanes, sorted(X["bq1_lanes"]))
        n = b.where("bq='BQ5' and late").count() if "late" in b.columns else 0
        r.add("D11", "BQ5: dòng có late = true", BLOCK, n == X["bq5_late"], n, X["bq5_late"])
    else:
        r.add("D11", "Số neo BQ khớp bq.md", BLOCK, bool(got), got, "bản nhỏ: chỉ kiểm có dòng")


def stream_rules(s, h, r, run_id, replay, ids):
    """D13. Hai đường tính độc lập từ cùng một dòng tin: luồng (event_time, watermark, state) và lô (tin nguyên văn ở stream_events)."""
    from cassandra import ConsistencyLevel
    from cassandra.cluster import Cluster
    from cassandra.query import SimpleStatement

    from gold_lib import archive
    a = archive(s)
    src = "Silver" if a is None else "stream_events"
    e = (s.read.parquet(f"{SILVER}/events") if a is None else a).where(F.col("match_id").isin(ids))
    want = e.groupBy("match_id", "team_id").agg(
        F.count("*").alias("events"), F.count(F.expr("case when type_name='Pass' then 1 end")).alias("passes"),
        F.count(F.expr("case when type_name='Shot' then 1 end")).alias("shots"),
        F.count(F.expr("case when period<5 and ((type_name='Shot' and outcome='Goal') or type_name='Own Goal For') then 1 end")).alias("goals"),
        F.coalesce(F.sum("xg"), F.lit(0.0)).alias("xg")).collect()
    c = Cluster(["cassandra1", "cassandra2", "cassandra3"])
    k = c.connect("football")

    def ask(q, *v):
        return list(k.execute(SimpleStatement(q, consistency_level=ConsistencyLevel.LOCAL_QUORUM), v))
    got, off = {}, []
    for i in ids:
        got.update({(i, x.team_id): x for x in ask("select * from match_totals where replay_id=%s and match_id=%s", replay, i)})
    F4 = ("events", "passes", "shots", "goals")
    for w in want:
        g = got.get((w.match_id, w.team_id))
        if not (g and all(getattr(g, f) == w[f] for f in F4) and abs(g.xg - w.xg) <= 1e-9 * max(1.0, w.xg)):
            off.append(f"{w.match_id}/{w.team_id}: luồng {g and [getattr(g, f) for f in F4]} lô {[w[f] for f in F4]}")
    r.add("D13", f"Đội-trận có tổng luồng khác lô ({src}), phiên {replay}", WARN, not off and len(want) == 2 * len(ids), len(off), 0, "; ".join(off[:3]) or f"{len(want)} đội-trận")
    for i in ids:
        q = "select * from {} where {}=%s and match_id=%s"
        x, y = ({(v.period, v.minute): v for v in ask(q.format(t, key), val, i)} for t, key, val in (("bq3_minute", "replay_id", replay), ("bq3_minute_batch", "run_id", run_id)))
        if not y:
            r.add("D13", f"BQ3 từng phút, luồng = lô, trận {i}", WARN, None, "bản lô chưa có trận này", len(x))
            continue
        near = lambda a, b: a is None and b is None or None not in (a, b) and abs(a - b) <= 1e-9 * max(1, abs(a))
        same = [m for m in x if m in y and all(getattr(x[m], f) == getattr(y[m], f) for f in ("d5", "d15", "signal", "signal_side")) and all(near(getattr(x[m], f), getattr(y[m], f)) for f in ("e_home", "r5", "r15"))]
        via = "/".join(sorted({v.source for v in y.values()}))
        r.add("D13", f"BQ3 từng phút, luồng = lô, trận {i}, phiên {replay}", WARN, len(same) == len(x) == len(y) == 82, f"{len(same)}/{len(y)}", "82/82", f"lô lấy từ {via}")
    c.shutdown()


def eda_counts(s):
    """Tính lại số đếm của quality.csv bằng Spark. compare.py ghép với bản gốc."""
    def out(code, bad, total):
        print("COUNT " + json.dumps({"code": code, "bad": int(bad), "total": int(total)}), flush=True)

    def c(x):
        return F.count(F.expr(f"case when {x} then 1 end"))

    e, m, l = s.read.parquet(f"{SILVER}/events"), s.read.parquet(f"{SILVER}/matches"), s.read.parquet(f"{SILVER}/players")
    o = Window.partitionBy("match_id").orderBy("event_index")
    p = Window.partitionBy("match_id", "period").orderBy("event_index")
    w = (e.select("match_id", "period", "event_index", "ts_ms_raw", "possession").withColumn("pm", F.max("ts_ms_raw").over(p.rowsBetween(Window.unboundedPreceding, -1)))
         .withColumn("pt", F.lag("ts_ms_raw").over(p)).withColumn("pp", F.lag("possession").over(o)).withColumn("pr", F.lag("period").over(o)))
    a = w.agg(c("pm>ts_ms_raw and pm-ts_ms_raw<=10000").alias("q2"), c("pt=ts_ms_raw").alias("q3"), c("possession<pp").alias("q4"), c("period<pr").alias("q5"), F.count("*").alias("n")).first()
    b = e.agg(c("ts_fixed").alias("q1"), c("type_name='Ball Receipt*'").alias("br"), F.countDistinct("event_id").alias("d"), c("loc_clamped").alias("q7"), F.count("x").alias("nx"),
              c("end_clamped").alias("q8"), F.count("end_x").alias("ne"), c("duration<0 or duration>60").alias("q12"), F.count("duration").alias("nd"),
              c("type_name='Pass' and outcome='Complete'").alias("q13"), c("type_name='Pass'").alias("np")).first()
    out("Q01", b.q1, b.br)
    out("Q02", a.q2, a.n)
    out("Q03", a.q3, a.n)
    out("Q04", a.q4, a.n)
    out("Q05", a.q5, a.n)
    out("Q06", a.n - b.d, a.n)
    out("Q07", b.q7, b.nx)
    out("Q08", b.q8, b.ne)
    parts = (("g", "type_name='Shot' and period<5"), ("o", "type_name='Own Goal For'"), ("p", "type_name='Shot' and period=5"))
    g = (e.where("(type_name='Shot' and outcome='Goal') or type_name='Own Goal For'").join(F.broadcast(m.select("match_id", F.col("home_id").alias("h"))), "match_id").groupBy("match_id")
         .agg(*[c(f"{q} and team_id{op}h").alias(side + k) for side, op in (("h", "="), ("a", "<>")) for k, q in parts]))
    g = m.join(g, "match_id", "left").fillna(0, ["hg", "ho", "hp", "ag", "ao", "ap"])
    x = g.agg(c("home_score<>hg or away_score<>ag").alias("a"), c("home_score<>hg+ho+hp or away_score<>ag+ao+ap").alias("b"),
              c("home_score<>hg+ho or away_score<>ag+ao").alias("c"), F.count("*").alias("n"), c("referee_id is null").alias("r"), c("stadium_id is null").alias("s"),
              c("kick_off is null").alias("k"), c("shot_fidelity is null or xy_fidelity is null").alias("f")).first()
    out("Q09", x.a, x.n)
    out("Q10", x.b, x.n)
    out("Q11", x.c, x.n)
    out("Q12", b.q12, b.nd)
    out("Q13", b.q13, b.np)
    out("Q14", x.r, x.n)
    out("Q15", x.s, x.n)
    out("Q16", x.k, x.n)
    out("Q17", x.f, x.n)
    cs = ["competition_id", "season_id"]
    n = m.groupBy(*cs).agg(F.count("*").alias("n"))
    t = m.select(*cs, F.explode(F.array("home_id", "away_id")).alias("t")).groupBy(*cs, "t").count().groupBy(*cs).agg(F.max("count").alias("k")).join(n, cs)
    out("Q18", t.where("k=n and n>=5").count(), t.count())
    y = l.agg(c("n_positions=0").alias("a"), F.count("*").alias("n"), F.countDistinct("player_id").alias("d")).first()
    out("Q19", y.a, y.n)
    out("Q20", l.groupBy("player_id").agg(F.countDistinct("player_name").alias("k")).where("k>1").count(), y.d)
    z = stats(Hdfs(s), "freeze_frame")
    man = manifest(s, "three_sixty")
    bad = sum("error" in r for r in man)
    out("Q21", z["frames_no_event"], z["frames_in"])
    out("Q22", len(z["orphan_matches"]), len(man) - bad)
    f = s.read.parquet(f"{SILVER}/freeze_frame")
    if z["orphan_matches"]:
        f = f.unionByName(s.read.parquet(f"{QUAR}/freeze_frame").drop("reason"))
    y = f.agg(c("outside").alias("a"), F.count("*").alias("n")).first()
    out("Q23", y.a, y.n)
    out("Q24", f.groupBy("match_id", "event_id").count().where("`count`<22").count(), z["frames_in"])
    j = (f.where("event_index is not null").groupBy("match_id", "event_index").agg(F.max(F.expr("case when actor then x end")).alias("ax"), F.max(F.expr("case when actor then y end")).alias("ay"))
         .join(e.where("type_name in ('Duel','Dribble','Ball Receipt*')").select("match_id", "event_index", "x", "y"), ["match_id", "event_index"]))
    y = j.agg(c("abs(ax-cast(x as float))>1 or abs(ay-cast(y as float))>1").alias("a"), F.count("*").alias("n")).first()
    out("Q25", y.a, y.n)
    out("Q26", bad, len(man))
    t = s.read.parquet(f"{SILVER}/tracking_frame").agg(F.count("*").alias("n"), c("period is null").alias("a"), c("period is not null and n_players=0").alias("b"),
                                                       c("period is not null and not ball_detected").alias("d"), c("period is not null and poss_group is null").alias("p")).first()
    out("Q27", t.a, t.n)
    out("Q28", t.b, t.n)
    out("Q29", t.d, t.n)
    out("Q30", t.p, t.n)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--run-id", required=True)
    ap.add_argument("--stage", choices=["silver", "gold", "stream"], default="silver")
    ap.add_argument("--replay")
    ap.add_argument("--match", type=int, nargs="*", default=[3754290])
    ap.add_argument("--counts", action="store_true")
    a = ap.parse_args()
    s = session(f"dq_{a.stage}")
    h, t, r = Hdfs(s), Timer(), Report()
    if a.stage == "silver":
        silver_rules(s, h, r)
    elif a.stage == "gold":
        inherit_silver(s, h, a.run_id)
        gold_rules(s, h, r, a.run_id)
    else:
        stream_rules(s, h, r, a.run_id, a.replay, a.match)
    d = s.createDataFrame(r.rows, SCHEMA).withColumn("checked_at", F.current_timestamp())
    d.coalesce(1).write.mode("overwrite").parquet(f"{GOLD}/dq_result/run_id={a.run_id}/stage={a.stage}")
    fail = [x for x in r.rows if x[2] == BLOCK and x[3] == "TRƯỢT"]
    metric(f"dq_{a.stage}", seconds=t.lap(), rows_out=len(r.rows), rejected=len(fail), reason=" ".join(sorted({x[0] for x in fail})))
    if a.counts:
        eda_counts(s)
    s.stop()
    if fail:
        print(f"DỪNG: {len(fail)} luật chặn trượt, không được công bố {a.run_id}", flush=True)
        sys.exit(2)


if __name__ == "__main__":
    main()
