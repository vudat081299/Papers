"""BQ5. Ai là đầu mối tấn công của đối thủ, nhận bóng ở đâu? Định nghĩa: docs/bq.md.

submit.sh gold_bq5.py --run-id <mã>
Ra: bq5_player_form (mọi người đủ điều kiện trước từng trận), bq5_player_zone (15 khu của họ), pre_match_answer (bq=BQ5: ba tên và khu lệch nhất),
    player_grid (lưới nhận bóng), player_grid_ref (lưới của người cùng vị trí ở đội khác), bq_evidence (bq=BQ5).
"""
from pyspark.sql import Window
from pyspark.sql import functions as F

from common import SILVER
from gold_lib import LANE, LANES, MIN_MATCHES, SHOT, Job, answer, before, events, evidence, names, team_matches

ZONES = [f"{b}, {l}" for b in ("x<60", "60-80", "x>=80") for l in LANES]
ZONE = f"concat(case when x<60 then 'x<60' when x<80 then '60-80' else 'x>=80' end, ', ', {LANE})"
CLOCK = "((period-1)*45+least(ts_ms/60000,45))"
POS = {"Goalkeeper": "GK", "Left Back": "LB", "Left Wing Back": "LB", "Right Back": "RB", "Right Wing Back": "RB", "Left Center Back": "LCB", "Right Center Back": "RCB", "Center Back": "CB",
       "Left Defensive Midfield": "LDM", "Right Defensive Midfield": "RDM", "Center Defensive Midfield": "CDM", "Center Midfield": "CDM", "Left Center Midfield": "LCM", "Right Center Midfield": "RCM",
       "Left Midfield": "LW", "Left Wing": "LW", "Right Midfield": "RW", "Right Wing": "RW", "Center Attacking Midfield": "AM", "Left Attacking Midfield": "AM", "Right Attacking Midfield": "AM",
       "Center Forward": "ST", "Left Center Forward": "LST", "Right Center Forward": "RST", "Secondary Striker": "ST"}
GROUP = "coalesce(element_at(map(" + ",".join(f"'{k}','{v}'" for k, v in POS.items()) + "), position), 'CDM')"
ACT = "type_name in ('Pass','Carry','Dribble','Shot')"
TOTALS = ["chains", "chain_xg", "late_chains", "passes", "goals", "shot_kp"]
MID, PLAYER = ["match_id", "team_id"], ["match_id", "team_id", "player_id"]

j = Job("gold_bq5")
s = j.s
e, tm = events(s), team_matches(s)
f = lambda x: F.sum(F.expr(f"case when {x} then 1 else 0 end"))

# 1. đợt tấn công có cú sút, và ai có mặt trong từng đợt
ch = (e.where(f"{SHOT} and team_id=possession_team_id and play_pattern not in ('From Corner','From Free Kick')").groupBy("match_id", "possession")
      .agg(F.first("team_id").alias("team_id"), F.max("ts_ms").alias("last_ms"), F.max_by("event_id", "event_index").alias("shot_event_id"), F.round(F.sum("xg"), 10).alias("shot_xg"), F.max(F.expr("outcome='Goal'")).alias("goal"))
      .withColumn("note", F.expr("case when goal then 'chuỗi thành bàn' else 'chuỗi có sút' end"))).cache()
print("số đợt tấn công có cú sút:", ch.count(), flush=True)
pe = e.where("player_id is not null")
# broadcast: 21.587 đợt, trong khi bên kia là mấy triệu sự kiện
acts = pe.where(ACT).join(F.broadcast(ch), ["match_id", "possession", "team_id"])
inv = acts.groupBy("match_id", "possession", "team_id", "player_id").agg(F.max(F.expr("last_ms-ts_ms between 0 and 15000")).alias("late"), F.first("shot_xg").alias("xg"), F.max("event_index").alias("event_index")).cache()
rec = (pe.where("type_name='Ball Receipt*' and outcome='Complete'").join(F.broadcast(ch), ["match_id", "possession", "team_id"])
       .join(inv.select("match_id", "possession", "team_id", "player_id", "late"), ["match_id", "possession", "team_id", "player_id"], "left").withColumn("late", F.expr("coalesce(late,false)"))
       .withColumns({"zone": F.expr(ZONE), "cell": F.expr("least(cast(floor(x/10) as int),11)*8+least(cast(floor(y/10) as int),7)")})).cache()

