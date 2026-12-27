"""Chép bản Gold đang công bố sang mã khác rồi cố ý làm hỏng: một câu trả lời dùng chính trận của ngày đấu (D10), mất một dòng bằng chứng BQ4 (D11)."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from pyspark.sql import functions as F

from common import GOLD, Hdfs, session
from publish import current_run, gold_path, write_gold

bad = sys.argv[1]
s = session("bad_gold")
h, cur = Hdfs(s), current_run(s)
for t in h.ls(GOLD):
    src = gold_path(t, cur)
    if not t.startswith("_") and h.exists(src) and t != "dq_result":
        h.jvm.org.apache.hadoop.fs.FileUtil.copy(h.fs, h.path(src), h.fs, h.path(gold_path(t, bad)), False, h.conf)
a = s.read.parquet(f"{gold_path('pre_match_answer', cur)}/bq=BQ1")
first = a.orderBy("match_id", "opponent_id", "rank").limit(1).withColumn("x", F.lit(1)).select("match_id", "opponent_id", "rank", "x")
a = a.join(F.broadcast(first), ["match_id", "opponent_id", "rank"], "left").withColumn("max_input_date", F.expr("case when x=1 then match_date else max_input_date end")).drop("x")
write_gold(s, a.select(s.read.parquet(f"{gold_path('pre_match_answer', cur)}/bq=BQ1").columns), "pre_match_answer", bad, "BQ1")
e = s.read.parquet(f"{gold_path('bq_evidence', cur)}/bq=BQ4")
write_gold(s, e.join(e.select("event_id").limit(1), "event_id", "left_anti").select(e.columns), "bq_evidence", bad, "BQ4")
print("đã dựng bản hỏng", bad, "từ", cur, flush=True)
s.stop()
