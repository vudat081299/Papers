"""BQ2. Ép khi bóng ở vùng nào thì lợi hơn rủi ro? Job gây shuffle lớn nhất của phần lô. Định nghĩa: docs/bq.md.

submit.sh gold_bq2.py --run-id <mã>
Ra: bq2_match (trận × đội ép × vùng × bị ép hay không), bq2_zone (luật chung, cú sút và xG), bq_evidence (bq=BQ2).
In kế hoạch thực thi giữa hai dòng PLAN để lưu vào results/pipeline/.
"""
from pyspark import StorageLevel
from pyspark.sql import functions as F

from common import SILVER
from gold_lib import LIVE, SHOT, Job, events, evidence, with_shot

j = Job("gold_bq2")
s = j.s
e = s.read.parquet(f"{SILVER}/events").where("period<=2")  # mọi trận: bốn giải để trả lời, trận khác để kiểm lại
p = (e.where(f"type_name='Pass' and team_id=possession_team_id and x<80 and {LIVE}")
     .selectExpr("match_id", "period", "cast(floor(ts_ms/5000) as int) slot", "event_index", "ts_ms", "team_id", "opponent_id us", "least(cast(floor(x/10) as int),7) zone", "big4"))
# Join theo khoảng thời gian trần thì Spark ghép mọi cặp trong cùng một hiệp rồi mới lọc.
# Đổi thành join bằng: mỗi Pressure nhân ra ô 5 giây của nó và ô kế tiếp, vì nó chỉ với tới đường chuyền ở hai ô ấy.
pr = (e.where("type_name='Pressure'").selectExpr("match_id", "period", "ts_ms p_ts", "team_id p_team", "explode(array(cast(floor(ts_ms/5000) as int), cast(floor(ts_ms/5000) as int)+1)) slot"))
key = ["match_id", "period", "slot"]
# SHUFFLE LỚN: hai bên cùng vài triệu dòng, không bên nào đủ nhỏ để broadcast. Cả hai băm theo (trận, hiệp, ô).
q = p.join(pr, key, "left").withColumn("hit", F.expr("p_team<>team_id and p_ts between ts_ms-5000 and ts_ms"))
one = [*key, "event_index", "ts_ms", "team_id", "us", "zone", "big4"]
# gom về một dòng mỗi đường chuyền: khoá gom chứa khoá join nên dùng lại cách chia sẵn, không shuffle thêm
q = q.groupBy(*one).agg(F.max(F.expr("cast(coalesce(hit,false) as int)")).alias("pressed"))
# cú sút: khoảng 100 nghìn dòng ở mọi trận, broadcast được; ô 30 giây, nhân ra ô của nó và ô ngay trước
sh = (e.where(SHOT).selectExpr("match_id", "period", "ts_ms s_ts", "team_id s_team", "xg s_xg", "explode(array(cast(floor(ts_ms/30000) as int), cast(floor(ts_ms/30000) as int)-1)) slot30"))
q = (q.withColumn("slot30", F.expr("cast(floor(ts_ms/30000) as int)")).join(F.broadcast(sh), ["match_id", "period", "slot30"], "left")
     .withColumn("hit", F.expr("coalesce(s_ts between ts_ms+1 and ts_ms+30000, false)")))
side = lambda op, v: F.expr(f"case when hit and s_team{op}team_id then {v} else 0 end")
q = q.groupBy(*one, "pressed").agg(F.max(side("<>", "1")).alias("shot_us"), F.max(side("=", "1")).alias("shot_opp"), F.sum(side("<>", "s_xg")).alias("xg_us"), F.sum(side("=", "s_xg")).alias("xg_opp"))
q = q.persist(StorageLevel.MEMORY_AND_DISK)  # dùng hai lần: bảng theo vùng và bằng chứng

m = (q.groupBy("big4", "match_id", "us", F.col("team_id").alias("opponent_id"), "zone", "pressed")
     .agg(F.count("*").alias("n"), *[F.sum(c).cast(t).alias(c) for c, t in (("shot_us", "bigint"), ("shot_opp", "bigint"), ("xg_us", "double"), ("xg_opp", "double"))]))