# 2. một dòng mỗi cầu thủ-trận: phút trên sân, các tổng, vị trí đá nhiều nhất
out = e.where("type_name='Substitution' or card in ('Red Card','Second Yellow')").groupBy("match_id", "player_id").agg(F.min(F.expr(CLOCK)).alias("t1"))
on = (s.read.parquet(f"{SILVER}/starters").join(F.broadcast(tm.select(*MID)), MID).selectExpr(*PLAYER, "cast(0 as double) t0", "true starter")
      .unionByName(e.where("type_name='Substitution'").groupBy("match_id", "team_id", F.col("replacement_id").alias("player_id")).agg(F.min(F.expr(CLOCK)).cast("double").alias("t0")).withColumn("starter", F.lit(False))))
# làm tròn ngay ở tổng: cộng số thực theo thứ tự dòng tới sau shuffle, hai lần chạy lệch nhau ở chữ số thứ 16 (phép F10); xG gốc có không quá 10 chữ số lẻ
a1 = inv.groupBy(*PLAYER).agg(F.count("*").alias("chains"), F.round(F.sum("xg"), 10).alias("chain_xg"), F.sum(F.expr("cast(late as int)")).alias("late_chains"))
a2 = pe.groupBy(*PLAYER).agg(f("type_name='Pass'").alias("passes"), f(f"{SHOT} and outcome='Goal'").alias("goals"), f(f"({SHOT}) or (type_name='Pass' and (shot_assist or goal_assist))").alias("shot_kp"))
g = (pe.groupBy(*PLAYER, F.expr(GROUP).alias("g")).agg(F.count("*").alias("k")).withColumn("i", F.row_number().over(Window.partitionBy(*PLAYER).orderBy(F.desc("k"), "g"))).where("i=1").drop("i", "k"))
tc = ch.groupBy(*MID).agg(F.count("*").alias("team_chains"))
pm = (on.join(out, ["match_id", "player_id"], "left").withColumn("mins", F.expr("greatest(coalesce(t1,90)-t0,0)")).join(a1, PLAYER, "left").join(a2, PLAYER, "left").join(g, PLAYER, "left").join(F.broadcast(tc), MID, "left")
      .fillna(0, [*TOTALS, "team_chains"]).fillna("?", ["g"]).select(*PLAYER, "starter", "mins", "g", "team_chains", *TOTALS)).cache()

# 3. trước mỗi trận, tổng của từng người trong đội. Lấy cả người không ra sân trận ấy, nên phải nhân đội-trận × người của đội (khoảng 80 nghìn dòng)
squad = tm.select("match_id", "match_date", "day", "competition_id", "team_id").join(F.broadcast(pm.select("team_id", "player_id").distinct()), "team_id")
b = squad.join(pm, PLAYER, "left").fillna(0, ["mins", "team_chains", *TOTALS])
w = before("team_id", "player_id")
P = lambda x: F.sum(F.expr(f"case when mins>0 then cast({x} as double) else 0 end")).over(w)
b = b.withColumns({"m": F.count(F.expr("case when mins>0 then 1 end")).over(w), "minutes": P("mins"), "tc": P("team_chains"), "last": F.max(F.expr("case when mins>0 then match_date end")).over(w), **{f"s_{v}": P(v) for v in TOTALS},
                   "cc": P("late_chains*late_chains"), "cm": P("late_chains*mins"), "mm": P("mins*mins"), "ct": P("late_chains*team_chains"), "tt": P("team_chains*team_chains")}).where(f"m>={MIN_MATCHES} and minutes>=450")
# vị trí đá nhiều nhất trước ngày đấu; bằng nhau thì theo bảng chữ cái
gc = (tm.select("match_id", "day", "team_id").join(F.broadcast(pm.where("mins>0").select("team_id", "player_id", "g").distinct()), "team_id")
      .join(pm.where("mins>0").select(*PLAYER, "g", F.lit(1).alias("k")), [*PLAYER, "g"], "left").withColumn("k", F.sum("k").over(before("team_id", "player_id", "g"))).where("k>0")
      .withColumn("i", F.row_number().over(Window.partitionBy(*PLAYER).orderBy(F.desc("k"), "g"))).where("i=1").selectExpr(*PLAYER, "g position"))
nick = names(s).join(F.broadcast(tm.select("match_id").distinct()), "match_id").groupBy("player_id").agg(F.max_by("player", "match_id").alias("player"))
form = (b.join(gc, PLAYER).where("position<>'GK'").join(F.broadcast(nick), "player_id", "left")
        .withColumns({"rate": F.expr("s_late_chains/minutes"), "share": F.expr("s_late_chains/nullif(tc,0)")})
        .withColumns({"cuoi_p90_ci": F.expr("1.96*90*sqrt(greatest(cc-2*rate*cm+rate*rate*mm,0)*m/(m-1))/minutes"), "share_ci": F.expr("1.96*sqrt(greatest(cc-2*share*ct+share*share*tt,0)*m/(m-1))/tc"), "started": F.expr("coalesce(starter,false)")}))
