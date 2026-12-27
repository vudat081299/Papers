"""Phép đo ở profile serve, chạy trong client. In dòng BENCH {json}.

latency                 M13: 200 lần mỗi câu Cassandra, 20 lần mỗi câu Trino
load                    S3: nạp 98 đội của evidence_match sang keyspace RF 1
read <rf1|rf3> <ONE|QUORUM>    đọc cả 98 khoá, đếm khoá trả lời được
write <ONE|QUORUM>      F12: ghi rồi đọc lại một dòng thử
"""
import json
import random
import sys
import time
import urllib.request

from cassandra import ConsistencyLevel
from cassandra.cluster import EXEC_PROFILE_DEFAULT, Cluster, ExecutionProfile
from cassandra.policies import DCAwareRoundRobinPolicy, FallthroughRetryPolicy, TokenAwarePolicy

NET = ["cassandra1", "cassandra2", "cassandra3"]


def out(**kv):
    print("BENCH " + json.dumps(kv, ensure_ascii=False), flush=True)


def link(level):
    import socket
    up = []
    for h in NET:
        try:
            up.append(socket.gethostbyname(h))
        except OSError:
            pass
    p = ExecutionProfile(TokenAwarePolicy(DCAwareRoundRobinPolicy("dc1")), consistency_level=level, request_timeout=8, retry_policy=FallthroughRetryPolicy())
    c = Cluster(up, execution_profiles={EXEC_PROFILE_DEFAULT: p}, connect_timeout=10)
    return c, c.connect()


def trino(sql):
    """Chạy một câu qua REST của Trino. trino_ddl.py cũng có hàm này nhưng kéo theo pyspark, client ở serve không nạp được ngoài spark-submit."""
    r, rows = json.load(urllib.request.urlopen(urllib.request.Request("http://trino:8080/v1/statement", sql.encode(), {"X-Trino-User": "bench"}), timeout=60)), []
    while True:
        if "error" in r:
            raise RuntimeError(r["error"]["message"])
        rows += r.get("data", [])
        if "nextUri" not in r:
            return rows
        r = json.load(urllib.request.urlopen(r["nextUri"], timeout=60))


def pct(v, p):
    v = sorted(v)
    return round(v[min(len(v) - 1, int(p * len(v)))], 1)


def latency():
    c, k = link(ConsistencyLevel.LOCAL_QUORUM)
    k.set_keyspace("football")
    rid, rnd = k.execute("select run_id from current_run where kind='gold'").one().run_id, random.Random(7)
    pre = [(rid, r.match_id, r.opponent_id) for r in k.execute("select distinct run_id, match_id, opponent_id from pre_match_answer") if r.run_id == rid]
    ev = sorted({(rid, "BQ1", r.team_id) for r in k.execute("select distinct run_id, bq, team_id from bq_evidence") if r.run_id == rid and r.bq == "BQ1"})
    m3 = [(rid, r.match_id) for r in k.execute("select distinct run_id, match_id from bq3_minute_batch") if r.run_id == rid]
    Q = {"cassandra_truoc_tran": ("select * from pre_match_answer where run_id=? and match_id=? and opponent_id=?", pre),
         "cassandra_bang_chung": ("select * from bq_evidence where run_id=? and bq=? and team_id=?", ev), "cassandra_phut_bq3": ("select * from bq3_minute_batch where run_id=? and match_id=?", m3)}
    for name, (q, keys) in Q.items():
        st, ms, rows = k.prepare(q), [], []
        for i in range(220):
            key = rnd.choice(keys)
            t = time.perf_counter()
            n = len(list(k.execute(st, key)))
            if i >= 20:  # 20 lần đầu là nháp
                ms.append((time.perf_counter() - t) * 1000)
                rows.append(n)
        out(variant=name, n=len(ms), p50=pct(ms, .5), p95=pct(ms, .95), max=pct(ms, 1), rows=round(sum(rows) / len(rows)))
    c.shutdown()
    T = {"trino_dem_su_kien": "select count(*) from lake.silver.events",
         "trino_ghep_gold": "select p.label, count(*) from lake.gold.pre_match_answer p join lake.silver.matches m on p.match_id=m.match_id where p.bq='BQ1' and p.rank=1 group by 1",
         "trino_quet_silver": "select team_id, count(*) n from lake.silver.events where type_name='Pass' and outcome='Complete' group by 1 order by n desc limit 10"}
    for name, q in T.items():
        ms = []
        for i in range(22):
            t = time.perf_counter()
            r = trino(q)
            if i >= 2:
                ms.append((time.perf_counter() - t) * 1000)
        out(variant=name, n=len(ms), p50=pct(ms, .5), p95=pct(ms, .95), max=pct(ms, 1), rows=len(r))


def keys(k, table):
    return sorted({(r.run_id, r.bq, r.team_id) for r in k.execute(f"select distinct run_id, bq, team_id from {table}")})


def load():
    c, k = link(ConsistencyLevel.LOCAL_QUORUM)
    rid = k.execute("select run_id from football.current_run where kind='gold'").one().run_id
    ks = [x for x in keys(k, "football.evidence_match") if x[0] == rid and x[1] == "BQ1"]
    cols = "run_id,bq,team_id,part,match_date,match_id,opponent,n,shots,shot_xg"
    st, n = k.prepare(f"insert into demo_rf1.evidence_match({cols}) values({','.join('?' * 10)})"), 0
    for x in ks:
        for r in k.execute(f"select {cols} from football.evidence_match where run_id=%s and bq=%s and team_id=%s", x):
            k.execute(st, tuple(r))
            n += 1
    c.shutdown()
    out(rows=n, keys=[":".join(map(str, x)) for x in ks])


def read(space, level):
    c, k = link(getattr(ConsistencyLevel, level))
    t = "demo_rf1.evidence_match" if space == "rf1" else "football.evidence_match"
    ks = [x.split(":") for x in sys.stdin.read().split()]
    ok, err = [], {}
    for r, b, tid in ks:
        try:
            if k.execute(f"select n from {t} where run_id=%s and bq=%s and team_id=%s", (r, b, int(tid))).one():
                ok.append(tid)
        except Exception as e:
            err[type(e).__name__] = err.get(type(e).__name__, 0) + 1
    c.shutdown()
    out(ok=ok, n=len(ok), of=len(ks), errors=err)


def write(level):
    c, k = link(getattr(ConsistencyLevel, level))
    try:
        k.execute("insert into football.current_run(kind,run_id) values('bench','x')")
        r = k.execute("select run_id from football.current_run where kind='bench'").one()
        k.execute("delete from football.current_run where kind='bench'")
        out(ok=int(r is not None and r.run_id == "x"), error="")
    except Exception as e:
        out(ok=0, error=type(e).__name__)
    c.shutdown()


if __name__ == "__main__":
    globals()[sys.argv[1]](*sys.argv[2:])
