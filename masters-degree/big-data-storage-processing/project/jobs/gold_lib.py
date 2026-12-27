"""Phần dùng chung của các job Gold: tham số, lát dữ liệu bốn giải, phép lệch so với mức chung, dòng bằng chứng.

Mọi số trước trận gom theo Window sắp theo ngày, dừng ở hôm trước (rangeBetween(…, -1)): trận của ngày đấu không bao giờ lọt vào.
"""
import argparse

from pyspark.sql import Window
from pyspark.sql import functions as F

from common import BRONZE, SILVER, Hdfs, N, Timer, metric, session
from publish import gold_path, write_gold

BIG4 = "competition_id in (2,7,11,12) and big4"  # competition_id là cột partition: Spark chỉ mở 4 trên 24 thư mục
SET_PIECE = "('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')"
LIVE = f"coalesce(subtype,'') not in {SET_PIECE}"
SHOT = "type_name='Shot' and subtype<>'Penalty'"
LANES = ["cánh trái", "nách trái", "trung lộ", "nách phải", "cánh phải"]
LANE = "case when y<18 then 'cánh trái' when y<30 then 'nách trái' when y<=50 then 'trung lộ' when y<=62 then 'nách phải' else 'cánh phải' end"
CORNERS = ["ngắn", "cột gần", "trước khung thành", "cột xa", "ngoài vòng cấm"]
EVIDENCE = ["team_id", "part", "match_date", "match_id", "period", "event_index", "event_id", "event_type", "opponent", "clock", "player_id", "player",
            "x", "y", "end_x", "end_y", "note", "shot_event_id", "shot_xg", "late"]
ANSWER = {"match_id": "bigint", "opponent_id": "int", "match_date": "date", "max_input_date": "date", "rank": "int", "part": "string", "player_id": "int", "label": "string",
          "share": "double", "league_share": "double", "excess": "double", "se": "double", "z": "double", "n": "int", "is_answer": "boolean"}
MIN_MATCHES = 5
DAY = "datediff(match_date, date'2015-01-01')"


class Job:
    """Một job Gold: phiên Spark, run_id, ghi bảng kèm dòng METRIC."""

    def __init__(self, name, *extra):
        ap = argparse.ArgumentParser()
        ap.add_argument("--run-id", required=True)
        for flag, kw in extra:
            ap.add_argument(flag, **kw)
        self.a = ap.parse_args()
        self.s, self.t = session(name), Timer()
        self.s.conf.set("spark.sql.session.timeZone", "UTC")
        print("APP", self.s.sparkContext.applicationId, flush=True)  # để tìm event log của job

    def path(self, table):
        return gold_path(table, self.a.run_id)

    def write(self, df, table, bq=None, files=1, digits=None):
        """digits: làm tròn mọi cột double. Tổng số thực phụ thuộc thứ tự dòng tới sau shuffle, nên hai lần chạy lệch nhau ở chữ số thứ 16 (phép F10)."""
        if digits:
            df = df.withColumns({f.name: F.round(f.name, digits) for f in df.schema if f.dataType.simpleString() == "double"})
        p = write_gold(self.s, df.coalesce(files), table, self.a.run_id, bq)
        n, (k, b) = self.s.read.parquet(p).count(), Hdfs(self.s).size(p)
        metric(f"gold_{table}" + (f"_{bq}" if bq else ""), seconds=self.t.lap(), rows_out=n, files_out=k, out_mb=round(b / 1e6, 2))
        return n


def events(s, where="period<=2"):
    return s.read.parquet(f"{SILVER}/events").where(f"{BIG4} and {where}")


def team_matches(s):
    """Hai dòng mỗi trận bốn giải: đội team_id gặp opponent_id. day là số ngày, để Window lùi đúng theo ngày."""
    m = s.read.parquet(f"{SILVER}/matches").where("big4").withColumn("day", F.expr(DAY))
    side = lambda a, b: m.selectExpr("match_id", "match_date", "day", "competition_id", f"{a}_id team_id", f"{b}_id opponent_id", f"{b}_name opponent")
    return side("home", "away").unionByName(side("away", "home"))


def before(*keys):
    """Mọi dòng cùng khoá có ngày nhỏ hơn hẳn ngày đang xét."""
    return Window.partitionBy(*keys).orderBy("day").rangeBetween(Window.unboundedPreceding, -1)


