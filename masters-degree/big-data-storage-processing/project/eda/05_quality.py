"""Đếm lỗi và bẫy của ba nguồn, rồi ghi bảng silver đã sửa timestamp.

python3 -I 05_quality.py --pq <thư mục parquet> --out <project/results/eda>

Ra: quality.csv (mã, nguồn, số dòng lỗi, mẫu số), quality_evidence.json (vài dòng thật),
    <pq>/silver.parquet (mọi sự kiện, cột ts_ms đã sửa theo luật Q01).
"""
import argparse
import json

import duckdb

SHOT = "type='Shot' AND outcome='Goal'"
Q = [  # mã, nguồn, mô tả, SQL số lỗi, SQL mẫu số
    ("Q01", "events", "Ball Receipt* có timestamp quay về đầu hiệp (lùi hơn 10 giây)",
     "SELECT count(*) FROM o WHERE type='Ball Receipt*' AND prev_max-ts_ms>10000", "SELECT count(*) FROM e WHERE type='Ball Receipt*'"),
    ("Q02", "events", "Timestamp lùi dưới 10 giây so với dòng trước (Half End, Pressure...)",
     "SELECT count(*) FROM o WHERE prev_max>ts_ms AND prev_max-ts_ms<=10000", "SELECT count(*) FROM e"),
    ("Q03", "events", "Trùng timestamp với dòng ngay trước: timestamp không đủ để xếp thứ tự",
     "SELECT count(*) FROM o WHERE prev=ts_ms", "SELECT count(*) FROM e"),
    ("Q04", "events", "possession nhỏ hơn dòng trước", "SELECT count(*) FROM o WHERE possession<prev_pos", "SELECT count(*) FROM e"),
    ("Q05", "events", "Dòng của hiệp trước nằm sau dòng của hiệp sau", "SELECT count(*) FROM o WHERE period<prev_period", "SELECT count(*) FROM e"),
    ("Q06", "events", "Trùng id", "SELECT count(*)-count(DISTINCT eid) FROM e", "SELECT count(*) FROM e"),
    ("Q07", "events", "location ngoài sân 120x80", "SELECT count(*) FROM e WHERE x<0 OR x>120 OR y<0 OR y>80", "SELECT count(x) FROM e"),
    ("Q08", "events", "end_location ngoài sân 120x80", "SELECT count(*) FROM e WHERE end_x<0 OR end_x>120 OR end_y<0 OR end_y>80", "SELECT count(end_x) FROM e"),
    ("Q09", "events", "Trận sai tỷ số nếu bỏ Own Goal For", "SELECT count(*) FROM r WHERE hs<>hg OR aws<>ag", "SELECT count(*) FROM r"),
    ("Q10", "events", "Trận sai tỷ số nếu tính cả luân lưu (period 5)", "SELECT count(*) FROM r WHERE hs<>hg+ho+hp OR aws<>ag+ao+ap", "SELECT count(*) FROM r"),
    ("Q11", "events", "Trận sai tỷ số khi tính đúng: Goal + Own Goal For, period 1-4", "SELECT count(*) FROM r WHERE hs<>hg+ho OR aws<>ag+ao", "SELECT count(*) FROM r"),
    ("Q12", "events", "duration âm hoặc quá 60 giây", "SELECT count(*) FROM e WHERE duration<0 OR duration>60", "SELECT count(duration) FROM e"),
    ("Q13", "events", "Pass có outcome null (null nghĩa là chuyền thành công)", "SELECT count(*) FROM e WHERE type='Pass' AND outcome IS NULL", "SELECT count(*) FROM e WHERE type='Pass'"),
    ("Q14", "matches", "Trận thiếu trọng tài", "SELECT count(*) FROM m WHERE NOT has_referee", "SELECT count(*) FROM m"),
    ("Q15", "matches", "Trận thiếu sân", "SELECT count(*) FROM m WHERE NOT has_stadium", "SELECT count(*) FROM m"),
    ("Q16", "matches", "Trận thiếu giờ bắt đầu", "SELECT count(*) FROM m WHERE kick_off IS NULL", "SELECT count(*) FROM m"),
    ("Q17", "matches", "Trận thiếu shot_fidelity_version hoặc xy_fidelity_version", "SELECT count(*) FROM m WHERE shot_fidelity IS NULL OR xy_fidelity IS NULL", "SELECT count(*) FROM m"),
    ("Q18", "matches", "Giải-mùa mà một đội có mặt ở mọi trận (mẫu theo đội, không phải theo mùa)",
     "SELECT count(*) FROM (SELECT comp_id, season_id, max(k) k, any_value(n) n FROM (SELECT comp_id, season_id, t, count(*) k, any_value(n) n FROM (SELECT comp_id, season_id, unnest([home,away]) t, count(*) OVER (PARTITION BY comp_id, season_id) n FROM m) GROUP BY 1,2,3) GROUP BY 1,2) WHERE k=n AND n>=5",
     "SELECT count(DISTINCT (comp_id, season_id)) FROM m"),
    ("Q19", "lineups", "Cầu thủ có tên trong đội hình nhưng không ra sân", "SELECT count(*) FROM l WHERE n_pos=0", "SELECT count(*) FROM l"),
    ("Q20", "lineups", "player_id có từ 2 cách viết tên", "SELECT count(*) FROM (SELECT player FROM l GROUP BY 1 HAVING count(DISTINCT player_name)>1)", "SELECT count(DISTINCT player) FROM l"),
    ("Q21", "360", "Khung có event_uuid không tồn tại trong events", "SELECT count(*) FROM f LEFT JOIN e USING(eid) WHERE e.eid IS NULL", "SELECT count(*) FROM f"),
    ("Q22", "360", "Trận 360 mà toàn bộ khung không khớp events",
     "SELECT count(*) FROM (SELECT f.match_id, count(e.eid) k FROM f LEFT JOIN e USING(eid) GROUP BY 1) WHERE k=0", "SELECT count(DISTINCT match_id) FROM f"),
    ("Q23", "360", "Vị trí cầu thủ ngoài sân", "SELECT sum(n_outside)::BIGINT FROM f", "SELECT sum(n_pos)::BIGINT FROM f"),
    ("Q24", "360", "Khung không thấy đủ 22 người", "SELECT count(*) FROM f WHERE n_pos<22", "SELECT count(*) FROM f"),
    ("Q25", "360", "Duel, Dribble, Ball Receipt*: người giữ vai actor lệch vị trí sự kiện quá 1 đơn vị",
     "SELECT count(*) FROM f JOIN e USING(eid) WHERE type IN ('Duel','Dribble','Ball Receipt*') AND (abs(ax-x)>1 OR abs(ay-y)>1)",
     "SELECT count(*) FROM f JOIN e USING(eid) WHERE type IN ('Duel','Dribble','Ball Receipt*')"),
]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE VIEW e AS SELECT * FROM read_parquet('{a.pq}/events/*.parquet')")
    c.sql(f"CREATE VIEW f AS SELECT * FROM read_parquet('{a.pq}/frames360/*.parquet')")
    c.sql(f"CREATE VIEW m AS SELECT * FROM '{a.pq}/matches.parquet'")
    c.sql(f"CREATE VIEW l AS SELECT * FROM '{a.pq}/lineups.parquet'")
    c.sql("""CREATE TEMP TABLE o AS SELECT match_id, idx, period, ts_ms, type, team, outcome, possession,
        max(ts_ms) OVER (PARTITION BY match_id, period ORDER BY idx ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) prev_max,
        lag(ts_ms) OVER (PARTITION BY match_id, period ORDER BY idx) prev,
        lag(possession) OVER (PARTITION BY match_id ORDER BY idx) prev_pos,
        lag(period) OVER (PARTITION BY match_id ORDER BY idx) prev_period FROM e""")
    c.sql(f"""CREATE TEMP TABLE r AS SELECT m.match_id, home_score hs, away_score aws,
        count(*) FILTER ({SHOT} AND period<5 AND team=home) hg, count(*) FILTER ({SHOT} AND period<5 AND team=away) ag,
        count(*) FILTER (type='Own Goal For' AND team=home) ho, count(*) FILTER (type='Own Goal For' AND team=away) ao,
        count(*) FILTER ({SHOT} AND period=5 AND team=home) hp, count(*) FILTER ({SHOT} AND period=5 AND team=away) ap
        FROM m JOIN e USING(match_id) GROUP BY ALL""")
    one = lambda s: c.sql(s).fetchall()[0][0]
    with open(f"{a.out}/quality.csv", "w") as fh:
        fh.write("code,source,check,n_bad,n_total,pct\n")
        for code, src, desc, bad, tot in Q:
            b, t = int(one(bad)), int(one(tot))
            fh.write(f'{code},{src},"{desc}",{b},{t},{100 * b / t:.4f}\n')
            print(code, src, desc, b, t, f"{100 * b / t:.3f}%")
        with open(f"{a.pq}/three_sixty_quarantine.json") as q:
            z = json.load(q)
        fh.write(f'Q26,360,"File JSON hỏng, không đọc được",{len(z["quarantine"])},{z["files"]},{100 * len(z["quarantine"]) / z["files"]:.4f}\n')
        with open(f"{a.pq}/tracking_frames.json") as q:
            t = json.load(q)
        n = sum(s["frames"] for s in t)
        for code, k, d in (("Q27", "null_period", "Khung ngoài giờ thi đấu (period null)"), ("Q28", "empty_players", "Khung trong hiệp nhưng player_data rỗng"),
                           ("Q29", "ball_not_detected", "Bóng không thấy, vị trí là ngoại suy"), ("Q30", "poss_null", "Khung không gán được đội cầm bóng")):
            b = sum(s[k] for s in t)
            fh.write(f'{code},tracking,"{d}",{b},{n},{100 * b / n:.4f}\n')

    rows = lambda s: c.sql(s).pl().to_dicts()
    ev = {
        "Q01": rows("SELECT match_id, idx, period, ts_ms, type FROM e WHERE match_id=3869685 AND idx BETWEEN 3436 AND 3441 ORDER BY idx"),
        "Q05": rows("SELECT match_id, idx, period, ts_ms, type FROM e WHERE match_id=3825848 AND idx BETWEEN 2588 AND 2592 ORDER BY idx"),
        "Q07": rows("SELECT match_id, idx, type, round(x,1) x, round(y,1) y FROM e WHERE x>120 OR y>80 ORDER BY match_id, idx LIMIT 4"),
        "Q09": rows("SELECT * FROM r WHERE hs<>hg OR aws<>ag ORDER BY match_id LIMIT 3"),
        "Q10": rows("SELECT * FROM r WHERE hp+ap>0 ORDER BY match_id LIMIT 3"),
        "Q12": rows("SELECT match_id, idx, type, round(duration,1) duration FROM e WHERE duration>60 ORDER BY duration DESC LIMIT 4"),
        "Q22": rows("SELECT f.match_id, count(*) frames, count(e.eid) matched FROM f LEFT JOIN e USING(eid) GROUP BY 1 HAVING matched=0 ORDER BY 1"),
        "Q26": z["quarantine"],
    }
    with open(f"{a.out}/quality_evidence.json", "w") as fh:
        json.dump(ev, fh, ensure_ascii=False, indent=1, default=float)

    c.sql(f"""COPY (SELECT e.* EXCLUDE (ts_ms, related, technique, height, off_camera),
        CASE WHEN e.type='Ball Receipt*' AND o.prev_max-e.ts_ms>10000 THEN o.prev_max ELSE e.ts_ms END ts_ms,
        comp_id, season_id, date, home, away, (season_id=27 AND comp_id IN (2,7,11,12)) big4
        FROM e JOIN o USING(match_id, idx) JOIN m USING(match_id) ORDER BY match_id, idx) TO '{a.pq}/silver.parquet' (COMPRESSION zstd)""")


if __name__ == "__main__":
    main()