md = s.read.parquet(f"{SILVER}/matches").select("match_id", "match_date", "competition_id")
j.write(m.join(F.broadcast(md), "match_id"), "bq2_match", digits=10)
print("PLAN BEGIN")
q.explain("formatted")
print("PLAN END", flush=True)

# Lợi ròng và khoảng 95% gom theo trận, trên 100 đường chuyền. Dải: 10 = x 0–30, 11 = 30–70, 12 = 0–20 (18 m đầu)
b = s.read.parquet(j.path("bq2_match"))
b = b.withColumn("zone", F.explode(F.expr("filter(array(zone, case when zone<=2 then 10 when zone<=6 then 11 end, case when zone<=1 then 12 end), v -> v is not null)")))
cond = lambda c, k: F.sum(F.expr(f"case when pressed={k} then {c} else 0 end"))
g = b.groupBy(F.expr("case when big4 then 'bon_giai' else 'giai_khac' end").alias("scope"), "zone", "match_id").agg(*[cond(c, k).alias(f"{c}{k}") for c in ("n", "shot_us", "shot_opp", "xg_us", "xg_opp") for k in (0, 1)])
cols = [f"{c}{k}" for c in ("n", "shot_us", "shot_opp", "xg_us", "xg_opp") for k in (0, 1)]
tot = g.groupBy("scope", "zone").agg(*[F.sum(c).alias(f"T{c}") for c in cols])  # 22 dòng
g = g.join(F.broadcast(tot), ["scope", "zone"])


def dev(u, k):  # u[m,g] ở docs/bq.md
    return f"100*(({u}_us{k}-{u}_opp{k})-(T{u}_us{k}-T{u}_opp{k})/Tn{k}*n{k})/Tn{k}"


z = g.groupBy("scope", "zone", *[f"T{c}" for c in cols]).agg(F.expr(f"1.96*sqrt(sum(pow({dev('shot', 1)}-({dev('shot', 0)}),2)))").alias("c1"), F.expr(f"1.96*sqrt(sum(pow({dev('xg', 1)}-({dev('xg', 0)}),2)))").alias("c2"))
gap = lambda c: f"100*(T{c}1/Tn1-T{c}0/Tn0)"
z = (z.withColumns({"benefit": F.expr(gap("shot_us")), "risk": F.expr(gap("shot_opp")), "benefit_xg": F.expr(gap("xg_us")), "risk_xg": F.expr(gap("xg_opp"))})
      .selectExpr("scope", "zone", "case zone when 10 then 'x 0–30, 0–26 m' when 11 then 'x 30–70, 26–61 m' when 12 then 'x 0–20, 0–18 m' else concat('x ',zone*10,'–',zone*10+10) end label",
                  "Tn1 n_pressed", "Tn0 n_not", "benefit", "risk", "benefit-risk net", "benefit-risk-c1 ci_lo", "benefit-risk+c1 ci_hi",
                  "benefit_xg", "risk_xg", "benefit_xg-risk_xg net_xg", "benefit_xg-risk_xg-c2 xg_ci_lo", "benefit_xg-risk_xg+c2 xg_ci_hi"))
j.write(z.orderBy("scope", "zone"), "bq2_zone", digits=10)

# bằng chứng: đường chuyền bị ép ở x < 30 của bốn giải. broadcast 45 nghìn khoá để lấy lại đủ cột từ Silver
hit = q.where("big4 and pressed=1 and zone<=2").select("match_id", "event_index")
k = (events(s, "period<=2 and type_name='Pass' and x<30").join(F.broadcast(hit), ["match_id", "event_index"]).withColumn("part", F.expr("concat('bị ép, vùng ', cast(floor(x/10)*10 as int), '-', cast(floor(x/10)*10+10 as int))"))
     .select("match_id", "team_id", "part", "period", "ts_ms", "event_index", "event_id", "type_name", "minute", "second", "player_id", "x", "y", "end_x", "end_y"))
j.write(evidence(s, with_shot(s, k, False, 30000, "bên ép có sút trong 30 giây", "bên ép không có sút")), "bq_evidence", "BQ2")
s.stop()