def lean(s, counts, parts, min_total=0):
    """Phép lệch so với mức chung (docs/bq.md, BQ1), cho mọi đội-trận có ít nhất 5 trận trước. counts: match_id, team_id, part, c.

    Bảng chỉ 3.034 đội-trận × 5 ô nên mọi shuffle của các Window dưới đây đều nhỏ. Tổng bình phương khai triển ra số nguyên: không cộng dồn sai số.
    """
    k = s.createDataFrame(list(enumerate(parts)), "ord int, part string")
    g = (team_matches(s).crossJoin(F.broadcast(k)).join(counts, ["match_id", "team_id", "part"], "left").fillna(0, ["c"])  # ô không có lượt nào vẫn là số 0
         .withColumn("t", F.sum("c").over(Window.partitionBy("match_id", "team_id"))))
    own, league = before("team_id", "part"), before("competition_id", "part")
    g = (g.withColumns({"m": F.count("*").over(own), "sc": F.sum("c").over(own), "st": F.sum("t").over(own), "scc": F.sum(F.expr("c*c")).over(own),
                        "sct": F.sum(F.expr("c*t")).over(own), "stt": F.sum(F.expr("t*t")).over(own), "d1": F.max("match_date").over(own)})
          .withColumns({"lc": F.sum("c").over(league), "lt": F.sum("t").over(league), "d2": F.max("match_date").over(league)}).where(f"m>={MIN_MATCHES}"))
    g = (g.withColumn("share", F.expr("sc/st")).withColumn("league_share", F.expr("(lc-sc)/(lt-st)")).withColumn("excess", F.expr("share-league_share"))
          .withColumn("se", F.expr("sqrt(m/(m-1)*greatest(scc-2*share*sct+share*share*stt, 0))/st"))
          .withColumn("z", F.expr(f"case when st<{min_total} then null when se>0 then excess/se else 0 end"))
          .withColumn("rank", F.row_number().over(Window.partitionBy("match_id", "team_id").orderBy(F.desc("excess"), "ord")))
          .withColumn("label", F.expr("case when rank=1 then case when z is null then 'Chưa đủ dữ liệu' when z>=3 then 'Dồn người' when z>=2 then 'Nghiêng nhẹ' else 'Giữ cân, đừng dồn' end end")))
    return answer(g.selectExpr("*", "greatest(d1,d2) max_input_date", "coalesce(rank=1 and z>=2, false) is_answer", "sc n").drop("opponent_id").withColumnRenamed("team_id", "opponent_id"))


def answer(df):
    """Đúng cột, đúng kiểu của pre_match_answer. opponent_id là đội đang bị soi."""
    return df.selectExpr(*[f"cast({c} as {t}) {c}" if c in df.columns else f"cast(null as {t}) {c}" for c, t in ANSWER.items()])


def shots(s):
    return events(s).where(SHOT).selectExpr("match_id", "period", "team_id s_team", "event_index s_idx", "ts_ms s_ts", "event_id s_id", "xg s_xg", "outcome='Goal' s_goal")


def with_shot(s, k, own, ms, yes, no):
    """Gắn cú sút đầu tiên trong ms mili giây sau: own = của chính đội ấy, không thì của đội kia.

    broadcast: bốn giải chỉ có khoảng 38 nghìn cú sút, gửi tới mọi executor rẻ hơn shuffle cả hai bên.
    """
    on = "team_id=s_team and s_idx>event_index and s_ts-ts_ms between 0" if own else "team_id<>s_team and s_ts-ts_ms between 1"
    j = k.join(F.broadcast(shots(s)), ["match_id", "period"], "left").withColumn("hit", F.expr(f"case when {on} and {ms} then struct(s_idx, s_id, s_xg) end"))
    # một sự kiện ghép nhiều cú sút: gom lại còn một dòng (shuffle nhỏ, vài chục nghìn dòng)
    j = j.groupBy(*k.columns).agg(F.min("hit").alias("hit"), F.max(F.expr("hit is not null and s_goal")).alias("goal"))
    return j.withColumns({"note": F.expr(f"case when hit is null then '{no}' when goal then '{yes}, thành bàn' else '{yes}' end"), "shot_event_id": F.expr("hit.s_id"), "shot_xg": F.expr("hit.s_xg")})


def names(s):
    """Tên gọi thường dùng theo đội hình của từng trận."""
    return s.read.parquet(f"{SILVER}/players").selectExpr("match_id", "player_id", "coalesce(nullif(nickname,''), player_name) player")


def evidence(s, df):
    """Đúng cột của bq_evidence. broadcast tên đội (3.034 dòng) và tên cầu thủ (57 nghìn dòng)."""
    tm = team_matches(s).select("match_id", "team_id", "match_date", "opponent")
    nm = names(s).join(F.broadcast(tm.select("match_id").distinct()), "match_id")
    df = df.drop("match_date", "opponent", "player").join(F.broadcast(tm), ["match_id", "team_id"]).join(F.broadcast(nm), ["match_id", "player_id"], "left")
    df = df.withColumns({"clock": F.expr("concat(minute, ':', lpad(second, 2, '0'))"), "event_type": F.col("type_name")})
    for c, t in (("note", "string"), ("shot_event_id", "string"), ("shot_xg", "double"), ("late", "boolean")):
        if c not in df.columns:
            df = df.withColumn(c, F.lit(None).cast(t))
    return df.select(*EVIDENCE)


MSG = f"""replay_id string, match_id long, event_time timestamp, e struct<id:string,index:int,period:int,timestamp:string,type:{N},team:{N},location:array<double>,
 shot:struct<statsbomb_xg:double,outcome:{N}>>"""


def archive(s):
    """Tin nguyên văn do archive_events.py ghi → một dòng mỗi sự kiện: bỏ tin hỏng, khử trùng theo event_id, phút lấy từ period và timestamp.

    Trả về None nếu chưa có. Không dùng event_time: đó là giờ giả lập của bộ phát lại.
    """
    p = f"{BRONZE}/stream_events"
    if not Hdfs(s).ls(p):
        return None
    j = s.read.parquet(p).select(F.from_json(F.col("value").cast("string"), MSG).alias("j")).where("j.e.id is not null and j.match_id is not null")
    return (j.selectExpr("j.match_id", "j.e.id event_id", "j.e.period", "j.e.type.name type_name", "j.e.team.id team_id", "get(j.e.location,0) x", "j.e.shot.statsbomb_xg xg", "j.e.shot.outcome.name outcome",
                         "cast(substr(j.e.timestamp,1,2) as int)*60+cast(substr(j.e.timestamp,4,2) as int) minute")
             .dropDuplicates(["match_id", "event_id"]))  # shuffle theo event_id: tin trùng nằm ở file khác nhau
