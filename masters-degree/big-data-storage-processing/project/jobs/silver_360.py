"""Silver: freeze_frame, 1 dòng = 1 cầu thủ trong 1 khung hình 360. Trận mà không khung nào khớp events thì cách ly (Q22)."""
import json

from pyspark.sql import functions as F

from common import BRONZE, QUAR, SILVER, Hdfs, Timer, metric, session, write_table

DDL = """match_id long, event_uuid string,
 freeze_frame array<struct<teammate:boolean,actor:boolean,keeper:boolean,location:array<double>>>, _corrupt string"""

s = session("silver_360")
h, t = Hdfs(s), Timer()
f = s.read.schema(DDL).option("columnNameOfCorruptRecord", "_corrupt").json(f"{BRONZE}/three_sixty")
ids = [r[0] for r in s.read.parquet(f"{SILVER}/matches").where("match_status_360='available'").select("match_id").collect()]
ev = s.read.parquet(f"{SILVER}/events").where(F.col("match_id").isin(ids)).select("match_id", F.col("event_id").alias("event_uuid"), "event_index", "type_id", "team_id")
j = f.join(ev, ["match_id", "event_uuid"], "left")

per = j.groupBy("match_id").agg(F.count("*").alias("n"), F.count("event_index").alias("k"), F.count("_corrupt").alias("bad"),
                                F.sum(F.size("freeze_frame")).alias("pos")).collect()
orphan = sorted(r.match_id for r in per if r.k == 0)
frames, no_event = sum(r.n for r in per), sum(r.n - r.k for r in per)
out = (j.select("match_id", F.col("event_uuid").alias("event_id"), "event_index", "type_id", "team_id", F.posexplode("freeze_frame").alias("slot", "p"))
       .selectExpr("match_id", "event_id", "event_index", "type_id", "team_id", "cast(slot as byte) slot", "p.teammate", "p.actor", "p.keeper",
                   "cast(p.location[0] as float) x", "cast(p.location[1] as float) y",
                   "(p.location[0]<0 or p.location[0]>120 or p.location[1]<0 or p.location[1]>80) outside"))
is_bad = F.col("match_id").isin(orphan) if orphan else F.lit(False)
dst = write_table(s, out.where(~is_bad).repartitionByRange(12, "match_id").sortWithinPartitions("match_id", "event_index", "slot"), "freeze_frame")
q = f"{QUAR}/freeze_frame"
h.rm(q)
if orphan:
    out.where(is_bad).withColumn("reason", F.lit("no_matching_event")).coalesce(1).write.option("compression", "zstd").parquet(q)
sec = t.lap()
n = s.read.parquet(dst).count()
nq = s.read.parquet(q).count() if orphan else 0
files, size = h.size(dst)
st = {"frames_in": frames, "frames_no_event": no_event, "orphan_matches": orphan, "rows_in": sum(r.pos for r in per), "rows_out": n, "rejected": nq,
      "corrupt": sum(r.bad for r in per)}
h.write_text(f"{SILVER}/_stats/freeze_frame.json", json.dumps(st))
metric("silver_freeze_frame", seconds=sec, files_out=files, out_mb=round(size / 1e6, 1), rows_in=st["rows_in"], rows_out=n, rejected=nq,
       frames_in=frames, reason=f"{len(orphan)} trận, {no_event} khung không có sự kiện")
assert st["rows_in"] == n + nq, st
s.stop()
