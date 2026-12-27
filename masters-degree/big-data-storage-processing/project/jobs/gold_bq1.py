"""BQ1. Đối thủ vào vòng cấm từ làn nào nhiều hơn mức chung của giải? Định nghĩa: docs/bq.md.

submit.sh gold_bq1.py --run-id <mã>      ra: pre_match_answer, bq_evidence (bq=BQ1)
"""
from pyspark.sql import functions as F

from gold_lib import LANE, LANES, LIVE, Job, events, evidence, lean, with_shot

IN_BOX = "{a}x>=102 and {a}y between 18 and 62"

j = Job("gold_bq1")
e = (events(j.s).where(f"team_id=possession_team_id and ((type_name='Pass' and outcome='Complete' and {LIVE}) or type_name='Carry')")
     .where(IN_BOX.format(a="end_")).where(f"not ({IN_BOX.format(a='')})").withColumn("part", F.expr(LANE)))
# 5,3 triệu sự kiện còn 35.895 dòng ngay ở bước quét, nên groupBy chỉ shuffle phần đã gộp
n = e.groupBy("match_id", "team_id", "part").agg(F.count("*").alias("c"))
j.write(lean(j.s, n, LANES), "pre_match_answer", "BQ1")
k = e.select("match_id", "team_id", "part", "period", "ts_ms", "event_index", "event_id", "type_name", "minute", "second", "player_id", "x", "y", "end_x", "end_y")
j.write(evidence(j.s, with_shot(j.s, k, True, 15000, "có sút trong 15 giây", "không có sút")), "bq_evidence", "BQ1")
j.s.stop()
