"""Hồ sơ dữ liệu: đếm theo giải, mùa, loại sự kiện, trường lồng nhau, độ lệch theo khoá.

python3 -I 04_profile.py --pq <thư mục parquet> --out <project/results/eda>
"""
import argparse
import json

import duckdb

BIG5 = "(2,7,11,12)"  # Premier League, Ligue 1, La Liga, Serie A

Q = {
    "profile_total": """
        SELECT (SELECT count(*) FROM m) matches, (SELECT count(DISTINCT comp_id||'-'||season_id) FROM m) comp_seasons,
               (SELECT count(DISTINCT comp_id) FROM m) comps, (SELECT sum(bytes) FROM m) bytes_events_json,
               count(*) events, count(DISTINCT match_id) event_files, count(DISTINCT team) teams,
               count(DISTINCT player) players, count(DISTINCT type) event_types FROM e""",
    "profile_comp_season": """
        SELECT comp, season, gender, count(*) matches, sum(n_events) events, round(avg(n_events)) ev_per_match,
               min(n_events) min_ev, max(n_events) max_ev, round(sum(bytes)/1e6,1) mb,
               count(DISTINCT home) home_teams, min(date) first_date, max(date) last_date,
               max(n_big) matches_of_top_team, any_value(top_team) top_team
        FROM m JOIN (SELECT comp_id c, season_id s, max(n) n_big, first(t ORDER BY n DESC, t) top_team FROM (
              SELECT comp_id, season_id, t, count(*) n FROM (
                SELECT comp_id, season_id, home_name t FROM m UNION ALL SELECT comp_id, season_id, away_name FROM m)
              GROUP BY ALL) GROUP BY ALL) ON c=comp_id AND s=season_id
        GROUP BY comp, season, gender ORDER BY matches DESC, comp, season""",
    "profile_gender": """SELECT gender, count(*) matches, sum(n_events) events, round(100.0*sum(n_events)/sum(sum(n_events)) OVER(),1) pct
        FROM m GROUP BY 1 ORDER BY 2 DESC""",
    "profile_type": """
        SELECT type, count(*) n, round(100.0*count(*)/sum(count(*)) OVER(),3) pct, round(count(*)*1.0/(SELECT count(*) FROM m),1) per_match,
               round(100.0*avg((x IS NULL)::int),2) pct_no_loc, round(100.0*avg((player IS NULL)::int),2) pct_no_player,
               round(100.0*avg((under_pressure IS TRUE)::int),1) pct_under_pressure
        FROM e GROUP BY 1 ORDER BY 2 DESC, 1""",
    "profile_events_per_match": """
        SELECT grp, count(*) matches, min(n_events) min, quantile_cont(n_events,.05) p5, quantile_cont(n_events,.25) p25,
               median(n_events) p50, quantile_cont(n_events,.75) p75, quantile_cont(n_events,.95) p95, max(n_events) max,
               round(avg(bytes)/1e6,2) mb_avg, round(max(bytes)/1e6,2) mb_max
        FROM (SELECT *, 'tất cả' grp FROM m UNION ALL SELECT *, comp||' 2015/16' FROM m WHERE season_id=27 AND comp_id IN %s) GROUP BY 1 ORDER BY 2 DESC, 1""" % BIG5,
    "profile_hist_events_per_match": "SELECT (n_events//200)*200 bin, count(*) matches FROM m GROUP BY 1 ORDER BY 1",
    "profile_skew_team": """
        SELECT coalesce(n.name, e.team::VARCHAR) team, count(*) events, count(DISTINCT match_id) matches,
               round(100.0*count(*)/sum(count(*)) OVER(),2) pct
        FROM e LEFT JOIN (SELECT id, any_value(name) AS name FROM (SELECT home id, home_name AS name FROM m UNION SELECT away, away_name FROM m) GROUP BY 1) n ON n.id=e.team
        GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 25""",
}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE VIEW e AS SELECT * FROM read_parquet('{a.pq}/events/*.parquet')")
    c.sql(f"CREATE VIEW m AS SELECT * FROM '{a.pq}/matches.parquet'")
    for name, q in Q.items():
        r = c.sql(q)
        r.write_csv(f"{a.out}/{name}.csv")
        print(name)
        print(c.sql(f"SELECT * FROM read_csv('{a.out}/{name}.csv') LIMIT 40"))

    # trường lồng nhau: mỗi loại sự kiện có những trường nào, đầy bao nhiêu %
    n = dict(c.sql("SELECT type, count(*) FROM e GROUP BY 1").fetchall())
    common = {"id", "index", "period", "timestamp", "minute", "second", "type.id", "type.name", "possession",
              "possession_team.id", "possession_team.name", "play_pattern.id", "play_pattern.name", "team.id", "team.name"}
    with open(f"{a.pq}/fields.json") as fh, open(f"{a.out}/profile_nested_fields.csv", "w") as out:
        out.write("type,path,n,pct_filled\n")
        for t, p, k in json.load(fh):
            if p not in common and not p.endswith(".id"):
                out.write(f'"{t}",{p},{k},{100 * k / n[t]:.2f}\n')


if __name__ == "__main__":
    main()
