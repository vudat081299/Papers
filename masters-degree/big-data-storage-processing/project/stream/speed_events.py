"""Lớp luồng cho events: BQ3 theo phút, bằng chứng, tổng đối chiếu với lô, tin hỏng.

Mức thường đọc một lần lúc khởi động từ gold/bq3_normal của bản --baseline-run-id (submit_stream.sh điền bản con trỏ đang chỉ).
Suốt trận không đổi thước đo, kể cả khi lô công bố bản mới. --baseline: dùng CSV hoặc Parquet khác có match_id, home_id, away_id, e_home.
"""
import argparse

from pyspark.sql import SparkSession
from pyspark.sql import functions as F

import progress
from sink import each_batch

KAFKA = "kafka1:9092,kafka2:9092,kafka3:9092"
N = "struct<id:int,name:string>"
SCHEMA = f"""replay_id string, match_id long, event_time timestamp, e struct<id:string,index:int,period:int,type:{N},team:{N},player:{N},location:array<double>,
 pass:struct<end_location:array<double>>,shot:struct<statsbomb_xg:double,outcome:{N}>>"""


def clock(col):
    """Phút trong hiệp, suy từ giờ giả lập: bóng lăn 15:00 UTC, hiệp 2 bắt đầu sau 65 phút."""
    return f"((unix_timestamp({col})-unix_timestamp(date_trunc('day',{col}))-54000-case when period=1 then 0 else 3900 end)/60)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--baseline")
    ap.add_argument("--baseline-run-id", required=True)
    ap.add_argument("--checkpoint", required=True)
    ap.add_argument("--seconds", type=int, help="tự dừng sau số giây này; bỏ trống thì chạy mãi")
    a = ap.parse_args()
    s = SparkSession.builder.appName("speed-events").config("spark.sql.session.timeZone", "UTC").getOrCreate()
    s.sparkContext.setLogLevel("ERROR")
    src = a.baseline or f"/data/gold/bq3_normal/run_id={a.baseline_run_id}"
    base = s.read.csv(src, header=True, inferSchema=True) if src.endswith(".csv") else s.read.parquet(src)
    base = base.selectExpr("cast(match_id as long) match_id", "cast(home_id as int) home_id", "cast(away_id as int) away_id", "cast(e_home as double) e_home").cache()  # 1.317 dòng: giữ trong RAM, khỏi đọc lại HDFS mỗi micro-batch
    print("mức thường:", src, base.count(), "trận", flush=True)

    # không đặt maxOffsetsPerTrigger: partition tiến lệch nhau sẽ kéo watermark đi trước và làm mất tin
    raw = s.readStream.format("kafka").option("kafka.bootstrap.servers", KAFKA).option("subscribe", "match.events").option("startingOffsets", "earliest").load()
    j = raw.select(F.col("value").cast("string").alias("raw"), "partition", "offset").withColumn("j", F.from_json("raw", SCHEMA))
    ok = F.coalesce(F.expr("j.e.id is not null and j.event_time is not null and j.match_id is not null"), F.lit(False))
    bad = j.where(~ok).select(F.lit("bad_json").alias("key"), F.to_json(F.struct("raw", "partition", "offset", F.lit("không đọc được hoặc thiếu id, event_time").alias("reason"))).alias("value"))
    g = (j.where(ok).selectExpr("j.replay_id", "j.match_id", "j.event_time", "j.e.id event_id", "j.e.index event_index", "j.e.period period", "j.e.type.name type_name", "j.e.team.id team_id",
                                "j.e.player.name player", "get(j.e.location,0) x", "get(j.e.location,1) y", "get(j.e.pass.end_location,0) end_x", "get(j.e.pass.end_location,1) end_y",
                                "j.e.shot.statsbomb_xg xg", "j.e.shot.outcome.name shot_outcome")
         .withWatermark("event_time", "2 minutes").dropDuplicatesWithinWatermark(["replay_id", "event_id"]))

    # BQ3: một cửa sổ 15 phút trượt 1 phút, số 5 phút cộng ngay trong cửa sổ ấy. Không lọc trước khi gom: phút trống vẫn cần một dòng.
    w = (g.where("period in (1,2)").join(F.broadcast(base), "match_id")
         .withColumn("f3", F.expr("case when type_name='Pass' and x>=80 then case when team_id=away_id then 1 else -1 end else 0 end"))
         .withColumn("w", F.window("event_time", "15 minutes", "1 minute")).withColumn("in5", F.expr("case when event_time >= w.end - interval 5 minutes then f3 else 0 end"))
         .groupBy("replay_id", "match_id", "period", "home_id", "away_id", "e_home", "w").agg(F.sum("f3").cast("int").alias("d15"), F.sum("in5").cast("int").alias("d5"))
         .withColumn("window_end", F.col("w.end")).withColumn("minute", F.expr(f"cast({clock('window_end')}-1 as int)")).where("minute between 4 and 44")
         .withColumn("r5", F.expr("d5-5*e_home")).withColumn("r15", F.expr("case when minute>=14 then d15-15*e_home end")).withColumn("d15", F.expr("case when minute>=14 then d15 end"))
         .withColumn("signal", F.expr("case when abs(r5)>=10 and r15*sign(r5)>=20 then 'do' when abs(r5)>=10 then 'vang' else '' end"))
         .withColumn("signal_side", F.expr("case when signal='' then '' when r5>0 then 'home' else 'away' end")).withColumn("baseline_run_id", F.lit(a.baseline_run_id)))
    ev = g.where("type_name='Pass' and x>=80 and period in (1,2)").withColumn("minute", F.expr(f"cast({clock('event_time')} as int)"))
    goal = "period<5 and ((type_name='Shot' and shot_outcome='Goal') or type_name='Own Goal For')"
    # phút của từng bàn đếm như dashboard/goals.csv: phút thứ n là [n-1, n), bàn ở phút bù giờ dồn vào 45 và 90
    at = F.expr(f"case when period in (1,2) and {goal} then cast(least(floor({clock('event_time')})+1, 45) + case when period=2 then 45 else 0 end as int) end")
    tot = g.groupBy("replay_id", "match_id", "team_id").agg(
        F.count("*").alias("events"), F.expr("count_if(type_name='Pass')").alias("passes"), F.expr("count_if(type_name='Shot')").alias("shots"),
        F.expr(f"count_if({goal})").alias("goals"), F.sort_array(F.collect_list(at)).alias("goal_minutes"),
        F.coalesce(F.sum("xg"), F.lit(0.0)).alias("xg"), F.max("event_time").alias("last_event_time"))

    def start(df, name, mode, cols=None):
        q = df.writeStream.outputMode(mode).queryName(name).option("checkpointLocation", f"{a.checkpoint}/{name}").trigger(processingTime="10 seconds")
        return (q.foreachBatch(each_batch(name, cols)) if cols else q.format("kafka").option("kafka.bootstrap.servers", KAFKA).option("topic", "match.dlq")).start()

    progress.watch([
        start(w, "bq3_minute", "update", ["replay_id", "match_id", "period", "minute", "home_id", "away_id", "d5", "d15", "e_home", "r5", "r15", "signal", "signal_side", "baseline_run_id", "window_end"]),
        start(ev, "live_evidence", "append", ["replay_id", "match_id", "period", "minute", "event_index", "event_id", "team_id", "player", "x", "y", "end_x", "end_y"]),
        start(tot, "match_totals", "update", ["replay_id", "match_id", "team_id", "events", "passes", "shots", "goals", "goal_minutes", "xg", "last_event_time"]),
        start(bad, "dlq", "append"),
    ], a.seconds)


if __name__ == "__main__":
    main()
