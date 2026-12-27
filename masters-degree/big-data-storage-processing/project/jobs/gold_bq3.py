"""BQ3, phần lô: mức thường cho luồng, và BQ3 theo phút của mọi trận đã đá. Định nghĩa: docs/bq.md.

submit.sh gold_bq3.py --run-id <mã> [--as-of 2016-02-06]
Ra: bq3_normal, bq3_minute_batch, bq_evidence (bq=BQ3).
--as-of D: bq3_minute_batch chỉ có trận đá TRƯỚC ngày D, để trận sắp phát lại thuộc về lớp luồng.
Trận nào có trong bronze/stream_events và đã đá xong thì lấy từ đó (source = stream_archive), không thì lấy từ Silver (history).
"""
from pyspark.sql import Window
from pyspark.sql import functions as F

from common import SILVER
from gold_lib import MIN_MATCHES, Job, archive, before, events, evidence, team_matches

j = Job("gold_bq3", ("--as-of", {"default": "9999-12-31"}))
s = j.s
tm = team_matches(s)
big = s.read.parquet(f"{SILVER}/matches").where("big4").select("match_id", "match_date", "home_id", "away_id")
F3 = "type_name='Pass' and x>=80 and minute<45 and period<=2"
# phút trong hiệp, suy từ ts_ms; đếm mọi Pass, kể cả hỏng và bóng chết
hist = events(s).withColumn("minute", F.expr("cast(floor(ts_ms/60000) as int)")).where(F3).groupBy("match_id", "team_id", "period", "minute").agg(F.count("*").alias("f3")).cache()

# 1. mức thường: độ lấn sân trung bình mỗi phút của từng đội ở các trận trước, nhìn từ đội ấy (dương = bị lấn)
tot = hist.groupBy("match_id", "team_id").agg(F.sum("f3").alias("f3"))
r = tm.join(tot, ["match_id", "team_id"], "left").join(tot.selectExpr("match_id", "team_id opponent_id", "f3 opp_f3"), ["match_id", "opponent_id"], "left").fillna(0, ["f3", "opp_f3"])
w = before("team_id")
r = (r.withColumn("rate", F.expr("(opp_f3-f3)/90")).withColumns({"m": F.count("*").over(w), "prior": F.avg("rate").over(w), "last": F.max("match_date").over(w)})
      .where(f"m>={MIN_MATCHES}").select("match_id", "team_id", "m", "prior", "last"))
side = lambda x: r.selectExpr("match_id", f"team_id {x}_id", f"m {x}_matches", f"prior {x}_prior_rate", f"last {x}_last")
normal = (big.join(side("home"), ["match_id", "home_id"]).join(side("away"), ["match_id", "away_id"])  # hai đội đều đủ 5 trận mới có mức thường
          .withColumn("e_home", F.expr("(home_prior_rate-away_prior_rate)/2")).withColumn("max_input_date", F.expr("greatest(home_last, away_last)")))
cols = ["match_id", "match_date", "max_input_date", "home_id", "away_id", "home_matches", "away_matches", "home_prior_rate", "away_prior_rate", "e_home"]
j.write(normal.select(*cols).orderBy("match_date", "match_id"), "bq3_normal")

# 2. BQ3 theo phút
arc, from_stream = archive(s), []
if arc is not None:
    arc = arc.cache()  # đọc hai lần: tìm trận đã xong, rồi đếm
    from_stream = [x.match_id for x in arc.where("type_name='Half End' and period=2").select("match_id").distinct().collect()]  # chưa hết trận thì chưa thuộc lớp lô
src = hist.where(~F.col("match_id").isin(from_stream)).withColumn("source", F.lit("history"))
if from_stream:
    src = src.unionByName(arc.where(F.col("match_id").isin(from_stream)).where(F3).groupBy("match_id", "team_id", "period", "minute").agg(F.count("*").alias("f3")).withColumn("source", F.lit("stream_archive")))
n = normal.where(F.col("match_date") < F.lit(j.a.as_of)).select("match_id", "home_id", "away_id", "e_home")
# khung đủ 90 phút: phút không có đường chuyền nào vẫn cần một dòng
g = n.crossJoin(F.broadcast(s.range(1, 3).selectExpr("cast(id as int) period"))).crossJoin(F.broadcast(s.range(45).selectExpr("cast(id as int) minute")))
d = src.join(F.broadcast(n), "match_id").groupBy("match_id", "period", "minute").agg(F.sum(F.expr("case when team_id=away_id then f3 else -f3 end")).alias("d"))
g = g.join(d, ["match_id", "period", "minute"], "left").fillna(0, ["d"])
last = lambda k: F.sum("d").over(Window.partitionBy("match_id", "period").orderBy("minute").rowsBetween(1 - k, 0))
g = (g.withColumns({"d5": last(5).cast("int"), "d15": last(15).cast("int")}).where("minute>=4")
      .withColumn("r5", F.expr("d5-5*e_home")).withColumn("r15", F.expr("case when minute>=14 then d15-15*e_home end")).withColumn("d15", F.expr("case when minute>=14 then d15 end"))
      .withColumn("signal", F.expr("case when abs(r5)>=10 and r15*sign(r5)>=20 then 'do' when abs(r5)>=10 then 'vang' else '' end"))
      .withColumn("signal_side", F.expr("case when signal='' then '' when r5>0 then 'home' else 'away' end"))
      .withColumn("source", F.when(F.col("match_id").isin(from_stream), "stream_archive").otherwise("history")))
j.write(g.select("match_id", "period", "minute", "home_id", "away_id", "d5", "d15", "e_home", "r5", "r15", "signal", "signal_side", "source").orderBy("match_id", "period", "minute"), "bq3_minute_batch")
print(f"as_of {j.a.as_of}; trận lấy từ stream_events: {from_stream}", flush=True)

# 3. bằng chứng: mọi đường chuyền ở 35 m cuối của cả hai đội
k = events(s).where("type_name='Pass' and x>=80 and ts_ms<2700000").withColumns({
    "part": F.expr("concat('phút ', cast(floor(ts_ms/60000) as int)+1+45*(period-1))"), "note": F.expr("case when outcome='Complete' then 'chuyền tới' else 'chuyền hỏng' end")})
j.write(evidence(s, k), "bq_evidence", "BQ3", files=2)
s.stop()
