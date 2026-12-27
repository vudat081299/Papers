"""Silver: matches (1 dòng = 1 trận), players (1 dòng = 1 cầu thủ có tên trong đội hình), starters (1 dòng = 1 cầu thủ đá chính).

Đá chính lấy từ sự kiện Starting XI, không lấy từ lineups: lineups thiếu dấu đá chính ở 66 cầu thủ-trận.
"""
import json

from pyspark.sql import functions as F

from common import BRONZE, N, SILVER, Hdfs, Timer, metric, session, write_table

M_DDL = f"""match_id long, match_date date, kick_off string,
 competition struct<competition_id:int,country_name:string,competition_name:string>, season struct<season_id:int,season_name:string>,
 home_team struct<home_team_id:int,home_team_name:string,home_team_gender:string>, away_team struct<away_team_id:int,away_team_name:string>,
 home_score int, away_score int, match_status string, match_status_360 string, match_week int, competition_stage {N},
 metadata struct<data_version:string,shot_fidelity_version:string,xy_fidelity_version:string>, stadium {N}, referee {N}"""
L_DDL = f"""match_id long, team_id int, team_name string, lineup array<struct<player_id:int,player_name:string,player_nickname:string,jersey_number:int,country:{N},
 positions:array<struct<position_id:int,position:string,`from`:string,`to`:string,from_period:int,to_period:int,start_reason:string,end_reason:string>>>>"""

s = session("silver_ref")
h, t = Hdfs(s), Timer()

m = s.read.schema(M_DDL).option("mode", "FAILFAST").json(f"{BRONZE}/matches")
if h.exists(f"{BRONZE}/_scope.json"):  # bản nhỏ: chỉ giữ các trận đã tải
    m = m.where(F.col("match_id").isin(json.loads(h.read_text(f"{BRONZE}/_scope.json"))))
m = m.selectExpr(
    "match_id", "match_date", "kick_off", "competition.competition_id", "competition.competition_name", "competition.country_name",
    "season.season_id", "season.season_name", "home_team.home_team_id home_id", "home_team.home_team_name home_name",
    "away_team.away_team_id away_id", "away_team.away_team_name away_name", "home_team.home_team_gender gender", "home_score", "away_score",
    "match_week", "competition_stage.name stage", "referee.id referee_id", "stadium.id stadium_id", "stadium.name stadium", "match_status", "match_status_360",
    "metadata.data_version", "metadata.shot_fidelity_version shot_fidelity", "metadata.xy_fidelity_version xy_fidelity",
    "(season.season_id=27 and competition.competition_id in (2,7,11,12)) big4").dropDuplicates(["match_id"])
write_table(s, m.coalesce(1).sortWithinPartitions("competition_id", "season_id", "match_date", "match_id"), "matches")
n = s.read.parquet(f"{SILVER}/matches").count()
metric("silver_matches", seconds=t.lap(), rows_out=n, out_mb=round(h.size(f"{SILVER}/matches")[1] / 1e6, 2))

p = (s.read.schema(L_DDL).option("mode", "FAILFAST").json(f"{BRONZE}/lineups")
     .select("match_id", "team_id", "team_name", F.explode("lineup").alias("p"))
     .selectExpr("match_id", "team_id", "team_name", "p.player_id", "p.player_name", "p.player_nickname nickname", "p.jersey_number", "p.country.name country",
                 "greatest(coalesce(size(p.positions),0),0) n_positions", "get(p.positions,0).position first_position", "p.positions"))
write_table(s, p.repartitionByRange(2, "match_id").sortWithinPartitions("match_id", "team_id", "player_id"), "players")
z = s.read.parquet(f"{SILVER}/players")
metric("silver_players", seconds=t.lap(), rows_out=z.count(), out_mb=round(h.size(f"{SILVER}/players")[1] / 1e6, 2))

X_DDL = f"match_id long, type {N}, team {N}, tactics struct<formation:int,lineup:array<struct<player:{N},position:{N},jersey_number:int>>>"
x = (s.read.text(f"{BRONZE}/events").where("value like '%\"Starting XI\"%'").select(F.from_json("value", X_DDL).alias("j")).select("j.*").where("type.name='Starting XI'")
     .selectExpr("match_id", "team.id team_id", "tactics.formation", "explode(tactics.lineup) p")
     .selectExpr("match_id", "team_id", "formation", "p.player.id player_id", "p.position.name position").dropDuplicates(["match_id", "team_id", "player_id"]))
write_table(s, x.coalesce(1).sortWithinPartitions("match_id", "team_id", "player_id"), "starters")
metric("silver_starters", seconds=t.lap(), rows_out=s.read.parquet(f"{SILVER}/starters").count(), out_mb=round(h.size(f"{SILVER}/starters")[1] / 1e6, 2))
s.stop()
