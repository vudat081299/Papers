"""BQ3. Đối thủ lấn sân: nhất thời hay đã thành thế trận?

python3 -I 08_bq3.py --pq <thư mục parquet> --out <project/results/eda> [--match 3754290]

Độ lấn sân mỗi phút D = số Pass của đối thủ có x>=80 trừ số Pass của ta có x>=80.
Vàng: 5 phút qua vượt mức thường từ 10 đường chuyền. Đỏ: vàng và 15 phút qua vượt từ 20.
Mức thường chỉ lấy từ các trận trước ngày thi đấu. Định nghĩa đầy đủ ở docs/bq.md.
"""
import argparse

import duckdb
import numpy as np
import polars as pl

L, T5, T15, MIN_MATCHES = 45, 10, 20, 5


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--match", type=int, default=3754290)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE VIEW s AS SELECT * FROM '{a.pq}/silver.parquet' WHERE big4 AND period<=2")
    d = c.sql("""SELECT match_id, date, home, away, period-1 p, least(ts_ms//60000,64)::int k, (team=away)::int s,
        sum((type='Pass' AND x>=80)::int)::DOUBLE f3, sum((type='Shot' AND subtype<>'Penalty')::int)::DOUBLE sh,
        coalesce(sum(xg) FILTER (type='Shot' AND subtype<>'Penalty'),0)::DOUBLE xg,
        sum(((type='Shot' AND outcome='Goal') OR type='Own Goal For')::int)::DOUBLE g
        FROM s WHERE team IS NOT NULL GROUP BY ALL""").pl()
    ms = d.select("match_id", "date", "home", "away").unique().sort("date", "match_id")
    n, mi = len(ms), {m: i for i, m in enumerate(ms["match_id"])}
    date, team = ms["date"].to_numpy(), ms.select("home", "away").to_numpy()
    A = np.zeros((n, 2, 2, 65, 4))  # trận, bên (0 nhà, 1 khách), hiệp, phút, (f3, sh, xg, g)
    A[[mi[m] for m in d["match_id"]], d["s"], d["p"], d["k"]] = d.select("f3", "sh", "xg", "g").to_numpy()
    D = A[:, ::-1, ..., 0] - A[..., 0]  # nhìn từ "ta": đối thủ trừ ta

    # mức thường: nửa hiệu giữa độ lấn sân trung bình của ta và của đối thủ, từ >=5 trận trước
    rate = D[..., :L].sum((2, 3)) / 90
    prior = np.full((n, 2), np.nan)
    for t in np.unique(team):
        ix = sorted((date[i], i, s) for i, s in zip(*np.where(team == t)))
        for j, (_, i, s) in enumerate(ix):
            if j >= MIN_MATCHES:
                prior[i, s] = np.mean([rate[x, y] for _, x, y in ix[:j]])
    exp = (prior - prior[:, ::-1]) / 2

    cum = np.concatenate([np.zeros((*D.shape[:3], 1)), D.cumsum(3)], 3)
    ks = np.arange(L)
    back = lambda w: np.where(ks + 1 >= w, cum[..., ks + 1] - cum[..., np.maximum(ks + 1 - w, 0)], np.nan)
    e = exp[:, :, None, None]
    R5, R15 = back(5) - 5 * e, back(15) - 15 * e
    yellow = R5 >= T5
    red = yellow & (R15 >= T15)

    # chấm: 10 phút kế tiếp trong cùng hiệp, chỉ những phút đủ cả hai cửa sổ
    ca = np.concatenate([np.zeros((*A.shape[:3], 1, 4)), A.cumsum(3)], 3)[:, ::-1]
    fut = lambda C: np.where((ks + 11 <= L).reshape((-1,) + (1,) * (C.ndim - 4)), C[:, :, :, np.minimum(ks + 11, L)] - C[:, :, :, ks + 1], np.nan)
    F, Fd = fut(ca), fut(cum) - 10 * e
    el = ~np.isnan(R15) & ~np.isnan(Fd)
    teams = (~np.isnan(exp)).sum()

    def episodes(x):
        cnt = np.zeros((n, 2))
        for p in (0, 1):
            gap = np.full((n, 2), 99)
            for k in range(L):
                cnt += x[:, :, p, k] & (gap > 5)
                gap = np.where(x[:, :, p, k], 0, gap + 1)
        return cnt

    rng = np.random.default_rng(0)
    perm = rng.permutation(n)
    rows = []
    for name, x in (("mọi phút", np.ones_like(red)), ("không báo", ~yellow), ("vàng", yellow), ("vàng nhưng chưa đỏ", yellow & ~red), ("đỏ", red),
                    ("đỏ của trận khác (đối chứng)", red[perm] & el[perm])):
        m = el & x
        ep = episodes(x & ~np.isnan(R15))
        is_signal = "vàng" in name or "đỏ" in name  # đếm đợt chỉ có nghĩa với báo động
        rows.append((name, int(m.sum()), m.sum() / el.sum(), ep.sum() / teams if is_signal else None, (ep > 0).sum() / teams if is_signal else None,
                     (Fd[m] > 0).mean(), Fd[m].mean(), (F[m][:, 1] > 0).mean(), F[m][:, 2].mean(), (F[m][:, 3] > 0).mean()))
    v = pl.DataFrame(rows, orient="row", schema=["signal", "minutes", "share_minutes", "episodes_per_team_match", "team_matches_with_signal",
                                                 "still_above_normal_next10", "excess_passes_next10", "opp_shot_next10", "opp_xg_next10", "opp_goal_next10"])
    v.write_csv(f"{a.out}/bq3_validation.csv", float_precision=4)
    pl.Config.set_tbl_cols(20), pl.Config.set_tbl_width_chars(230), pl.Config.set_tbl_rows(100), pl.Config.set_tbl_hide_column_data_types(True)
    print("đội-trận có mức thường", teams, v)
    # độ bất định: bootstrap theo trận cho chênh lệch đỏ - không báo
    hit = {}
    for nm, x in (("red", red), ("none", ~yellow), ("yel", yellow & ~red)):
        m = el & x
        hit[nm] = np.stack([m.sum((1, 2, 3)), (m & (Fd > 0)).sum((1, 2, 3)), (m & (F[..., 3] > 0)).sum((1, 2, 3))], 1)
    b = []
    for _ in range(1000):
        i = rng.integers(0, n, n)
        r = {k: h[i].sum(0) for k, h in hit.items()}
        b.append([r["red"][q] / r["red"][0] - r["none"][q] / r["none"][0] for q in (1, 2)] + [r["yel"][q] / r["yel"][0] - r["none"][q] / r["none"][0] for q in (1, 2)])
    print("95% CI đỏ-không (còn lệch, bàn), vàng-không", np.percentile(b, [2.5, 97.5], 0).round(3))
    # có cần cửa sổ 5 phút không: tương quan với độ lấn sân 10 phút sau
    for w in (5, 10, 15):
        x = back(w)
        print("cửa sổ", w, "r với 10 phút sau", round(np.corrcoef(x[el], (Fd + 10 * e)[el])[0, 1], 3))
    print("ngưỡng ứng với phân vị", [(round((R5[el] < T5).mean(), 3)), round((R15[el] < T15).mean(), 3)])

    names = dict(c.sql(f"SELECT home, any_value(home_name) FROM '{a.pq}/matches.parquet' GROUP BY 1").fetchall())
    i = mi[a.match]
    rows = []
    for s in (0, 1):
        for p in (0, 1):
            for k in ks:
                g = ca[i, s, p, k + 1, 3], ca[i, 1 - s, p, k + 1, 3]
                rows.append((names[team[i, s]], p + 1, 45 * p + int(k) + 1, A[i, s, p, k, 0], A[i, 1 - s, p, k, 0], 5 * exp[i, s], back(5)[i, s, p, k], R5[i, s, p, k],
                             R15[i, s, p, k], "đỏ" if red[i, s, p, k] else "vàng" if yellow[i, s, p, k] else "", A[i, s, p, k, 1], A[i, 1 - s, p, k, 1], A[i, s, p, k, 3], A[i, 1 - s, p, k, 3]))
    f = pl.DataFrame(rows, orient="row", schema=["team", "period", "minute_end", "own_f3", "opp_f3", "normal_5min", "tilt_5min", "excess_5min", "excess_15min", "signal",
                                                 "own_shots", "opp_shots", "own_goals", "opp_goals"], infer_schema_length=None)
    f.with_columns(pl.col(pl.Float64).fill_nan(None)).write_csv(f"{a.out}/bq3_focus_timeline.csv", float_precision=2)
    print(f.filter((pl.col("signal") != "") | (pl.col("own_goals") + pl.col("opp_goals") > 0)))
    base = pl.DataFrame({"match_id": ms["match_id"], "date": ms["date"], "home": team[:, 0], "away": team[:, 1], "home_prior_rate": prior[:, 0], "away_prior_rate": prior[:, 1],
                         "home_expected_per_min": exp[:, 0]}).fill_nan(None)
    pl_ids = c.sql("SELECT DISTINCT match_id FROM s WHERE comp_id=2").pl()
    base.join(pl_ids, on="match_id").sort("date", "match_id").write_csv(f"{a.out}/bq3_baseline_pl.csv", float_precision=5)


if __name__ == "__main__":
    main()
