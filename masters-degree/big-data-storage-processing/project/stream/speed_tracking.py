"""Tải thử cho luồng: quãng đường và tốc độ theo cầu thủ, theo phút, từ tracking 10 khung mỗi giây. Không phải BQ."""
import argparse

import numpy as np
import pandas as pd
from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.streaming.state import GroupStateTimeout

import progress
from sink import each_batch

OUT = "replay_id string, match_id long, player_id long, minute int, distance_m double, max_speed double, frames int"
STATE = "last array<array<double>>, acc array<array<double>>"
STEP = 5          # lấy một khung mỗi 0,5 giây
MAX_GAP = 20      # khung; cách xa hơn 2 giây thì không nối
MAX_SPEED = 10.0  # m/s; nhanh hơn là lỗi định vị (docs/eda.md mục 4)


def update(key, batches, state):
    last, acc = state.get if state.exists else ([], [])
    last = {int(r[0]): r[1:] for r in last}                      # cầu thủ -> khung, x, y cuối
    acc = {(int(r[0]), int(r[1])): list(r[2:]) for r in acc}      # (cầu thủ, phút) -> quãng đường, tốc độ, số bước
    parts = []
    for d in batches:
        if len(d):
            n = d.pid.map(len).to_numpy()
            parts.append(pd.DataFrame({"frame": np.repeat(d.frame.to_numpy(), n), "pid": np.concatenate(d.pid.to_numpy()), "x": np.concatenate(d.x.to_numpy()), "y": np.concatenate(d.y.to_numpy())}))
    if not parts:
        return
    d = pd.concat(parts).drop_duplicates(["pid", "frame"])
    d = d[d.frame % STEP == 0]
    if last:
        d = pd.concat([pd.DataFrame([(int(v[0]), k, v[1], v[2]) for k, v in last.items()], columns=["frame", "pid", "x", "y"]), d])
    if d.empty:
        return
    d = d.sort_values(["pid", "frame"], kind="stable")
    g = d.groupby("pid")
    df = g.frame.diff()
    v = np.hypot(g.x.diff(), g.y.diff()) / (df / 10)
    ok = (df > 0) & (df <= MAX_GAP) & (v <= MAX_SPEED)
    e = d[ok].assign(sp=v[ok], dist=(v * df / 10)[ok], m=(d.frame // 600)[ok])
    touched = set()
    for (p, m), dist, top, n in e.groupby(["pid", "m"]).agg(a=("dist", "sum"), b=("sp", "max"), c=("sp", "size")).itertuples():
        k = (int(p), int(m))
        a = acc.setdefault(k, [0.0, 0.0, 0.0])
        a[0], a[1], a[2] = a[0] + dist, max(a[1], top), a[2] + n
        touched.add(k)
    for r in g.tail(1).itertuples():
        last[int(r.pid)] = (float(r.frame), float(r.x), float(r.y))
    # phát kết quả TRƯỚC khi cắt state: batch lớn có thể chứa nhiều hơn 3 phút
    out = [(key[0], key[1], p, m, acc[(p, m)][0], acc[(p, m)][1], int(acc[(p, m)][2])) for p, m in touched]
    newest = int(d.frame.max() // 600)
    acc = {k: x for k, x in acc.items() if k[1] >= newest - 2}
    state.update(([[float(k), *map(float, x)] for k, x in last.items()], [[float(k[0]), float(k[1]), *map(float, x)] for k, x in acc.items()]))
    yield pd.DataFrame(out, columns=["replay_id", "match_id", "player_id", "minute", "distance_m", "max_speed", "frames"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--checkpoint", required=True)
    ap.add_argument("--max-offsets", type=int, default=40000)
    ap.add_argument("--seconds", type=int)
    a = ap.parse_args()
    s = SparkSession.builder.appName("speed-tracking").config("spark.sql.session.timeZone", "UTC").getOrCreate()
    s.sparkContext.setLogLevel("ERROR")
    r = (s.readStream.format("kafka").option("kafka.bootstrap.servers", "kafka1:9092,kafka2:9092,kafka3:9092").option("subscribe", "match.tracking")
         .option("startingOffsets", "earliest").option("maxOffsetsPerTrigger", a.max_offsets).load())
    j = r.select(F.from_json(F.col("value").cast("string"), "replay_id string, match_id long, frame int, players array<struct<x:double,y:double,player_id:long>>").alias("j")).select("j.*").where("match_id is not null")
    f = j.selectExpr("replay_id", "match_id", "frame", "transform(players, p -> p.player_id) pid", "transform(players, p -> p.x) x", "transform(players, p -> p.y) y")
    o = f.groupBy("replay_id", "match_id").applyInPandasWithState(update, OUT, STATE, "update", GroupStateTimeout.NoTimeout)
    cols = ["replay_id", "match_id", "player_id", "minute", "distance_m", "max_speed", "frames"]
    q = o.writeStream.outputMode("update").queryName("player_load").option("checkpointLocation", a.checkpoint).trigger(processingTime="5 seconds").foreachBatch(each_batch("player_load", cols)).start()
    progress.watch([q], a.seconds)


if __name__ == "__main__":
    main()
