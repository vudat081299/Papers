"""Silver: bảng events, 1 dòng = 1 sự kiện, trường lồng nhau trải phẳng, chia theo competition_id.

Việc đã làm với dữ liệu (mã lỗi ở docs/eda.md):
- lược đồ khai sẵn; dòng không đọc được, thiếu khoá, trận lạ, loại lạ, toạ độ lệch sân quá 1 đơn vị, trùng event_id: cách ly, có lý do
- Q01: Ball Receipt* lùi quá 10 giây thì lấy timestamp lớn nhất trước đó trong hiệp; giữ ts_ms_raw, gắn ts_fixed
- Q13: outcome null của Pass, Ball Receipt* thành 'Complete'
- Q07, Q08: toạ độ vượt vạch dưới 1 đơn vị thì kẹp về sân, gắn loc_clamped, end_clamped
Không giữ ở Silver: related_events, shot.freeze_frame, tactics.lineup. Cần thì đọc Bronze.
"""
import json

from pyspark.sql import Observation, Window
from pyspark.sql import functions as F

from common import BRONZE, N, QUAR, SILVER, Hdfs, Timer, metric, session, write_table

B = "boolean"
DDL = f"""match_id long, id string, index int, period int, timestamp string, minute int, second int, type {N}, possession int,
 possession_team {N}, play_pattern {N}, team {N}, player {N}, position {N}, location array<double>, duration double,
 under_pressure {B}, counterpress {B}, off_camera {B}, `out` {B},
 pass struct<recipient:{N},length:double,angle:double,height:{N},end_location:array<double>,type:{N},outcome:{N},body_part:{N},technique:{N},
   cross:{B},switch:{B},through_ball:{B},cut_back:{B},shot_assist:{B},goal_assist:{B},assisted_shot_id:string>,
 shot struct<statsbomb_xg:double,end_location:array<double>,key_pass_id:string,type:{N},outcome:{N},technique:{N},body_part:{N},first_time:{B},one_on_one:{B}>,
 carry struct<end_location:array<double>>, dribble struct<outcome:{N}>, duel struct<type:{N},outcome:{N}>, interception struct<outcome:{N}>,
 ball_receipt struct<outcome:{N}>, substitution struct<outcome:{N},replacement:{N}>, `50_50` struct<outcome:{N}>, clearance struct<body_part:{N}>,
 goalkeeper struct<end_location:array<double>,type:{N},outcome:{N},technique:{N},body_part:{N}>, foul_committed struct<type:{N},card:{N}>,
 bad_behaviour struct<card:{N}>, ball_recovery struct<recovery_failure:{B}>, tactics struct<formation:int>, _corrupt string"""
REASONS = ["corrupt_json", "missing_key", "unknown_match", "unknown_type", "outside_pitch", "duplicate"]
MATCHES_PER_FILE = 250


def first(path, *subs):
    return "coalesce(" + ",".join(f"{x}.{path}" for x in subs) + ")"


def tidy(d):
    """Trải phẳng, tên cột ổn định cho mọi loại sự kiện."""
    end = first("end_location", "pass", "carry", "shot", "goalkeeper")
    d = d.selectExpr(
        "match_id", "id event_id", "index event_index", "period",
        "cast(round((cast(substr(timestamp,1,2) as int)*3600+cast(substr(timestamp,4,2) as int)*60+cast(substr(timestamp,7) as double))*1000) as int) ts_ms_raw",
        "minute", "second", "type.id type_id", "type.name type_name", "possession", "possession_team.id possession_team_id", "play_pattern.name play_pattern",
        "team.id team_id", "team.name team_name", "player.id player_id", "player.name player_name", "position.name position",
        "get(location,0) x0", "get(location,1) y0", f"get({end},0) ex0", f"get({end},1) ey0", "get(shot.end_location,2) end_z",
        "duration", "under_pressure", "counterpress", "off_camera", "`out`",
        first("outcome.name", "pass", "shot", "dribble", "duel", "interception", "ball_receipt", "substitution", "goalkeeper", "`50_50`") + " outcome0",
        first("type.name", "pass", "shot", "duel", "goalkeeper", "foul_committed") + " subtype",
        first("body_part.name", "pass", "shot", "clearance", "goalkeeper") + " body_part", first("technique.name", "pass", "shot", "goalkeeper") + " technique",
        "pass.height.name pass_height", "pass.length pass_length", "pass.angle pass_angle", "pass.recipient.id recipient_id",
        "pass.cross is_cross", "pass.switch is_switch", "pass.through_ball is_through_ball", "pass.cut_back is_cut_back",
        "pass.shot_assist", "pass.goal_assist", "pass.assisted_shot_id", "shot.statsbomb_xg xg", "shot.key_pass_id", "shot.first_time", "shot.one_on_one",
        "substitution.replacement.id replacement_id", first("card.name", "foul_committed", "bad_behaviour") + " card", "ball_recovery.recovery_failure",
        "tactics.formation", "_corrupt")

    def clamp(c, hi):  # greatest, least bỏ qua null nên phải giữ null riêng
        return F.when(F.col(c).isNotNull(), F.greatest(F.lit(0.0), F.least(F.lit(float(hi)), F.col(c))))

    def out(a, b, e):
        return F.coalesce(F.expr(f"{a}<-{e} or {a}>120+{e} or {b}<-{e} or {b}>80+{e}"), F.lit(False))

    return (d.withColumns({"x": clamp("x0", 120), "y": clamp("y0", 80), "end_x": clamp("ex0", 120), "end_y": clamp("ey0", 80),
                           "loc_clamped": out("x0", "y0", 0), "end_clamped": out("ex0", "ey0", 0), "far_out": out("x0", "y0", 1) | out("ex0", "ey0", 1),
                           "outcome": F.expr("case when outcome0 is null and type_name in ('Pass','Ball Receipt*') then 'Complete' else outcome0 end")})
            .drop("x0", "y0", "ex0", "ey0", "outcome0"))


