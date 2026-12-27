"""Bảng ngoài và view của Trino, suy từ lược đồ Parquet thật.

submit.sh trino_ddl.py [silver|gold]     in mọi câu DDL, mỗi dòng một câu, bắt đầu bằng 'SQL ' (infra/trino_sync.sh gọi)
register_gold(spark)                     publish.py gọi: chỉ tạo bảng còn thiếu hoặc đã đổi cột, rồi đăng ký partition mới
"""
import json
import sys
import time
import urllib.request

from common import GOLD, SILVER, Hdfs, session

T = {"int": "integer", "bigint": "bigint", "string": "varchar", "double": "double", "float": "real", "boolean": "boolean", "date": "date",
     "tinyint": "tinyint", "smallint": "smallint", "timestamp": "timestamp(3)"}
NN = "hdfs://namenode:8020"
TEXT = ("run_id", "stage", "bq")
POINTER = [f"CREATE TABLE IF NOT EXISTS lake.gold.current_run(run_id varchar, published_at bigint) WITH (format='JSON', external_location='{NN}{GOLD}/_pointer')"]


def tables(s, layer):
    """[(bảng, [(cột, kiểu)], [cột partition])]. Cột partition đứng cuối; kiểu lồng nhau thì bỏ, cần thì đọc bằng Spark."""
    h, root, out = Hdfs(s), GOLD if layer == "gold" else SILVER, []
    for t in sorted(h.ls(root)):
        if t.startswith("_") or "." in t:
            continue
        part, p, x = [], f"{root}/{t}", [d for d in h.ls(f"{root}/{t}") if "=" in d]
        while x:  # partition nhiều tầng, ví dụ run_id=…/bq=…
            x = sorted(x)
            part.append(x[-1].split("=")[0])
            p += "/" + x[-1]
            x = [d for d in h.ls(p) if "=" in d]
        df = s.read.parquet(p if layer == "gold" else f"{root}/{t}")  # Gold: lược đồ của bản mới nhất
        cols = [(f.name, T[f.dataType.simpleString()]) for f in df.schema if f.name not in part and f.dataType.simpleString() in T]
        kinds = {f.name: T.get(f.dataType.simpleString(), "varchar") for f in df.schema}
        out.append((t, cols + [(c, "varchar" if c in TEXT else kinds.get(c, "varchar")) for c in part], part))
    return out


def create(layer, t, cols, part):
    name, root = (f"{t}_all", GOLD) if layer == "gold" else (t, SILVER)
    by = f", partitioned_by=ARRAY[{','.join(repr(c) for c in part)}]" if part else ""
    q = [f"DROP VIEW IF EXISTS lake.gold.{t}"] if layer == "gold" else []
    q += [f"DROP TABLE IF EXISTS lake.{layer}.{name}",
          f"CREATE TABLE lake.{layer}.{name} ({', '.join(f'{chr(34)}{c}{chr(34)} {k}' for c, k in cols)}) WITH (format='PARQUET', external_location='{NN}{root}/{t}'{by})"]
    return q


def sync(layer, name):
    return f"CALL lake.system.sync_partition_metadata('{layer}', '{name}', 'FULL')"


def view(t):
    return f"CREATE VIEW lake.gold.{t} AS SELECT t.* FROM lake.gold.{t}_all t JOIN lake.gold.current_run c ON t.run_id = c.run_id"


def schema(layer):
    return f"CREATE SCHEMA IF NOT EXISTS lake.{layer} WITH (location='{NN}/warehouse/{layer}')"


def trino(sql, host="trino:8080"):
    """Chạy một câu qua REST của Trino, trả về các dòng."""
    q = urllib.request.Request(f"http://{host}/v1/statement", sql.encode(), {"X-Trino-User": "publish"})
    r, rows = json.load(urllib.request.urlopen(q, timeout=60)), []
    while True:
        if "error" in r:
            raise RuntimeError(f"Trino: {r['error']['message']} | {sql[:120]}")
        rows += r.get("data", [])
        if "nextUri" not in r:
            return rows
        time.sleep(.05)
        r = json.load(urllib.request.urlopen(r["nextUri"], timeout=60))


def register_gold(s, count_run=None, only=None):
    """Bảng đã có và không đổi cột thì để yên, chỉ đăng ký partition: người đang hỏi bản cũ không bị gián đoạn. Trả về số dòng của count_run ở từng bảng."""
    h = Hdfs(s)
    h.fs.mkdirs(h.path(f"{GOLD}/_pointer"))
    for q in [schema("gold"), *POINTER]:
        trino(q)
    have, n = {}, {}
    for t, c, k in trino("SELECT table_name, column_name, data_type FROM lake.information_schema.columns WHERE table_schema='gold' ORDER BY table_name, ordinal_position"):
        have.setdefault(t, []).append((c, k))
    for t, cols, part in tables(s, "gold"):
        if only and t not in only:
            continue
        if have.get(f"{t}_all") != cols or t not in have:
            for q in [*create("gold", t, cols, part), view(t)]:
                trino(q)
        trino(sync("gold", f"{t}_all"))
        if count_run:
            n[t] = trino(f"SELECT count(*) FROM lake.gold.{t}_all WHERE run_id='{count_run}'")[0][0]
    return n


if __name__ == "__main__":
    layer = sys.argv[1] if len(sys.argv) > 1 else "silver"
    s = session("trino_ddl")
    print("SQL " + schema(layer))
    if layer == "gold":
        h = Hdfs(s)
        h.fs.mkdirs(h.path(f"{GOLD}/_pointer"))
        print("SQL " + POINTER[0])
    for t, cols, part in tables(s, layer):
        q = create(layer, t, cols, part) + ([sync(layer, f"{t}_all" if layer == "gold" else t)] if part else []) + ([view(t)] if layer == "gold" else [])
        print("\n".join(f"SQL {x}" for x in q))
    s.stop()
