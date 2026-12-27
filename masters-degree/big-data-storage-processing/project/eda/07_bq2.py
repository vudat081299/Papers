"""BQ2. Ép ngay khi đối thủ chuyền ở vùng nào thì được nhiều hơn mất?

python3 -I 07_bq2.py --pq <thư mục parquet> --out <project/results/eda> [--match 3754290]

Đơn vị đếm: một đường chuyền của đối thủ. "Bị ép" = có Pressure của bên kia trong 5 giây trước đó.
Kết quả: trong 30 giây sau, mỗi bên có sút không. Định nghĩa đầy đủ ở docs/bq.md.
"""
import argparse

import duckdb
import numpy as np
import polars as pl

MOMENT = """
CREATE TABLE mo AS
WITH f AS (SELECT s.*, CASE WHEN team=home THEN 1 ELSE 0 END ih, (type='Shot' AND subtype<>'Penalty')::int sh, (type='Pressure')::int pr,
             (type IN ('Pass','Carry') AND x>=80)::int f3 FROM s WHERE period<=2 AND type IN ('Pass','Carry','Shot','Pressure')),
w AS (SELECT match_id, period, idx, eid, ts_ms, type, team, poss_team, subtype, x, y, home, away, date, comp_id, big4, minute,
  max(sh*ih) OVER n30 sh_h, max(sh*(1-ih)) OVER n30 sh_a, sum(sh*ih*xg) OVER n30 xg_h, sum(sh*(1-ih)*xg) OVER n30 xg_a,
  max(pr*ih) OVER p5 pr_h, max(pr*(1-ih)) OVER p5 pr_a, max(f3*ih) OVER n20 f3_h, max(f3*(1-ih)) OVER n20 f3_a,
  ts_ms - min(ts_ms) OVER (PARTITION BY match_id, period, possession) t_poss
  FROM f WINDOW n30 AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 1 FOLLOWING AND 30000 FOLLOWING),
                n20 AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 1 FOLLOWING AND 20000 FOLLOWING),
                p5  AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 5000 PRECEDING AND CURRENT ROW))
SELECT match_id, eid, date, comp_id, big4, minute, team opp, CASE WHEN team=home THEN away ELSE home END us, x, y, least(floor(x/10),7)::int zone,
  t_poss>=8000 settled, CASE WHEN team=home THEN pr_a ELSE pr_h END pressed,
  coalesce(CASE WHEN team=home THEN sh_a ELSE sh_h END,0) shot_us, coalesce(CASE WHEN team=home THEN sh_h ELSE sh_a END,0) shot_opp,
  coalesce(CASE WHEN team=home THEN xg_a ELSE xg_h END,0) xg_us, coalesce(CASE WHEN team=home THEN xg_h ELSE xg_a END,0) xg_opp,
  coalesce(CASE WHEN team=home THEN f3_h ELSE f3_a END,0) prog
FROM w WHERE type='Pass' AND team=poss_team AND x<80 AND coalesce(subtype,'') NOT IN ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')"""


