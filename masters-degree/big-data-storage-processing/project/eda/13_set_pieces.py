"""Ứng viên C. Đối thủ đưa phạt góc vào đâu nhiều hơn mức chung của giải?

python3 -I 13_set_pieces.py --pq <thư mục parquet> --out <project/results/eda> [--match 3754290]

Định trước, khi mới chỉ xem phân bố gộp của mọi quả phạt góc (chưa xem theo đội, chưa xem trận tâm điểm):
- 3 biến thể: goc5 (phạt góc, 5 vùng), goc3 (phạt góc, gộp còn 3 vùng), goc_bien5 (thêm đá phạt biên, 5 vùng).
- Trận xếp theo ngày: thứ chẵn để CHỌN (đúng trừ đối chứng lớn nhất), thứ lẻ để KIỂM.
- Đứng vững khi nửa KIỂM đạt cả bốn: đúng >= 55%; hơn đối chứng, 95% không chứa 0; số quả thật / mức chung,
  95% trên 1; r nửa mùa cao hơn phân vị 95 của xáo trộn.
Đối chứng: cùng vùng bị báo, cùng mức chung, nhưng chấm trên mọi trận của các đội khác trong giải.
BQ1 được chấm lại bằng đúng thước này để so.
"""
import argparse

import duckdb
import numpy as np
import polars as pl

ZONES = ["ngắn", "cột gần", "trước khung thành", "cột xa", "ngoài vòng cấm"]
# ny: y của điểm cuối sau khi lật để quả nào cũng đá từ phía y = 0; cột dọc ở 36 và 44
ZONE = "CASE WHEN ny<18 THEN 0 WHEN end_x<102 THEN 4 WHEN ny<36 THEN 1 WHEN ny<=44 THEN 2 ELSE 3 END"
GROUP3 = ["ngắn hoặc ngoài vòng cấm", "cột gần", "trước khung thành và cột xa"]
LANE = "CASE WHEN y<18 THEN 0 WHEN y<30 THEN 1 WHEN y<=50 THEN 2 WHEN y<=62 THEN 3 ELSE 4 END"
ENTRY = """team=poss_team AND ((type='Pass' AND outcome IS NULL AND coalesce(subtype,'') NOT IN ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')) OR type='Carry')
  AND end_x>=102 AND end_y BETWEEN 18 AND 62 AND NOT (x>=102 AND y BETWEEN 18 AND 62)"""
MIN_MATCHES, MIN_KICKS, Z_ALERT, PERMS = 5, 20, 2.0, 200


def load(c, pq, where):
    c.sql(f"""CREATE OR REPLACE TABLE e AS SELECT s.* REPLACE (s.team*1000+s.season_id AS team, s.home*1000+s.season_id AS home, s.away*1000+s.season_id AS away, s.poss_team*1000+s.season_id AS poss_team), t.technique
        FROM '{pq}/silver.parquet' s LEFT JOIN (SELECT eid, technique FROM read_parquet('{pq}/events/*.parquet') WHERE technique IS NOT NULL AND type='Pass') t USING(eid)
        WHERE period<=2 AND {where}""")
    c.sql(f"""CREATE OR REPLACE TABLE k AS SELECT *, {ZONE} zone FROM (SELECT *, CASE WHEN y>40 THEN 80-end_y ELSE end_y END ny, CASE WHEN subtype='Corner' THEN 'goc' ELSE 'bien' END kind
        FROM e WHERE type='Pass' AND (subtype='Corner' OR (subtype='Free Kick' AND x>=80 AND (y<18 OR y>62))))""")
    c.sql(f"CREATE OR REPLACE TABLE ent AS SELECT match_id, team, {LANE} lane FROM e WHERE {ENTRY}")
    d = c.sql("""WITH t AS (SELECT DISTINCT match_id, date, comp_id*1000+season_id comp, unnest([home,away]) team FROM e),
        a AS (SELECT match_id, team, kind, zone, count(*) n FROM k GROUP BY ALL), b AS (SELECT match_id, team, lane, count(*) n FROM ent GROUP BY ALL)
        SELECT t.*, """ + ",".join(f"coalesce((SELECT sum(n) FROM a WHERE a.match_id=t.match_id AND a.team=t.team AND kind='{q}' AND zone={z}),0)::DOUBLE {q}{z}" for q in ("goc", "bien") for z in range(5))
              + "," + ",".join(f"coalesce((SELECT sum(n) FROM b WHERE b.match_id=t.match_id AND b.team=t.team AND lane={z}),0)::DOUBLE l{z}" for z in range(5)) + " FROM t ORDER BY date, match_id, team").pl()
    G, B, L = (d.select([f"{q}{z}" for z in range(5)]).to_numpy() for q in ("goc", "bien", "l"))
    return d, {"goc5": G, "goc3": np.stack([G[:, 0] + G[:, 4], G[:, 1], G[:, 2] + G[:, 3]], 1), "goc_bien5": G + B, "BQ1 (để so)": L}


