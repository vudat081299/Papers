"""Bảng bằng chứng: từ câu trả lời của mỗi BQ dẫn ngược về đúng trận, đúng pha.

python3 -I 15_evidence.py --pq <thư mục parquet> --data <open-data/data> --out <project/results/eda> [--cases 3754290:22,3754124:39]

Một dòng = một sự kiện góp vào một BQ. Bảng đầy đủ không gắn với trận sắp đấu: khi hỏi thì lọc match_date < ngày đấu.
Ở đây chỉ xuất phần của hai đối thủ: Leicester City trước trận tâm điểm, Manchester United trước trận minh hoạ.
BQ3 là chính trận ấy, 15 phút trước mỗi phút đỏ của "ta". BQ5 chỉ xuất các dòng late (có mặt trong 15 giây cuối).
Ra: evidence_events.csv, evidence_matches.csv, evidence_grid.csv, evidence_counts.csv (số dòng của bảng đầy đủ, bốn giải).
"""
import argparse

import duckdb
import orjson
import polars as pl

LIVE = "coalesce(subtype,'') NOT IN ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')"
LANE = "CASE WHEN y<18 THEN 'cánh trái' WHEN y<30 THEN 'nách trái' WHEN y<=50 THEN 'trung lộ' WHEN y<=62 THEN 'nách phải' ELSE 'cánh phải' END"
BAND = "CASE WHEN x<60 THEN 'x<60' WHEN x<80 THEN '60-80' ELSE 'x>=80' END"
CZONE = "CASE WHEN ny<18 THEN 'ngắn' WHEN end_x<102 THEN 'ngoài vòng cấm' WHEN ny<36 THEN 'cột gần' WHEN ny<=44 THEN 'trước khung thành' ELSE 'cột xa' END"
SHOT = "type='Shot' AND subtype<>'Penalty'"
NOTE = "CASE WHEN {r} IS NULL THEN '{no}' WHEN {g} THEN '{yes}, thành bàn' ELSE '{yes}' END"


