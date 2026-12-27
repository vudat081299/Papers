"""Đọc trạng thái lớp luồng, chạy trong client. Mỗi lệnh in một dòng BENCH {json}, trừ isr in mỗi giây một dòng.

totals <run_id Gold> <replay_id> <match_id…>     tổng luồng so với file gốc; BQ3 so với bảng lô
progress <giờ unix>                              mọi micro-batch từ giờ ấy (dòng ROW)
latency <replay_id>                              từ lúc tin vào Kafka tới lúc có trong Cassandra, từng đường chuyền ở live_evidence
dlq <replay_id>                                  số tin hỏng nằm ở match.dlq
archive <replay_id> <match_id>                   tin trong /data/bronze/stream_events
isr <giây>                                       ISR nhỏ nhất, số partition thiếu ISR của match.events
"""
import datetime as dt
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, "/app/stream")
KAFKA = "kafka1:9092,kafka2:9092,kafka3:9092"


def out(**kv):
    print("BENCH " + json.dumps(kv, ensure_ascii=False), flush=True)


def truth(mid):
    """Tính thẳng từ JSON gốc: độc lập với cả Silver lẫn luồng."""
    o = {}
    for e in json.load(open(f"/raw/statsbomb/events/{mid}.json", encoding="utf-8")):
        k = e["type"]["name"]
        x = o.setdefault(e["team"]["id"], [0, 0, 0, 0, 0.0])
        x[0] += 1
        x[1] += k == "Pass"
        x[2] += k == "Shot"
        x[3] += e["period"] < 5 and (k == "Own Goal For" or k == "Shot" and e["shot"]["outcome"]["name"] == "Goal")
        x[4] += e["shot"]["statsbomb_xg"] if k == "Shot" else 0
    return o


def totals(run, rid, *ids):
    from sink import connect
    c, k = connect()
    off = missing = same = nb = got = 0
    for i in map(int, ids):
        g = {r.team_id: r for r in k.execute("select * from match_totals where replay_id=%s and match_id=%s", (rid, i))}
        for team, w in truth(i).items():
            r = g.get(team)
            v = [r.events, r.passes, r.shots, r.goals] if r else [0] * 4
            got += v[0]
            missing += w[0] - v[0]
            off += v != w[:4] or abs(r.xg - w[4]) > 1e-9 * max(1, w[4])
        x = {(r.period, r.minute): r for r in k.execute("select * from bq3_minute where replay_id=%s and match_id=%s", (rid, i))}
        y = {(r.period, r.minute): r for r in k.execute("select * from bq3_minute_batch where run_id=%s and match_id=%s", (run, i))}
        nb += len(y)
        near = lambda a, b: a is None and b is None or None not in (a, b) and abs(a - b) < 1e-9
        same += sum(m in x and all(getattr(x[m], f) == getattr(y[m], f) for f in ("d5", "d15", "signal", "signal_side")) and near(x[m].r5, y[m].r5) and near(x[m].r15, y[m].r15) for m in y)
    c.shutdown()
    out(teams_off=off, events=got, missing=missing, bq3_same=same, bq3_rows=nb)


def progress(since):
    from sink import connect
    c, k = connect()
    for q in ("bq3_minute", "live_evidence", "match_totals", "dlq", "player_load"):
        for day in {dt.datetime.fromtimestamp(float(since), dt.timezone.utc).date(), dt.datetime.now(dt.timezone.utc).date()}:
            for r in k.execute("select * from stream_progress where query=%s and day=%s", (q, day)):
                ts = r.ts.replace(tzinfo=dt.timezone.utc).timestamp()
                if ts >= float(since):
                    print("ROW " + json.dumps({"query": q, "ts": ts, "batch_id": r.batch_id, "input_rows": r.input_rows, "ms": r.trigger_ms, "late": r.late_dropped, "dup": r.dup_dropped, "lag": r.max_lag}), flush=True)
    c.shutdown()


