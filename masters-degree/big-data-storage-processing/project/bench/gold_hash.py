"""Dấu băm từng bảng Gold của một run_id, không phụ thuộc thứ tự dòng: gold_hash.py <run_id>
gold_hash.py --break-d4 <run_id>: dựng bản nháp …-d4 có kết quả kiểm D4 = TRƯỢT, để thử cửa công bố."""
import sys

sys.path.insert(0, "/app/jobs")
from pyspark.sql import functions as F

from common import GOLD, Hdfs, session

s, rid = session("gold_hash"), sys.argv[-1]
h = Hdfs(s)
if sys.argv[1] == "--break-d4":
    bad = "00000000T000000Z-d4"
    for st in ("silver", "gold"):
        d = s.read.parquet(f"{GOLD}/dq_result/run_id={rid}/stage={st}")
        d.withColumn("status", F.expr("case when rule='D4' then 'TRƯỢT' else status end")).write.mode("overwrite").parquet(f"{GOLD}/dq_result/run_id={bad}/stage={st}")
    s.read.parquet(f"{GOLD}/bq2_zone/run_id={rid}").write.mode("overwrite").parquet(f"{GOLD}/bq2_zone/run_id={bad}")
else:
    import json
    for t in sorted(h.ls(GOLD)):
        p = f"{GOLD}/{t}/run_id={rid}"
        if t.startswith("_") or t == "dq_result" or not h.exists(p):
            continue
        d = s.read.parquet(p)
        r = d.agg(F.count("*").alias("n"), F.sum(F.xxhash64(*sorted(d.columns)).cast("decimal(38,0)")).alias("h")).first()
        print("BENCH " + json.dumps({"table": t, "rows": r.n, "hash": str(r.h)}), flush=True)
s.stop()