def diff(c, where, by="zone", a="shot_us", b="shot_opp", src="mo"):
    """Chênh lệch bị ép trừ không bị ép, trên 100 đường chuyền; khoảng tin cậy 95% gom theo trận."""
    g = c.sql(f"SELECT {by} k, match_id, pressed p, count(*) n, sum({a})::DOUBLE a, sum({b})::DOUBLE b FROM {src} WHERE {where} GROUP BY ALL").pl()
    rows = []
    for k in sorted(g["k"].unique().to_list()):
        t = g.filter(pl.col("k") == k)
        r, u = {}, {}
        for p in (0, 1):
            q = t.filter(pl.col("p") == p)
            n = q["n"].sum()
            r[p] = (n, 100 * q["a"].sum() / n, 100 * q["b"].sum() / n)
            for nm, v in (("a", q["a"]), ("b", q["b"]), ("net", q["a"] - q["b"])):
                e = (100 * v - 100 * v.sum() / n * q["n"]) / n
                u[p, nm] = dict(zip(q["match_id"], e))
        row = [k, r[1][0], r[0][0], r[1][1], r[0][1], r[1][2], r[0][2]]
        for nm, d in (("a", r[1][1] - r[0][1]), ("b", r[1][2] - r[0][2]), ("net", r[1][1] - r[0][1] - r[1][2] + r[0][2])):
            m = set(u[1, nm]) | set(u[0, nm])
            se = sum((u[1, nm].get(i, 0) - u[0, nm].get(i, 0)) ** 2 for i in m) ** .5
            row += [d, d - 1.96 * se, d + 1.96 * se]
        rows.append(row)
    return pl.DataFrame(rows, orient="row", schema=[by, "n_pressed", "n_free", "us_pressed", "us_free", "opp_pressed", "opp_free",
                                                    "gain", "gain_lo", "gain_hi", "risk", "risk_lo", "risk_hi", "net", "net_lo", "net_hi"])


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--match", type=int, default=3754290)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE VIEW s AS SELECT * FROM '{a.pq}/silver.parquet'")
    c.sql(MOMENT)
    pl.Config.set_tbl_cols(20), pl.Config.set_tbl_width_chars(220), pl.Config.set_tbl_rows(40), pl.Config.set_tbl_hide_column_data_types(True)

    # 1. đường cong theo vùng: bốn giải 2015/16, kiểm lại trên mọi trận khác, và lượt cầm bóng đã ổn định
    parts = [diff(c, w).with_columns(pl.lit(t).alias("data")) for t, w in (
        ("big4_2015_16", "big4"), ("other_matches", "NOT big4"), ("big4_settled_8s", "big4 AND settled"))]
    parts.append(diff(c, "big4", a="xg_us", b="xg_opp").with_columns(pl.lit("big4_xg").alias("data")))
    z = pl.concat(parts)
    z.write_csv(f"{a.out}/bq2_zone.csv", float_precision=4)
    print(z.select("data", "zone", "n_pressed", "n_free", "us_pressed", "us_free", "opp_pressed", "opp_free", "net", "net_lo", "net_hi"))

    # hai dải để ra quyết định: trong 30 đơn vị đầu của đối thủ, và từ 30 tới 70
    c.sql("CREATE VIEW band AS SELECT *, CASE WHEN x<30 THEN '0-30' WHEN x<70 THEN '30-70' ELSE '70-80' END band FROM mo")
    bd = pl.concat([diff(c, w, by="band", src="band").with_columns(pl.lit(t).alias("data")) for t, w in (("big4_2015_16", "big4"), ("other_matches", "NOT big4"), ("big4_settled_8s", "big4 AND settled"))])
    bd.write_csv(f"{a.out}/bq2_band.csv", float_precision=3)
    print(bd)

    # 2. gộp 1/3 sân nhà đối thủ (x<40): lợi, rủi ro, và chuyện gì xảy ra khi bị vượt qua
    o = diff(c, "big4 AND x<40", by="1")
    print(o)
    br = c.sql("""SELECT pressed, count(*) n, 100*avg(prog) pct_reach_final_third, 100*avg(shot_opp) FILTER (prog=1) shot_if_reached,
                  100*avg(shot_us) shot_us, 100*avg(shot_opp) shot_opp FROM mo WHERE big4 AND x<40 GROUP BY 1 ORDER BY 1""").pl()
    br.write_csv(f"{a.out}/bq2_broken_press.csv", float_precision=3)
    print(br)
    # cùng trận, cùng đội ép, cùng vùng: loại khác biệt giữa các đội
    st = c.sql("""WITH g AS (SELECT match_id, us, zone, pressed, count(*) n, avg(shot_us) a, avg(shot_opp) b FROM mo WHERE big4 AND x<40 GROUP BY ALL)
        SELECT 100*sum(p.n*(p.a-q.a))/sum(p.n) gain, 100*sum(p.n*(p.b-q.b))/sum(p.n) risk FROM g p JOIN g q USING(match_id, us, zone) WHERE p.pressed=1 AND q.pressed=0""").pl()
    print("trong cùng trận, đội, vùng", st)

    # 3. lợi ích có khác nhau ổn định giữa các đối thủ không? nửa đầu với nửa sau mùa
    t = c.sql("""WITH r AS (SELECT match_id, opp, row_number() OVER (PARTITION BY opp ORDER BY date) k FROM (SELECT DISTINCT match_id, opp, date FROM mo WHERE big4)),
        g AS (SELECT opp, any_value(comp_id) comp, (k>19)::int h, avg(shot_us-shot_opp) FILTER (pressed=1) p, avg(shot_us-shot_opp) FILTER (pressed=0) q,
              avg(prog) FILTER (pressed=1) pp FROM mo JOIN r USING(match_id, opp) WHERE big4 AND x<40 GROUP BY opp, h),
        d AS (SELECT opp, h, p-avg(p) OVER (PARTITION BY comp,h) lvl, (p-q)-avg(p-q) OVER (PARTITION BY comp,h) dif, pp-avg(pp) OVER (PARTITION BY comp,h) pg FROM g)
        SELECT corr(a.lvl,b.lvl) r_net_when_pressed, corr(a.dif,b.dif) r_benefit_of_pressing, corr(a.pg,b.pg) r_escape_when_pressed FROM d a JOIN d b USING(opp) WHERE a.h=0 AND b.h=1""").pl()
    t.write_csv(f"{a.out}/bq2_stability.csv", float_precision=3)
    print(t)

    # 4. trước trận tâm điểm: từng đối thủ ở Premier League khi bị ép trên phần sân nhà
    m = c.sql(f"SELECT DISTINCT date, comp_id, home, away FROM s WHERE match_id={a.match}").pl().row(0, named=True)
    opp = diff(c, f"big4 AND comp_id={m['comp_id']} AND x<40 AND date<'{m['date']}'", by="opp")
    names = dict(c.sql(f"SELECT home, any_value(home_name) FROM '{a.pq}/matches.parquet' GROUP BY 1").fetchall())
    opp = opp.with_columns(pl.col("opp").replace_strict(names).alias("team")).sort("net", descending=True)
    opp.write_csv(f"{a.out}/bq2_pre_match.csv", float_precision=3)
    print(opp.select("team", "n_pressed", "us_pressed", "us_free", "opp_pressed", "opp_free", "net", "net_lo", "net_hi"))
    f = c.sql(f"SELECT us, pressed, (x<40) own_third, count(*) n, sum(shot_us) shot_us, sum(shot_opp) shot_opp FROM mo WHERE match_id={a.match} GROUP BY ALL ORDER BY ALL").pl()
    f.with_columns(pl.col("us").replace_strict(names)).write_csv(f"{a.out}/bq2_focus_actual.csv")
    print(f)

    # 5. three-sixty: số người ép quanh bóng có đổi hậu quả không (cùng vùng x)
    c.sql(f"CREATE TABLE j AS SELECT mo.*, f.opp15, f.opp10, f.n_opp, f.vis_max_x, f.ax FROM mo JOIN read_parquet('{a.pq}/frames360/*.parquet') f USING(eid) WHERE x<40 AND pressed=1")
    q = c.sql("""SELECT CASE WHEN opp15<=1 THEN '0-1' WHEN opp15<=3 THEN '2-3' ELSE '4+' END near15, zone, count(*) n, 100*avg(shot_us) shot_us, 100*avg(shot_opp) shot_opp,
                 100*avg(prog) reach_final_third FROM j GROUP BY 1,2 ORDER BY 2,1""").pl()
    q.write_csv(f"{a.out}/bq2_360_near_ball.csv", float_precision=2)
    print(q)
    c.sql("CREATE VIEW j2 AS SELECT * EXCLUDE pressed, (opp15>=4)::int pressed FROM j")
    print("360: ép từ 4 người trong 15 yard so với ít hơn, theo vùng", diff(c, "true", src="j2").select("zone", "n_pressed", "n_free", "gain", "gain_lo", "gain_hi", "risk", "risk_lo", "risk_hi", "net", "net_lo", "net_hi"))
    print(c.sql("""SELECT count(*) frames, count(DISTINCT match_id) matches, avg((vis_max_x>=110)::int) sees_goal_area, median(vis_max_x-ax) yards_ahead_visible,
                   avg(n_opp) opponents_visible FROM j""").pl())


if __name__ == "__main__":
    main()