form = (form.withColumn("rank", F.when(F.col("started"), F.row_number().over(Window.partitionBy(*MID, "started").orderBy(F.desc("rate"), F.desc("minutes"), "player_id"))))
        .selectExpr(*PLAYER, "competition_id", "day", "match_date", "last max_input_date", "player", "position", "cast(m as int) matches", "minutes", *[f"s_{v}/minutes*90 {n}_p90" for v, n in zip(TOTALS, ("chuoi", "chuoi_xg", "cuoi", "passes", "goals", "shot_kp"))],
                    "cuoi_p90_ci", "cast(s_late_chains as int) attacks", "share share_of_team_attacks", "share_ci", "started", "rank", "case when starter is not null then late_chains end attacks_in_match")
        .join(F.broadcast(tc.withColumnRenamed("team_chains", "team_attacks_in_match")), MID, "left"))
j.write(form.drop("competition_id", "day").orderBy("match_date", "match_id", "team_id", "rank"), "bq5_player_form")
form = form.cache()


# 4. so với người CÙNG VỊ TRÍ ở đội khác, trước ngày đấu
def peers(asked, r, pos, cell):
    """asked: match_id, team_id, player_id. r: các lần nhận bóng (15 giây cuối). Trả về mỗi (người, ô) của vị trí họ đã đá: share_ref, và ngày mới nhất đã dùng.

    Join bằng theo (giải, vị trí) rồi lọc ngày nhỏ hơn và khác đội; gộp trước theo (ngày, đội, ô) để số cặp chỉ còn vài chục triệu.
    """
    r = r.select(*PLAYER, pos, cell)
    day = r.join(F.broadcast(tm.select(*MID, "day", "match_date", "competition_id")), MID).groupBy("competition_id", F.col(pos).alias("pos"), F.col("day").alias("d"), F.col("match_date").alias("dt"), F.col("team_id").alias("tid"), F.col(cell).alias("cell"))
    league = day.agg(F.count("*").alias("k"))
    own = r.join(F.broadcast(tm.select(*MID, F.col("day").alias("d"))), MID).groupBy("team_id", "player_id", F.col(pos).alias("pos"), "d").agg(F.count("*").alias("k"))
    a = asked.join(F.broadcast(tm.select(*MID, "day", "competition_id")), MID)
    wt = a.join(own, ["team_id", "player_id"]).where("d<day and pos is not null").groupBy(*PLAYER, "day", "competition_id", "pos").agg(F.sum("k").alias("w")).cache()
    q = F.broadcast(wt.select(*MID, "day", "competition_id", "pos").distinct())
    c = league.join(q, ["competition_id", "pos"]).where("d<day and tid<>team_id").groupBy(*MID, "pos", "cell").agg(F.sum("k").alias("k"), F.max("dt").alias("dt"))
    c = c.withColumn("t", F.sum("k").over(Window.partitionBy(*MID, "pos")))
    has = wt.join(c.select(*MID, "pos").distinct(), [*MID, "pos"]).withColumn("tw", F.sum("w").over(Window.partitionBy(*PLAYER)))
    return has.join(c, [*MID, "pos"]).groupBy(*PLAYER, "cell").agg(F.sum(F.expr("w/tw*k/t")).alias("share_ref"), F.max("dt").alias("ref_date"))


late = rec.where("late").join(pm.select(*PLAYER, F.col("g").alias("main")), PLAYER).cache()
zc = late.groupBy(*PLAYER, "zone").agg(F.count("*").alias("c")).withColumn("t", F.sum("c").over(Window.partitionBy(*PLAYER)))
ask = form.select(*PLAYER)
zk = s.createDataFrame(list(enumerate(ZONES)), "ord int, zone string")
one = zc.select(*PLAYER, "t").distinct()
z = (squad.join(F.broadcast(form.select("team_id", "player_id").distinct()), ["team_id", "player_id"]).crossJoin(F.broadcast(zk)).join(one, PLAYER, "left")
     .join(zc.select(*PLAYER, "zone", "c"), [*PLAYER, "zone"], "left").fillna(0, ["c", "t"]))
