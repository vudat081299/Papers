"""Lệch lớn nhất từng cột double giữa hai bản Gold: gold_diff.py <run_id> <run_id> [bảng…]. Dòng ghép theo mọi cột không phải double."""
import json
import sys

sys.path.insert(0, "/app/jobs")
from pyspark.sql import functions as F

from common import GOLD, session

s = session("gold_diff")
a, b, *tabs = sys.argv[1:]
for t in tabs or ["bq2_match", "bq2_zone", "bq5_player_form"]:
    x, y = (s.read.parquet(f"{GOLD}/{t}/run_id={r}") for r in (a, b))
    num = [f.name for f in x.schema if f.dataType.simpleString() == "double"]
    key = [c for c in x.columns if c not in num]
    j = x.alias("x").join(y.alias("y"), F.expr(" and ".join(f"x.`{c}` <=> y.`{c}`" for c in key)), "full")
    r = j.agg(F.count("*").alias("n"), F.expr(f"count_if(x.`{key[0]}` is null or y.`{key[0]}` is null)").alias("lone"), F.expr("count_if(" + " or ".join(f"not (x.`{c}` <=> y.`{c}`)" for c in num) + ")").alias("differ"),
              F.max(F.greatest(*[F.coalesce(F.expr(f"abs(x.`{c}`-y.`{c}`)"), F.lit(0.0)) for c in [*num, num[0]]])).alias("m")).first()
    print("BENCH " + json.dumps({"table": t, "rows": r.n, "unmatched": r.lone, "rows_differ": r.differ, "max_abs_diff": r.m}), flush=True)
s.stop()
