"""In câu DDL Trino cho mọi bảng Silver, suy từ lược đồ Parquet thật. infra/trino_sync.sh gọi file này.

submit.sh trino_ddl.py [silver|gold]     mỗi dòng một câu, bắt đầu bằng 'SQL '
"""
import sys

from common import GOLD, SILVER, Hdfs, session

T = {"int": "integer", "bigint": "bigint", "string": "varchar", "double": "double", "float": "real", "boolean": "boolean", "date": "date",
     "tinyint": "tinyint", "smallint": "smallint", "timestamp": "timestamp(3)"}
layer = sys.argv[1] if len(sys.argv) > 1 else "silver"
root = GOLD if layer == "gold" else SILVER
s = session("trino_ddl")
h = Hdfs(s)
nn = "hdfs://namenode:8020"
print(f"SQL CREATE SCHEMA IF NOT EXISTS lake.{layer} WITH (location='{nn}/warehouse/{layer}')")
if layer == "gold" and h.exists(f"{GOLD}/_pointer"):
    print("SQL DROP TABLE IF EXISTS lake.gold.current_run")
    print(f"SQL CREATE TABLE lake.gold.current_run(run_id varchar, published_at bigint) WITH (format='JSON', external_location='{nn}{GOLD}/_pointer')")
for t in sorted(h.ls(root)):
    if t.startswith("_") or "." in t:
        continue
    sub = [d for d in h.ls(f"{root}/{t}") if "=" in d]
    part, x = [], sub
    p = f"{root}/{t}"
    while x:  # partition nhiều tầng, ví dụ run_id=…/stage=…
        part.append(x[0].split("=")[0])
        p += "/" + x[0]
        x = [d for d in h.ls(p) if "=" in d]
    df = s.read.parquet(f"{root}/{t}")
    # Trino đọc theo tên cột; kiểu lồng nhau thì bỏ, cần thì đọc bằng Spark. Cột partition phải đứng cuối.
    cols = [(f.name, T.get(f.dataType.simpleString())) for f in df.schema if f.name not in part]
    kinds = {f.name: "varchar" if f.name in ("run_id", "stage") else T.get(f.dataType.simpleString(), "varchar") for f in df.schema if f.name in part}
    body = ", ".join(f'"{c}" {k}' for c, k in cols if k) + "".join(f', "{c}" {kinds[c]}' for c in part)
    name = f"{t}_all" if layer == "gold" else t
    by = f", partitioned_by=ARRAY[{','.join(repr(c) for c in part)}]" if part else ""
    if layer == "gold":
        print(f"SQL DROP VIEW IF EXISTS lake.gold.{t}")
    print(f"SQL DROP TABLE IF EXISTS lake.{layer}.{name}")
    print(f"SQL CREATE TABLE lake.{layer}.{name} ({body}) WITH (format='PARQUET', external_location='{nn}{root}/{t}'{by})")
    if part:
        print(f"SQL CALL lake.system.sync_partition_metadata('{layer}', '{name}', 'FULL')")
    if layer == "gold" and h.exists(f"{GOLD}/_pointer"):
        print(f"SQL CREATE VIEW lake.gold.{t} AS SELECT t.* FROM lake.gold.{name} t JOIN lake.gold.current_run c ON t.run_id = c.run_id")
s.stop()
