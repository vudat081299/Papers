"""BQ1. Đối thủ đưa bóng vào vòng cấm từ làn nào nhiều hơn mức chung của giải?

python3 -I 06_bq1.py --pq <thư mục parquet> --out <project/results/eda> [--match 3754290]

Đơn vị đếm: lượt vào vòng cấm (box entry). Định nghĩa đầy đủ ở docs/bq.md.
"""
import argparse

import duckdb
import numpy as np
import polars as pl

LANES = ["cánh trái", "nách trái", "trung lộ", "nách phải", "cánh phải"]  # nhìn theo hướng tấn công
LANE = "CASE WHEN y<18 THEN 0 WHEN y<30 THEN 1 WHEN y<=50 THEN 2 WHEN y<=62 THEN 3 ELSE 4 END"
ENTRY = """period<=2 AND team=poss_team
  AND ((type='Pass' AND outcome IS NULL AND coalesce(subtype,'') NOT IN ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')) OR type='Carry')
  AND end_x>=102 AND end_y BETWEEN 18 AND 62 AND NOT (x>=102 AND y BETWEEN 18 AND 62)"""
MIN_MATCHES, Z_ALERT = 5, 2.0


def lean(Z, past, league):
    """Tỉ trọng 5 làn của đội, mức chung, phần vượt, z (sai số gom theo trận)."""
    L = Z[league].sum(0) / Z[league].sum()
    T = Z[past].sum(1)
    S = Z[past].sum(0) / T.sum()
    n = len(past)
    se = np.sqrt(((Z[past] - S * T[:, None]) ** 2).sum(0) * n / (n - 1)) / T.sum()
    z = np.divide(S - L, se, out=np.zeros(5), where=se > 0)
    return S, L, S - L, z