def build(c, pq):
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE TABLE s AS SELECT * FROM '{pq}/silver.parquet' WHERE big4 AND period<=2")
    c.sql(f"CREATE TABLE sh AS SELECT match_id, period, team, idx, ts_ms, possession, poss_team, play_pattern, xg::DOUBLE xg, outcome='Goal' goal FROM s WHERE {SHOT}")
    c.sql("CREATE TABLE ev (bq VARCHAR, team BIGINT, match_id BIGINT, date VARCHAR, period INT, idx INT, player BIGINT, x DOUBLE, y DOUBLE, end_x DOUBLE, end_y DOUBLE, part VARCHAR, note VARCHAR, ref_idx INT, ref_xg DOUBLE, late BOOLEAN)")

    def with_shot(bq, src, part, ms, own, yes, no):
        """Thêm sự kiện, kèm cú sút đầu tiên trong ms mili giây sau: own = của chính đội ấy, không thì của đội kia."""
        c.sql(f"""INSERT INTO ev SELECT '{bq}', k.team, k.match_id, k.date, k.period, k.idx, k.player, k.x, k.y, k.end_x, k.end_y, k.part,
              {NOTE.format(r='min(h.idx)', g='coalesce(bool_or(h.goal),false)', yes=yes, no=no)}, min(h.idx), arg_min(h.xg, h.idx), NULL
            FROM (SELECT *, {part} part FROM ({src})) k LEFT JOIN sh h ON h.match_id=k.match_id AND h.period=k.period AND (h.team=k.team)={own} AND h.ts_ms-k.ts_ms BETWEEN {0 if own else 1} AND {ms} AND (h.idx>k.idx OR NOT {own})
            GROUP BY k.team, k.match_id, k.date, k.period, k.idx, k.player, k.x, k.y, k.end_x, k.end_y, k.part""")

    with_shot("BQ1", f"SELECT * FROM s WHERE team=poss_team AND ((type='Pass' AND outcome IS NULL AND {LIVE}) OR type='Carry') AND end_x>=102 AND end_y BETWEEN 18 AND 62 AND NOT (x>=102 AND y BETWEEN 18 AND 62)",
              LANE, 15000, "true", "có sút trong 15 giây", "không có sút")
    with_shot("BQ2", f"""SELECT * FROM (SELECT *, max((type='Pressure' AND team=home)::int) OVER w ph, max((type='Pressure' AND team=away)::int) OVER w pa FROM s WHERE type IN ('Pass','Pressure')
              WINDOW w AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 5000 PRECEDING AND CURRENT ROW)) WHERE type='Pass' AND team=poss_team AND x<30 AND {LIVE} AND CASE WHEN team=away THEN ph ELSE pa END=1""",
              "'bị ép, vùng '||(floor(x/10)*10)::int||'-'||(floor(x/10)*10+10)::int", 30000, "false", "bên ép có sút trong 30 giây", "bên ép không có sút")
    c.sql("""INSERT INTO ev SELECT 'BQ3', team, match_id, date, period, idx, player, x, y, end_x, end_y, 'phút '||(least(ts_ms//60000,44)+1+45*(period-1)), CASE WHEN outcome IS NULL THEN 'chuyền tới' ELSE 'chuyền hỏng' END, NULL, NULL, NULL
        FROM s WHERE type='Pass' AND x>=80 AND ts_ms<45*60000""")
    with_shot("BQ4", "SELECT *, CASE WHEN y>40 THEN 80-end_y ELSE end_y END ny FROM s WHERE type='Pass' AND subtype='Corner'", CZONE, 15000, "true", "có sút trong 15 giây", "không có sút")
    c.sql(f"""CREATE TABLE ch AS SELECT match_id, possession, any_value(team) team, max(ts_ms) last_ms, max(idx) ref, sum(xg) xg, bool_or(goal) goal FROM sh
        WHERE team=poss_team AND play_pattern NOT IN ('From Corner','From Free Kick') GROUP BY match_id, possession""")
    note = "CASE WHEN goal THEN 'chuỗi thành bàn' ELSE 'chuỗi có sút' END"
    c.sql("""CREATE TABLE lt AS SELECT s.match_id, s.possession, s.player FROM s JOIN ch ON ch.match_id=s.match_id AND ch.possession=s.possession AND ch.team=s.team
        WHERE type IN ('Pass','Carry','Dribble','Shot') AND ch.last_ms-s.ts_ms BETWEEN 0 AND 15000 GROUP BY ALL""")
    c.sql(f"""INSERT INTO ev SELECT 'BQ5', s.team, s.match_id, s.date, s.period, s.idx, s.player, s.x, s.y, s.end_x, s.end_y, 'nhận bóng: '||{BAND}||', '||{LANE}, {note}, ref, ch.xg, lt.player IS NOT NULL
        FROM s JOIN ch ON ch.match_id=s.match_id AND ch.possession=s.possession AND ch.team=s.team LEFT JOIN lt ON lt.match_id=s.match_id AND lt.possession=s.possession AND lt.player=s.player WHERE type='Ball Receipt*' AND outcome IS NULL AND s.player IS NOT NULL""")
    c.sql(f"""INSERT INTO ev SELECT 'BQ5', team, match_id, date, period, idx, player, x, y, end_x, end_y, CASE WHEN late THEN 'tham gia 15 giây cuối' ELSE 'tham gia sớm hơn' END, {note}, ref, cxg, late FROM (
        SELECT s.*, ch.ref, ch.xg AS cxg, ch.goal, max((ch.last_ms-s.ts_ms BETWEEN 0 AND 15000)::int) OVER (PARTITION BY s.match_id, s.possession, s.player)=1 late,
          row_number() OVER (PARTITION BY s.match_id, s.possession, s.player ORDER BY s.idx DESC) rn FROM s JOIN ch ON ch.match_id=s.match_id AND ch.possession=s.possession AND ch.team=s.team
        WHERE type IN ('Pass','Carry','Dribble','Shot') AND s.player IS NOT NULL) WHERE rn=1""")


