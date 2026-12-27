"""Nạp một bản Gold vào Cassandra rồi đọc lại để đếm. publish.py gọi trước khi đổi con trỏ; cũng chạy riêng được:

submit.sh --py-files /app/stream/sink.py,/app/jobs/load_cassandra.py load_cassandra.py --run-id <mã> [--only a,b]

Mọi khoá bắt đầu bằng run_id: bản mới nằm cạnh bản cũ, dashboard vẫn đọc bản cũ cho tới khi con trỏ đổi.
"""
import argparse
import time

from sink import connect, insert

# bảng: khoá partition (sau run_id)
TABLES = {"pre_match_answer": ["match_id", "opponent_id"], "evidence_match": ["bq", "team_id"], "bq_evidence": ["bq", "team_id"], "player_grid": ["team_id", "player_id"],
          "player_grid_ref": ["match_id", "opponent_id"], "bq2_zone": [], "bq3_minute_batch": ["match_id"]}
COLS = {"pre_match_answer": ["match_id", "opponent_id", "bq", "rank", "part", "player_id", "label", "share", "league_share", "excess", "se", "z", "n", "is_answer"],
        "player_grid_ref": ["match_id", "opponent_id", "player_id", "cells"]}
BATCH = 2000


def where(pk):
    return " AND ".join(f"{c}=?" for c in ["run_id", *pk])


def writer(table, cols):
    def part(rows):
        from itertools import islice

        from cassandra.concurrent import execute_concurrent_with_args
        from cassandra.query import UNSET_VALUE
        rows, link = iter(rows), None
        while chunk := list(islice(rows, BATCH)):  # đọc từng khúc: partition lớn không nằm hết trong RAM của Python
            link = link or connect()
            st = link[1].prepare(insert(table, cols))
            # null gửi thẳng sẽ thành tombstone; UNSET thì Cassandra bỏ qua cột ấy
            execute_concurrent_with_args(link[1], st, [tuple(UNSET_VALUE if v is None else v for v in r) for r in chunk], concurrency=64, raise_on_first_error=True)
        if link:
            link[0].shutdown()
    return part


def counter(table, pk):
    """Mỗi dòng vào là (khoá partition…, số dòng ở Gold); ra (Gold, Cassandra, partition lệch)."""
    def part(rows):
        from cassandra.concurrent import execute_concurrent_with_args
        rows = [tuple(r) for r in rows]
        if not rows:
            return
        c, k = connect()
        try:
            got = execute_concurrent_with_args(k, k.prepare(f"SELECT count(*) FROM {table} WHERE {where(pk)}"), [r[:-1] for r in rows], concurrency=8, raise_on_first_error=True)
            n = [x.result_or_exc.one()[0] for x in got]
        finally:
            c.shutdown()
        yield sum(r[-1] for r in rows), sum(n), sum(a != r[-1] for a, r in zip(n, rows))
    return part


def frame(spark, table, run_id):
    from pyspark.sql import functions as F

    from publish import gold_path
    d = spark.read.parquet(gold_path(table, run_id))
    if table == "player_grid_ref":  # 96 dòng một lưới ở Gold → một list
        d = d.groupBy("match_id", "opponent_id", "player_id").agg(F.map_from_entries(F.collect_list(F.struct(F.expr("gx*8+gy"), "share"))).alias("m"))
        d = d.withColumn("cells", F.expr("transform(sequence(0,95), i -> coalesce(m[i], 0D))"))
    cols = ["run_id", *(COLS.get(table) or d.columns)]
    return d.withColumn("run_id", F.lit(run_id)).select(*cols), cols


def drop_run(run_id, tables=TABLES):
    """Xoá mọi partition của một bản: dùng khi nạp lại hoặc khi dọn bản cũ."""
    c, k = connect()
    try:
        for t in tables:
            keys = ["run_id", *TABLES[t]]
            st = k.prepare(f"DELETE FROM {t} WHERE {where(TABLES[t])}")
            for f in [k.execute_async(st, tuple(r)) for r in k.execute(f"SELECT DISTINCT {','.join(keys)} FROM {t}") if r.run_id == run_id]:
                f.result()
    finally:
        c.shutdown()


def load(spark, run_id, tables=TABLES):
    from pyspark.sql import functions as F

    from common import metric
    drop_run(run_id, tables)
    out = {}
    for t in tables:
        t0 = time.time()
        d, cols = frame(spark, t, run_id)
        pk = ["run_id", *TABLES[t]]
        # shuffle theo khoá partition của Cassandra: một partition do đúng một task ghi, và 2 executor cùng ghi
        d.repartition(8, *pk).foreachPartition(writer(t, cols))
        t1 = time.time()
        r = d.groupBy(*pk).agg(F.count("*")).rdd.mapPartitions(counter(t, TABLES[t])).collect()
        want, got, off = (sum(x[i] for x in r) for i in range(3))
        metric(f"cassandra_{t}", seconds=round(t1 - t0, 1), rows_in=want, rows_out=got, note=f"đếm lại {time.time() - t1:.1f} giây; {off} partition lệch")
        if want != got or off:
            raise RuntimeError(f"{t}: Gold có {want} dòng, Cassandra có {got}, {off} partition lệch")
        out[t] = got
    return out


def set_current(run_id):
    c, k = connect()
    try:
        k.execute(k.prepare("INSERT INTO current_run(kind, run_id, published_at) VALUES('gold', ?, toTimestamp(now()))"), (run_id,))
    finally:
        c.shutdown()


if __name__ == "__main__":
    from common import session
    ap = argparse.ArgumentParser()
    ap.add_argument("--run-id", required=True)
    ap.add_argument("--only", default="")
    a = ap.parse_args()
    s = session("load_cassandra")
    print("đã nạp:", load(s, a.run_id, {t: v for t, v in TABLES.items() if not a.only or t in a.only.split(",")}))
    s.stop()