def walk_forward(Z, team, comp, date):
    """Với mỗi đội-trận: chọn làn chỉ từ các trận trước ngày đó, rồi chấm trên trận đó."""
    out = []
    for i in range(len(Z)):
        past = np.where((team == team[i]) & (date < date[i]))[0]
        if len(past) < MIN_MATCHES or Z[i].sum() == 0:
            continue
        league = np.where((comp == comp[i]) & (date < date[i]) & (team != team[i]))[0]
        S, L, ex, z = lean(Z, past, league)
        k = int(ex.argmax())
        out.append((i, k, ex[k], z[k], Z[i, k], L[k] * Z[i].sum(), Z[i, k] / Z[i].sum() > L[k]))
    return np.array(out, dtype=float)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--match", type=int, default=3754290)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE TABLE e AS SELECT * FROM '{a.pq}/silver.parquet' WHERE big4")
    c.sql(f"CREATE TABLE ent AS SELECT match_id, period, idx, ts_ms, team, type, x, y, {LANE} lane FROM e WHERE {ENTRY}")
    c.sql("CREATE TABLE sho AS SELECT match_id, period, idx, ts_ms, team, xg FROM e WHERE type='Shot' AND subtype='Open Play' AND period<=2")

    # mỗi làn nguy hiểm tới đâu, và bao nhiêu cú sút đi qua một lượt vào vòng cấm
    val = c.sql("""SELECT lane, count(*) entries, avg((k>0)::int) shot_rate_15s, avg(xg15) xg_per_entry FROM (
        SELECT n.lane, n.match_id, n.idx, count(s.idx) k, coalesce(sum(s.xg),0) xg15 FROM ent n LEFT JOIN sho s
        ON s.match_id=n.match_id AND s.team=n.team AND s.period=n.period AND s.idx>n.idx AND s.ts_ms-n.ts_ms<=15000 GROUP BY ALL) GROUP BY 1 ORDER BY 1""").pl()
    val = val.with_columns(pl.col("lane").replace_strict(dict(enumerate(LANES))).alias("lane_name"), (pl.col("entries") / pl.col("entries").sum()).alias("share"))
    val.write_csv(f"{a.out}/bq1_lane_value.csv", float_precision=4)
    cov = c.sql("""SELECT count(*) shots, avg(hit) share_shots, sum(xg*hit)/sum(xg) share_xg FROM (SELECT s.xg, EXISTS(SELECT 1 FROM ent n
        WHERE n.match_id=s.match_id AND n.team=s.team AND n.period=s.period AND n.idx<s.idx AND s.ts_ms-n.ts_ms<=15000)::int hit FROM sho s)""").pl()
    print(val, cov)

    d = c.sql(f"""WITH t AS (SELECT DISTINCT match_id, date, comp_id, home, away, unnest([home,away]) team FROM e)
        SELECT t.*, {','.join(f"count(n.idx) FILTER (n.lane={k}) z{k}" for k in range(5))}
        FROM t LEFT JOIN ent n USING(match_id, team) GROUP BY ALL ORDER BY date, match_id, team""").pl()
    Z = d.select([f"z{k}" for k in range(5)]).to_numpy().astype(float)
    team, comp, date, mid = (d[k].to_numpy() for k in ("team", "comp_id", "date", "match_id"))
    names = dict(c.sql(f"SELECT home, any_value(home_name) FROM '{a.pq}/matches.parquet' GROUP BY 1").fetchall())

    # ổn định: nửa đầu mùa với nửa sau mùa; chấm trước-sau; so với xáo trộn trận trong giải
    def half_r(Z):
        s = []
        for h in (0, 1):
            m = []
            for t in np.unique(team):
                ix = np.where(team == t)[0]
                ix = ix[:19] if h == 0 else ix[19:]
                lg = np.where(comp == comp[ix[0]])[0]
                m.append(Z[ix].sum(0) / Z[ix].sum() - Z[lg].sum(0) / Z[lg].sum())
            s.append(np.ravel(m))
        return np.corrcoef(*s)[0, 1]

    def score(o, tag):
        res = []
        for lab, m in (("mọi trận", o[:, 3] > -9), ("z<2: không lệch rõ", o[:, 3] < Z_ALERT), ("z>=2: lệch rõ", o[:, 3] >= Z_ALERT), ("z>=3", o[:, 3] >= 3)):
            s = o[m]
            res.append((tag, lab, len(s), len(s) / len(o), s[:, 6].mean(), s[:, 4].sum() / s[:, 5].sum()))
        return res

    rng = np.random.default_rng(0)
    res, rs = score(walk_forward(Z, team, comp, date), "dữ liệu thật"), []
    perm = []
    for _ in range(20):
        Zp = Z.copy()
        for k in np.unique(comp):
            ix = np.where(comp == k)[0]
            Zp[ix] = Z[rng.permutation(ix)]
        rs.append(half_r(Zp))
        perm.append(walk_forward(Zp, team, comp, date))
    res += score(np.concatenate(perm), "xáo trộn trận trong giải (20 lần)")
    out = pl.DataFrame(res, orient="row", schema=["data", "group", "team_matches", "share", "hit_rate", "entries_vs_expected"])
    out.write_csv(f"{a.out}/bq1_validation.csv", float_precision=4)
    print(out, "split-half r", round(half_r(Z), 3), "xáo trộn", round(float(np.mean(rs)), 3))

    # bảng cho mọi đội trước trận tâm điểm
    i0 = np.where(mid == a.match)[0]
    D, cp = date[i0[0]], comp[i0[0]]
    rows = []
    for t in np.unique(team[comp == cp]):
        past = np.where((team == t) & (date < D))[0]
        lg = np.where((comp == cp) & (date < D) & (team != t))[0]
        S, L, ex, z = lean(Z, past, lg)
        for k in range(5):
            rows.append((names[t], len(past), LANES[k], Z[past, k].sum(), Z[past, k].sum() / len(past), S[k], L[k], ex[k], z[k], bool(k == ex.argmax() and z[k] >= Z_ALERT)))
    pre = pl.DataFrame(rows, orient="row", schema=["team", "matches", "lane", "entries", "entries_per_match", "share", "league_share", "excess", "z", "answer"])
    pre.write_csv(f"{a.out}/bq1_pre_match.csv", float_precision=4)
    # điểm mù của box entry: cú sút từ bóng chết (phạt góc, đá phạt), không thuộc làn nào
    c.sql("CREATE TABLE sp AS SELECT match_id, team, comp_id, date, xg, (play_pattern IN ('From Corner','From Free Kick'))::int sp FROM e WHERE type='Shot' AND subtype<>'Penalty' AND period<=2")
    print(c.sql("SELECT count(*) shots, avg(sp) share_shots, sum(xg*sp)/sum(xg) share_xg FROM sp").pl())
    print(c.sql("""WITH r AS (SELECT match_id, team, row_number() OVER (PARTITION BY team ORDER BY date) k FROM (SELECT DISTINCT match_id, team, date FROM e WHERE team IS NOT NULL)),
        g AS (SELECT team, any_value(comp_id) comp, (k>19)::int h, avg(sp) v FROM sp JOIN r USING(match_id, team) GROUP BY team, h),
        d AS (SELECT team, h, v-avg(v) OVER (PARTITION BY comp, h) v FROM g) SELECT corr(a.v, b.v) r_set_piece_share_half_season FROM d a JOIN d b USING(team) WHERE a.h=0 AND b.h=1""").pl())
    s = c.sql(f"""SELECT team, count(*) shots, 100*avg(sp) pct_shots_set_piece, 100*sum(xg*sp)/sum(xg) pct_xg_set_piece, sum(xg*sp)/count(DISTINCT match_id) xg_set_piece_per_match
        FROM sp WHERE comp_id={cp} AND date<'{D}' GROUP BY 1 ORDER BY 3 DESC""").pl().with_columns(pl.col("team").replace_strict(names))
    s.write_csv(f"{a.out}/bq1_set_piece_pre_match.csv", float_precision=3)
    print(s)
    act = pl.DataFrame([(names[team[i]], LANES[k], Z[i, k], Z[i, k] / Z[i].sum()) for i in i0 for k in range(5)], orient="row", schema=["team", "lane", "entries", "share"])
    act.write_csv(f"{a.out}/bq1_focus_actual.csv", float_precision=4)
    d.with_columns(pl.col("team").replace_strict(names).alias("team_name")).filter(pl.col("comp_id") == cp).select(
        "match_id", "date", "team", "team_name", *[f"z{k}" for k in range(5)]).write_csv(f"{a.out}/bq1_entries_pl.csv")
    with pl.Config(tbl_rows=30, tbl_cols=12):
        print(pre.filter(pl.col("team").is_in([names[team[i]] for i in i0])), act, pre.filter("answer"))


if __name__ == "__main__":
    main()
