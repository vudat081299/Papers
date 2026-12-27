"""Dấu vân tay từng bảng Silver: số dòng và tổng băm mọi cột, không phụ thuộc thứ tự dòng. Hai lần chạy giống nhau thì hai dấu bằng nhau."""
from pyspark.sql import functions as F

from common import SILVER, Hdfs, metric, session

s = session("fingerprint")
for t in sorted(Hdfs(s).ls(SILVER)):
    if t.startswith("_") or "." in t:
        continue
    d = s.read.parquet(f"{SILVER}/{t}")
    r = d.agg(F.count("*").alias("n"), F.sum(F.xxhash64(*sorted(d.columns)).cast("decimal(38,0)")).alias("h")).first()
    metric(f"fingerprint_{t}", rows_out=r.n, hash=str(r.h))
s.stop()