def scan(topic, f):
    from confluent_kafka import Consumer, TopicPartition
    c = Consumer({"bootstrap.servers": KAFKA, "group.id": "bench", "enable.auto.commit": False})
    end = {}
    for p in c.list_topics(topic, timeout=10).topics[topic].partitions:
        a, b = c.get_watermark_offsets(TopicPartition(topic, p), timeout=10)
        if b > a:
            end[p] = (a, b)
    c.assign([TopicPartition(topic, p, a) for p, (a, _) in end.items()])
    left = dict(end)
    stop = time.time() + 60
    while left and time.time() < stop:
        for m in c.consume(500, 1):
            if not m.error():
                f(m)
                if m.offset() >= end[m.partition()][1] - 1:
                    left.pop(m.partition(), None)
    c.close()


def latency(rid):
    sent = {}

    def see(m):
        try:
            d = json.loads(m.value())
        except ValueError:
            return
        if d["replay_id"] == rid:
            sent.setdefault(d["e"]["id"], m.timestamp()[1] / 1000)
    scan("match.events", see)
    from sink import connect
    c, k = connect()
    v = []
    for mid in {r.match_id for r in k.execute("select distinct replay_id, match_id from live_evidence") if r.replay_id == rid}:
        v += [r.w / 1e6 - sent[r.event_id] for r in k.execute("select event_id, writetime(team_id) as w from live_evidence where replay_id=%s and match_id=%s", (rid, mid)) if r.event_id in sent]
    c.shutdown()
    v.sort()
    q = lambda p: round(v[min(len(v) - 1, int(p * len(v)))], 2) if v else None
    out(n=len(v), p50=q(.5), p95=q(.95), max=q(1))


def dlq(rid):
    n = [0]

    def see(m):
        n[0] += f'"replay_id": "{rid}"' in json.loads(m.value())["raw"]
    scan("match.dlq", see)
    out(bad=n[0])


def archive(rid, mid):
    import glob
    import pyarrow.parquet as pq
    subprocess.run("rm -rf /tmp/arc && hdfs dfs -get /data/bronze/stream_events /tmp/arc", shell=True, check=True, capture_output=True)
    rows, ids, off = 0, set(), set()
    names = {json.loads(x)["path"].rsplit("/", 1)[1] for f in glob.glob("/tmp/arc/_spark_metadata/*") for x in open(f) if x.startswith("{")}  # file mà sink công nhận
    files = [f for f in glob.glob("/tmp/arc/*.parquet") if os.path.basename(f) in names]
    for f in files:
        t = pq.read_table(f, columns=["value", "partition", "offset"])
        for v, p, o in zip(*(t[c].to_pylist() for c in ("value", "partition", "offset"))):
            if f'"replay_id": "{rid}"'.encode() in v and v.find(f'"match_id": {mid}'.encode()) > 0:
                rows += 1
                off.add((p, o))
                try:
                    ids.add(json.loads(v)["e"]["id"])
                except ValueError:
                    pass
    subprocess.run(["rm", "-rf", "/tmp/arc"])
    out(rows=rows, offsets=len(off), event_ids=len(ids), files=len(files))


def isr(seconds):
    from confluent_kafka.admin import AdminClient
    a, end = AdminClient({"bootstrap.servers": KAFKA, "log_level": 0}), time.time() + float(seconds)
    while time.time() < end:
        t = time.time()
        try:
            m = a.list_topics("match.events", timeout=3)
            p = m.topics["match.events"].partitions.values()
            print("ISR " + json.dumps({"ts": t, "brokers": len(m.brokers), "min_isr": min(len(x.isrs) for x in p), "short": sum(len(x.isrs) < 3 for x in p), "leaders": sorted(x.leader for x in p)}), flush=True)
        except Exception as e:
            print("ISR " + json.dumps({"ts": t, "error": type(e).__name__}), flush=True)
        time.sleep(max(0, 1 - (time.time() - t)))


if __name__ == "__main__":
    globals()[sys.argv[1]](*sys.argv[2:])