# 35 loại sự kiện của StatsBomb; loại khác là tín hiệu nguồn đã đổi lược đồ
TYPES = ["50/50", "Bad Behaviour", "Ball Receipt*", "Ball Recovery", "Block", "Camera On", "Camera off", "Carry", "Clearance", "Dispossessed", "Dribble",
         "Dribbled Past", "Duel", "Error", "Foul Committed", "Foul Won", "Goal Keeper", "Half End", "Half Start", "Injury Stoppage", "Interception",
         "Miscontrol", "Offside", "Own Goal Against", "Own Goal For", "Pass", "Player Off", "Player On", "Pressure", "Referee Ball-Drop", "Shield", "Shot",
         "Starting XI", "Substitution", "Tactical Shift"]


def main():
    s = session("silver_events")
    h, t = Hdfs(s), Timer()
    m = s.read.parquet(f"{SILVER}/matches").select("match_id", "competition_id", "season_id", "match_date", "home_id", "away_id", "big4")
    # giải lớn chia nhiều file: mỗi file khoảng 250 trận
    n = m.groupBy("competition_id").agg(F.ceil(F.count("*") / MATCHES_PER_FILE).cast("int").alias("nb"))
    m = m.join(n, "competition_id").withColumn("bucket", F.expr("pmod(match_id, nb)")).drop("nb")
    raw = s.read.schema(DDL).option("mode", "PERMISSIVE").option("columnNameOfCorruptRecord", "_corrupt").json(f"{BRONZE}/events")
    d = tidy(raw).join(F.broadcast(m), "match_id", "left").withColumn("opponent_id", F.expr("case when team_id=home_id then away_id when team_id=away_id then home_id end"))
    known = ",".join(f"'{x}'" for x in TYPES)
    d = d.withColumn("reason", F.expr(f"""case when _corrupt is not null then 'corrupt_json'
        when match_id is null or event_id is null or event_index is null or period is null or ts_ms_raw is null then 'missing_key'
        when competition_id is null then 'unknown_match'
        when type_name is null or type_name not in ({known}) then 'unknown_type'
        when far_out then 'outside_pitch' end"""))
    # một lần shuffle cho cả hai window và lúc ghi: mọi khoá phía sau đều chứa (competition_id, bucket)
    k = ["competition_id", "bucket", "match_id"]
    d = d.repartition(12, "competition_id", "bucket")
    d = d.withColumn("dup", F.row_number().over(Window.partitionBy(*k, "event_id").orderBy("event_index", "ts_ms_raw")))
    d = d.withColumn("reason", F.expr("coalesce(reason, case when dup>1 then 'duplicate' end)"))
    w = Window.partitionBy(*k, "period").orderBy("event_index").rowsBetween(Window.unboundedPreceding, -1)
    d = d.withColumn("prev_max", F.max(F.expr("case when reason is null then ts_ms_raw end")).over(w))
    d = (d.withColumn("ts_fixed", F.expr("coalesce(type_name='Ball Receipt*' and prev_max-ts_ms_raw>10000, false)"))
          .withColumn("ts_ms", F.expr("case when ts_fixed then prev_max else ts_ms_raw end")))
    obs = Observation("silver")
    tagged = d.observe(obs, F.count(F.lit(1)).alias("rows_in"), *[F.count(F.expr(f"case when reason='{r}' then 1 end")).alias(r) for r in REASONS],
                       F.count(F.expr("case when reason is null and ts_fixed then 1 end")).alias("ts_fixed"))
    head = ["match_id", "event_index", "event_id", "period", "ts_ms", "ts_ms_raw", "ts_fixed"]
    aux = {"_corrupt", "bucket", "reason", "dup", "prev_max", "far_out"}
    cols = head + [c for c in d.columns if c not in aux and c not in head]
    good = tagged.where("reason is null").select(cols).sortWithinPartitions("competition_id", "season_id", "match_id", "event_index")
    dst = write_table(s, good, "events", part="competition_id")
    got = obs.get
    rej = {r: got[r] for r in REASONS if got[r]}
    q = f"{QUAR}/silver_events"
    h.rm(q)
    if rej:  # chỉ tốn lượt đọc thứ hai khi thật sự có dòng bị loại
        d.where("reason is not null").select(*cols, "_corrupt", "reason").write.partitionBy("reason").parquet(q)
    sec = t.lap()
    rows = s.read.parquet(dst).count()
    files, size = h.size(dst)
    st = {"rows_in": got["rows_in"], "rows_out": rows, "rejected": sum(rej.values()), "rejects": rej, "ts_fixed": got["ts_fixed"]}
    h.write_text(f"{SILVER}/_stats/events.json", json.dumps(st))
    metric("silver_events", **{**st, "rejects": json.dumps(rej)}, seconds=sec, files_out=files, out_mb=round(size / 1e6, 1))
    assert st["rows_in"] == rows + st["rejected"], f"mất dòng không rõ lý do: {st}"
    s.stop()


if __name__ == "__main__":
    main()
