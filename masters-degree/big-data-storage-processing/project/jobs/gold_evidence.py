"""Từ câu trả lời ra trận: gom bq_evidence thành một dòng mỗi (BQ, đội, ô, trận). Chạy sau năm job BQ.

submit.sh gold_evidence.py --run-id <mã>      ra: evidence_match. BQ3 không có: câu ấy tìm theo trận và phút, không theo ô.
"""
from pyspark.sql import functions as F

from gold_lib import Job

j = Job("gold_evidence")
e = j.s.read.parquet(j.path("bq_evidence")).where("bq<>'BQ3' and coalesce(late, true)")  # BQ5 chỉ lấy người có mặt trong 15 giây cuối
key = ["bq", "team_id", "part", "match_date", "match_id", "opponent"]
# nhiều dòng dẫn tới cùng một cú sút: bỏ trùng theo cú sút rồi mới cộng xG. Khoá đầu chứa khoá sau nên shuffle một lần
one = e.groupBy(*key, "shot_event_id").agg(F.count("*").alias("k"), F.first("shot_xg").alias("xg"))
g = one.groupBy(*key).agg(F.sum("k").cast("int").alias("n"), F.sum(F.expr("case when shot_event_id is not null then k else 0 end")).cast("int").alias("shots"), F.coalesce(F.sum("xg"), F.lit(0.0)).alias("shot_xg"))
j.write(g.orderBy("bq", "team_id", "part", "match_date"), "evidence_match")
j.s.stop()