def lean(Z, past, league):
    """Như BQ1: tỉ trọng, mức chung của các đội khác, z (sai số gom theo trận)."""
    L, T = Z[league].sum(0) / Z[league].sum(), Z[past].sum(1)
    S, n = Z[past].sum(0) / T.sum(), len(past)
    se = np.sqrt(((Z[past] - S * T[:, None]) ** 2).sum(0) * n / (n - 1)) / T.sum()
    return S, L, np.divide(S - L, se, out=np.zeros(len(S)), where=se > 0)


def walk(Z, team, comp, date):
    """Mỗi đội-trận: chọn vùng từ các trận trước ngày đó, chấm trên trận đó và trên đối chứng."""
    T, out = Z.sum(1), []
    share = np.divide(Z, T[:, None], out=np.zeros_like(Z), where=T[:, None] > 0)
    for i in range(len(Z)):
        past = np.where((team == team[i]) & (date < date[i]))[0]
        if len(past) < MIN_MATCHES or T[past].sum() < MIN_KICKS:
            continue
        S, L, z = lean(Z, past, np.where((comp == comp[i]) & (date < date[i]) & (team != team[i]))[0])
        q = int((S - L).argmax())
        oth = (comp == comp[i]) & (team != team[i]) & (T > 0)
        out.append((i, q, z[q], T[i], Z[i, q], L[q] * T[i], share[i, q] > L[q], (share[oth, q] > L[q]).mean()))
    return np.array(out, dtype=float)