def one_case(c, a, match, team, tname):
    """Bằng chứng, xếp hạng trận và lưới của một đối thủ trước một trận."""
    hub = pl.read_csv(f"{a.out}/bq5_pre_match.csv").filter((pl.col("as_of_match") == match) & (pl.col("team") == tname[team]) & pl.col("started"))
    hub = hub.sort("cuoi_p90", descending=True)["player_id"].head(3).to_list()  # ba người đá chính đứng đầu
    pid = ",".join(map(str, hub))
    day, comp = c.sql(f"SELECT any_value(date), any_value(comp_id) FROM s WHERE match_id={match}").fetchall()[0]
    tl = pl.read_csv(f"{a.out}/bq3_examples.csv").filter((pl.col("match_id") == match) & (pl.col("signal") == "đỏ") & (pl.col("team") != tname[team]))
    wins = " OR ".join(f"(ev.match_id={match} AND ev.period={p} AND split_part(part,' ',2)::int BETWEEN {m - 14} AND {m})" for p, m in tl.select("period", "minute_end").rows()) or "false"
    e = c.sql(f"""WITH n AS (SELECT player, any_value(player_name ORDER BY player_name) player_name FROM '{a.pq}/lineups.parquet' GROUP BY player), t AS (SELECT match_id, home, away, home_name, away_name FROM '{a.pq}/matches.parquet')
        SELECT ev.bq, CASE WHEN ev.team=t.home THEN home_name ELSE away_name END team, ev.match_id, ev.date match_date, CASE WHEN ev.team=t.home THEN away_name ELSE home_name END opponent, ev.period, s.minute, s.second, ev.idx event_index, s.type event_type,
          player_name player, round(ev.x,1) x, round(ev.y,1) y, round(ev.end_x,1) end_x, round(ev.end_y,1) end_y, part, note, ref_idx, round(ref_xg,3) shot_xg
        FROM ev JOIN s ON s.match_id=ev.match_id AND s.idx=ev.idx JOIN t ON t.match_id=ev.match_id LEFT JOIN n ON n.player=ev.player
        WHERE (ev.bq<>'BQ3' AND ev.team={team} AND ev.date<'{day}' AND (ev.bq<>'BQ5' OR (ev.late AND ev.player IN ({pid})))) OR (ev.bq='BQ3' AND ({wins}))
        ORDER BY ev.bq, ev.date, ev.match_id, ev.idx, part""").pl()
    # event_id đầy đủ lấy từ JSON gốc theo index (Parquet tạm chỉ giữ 64 bit đầu)
    uid = {}
    for m in e["match_id"].unique():
        with open(f"{a.data}/events/{m}.json", "rb") as f:
            uid.update({(m, r["index"]): r["id"] for r in orjson.loads(f.read())})
    get = lambda col: pl.Series([uid.get(k) for k in e.select("match_id", col).rows()], dtype=pl.String)
    clock = pl.format("{}:{}", pl.col("minute"), pl.col("second").cast(pl.String).str.zfill(2)).alias("clock")
    e = e.with_columns(clock, get("event_index").alias("event_id"), get("ref_idx").alias("shot_event_id"))

    # trận góp nhiều nhất cho mỗi câu trả lời
    who = pl.when(pl.col("bq") == "BQ5").then(pl.col("player")).otherwise(pl.lit("")).alias("player")
    kind = pl.when(pl.col("part").str.starts_with("tham gia")).then(pl.lit("đợt tấn công")).when(pl.col("bq") == "BQ5").then(pl.lit("nhận bóng")).otherwise(pl.lit("sự kiện")).alias("kind")
    g = (e.with_columns(who, kind).group_by("bq", "team", "player", "kind", "match_id", "match_date", "opponent")
         .agg(n=pl.len(), with_shot=pl.col("ref_idx").is_not_null().sum(), shot_xg=pl.struct("ref_idx", "shot_xg").unique().struct.field("shot_xg").sum().round(3)))
    g = g.with_columns(rank=pl.struct(-pl.col("n").cast(pl.Int64), "match_date", "match_id").rank("ordinal").over("bq", "team", "player", "kind")).sort("bq", "team", "player", "kind", "rank")

    # lưới 10 x 10 (12 cột, 8 hàng): đội/cầu thủ so với mức chung; BQ5 so với người cùng vị trí
    prev = f"ev.date<'{day}' AND ev.match_id IN (SELECT match_id FROM s WHERE comp_id={comp})"
    cell = "least(floor(ev.x/10),11)::int ix, least(floor(ev.y/10),7)::int iy"
    grid = c.sql(f"""WITH base AS (SELECT ix, iy FROM (SELECT unnest(range(12)) ix), (SELECT unnest(range(8)) iy)),
        a1 AS (SELECT ev.team={team} mine, {cell}, count(*) n FROM ev WHERE bq='BQ1' AND {prev} GROUP BY 1,2,3),
        r AS (SELECT ev.team, ev.player, s.position pos, {cell} FROM ev JOIN s ON s.match_id=ev.match_id AND s.idx=ev.idx WHERE bq='BQ5' AND late AND part LIKE 'nhận bóng%' AND {prev}),
        pc AS (SELECT *, sum(n) OVER (PARTITION BY pos) t FROM (SELECT pos, ix, iy, count(*) n FROM r WHERE team<>{team} GROUP BY pos, ix, iy)),
        pw AS (SELECT *, sum(w) OVER (PARTITION BY player) t FROM (SELECT player, pos, count(*) w FROM r WHERE player IN ({pid}) AND team={team} GROUP BY player, pos)),
        b5 AS (SELECT player, ix, iy, sum(w/pw.t*n/pc.t) share FROM pw JOIN pc USING(pos) GROUP BY player, ix, iy)
        SELECT 'BQ1' bq, NULL::BIGINT player_id, ix, iy, coalesce(m.n,0) n, coalesce(m.n,0)/(SELECT sum(n) FROM a1 WHERE mine) share, coalesce(o.n,0)/(SELECT sum(n) FROM a1 WHERE NOT mine) base_share
        FROM base LEFT JOIN (FROM a1 WHERE mine) m USING(ix,iy) LEFT JOIN (FROM a1 WHERE NOT mine) o USING(ix,iy)
        UNION ALL SELECT 'BQ5', p.player, ix, iy, coalesce(m.n,0), coalesce(m.n,0)/p.t, coalesce(b5.share,0) FROM base CROSS JOIN (SELECT DISTINCT player, t FROM pw) p
        LEFT JOIN (SELECT player, ix, iy, count(*) n FROM r WHERE player IN ({pid}) AND team={team} GROUP BY player, ix, iy) m USING(player,ix,iy) LEFT JOIN b5 USING(player,ix,iy) ORDER BY 1,2,3,4""").pl()
    nm = dict(c.sql(f"SELECT player, min(player_name) FROM '{a.pq}/lineups.parquet' WHERE player IN ({pid}) GROUP BY 1").fetchall())
    grid = grid.with_columns(pl.lit(tname[team]).alias("team"), pl.col("player_id").replace_strict(nm, default="", return_dtype=pl.String).alias("player"), (pl.col("ix") * 10).alias("x0"), (pl.col("iy") * 10).alias("y0"))
    tag = lambda x: x.with_columns(pl.lit(match).alias("as_of_match"))
    cols = ["bq", "team", "match_id", "match_date", "opponent", "period", "clock", "event_id", "event_type", "player", "x", "y", "end_x", "end_y", "part", "note", "shot_event_id", "shot_xg"]
    return tag(e).select("as_of_match", *cols), tag(g).select("as_of_match", *g.columns), tag(grid).select("as_of_match", "bq", "team", "player", "x0", "y0", "n", "share", "base_share")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--cases", default="3754290:22,3754124:39", help="trận:đối thủ, cách nhau dấu phẩy")
    a = ap.parse_args()
    c = duckdb.connect()
    build(c, a.pq)
    c.sql("SELECT bq, count(*) AS n_rows, count(DISTINCT match_id) AS matches, count(ref_idx) AS with_shot, count(*) FILTER (late) AS late_rows FROM ev GROUP BY bq ORDER BY bq").pl().write_csv(f"{a.out}/evidence_counts.csv")
    tname = dict(c.sql(f"SELECT DISTINCT home, home_name FROM '{a.pq}/matches.parquet'").fetchall())
    parts = [one_case(c, a, *map(int, x.split(":")), tname) for x in a.cases.split(",")]
    e, g, grid = (pl.concat([p[i] for p in parts]) for i in range(3))
    e.write_csv(f"{a.out}/evidence_events.csv")
    g.write_csv(f"{a.out}/evidence_matches.csv")
    grid.write_csv(f"{a.out}/evidence_grid.csv", float_precision=4)
    print(e.group_by("as_of_match", "bq").len().sort("as_of_match", "bq"), "thiếu id:", e["event_id"].null_count())
    print(grid.group_by("as_of_match", "bq", "player").agg(pl.col("n").sum(), pl.col("share").sum(), pl.col("base_share").sum()))


if __name__ == "__main__":
    main()
