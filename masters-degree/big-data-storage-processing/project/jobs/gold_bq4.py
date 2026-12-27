"""BQ4. Đối thủ đưa phạt góc vào đâu nhiều hơn mức chung? Định nghĩa: docs/bq.md.

submit.sh gold_bq4.py --run-id <mã>      ra: pre_match_answer, bq_evidence (bq=BQ4)
"""
from pyspark.sql import functions as F

from gold_lib import CORNERS, Job, events, evidence, lean, with_shot

j = Job("gold_bq4")
# lật để mọi quả đều đá từ phía y = 0
e = events(j.s).where("type_name='Pass' and subtype='Corner'").withColumn("ny", F.expr("case when y>40 then 80-end_y else end_y end"))
e = e.withColumn("part", F.expr("case when ny<18 then 'ngắn' when end_x<102 then 'ngoài vòng cấm' when ny<36 then 'cột gần' when ny<=44 then 'trước khung thành' else 'cột xa' end"))
n = e.groupBy("match_id", "team_id", "part").agg(F.count("*").alias("c"))
j.write(lean(j.s, n, CORNERS, min_total=20), "pre_match_answer", "BQ4")
k = e.select("match_id", "team_id", "part", "period", "ts_ms", "event_index", "event_id", "type_name", "minute", "second", "player_id", "x", "y", "end_x", "end_y")
j.write(evidence(j.s, with_shot(j.s, k, True, 15000, "có sút trong 15 giây", "không có sút")), "bq_evidence", "BQ4")
j.s.stop()