def half_r(Z, team, comp, by_zone=False):
    s = [[], []]
    for t in np.unique(team):
        ix = np.where(team == t)[0]
        lg = comp == comp[ix[0]]
        for h, part in enumerate((ix[:len(ix) // 2], ix[len(ix) // 2:])):
            s[h].append(Z[part].sum(0) / max(Z[part].sum(), 1) - Z[lg].sum(0) / Z[lg].sum())
    a, b = np.array(s[0]), np.array(s[1])
    return [np.corrcoef(a[:, j], b[:, j])[0, 1] for j in range(Z.shape[1])] if by_zone else np.corrcoef(a.ravel(), b.ravel())[0, 1]


def score(o, mid, rng):
    """Chấm các đội-trận bị báo; khoảng 95% lấy lại mẫu theo trận."""
    al = o[(o[:, 2] >= Z_ALERT) & (o[:, 3] > 0)]
    g = np.unique(mid[al[:, 0].astype(int)], return_inverse=True)[1]
    M = np.stack([np.bincount(g, v) for v in (np.ones(len(al)), al[:, 6], al[:, 7], al[:, 4], al[:, 5])], 1)
    b = np.array([M[rng.integers(0, len(M), len(M))].sum(0) for _ in range(2000)])
    q = lambda v: np.percentile(v, [2.5, 97.5])
    no = o[(o[:, 2] < Z_ALERT) & (o[:, 3] > 0)]
    return (len(o), (o[:, 2] >= Z_ALERT).mean(), len(al), al[:, 6].mean(), al[:, 7].mean(), *q((b[:, 1] - b[:, 2]) / b[:, 0]), al[:, 4].sum() / al[:, 5].sum(), *q(b[:, 3] / b[:, 4]),
            no[:, 6].mean(), no[:, 7].mean(), no[:, 4].sum() / no[:, 5].sum())


def evaluate(d, V, data, rng, halves):
    team, comp, date, mid = (d[k].to_numpy() for k in ("team", "comp", "date", "match_id"))
    order = {m: i for i, m in enumerate(d["match_id"].unique(maintain_order=True))}
    odd = np.array([order[m] % 2 for m in mid]) == 1
    rows, zones = [], []
    for name, Z in V.items():
        o = walk(Z, team, comp, date)
        r, rs, flagged = half_r(Z, team, comp), [], []
        for j in range(PERMS):
            Zp = Z.copy()
            for k in np.unique(comp):
                ix = np.where(comp == k)[0]
                Zp[ix] = Z[rng.permutation(ix)]
            rs.append(half_r(Zp, team, comp))
            if j < 20:
                flagged.append((walk(Zp, team, comp, date)[:, 2] >= Z_ALERT).mean())
        i = o[:, 0].astype(int)
        for hn, m in ((("chọn", ~odd[i]), ("kiểm", odd[i])) if halves else ()) + (("tất cả", odd[i] >= 0),):
            rows.append((data, name, hn, *score(o[m], mid, rng), np.mean(flagged), r, np.percentile(rs, 95)))
        lab = {3: GROUP3, 5: ZONES}[Z.shape[1]] if name != "BQ1 (để so)" else [f"làn {j}" for j in range(5)]
        for j, rz in enumerate(half_r(Z, team, comp, True)):
            t = o[(o[:, 1] == j) & (o[:, 2] >= Z_ALERT) & (o[:, 3] > 0)]
            zones.append((data, name, lab[j], Z[:, j].sum() / Z.sum(), rz, len(t), t[:, 6].mean() if len(t) else None, t[:, 7].mean() if len(t) else None, t[:, 4].sum() / t[:, 5].sum() if len(t) else None))
    return rows, zones


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--match", type=int, default=3754290)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    rng = np.random.default_rng(0)

    d2, V2 = load(c, a.pq, f"NOT big4 AND (comp_id, season_id) IN (SELECT (comp_id, season_id) FROM '{a.pq}/matches.parquet' GROUP BY comp_id, season_id HAVING count(*)>=100)")
    other = evaluate(d2, V2, "giải khác", rng, False)
    d, V = load(c, a.pq, "big4")
    main_ = evaluate(d, V, "bốn giải", rng, True)
    cols = ["data", "variant", "half", "team_matches", "share_alert", "alerts_scored", "hit", "hit_control", "diff_lo", "diff_hi", "kicks_vs_expected", "ratio_lo", "ratio_hi",
            "hit_no_alert", "control_no_alert", "ratio_no_alert", "share_alert_shuffled", "r_half_season", "r_shuffled_p95"]
    r = pl.DataFrame(main_[0] + other[0], orient="row", schema=cols)
    r = r.with_columns(passes=(pl.col("hit") >= .55) & (pl.col("diff_lo") > 0) & (pl.col("ratio_lo") > 1) & (pl.col("r_half_season") > pl.col("r_shuffled_p95")))
    best = r.filter((pl.col("half") == "chọn") & pl.col("variant").str.starts_with("goc")).with_columns(x=pl.col("hit") - pl.col("hit_control")).sort("x", descending=True)["variant"][0]
    r = r.with_columns(selected=pl.col("variant") == best)
    r.write_csv(f"{a.out}/bq_setpiece_validation.csv", float_precision=4)
    z = pl.DataFrame(main_[1] + other[1], orient="row", schema=["data", "variant", "zone", "share", "r_half_season", "alerts_scored", "hit", "hit_control", "kicks_vs_expected"], infer_schema_length=None)
    z.write_csv(f"{a.out}/bq_setpiece_by_zone.csv", float_precision=4)

    # mỗi vùng đáng giá bao nhiêu: cú sút (không tính phạt đền) của bên đá trong 10 và 15 giây sau
    c.sql("""CREATE TABLE val AS SELECT k.match_id, k.team, k.eid, kind, zone, technique, k.outcome IS NULL ok,
        coalesce(sum(s.xg) FILTER (s.ts_ms-k.ts_ms<=10000),0) xg10, coalesce(sum(s.xg),0) xg15, count(s.idx) n15, count(*) FILTER (s.outcome='Goal') g15
        FROM k LEFT JOIN (SELECT match_id, team, period, idx, ts_ms, xg, outcome FROM e WHERE type='Shot' AND subtype<>'Penalty') s
        ON s.match_id=k.match_id AND s.team=k.team AND s.period=k.period AND s.idx>k.idx AND s.ts_ms-k.ts_ms<=15000 GROUP BY k.match_id, k.team, k.eid, kind, zone, technique, k.outcome""")
    agg = """count(*) kicks, avg(ok::int) completed, avg((n15>0)::int) shot_rate_15s, avg(xg10)::DOUBLE xg_10s, avg(xg15)::DOUBLE xg_15s, 1.96*stddev(xg15)/sqrt(count(*)) xg_15s_ci, sum(g15)::DOUBLE/count(*) goals_15s"""
    v = c.sql(f"SELECT kind, zone::VARCHAR grp, {agg} FROM val GROUP BY 1,2 UNION ALL SELECT kind, coalesce(technique,'không ghi') grp, {agg} FROM val WHERE kind='goc' AND zone IN (1,2,3) GROUP BY 1,2 UNION ALL SELECT kind, 'tất cả', {agg} FROM val GROUP BY 1 ORDER BY 1,2").pl()
    v = v.with_columns(pl.col("grp").replace({str(i): n for i, n in enumerate(ZONES)}), share=pl.when(pl.col("grp").str.contains(r"^\d$")).then(pl.col("kicks") / pl.col("kicks").filter(pl.col("grp").str.contains(r"^\d$")).sum().over("kind")))
    v.write_csv(f"{a.out}/bq_setpiece_zone_value.csv", float_precision=4)
    cov = c.sql("""SELECT count(*) shots, sum(xg) xg, sum(xg*g)/sum(xg) after_corner, sum(xg*greatest(g,b))/sum(xg) after_corner_or_wide_fk FROM (SELECT s.xg,
        EXISTS(SELECT 1 FROM k WHERE k.match_id=s.match_id AND k.team=s.team AND k.period=s.period AND k.idx<s.idx AND s.ts_ms-k.ts_ms<=15000 AND kind='goc')::int g,
        EXISTS(SELECT 1 FROM k WHERE k.match_id=s.match_id AND k.team=s.team AND k.period=s.period AND k.idx<s.idx AND s.ts_ms-k.ts_ms<=15000 AND kind='bien')::int b
        FROM e s WHERE type='Shot' AND subtype<>'Penalty' AND play_pattern IN ('From Corner','From Free Kick'))""").pl()
    # phạt góc xoáy vào: chỉ mô tả, không phải biến thể
    tech = c.sql("""SELECT corr(a, b) r, count(*) teams FROM (SELECT team, avg((technique='Inswinging')::int) FILTER (h=0) a, avg((technique='Inswinging')::int) FILTER (h=1) b
        FROM (SELECT team, technique, ntile(2) OVER (PARTITION BY team ORDER BY date, match_id, idx) - 1 h FROM k WHERE kind='goc' AND zone IN (1,2,3) AND technique IS NOT NULL) GROUP BY team)""").pl()

    # trước trận tâm điểm: mọi đội trong giải, đủ ba biến thể
    team, comp, date, mid = (d[k].to_numpy() for k in ("team", "comp", "date", "match_id"))
    names = {t * 1000 + s: n for t, s, n in c.sql(f"SELECT DISTINCT home, season_id, home_name FROM '{a.pq}/matches.parquet'").fetchall()}
    i0, rows = np.where(mid == a.match)[0], []
    D, cp = date[i0[0]], comp[i0[0]]
    for name in ("goc5", "goc3", "goc_bien5"):
        Z = V[name]
        for t in np.unique(team[comp == cp]):
            past = np.where((team == t) & (date < D))[0]
            S, L, zz = lean(Z, past, np.where((comp == cp) & (date < D) & (team != t))[0])
            q = int((S - L).argmax())
            act = Z[(mid == a.match) & (team == t)]
            for j in range(Z.shape[1]):
                rows.append((name, names[t], len(past), Z[past].sum(), {3: GROUP3, 5: ZONES}[Z.shape[1]][j], S[j], L[j], S[j] - L[j], zz[j], j == q and bool(zz[j] >= Z_ALERT), act[0, j] if len(act) else None))
    pre = pl.DataFrame(rows, orient="row", schema=["variant", "team", "matches", "kicks", "zone", "share", "league_share", "excess", "z", "answer", "in_focus_match"], infer_schema_length=None)
    pre.write_csv(f"{a.out}/bq_setpiece_pre_match.csv", float_precision=4)
    f = c.sql(f"""SELECT k.period, k.minute+1 AS minute, k.team, l.player_name taker, k.kind, k.zone, k.technique, k.outcome, round(k.x,1) x, round(k.y,1) y, round(k.end_x,1) end_x, round(k.end_y,1) end_y, v.n15 shots_15s, v.xg15::DOUBLE xg_15s, v.g15 goals_15s
        FROM k JOIN val v USING(eid) LEFT JOIN (SELECT DISTINCT match_id, player, player_name FROM read_parquet('{a.pq}/lineups.parquet')) l ON l.match_id=k.match_id AND l.player=k.player WHERE k.match_id={a.match} ORDER BY k.idx""").pl()
    f = f.with_columns(pl.col("team").replace_strict(names), pl.col("zone").replace_strict(dict(enumerate(ZONES))))
    f.write_csv(f"{a.out}/bq_setpiece_focus.csv", float_precision=3)
    with pl.Config(tbl_rows=60, tbl_cols=30, tbl_width_chars=260, tbl_hide_column_data_types=True, float_precision=3, fmt_str_lengths=30):
        print("được chọn:", best)
        for x in (r.select(cols[:13]), r.select(["data", "variant", "half", *cols[13:], "passes"]), z, v, cov, tech, pre.filter(pl.col("team") == "Leicester City"), pre.filter("answer"), f):
            print(x)


if __name__ == "__main__":
    main()