w = before("team_id", "player_id", "zone")
z = z.withColumns({"m": F.count(F.expr("case when t>0 then 1 end")).over(w), "sc": F.sum("c").over(w), "st": F.sum("t").over(w), "scc": F.sum(F.expr("c*c")).over(w), "sct": F.sum(F.expr("c*t")).over(w), "stt": F.sum(F.expr("t*t")).over(w),
                   "last": F.max(F.expr("case when t>0 then match_date end")).over(w)}).where(f"m>={MIN_MATCHES} and st>=20")
ref = peers(ask, late, "main", "zone").withColumnRenamed("cell", "zone")
z = (z.join(form.select(*PLAYER, "player", "started", "rank", F.expr("attacks_in_match is not null").alias("ra_san")), PLAYER).join(ref, [*PLAYER, "zone"], "left").fillna(0, ["share_ref"])
      .withColumn("share", F.expr("sc/st")).withColumn("excess", F.expr("share-share_ref")).withColumn("se", F.expr("sqrt(m/(m-1)*greatest(scc-2*share*sct+share*share*stt,0))/st"))
      .withColumn("z", F.expr("case when se>0 then excess/se else 0 end")).withColumn("i", F.row_number().over(Window.partitionBy(*PLAYER).orderBy(F.desc("excess"), "ord")))
      .withColumn("ref_date", F.max("ref_date").over(Window.partitionBy(*PLAYER)))
      .selectExpr(*PLAYER, "match_date", "greatest(last, ref_date) max_input_date", "player", "zone", "i zone_rank", "sc receipts", "share", "share_ref position_share", "excess", "se", "z", "i=1 and z>=2 answer", "started", "rank", "case when ra_san then cast(c as int) end in_match"))
j.write(z.orderBy("match_date", *PLAYER, "zone_rank"), "bq5_player_zone")

# 5. ba tên đá chính đứng đầu, kèm khu lệch nhất của từng người
top = form.where("rank<=3")
a = answer(top.selectExpr("match_id", "team_id opponent_id", "match_date", "max_input_date", "rank", "cast(player_id as string) part", "player_id", "player label", "share_of_team_attacks share", "share_ci/1.96 se", "attacks n", "true is_answer"))
zt = s.read.parquet(j.path("bq5_player_zone")).where("rank<=3 and zone_rank=1")
a = a.unionByName(answer(zt.selectExpr("match_id", "team_id opponent_id", "match_date", "max_input_date", "rank", "concat(player_id, ':', zone) part", "player_id", "player label", "share", "position_share league_share", "excess", "se", "z", "receipts n", "answer is_answer")))
j.write(a, "pre_match_answer", "BQ5")

# 6. bản đồ nhiệt: lưới 12 × 8 ô, mỗi ô 10 × 10 đơn vị
xy = {"gx": F.expr("cast(floor(cell/8) as int)"), "gy": F.expr("cast(cell%8 as int)")}
gr = late.groupBy(*PLAYER, "cell").agg(F.count("*").cast("int").alias("n")).withColumns(xy).join(F.broadcast(tm.select(*MID, F.col("match_date").alias("md"))), MID).join(F.broadcast(nick), "player_id", "left")
j.write(gr.selectExpr("team_id", "player_id", "md match_date", "match_id", "gx", "gy", "n", "player").orderBy("team_id", "player_id", "match_date"), "player_grid")
cr = peers(top.select(*PLAYER), late, "position", "cell").withColumns(xy).join(F.broadcast(tm.select(*MID, F.col("match_date").alias("md"))), MID)
j.write(cr.selectExpr("match_id", "team_id opponent_id", "md match_date", "max(ref_date) over (partition by match_id, team_id, player_id) max_input_date", "player_id", "gx", "gy", "share_ref share").orderBy("match_date", "match_id", "opponent_id", "player_id", "gx", "gy"), "player_grid_ref")

# 7. bằng chứng: lần chạm cuối của mỗi lần có mặt, và mỗi lần nhận bóng
c1 = acts.join(inv.selectExpr("match_id", "event_index", "late"), ["match_id", "event_index"]).withColumn("part", F.expr("concat(player_id, case when late then ':tham gia 15 giây cuối' else ':tham gia sớm hơn' end)"))
c2 = rec.withColumn("part", F.expr("concat(player_id, ':nhận bóng: ', zone)"))
cols = [*PLAYER, "part", "period", "event_index", "event_id", "type_name", "minute", "second", "x", "y", "end_x", "end_y", "note", "shot_event_id", "shot_xg", "late"]
j.write(evidence(s, c1.select(*cols).unionByName(c2.select(*cols))), "bq_evidence", "BQ5", files=2)
s.stop()
