"""Silver: tracking (1 dòng = 1 cầu thủ trong 1 khung), tracking_frame (1 dòng = 1 khung, giữ cả khung rỗng), tracking_player (đội hình)."""
import json

from pyspark.sql import functions as F

from common import BRONZE, QUAR, SILVER, Hdfs, Timer, metric, session, write_table

DDL = """match_id long, frame int, timestamp string, period int, ball_data struct<x:double,y:double,z:double,is_detected:boolean>,
 possession struct<player_id:int,`group`:string>, player_data array<struct<x:double,y:double,player_id:int,is_detected:boolean>>, _corrupt string"""
T = "struct<id:int,name:string,short_name:string>"
MDDL = f"""id long, date_time string, home_team {T}, away_team {T}, home_team_score int, away_team_score int, pitch_length double, pitch_width double,
 players array<struct<id:int,short_name:string,team_id:int,number:int,start_time:string,end_time:string,player_role:struct<position_group:string,acronym:string>>>"""

s = session("silver_tracking")
h, t = Hdfs(s), Timer()
d = (s.read.schema(DDL).option("columnNameOfCorruptRecord", "_corrupt").json(f"{BRONZE}/tracking").withColumn("ts_ms", F.expr(
    "cast(round((cast(substr(timestamp,1,2) as int)*3600+cast(substr(timestamp,4,2) as int)*60+cast(substr(timestamp,7) as double))*1000) as int)")))
good = "_corrupt is null and match_id is not null and frame is not null"
ok = d.where(good)
fr = ok.selectExpr("match_id", "frame", "period", "ts_ms", "cast(ball_data.x as float) ball_x", "cast(ball_data.y as float) ball_y", "cast(ball_data.z as float) ball_z",
                   "ball_data.is_detected ball_detected", "possession.player_id poss_player_id", "possession.`group` poss_group", "greatest(coalesce(size(player_data),0),0) n_players")
write_table(s, fr.coalesce(4).sortWithinPartitions("match_id", "frame"), "tracking_frame")
# mỗi file Bronze là một trận: không cần shuffle, mỗi task ghi một thư mục
pl = (ok.where("period is not null").select("match_id", "frame", "period", "ts_ms", F.explode("player_data").alias("p"))
      .selectExpr("match_id", "frame", "period", "ts_ms", "p.player_id", "cast(p.x as float) x", "cast(p.y as float) y", "p.is_detected"))
dst = write_table(s, pl.sortWithinPartitions("match_id", "player_id", "frame"), "tracking", part="match_id")
info = (s.read.schema(MDDL).option("mode", "FAILFAST").json(f"{BRONZE}/tracking_meta")
        .selectExpr("id match_id", "cast(substr(date_time,1,10) as date) match_date", "home_team.id home_id", "away_team.id away_id",
                    "home_team.short_name home_name", "away_team.short_name away_name", "home_team_score home_score", "away_team_score away_score",
                    "pitch_length", "pitch_width", "explode(players) p")
        .selectExpr("* except(p)", "p.id player_id", "p.short_name player_name", "p.team_id", "p.number", "p.player_role.position_group", "p.player_role.acronym role",
                    "p.start_time", "p.end_time"))
write_table(s, info.coalesce(1).sortWithinPartitions("match_id", "team_id", "player_id"), "tracking_player")
sec = t.lap()
f = s.read.parquet(f"{SILVER}/tracking_frame")
g = f.agg(F.count("*").alias("n"), F.sum(F.expr("case when period is not null then n_players else 0 end")).alias("pos")).first()
from_bronze = s.read.text(f"{BRONZE}/tracking").count()  # đếm dòng thô, không qua bộ đọc JSON
rej = from_bronze - g.n
q = f"{QUAR}/silver_tracking"
h.rm(q)
if rej:
    d.where(f"not ({good})").select("match_id", "frame", "_corrupt").withColumn("reason", F.lit("corrupt_json")).coalesce(1).write.parquet(q)
rows = s.read.parquet(dst).count()
files, size = h.size(dst)
st = {"rows_in": from_bronze, "frames_out": g.n, "rejected": rej, "rows_out": rows}
h.write_text(f"{SILVER}/_stats/tracking.json", json.dumps(st))
metric("silver_tracking", seconds=sec, files_out=files, out_mb=round(size / 1e6, 1), rows_in=from_bronze, rows_out=rows, rejected=rej, frames_in=from_bronze)
assert rows == (g.pos or 0), (rows, g.pos)
s.stop()
