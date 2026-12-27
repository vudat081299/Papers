"""Số để trình bày: ba mức quyết định, mốc so, giá trị mỗi trận, bảng đối thủ của City, dữ liệu vẽ hai trận.

python3 -I 16_present.py --pq <thư mục parquet> --out <project/results/eda>

Làm sau khi đã thấy kết quả và sau phản biện; không đổi định nghĩa BQ nào. Chạy sau 07, 13, 14; trước 15.
Ra: bq_levels.csv     BQ1, BQ4 theo ba mức (z<2, 2<=z<3, z>=3), kèm tỉ lệ báo do may rủi
    bq3_benchmarks.csv BQ3 so với cách đơn giản hơn, và khi ngưỡng tính theo từng ngày
    bq2_metres.csv     BQ2 theo dải 0-20, 20-30, 30-70, tính bằng cú sút và bằng xG
    bq_value.csv       mỗi BQ đáng giá bao nhiêu mỗi trận
    bq_opponents.csv   mọi đối thủ còn lại của City: mức BQ1, BQ4, ba đầu mối của BQ5
    bq_examples.csv    cột BQ1, BQ4 của hai trận minh hoạ;  bq3_examples.csv  BQ3 theo phút của hai trận
"""
import argparse
import importlib.util
import os
import sys

import duckdb
import numpy as np
import polars as pl

sys.dont_write_bytecode = True


def script(name):
    """Dùng lại hàm của script khác (tên bắt đầu bằng số nên không import thường được)."""
    spec = importlib.util.spec_from_file_location("m" + name[:2], os.path.join(os.path.dirname(os.path.abspath(__file__)), name))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


sp, press = script("13_set_pieces.py"), script("07_bq2.py")

LANES = ["cánh trái", "giữa cánh trái và trung lộ", "trung lộ", "giữa cánh phải và trung lộ", "cánh phải"]
LEVEL = lambda z: "Dồn người" if z >= 3 else "Nghiêng nhẹ" if z >= 2 else "Giữ cân, đừng dồn"
US, FOCUS, SECOND, PERMS = 36, 3754290, 3754124, 100


def levels(d, V, rng):
    team, comp, date, mid = (d[k].to_numpy() for k in ("team", "comp", "date", "match_id"))
    order = {m: i for i, m in enumerate(d["match_id"].unique(maintain_order=True))}
    odd = np.array([order[m] % 2 for m in mid]) == 1
    rows = []
    for bq, Z in V.items():
        o = sp.walk(Z, team, comp, date)
        sh = np.zeros((PERMS, 3))
        for j in range(PERMS):
            Zp = Z.copy()
            for k in np.unique(comp):
                ix = np.where(comp == k)[0]
                Zp[ix] = Z[rng.permutation(ix)]
            z = sp.walk(Zp, team, comp, date)[:, 2]
            sh[j] = (z < 2).mean(), ((z >= 2) & (z < 3)).mean(), (z >= 3).mean()
        for half, h in (("cả mùa", np.ones(len(o), bool)), ("kiểm", odd[o[:, 0].astype(int)])):
            q = o[h]
            for j, (lab, m) in enumerate((("Giữ cân, đừng dồn", q[:, 2] < 2), ("Nghiêng nhẹ", (q[:, 2] >= 2) & (q[:, 2] < 3)), ("Dồn người", q[:, 2] >= 3))):
                s = q[m & (q[:, 3] > 0)]
                g = np.unique(mid[s[:, 0].astype(int)], return_inverse=True)[1]
                M = np.stack([np.bincount(g, v) for v in (np.ones(len(s)), s[:, 6], s[:, 7], s[:, 4], s[:, 5])], 1)
                b = np.array([M[rng.integers(0, len(M), len(M))].sum(0) for _ in range(2000)])
                rows.append((bq, half, lab, len(s), m.mean(), sh[:, j].mean(), s[:, 6].mean(), s[:, 7].mean(), *np.percentile((b[:, 1] - b[:, 2]) / b[:, 0], [2.5, 97.5]),
                             s[:, 4].sum() / s[:, 5].sum(), *np.percentile(b[:, 3] / b[:, 4], [2.5, 97.5]), s[:, 4].mean(), (s[:, 4] - s[:, 5]).mean()))
    return pl.DataFrame(rows, orient="row", schema=["bq", "half", "level", "team_matches", "share", "share_by_chance", "hit", "hit_control", "diff_lo", "diff_hi", "vs_expected", "vs_expected_lo", "vs_expected_hi", "per_match", "extra_per_match"])


def pre_match(d, Z, names, opp, day, comp):
    team, cp, date = d["team"].to_numpy(), d["comp"].to_numpy(), d["date"].to_numpy()
    past = np.where((team == opp) & (date < day))[0]
    S, L, z = sp.lean(Z, past, np.where((cp == comp) & (date < day) & (team != opp))[0])
    q = int((S - L).argmax())
    se = np.divide(S - L, z, out=np.full(len(S), np.nan), where=z != 0)
    return [(names[j], Z[past, j].sum(), S[j], L[j], S[j] - L[j], se[j], z[j], j == q) for j in range(len(S))], names[q], S[q], L[q], z[q], len(past)


def bq3(c, rng):
    """D theo phút nhìn từ đội khách (dương = khách lấn); trả về mảng [trận, bên bị lấn, hiệp, phút]."""
    d = c.sql("""SELECT match_id, date, home, away, period-1 p, least(ts_ms//60000,44)::int k, (team=away)::int s, sum((type='Pass' AND x>=80 AND ts_ms<45*60000)::int)::DOUBLE f,
        sum((((type='Shot' AND outcome='Goal') OR type='Own Goal For') AND ts_ms<45*60000)::int)::DOUBLE g FROM e WHERE team IS NOT NULL GROUP BY ALL""").pl()
    ms = d.select("match_id", "date", "home", "away").unique().sort("date", "match_id")
    mi = {m: i for i, m in enumerate(ms["match_id"])}
    A = np.zeros((len(ms), 2, 2, 45, 2))
    A[[mi[m] for m in d["match_id"]], d["s"], d["p"], d["k"]] = d.select("f", "g").to_numpy()
    D, date, team = A[:, ::-1, ..., 0] - A[..., 0], ms["date"].to_numpy(), ms.select("home", "away").to_numpy()
    rate, prior = D.sum((2, 3)) / 90, np.full((len(ms), 2), np.nan)
    for t in np.unique(team):
        ix = sorted((date[i], i, s) for i, s in zip(*np.where(team == t)))
        for j, (_, i, s) in enumerate(ix):
            if j >= 5:
                prior[i, s] = np.mean([rate[x, y] for _, x, y in ix[:j]])
    e = ((prior - prior[:, ::-1]) / 2)[:, :, None, None]
    cum = np.concatenate([np.zeros((*D.shape[:3], 1)), (D - e).cumsum(3)], 3)
    gc = np.concatenate([np.zeros((*D.shape[:3], 1)), A[:, ::-1, ..., 1].cumsum(3)], 3)
    k = np.arange(45)
    back = lambda w: np.where(k + 1 >= w, cum[..., k + 1] - cum[..., np.maximum(k + 1 - w, 0)], np.nan)
    R5, R15, half = back(5), back(15), cum[..., 1:]
    whole = half + np.stack([np.zeros(prior.shape), cum[:, :, 0, 45]], 2)[..., None]
    m = np.arange(14, 35)  # đủ 15 phút trước và 10 phút sau
    ok = np.broadcast_to(~np.isnan(e), (*D.shape[:3], len(m)))
    F, G = cum[..., m + 11] - cum[..., m + 1] > 0, gc[..., m + 11] - gc[..., m + 1] > 0
    r5, r15 = R5[..., m], R15[..., m]
    red = ok & (r5 >= 10) & (r15 >= 20)
    n = red.sum()
    top = lambda v: ok & (v >= np.sort(v[ok])[-n])
    # ngưỡng phân vị 90 chỉ từ các ngày trước
    thr = np.full((len(ms), 2), np.nan)
    allok = np.broadcast_to(~np.isnan(e), R5.shape)
    for day in np.unique(date):
        pr = (date < day)[:, None, None, None] & allok
        a, b = R5[pr & ~np.isnan(R5)], R15[pr & ~np.isnan(R15)]
        if len(a) > 5000:
            thr[date == day] = np.quantile(a, .9), np.quantile(b, .9)
    t5, t15 = (thr[:, j][:, None, None, None] for j in (0, 1))
    daily, day_ok = ok & (r5 >= t5) & (r15 >= t15), ok & ~np.isnan(t5)
    sums = lambda x: np.stack([(x & y).sum((1, 2, 3)) for y in (np.ones_like(ok), F, G)], 1).astype(float)
    base, rows = sums(red), []
    for lab, x in (("đỏ (R5>=10 và R15>=20)", red), ("chỉ R15, cùng số phút báo", top(r15)), ("chỉ R5, cùng số phút báo", top(r5)), ("cộng dồn từ đầu hiệp, cùng số phút báo", top(half[..., m])),
                   ("cộng dồn từ đầu trận, cùng số phút báo", top(whole[..., m])), ("không báo", ok & ~(r5 >= 10)), ("đỏ, ngưỡng tính theo từng ngày", daily), ("không báo, ngưỡng theo từng ngày", day_ok & ~(r5 >= t5))):
        s = sums(x)
        b = np.array([(lambda p, q: (p[1] / p[0] - q[1] / q[0], p[2] / p[0] - q[2] / q[0]))(s[i].sum(0), base[i].sum(0)) for i in (rng.integers(0, len(ms), len(ms)) for _ in range(2000))])
        q = np.percentile(b, [2.5, 97.5], 0)
        t = s.sum(0)
        rows.append((lab, int(t[0]), t[1] / t[0], t[2] / t[0], q[0, 0], q[1, 0], q[0, 1], q[1, 1], (r5[x] >= 10).mean()))
    ex = []
    names = dict(c.sql("SELECT DISTINCT home, home_name FROM mt").fetchall())
    for mt in (FOCUS, SECOND):
        i = mi[mt]
        for s in (0, 1):
            for p in (0, 1):
                for q in k:
                    a, b = R5[i, s, p, q], R15[i, s, p, q]
                    ex.append((mt, names[team[i, s]], p + 1, 45 * p + int(q) + 1, a, b, "đỏ" if a >= 10 and b >= 20 else "vàng" if a >= 10 else "", A[i, s, p, q, 1], A[i, 1 - s, p, q, 1]))
    ex = pl.DataFrame(ex, orient="row", schema=["match_id", "team", "period", "minute_end", "excess_5min", "excess_15min", "signal", "own_goals", "opp_goals"], infer_schema_length=None).with_columns(pl.col(pl.Float64).fill_nan(None))
    cols = ["signal", "minutes", "still_above_next10", "opp_goal_next10", "diff_still_lo", "diff_still_hi", "diff_goal_lo", "diff_goal_hi", "also_5min_above_10"]
    return pl.DataFrame(rows, orient="row", schema=cols), ex


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    c, rng = duckdb.connect(), np.random.default_rng(0)
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE VIEW mt AS SELECT * FROM '{a.pq}/matches.parquet'")
    d, V = sp.load(c, a.pq, "big4")
    Z = {"BQ1": V["BQ1 (để so)"], "BQ4": V["goc5"]}
    lv = levels(d, Z, rng)
    lv.write_csv(f"{a.out}/bq_levels.csv", float_precision=4)
    # sp.load ghép mùa vào khoá đội (team*1000 + mùa); BQ3 chỉ cần khoá nhất quán, tên thì tra lại
    c.sql("CREATE OR REPLACE VIEW mt AS SELECT home*1000+season_id home, home_name FROM '" + a.pq + "/matches.parquet'")
    b3, ex = bq3(c, rng)
    b3.write_csv(f"{a.out}/bq3_benchmarks.csv", float_precision=4)
    ex.write_csv(f"{a.out}/bq3_examples.csv", float_precision=2)

    # đối thủ còn lại của City: chỉ dữ liệu trước ngày của từng trận
    us = US * 1000 + 27
    names = {"BQ1": LANES, "BQ4": sp.ZONES}
    hubs = pl.read_csv(f"{a.out}/bq5_city_fixtures.csv")
    nm = dict(c.sql("SELECT DISTINCT home, home_name FROM mt").fetchall())
    day0 = c.sql(f"SELECT any_value(date) FROM e WHERE match_id={FOCUS}").fetchall()[0][0]
    fx = c.sql(f"SELECT DISTINCT match_id, date, home, away, comp_id*1000+season_id comp FROM e WHERE {us} IN (home, away) AND date>='{day0}' ORDER BY date").fetchall()
    opp_rows, ex_rows = [], []
    for m, day, h, w, cp in fx:
        o = w if h == us else h
        row = [m, day, nm[o], "nhà" if h == us else "khách"]
        for bq in ("BQ1", "BQ4"):
            tab, part, S, L, z, n = pre_match(d, Z[bq], names[bq], o, day, cp)
            act = Z[bq][(d["match_id"] == m).to_numpy() & (d["team"] == o).to_numpy()][0]
            j = names[bq].index(part)
            row += [LEVEL(z), part, S, L, z, int(act[j]), int(act.sum())]
            if m in (FOCUS, SECOND):
                ex_rows += [(m, nm[o], bq, LEVEL(z), *t, int(act[i])) for i, t in enumerate(tab)]
        t = hubs.filter(pl.col("as_of_match") == m)
        row.append("; ".join(f"{p} ({100 * s:.0f}%)" for p, s in t.select("player", "share_of_team_attacks").rows()))
        opp_rows.append(row)
    cols = [f"{b}_{k}" for b in ("bq1", "bq4") for k in ("level", "part", "share", "league", "z", "in_match", "total_in_match")]
    op = pl.DataFrame(opp_rows, orient="row", schema=["match_id", "date", "opponent", "venue", *cols, "bq5_three"])
    op.write_csv(f"{a.out}/bq_opponents.csv", float_precision=3)
    pl.DataFrame(ex_rows, orient="row", schema=["match_id", "opponent", "bq", "level", "part", "n", "share", "league_share", "excess", "se", "z", "top_part", "in_match"]).write_csv(f"{a.out}/bq_examples.csv", float_precision=4)

    # BQ2 theo dải mét: cú sút và xG, cùng cách tính của 07_bq2.py
    c2 = duckdb.connect()
    c2.sql("SET threads=3; SET memory_limit='5GB'")
    c2.sql(f"CREATE VIEW s AS SELECT * FROM '{a.pq}/silver.parquet' WHERE big4")
    c2.sql(press.MOMENT)
    band = "CASE WHEN x<20 THEN '0-20' WHEN x<30 THEN '20-30' ELSE '30-70' END"
    b2 = [press.diff(c2, w, by=b, a=x, b=y).rename({b: "band"}).with_columns(pl.lit(u).alias("unit")) for b, w in ((band, "x<70"), ("'0-30'", "x<30")) for x, y, u in (("shot_us", "shot_opp", "cú sút"), ("xg_us", "xg_opp", "xG"))]
    pl.concat(b2).select("unit", "band", "n_pressed", "n_free", "gain", "risk", "net", "net_lo", "net_hi").sort("unit", "band").write_csv(f"{a.out}/bq2_metres.csv", float_precision=4)

    # đáng giá bao nhiêu mỗi trận
    zv = pl.read_csv(f"{a.out}/bq1_lane_value.csv")
    xg_entry = (zv["xg_per_entry"] * zv["entries"]).sum() / zv["entries"].sum()
    kv = pl.read_csv(f"{a.out}/bq_setpiece_zone_value.csv").filter((pl.col("kind") == "goc") & (pl.col("grp") == "tất cả"))["xg_15s"][0]
    lt = lv.filter(pl.col("half") == "cả mùa")
    pick = lambda bq, l: lt.filter((pl.col("bq") == bq) & (pl.col("level") == l)).select("team_matches", "extra_per_match").row(0)
    al = lambda bq: sum(n * x for n, x in (pick(bq, "Nghiêng nhẹ"), pick(bq, "Dồn người"))) / sum(n for n, _ in (pick(bq, "Nghiêng nhẹ"), pick(bq, "Dồn người")))
    bz = pl.read_csv(f"{a.out}/bq2_band.csv").filter((pl.col("data") == "big4_2015_16") & (pl.col("band") == "0-30")).row(0, named=True)
    x2 = c.sql("""WITH w AS (SELECT match_id, type, subtype, team, poss_team, away, x, max((type='Pressure' AND team=home)::int) OVER p ph, max((type='Pressure' AND team=away)::int) OVER p pa,
            sum(CASE WHEN type='Shot' AND subtype<>'Penalty' AND team=home THEN xg ELSE 0 END) OVER q qh, sum(CASE WHEN type='Shot' AND subtype<>'Penalty' AND team=away THEN xg ELSE 0 END) OVER q qa FROM e WHERE type IN ('Pass','Pressure','Shot')
          WINDOW p AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 5000 PRECEDING AND CURRENT ROW), q AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 1 FOLLOWING AND 30000 FOLLOWING))
        SELECT least(floor(x/10),2)::int z, CASE WHEN team=away THEN ph ELSE pa END pr, count(*) n, sum(coalesce(CASE WHEN team=away THEN qh-qa ELSE qa-qh END,0))::DOUBLE net FROM w
        WHERE type='Pass' AND team=poss_team AND x<30 AND coalesce(subtype,'') NOT IN ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off') GROUP BY 1,2""").pl()
    s = x2.group_by("pr").agg(pl.col("n").sum(), pl.col("net").sum()).sort("pr")
    netx = s["net"][1] / s["n"][1] - s["net"][0] / s["n"][0]
    per = bz["n_pressed"] / (2 * 1517)
    w = pl.read_csv(f"{a.out}/bq5_who.csv").filter((pl.col("half") == "kiểm") & (pl.col("metric") == "cuoi")).row(0, named=True)
    v3 = pl.read_csv(f"{a.out}/bq3_validation.csv")
    red = v3.filter(pl.col("signal") == "đỏ").row(0, named=True)
    off = v3.filter(pl.col("signal") == "không báo").row(0, named=True)
    val = [("BQ1", "lượt vào vòng cấm thêm qua làn bị báo, khi có báo", al("BQ1")), ("BQ1", "xG của số lượt ấy", al("BQ1") * xg_entry), ("BQ2", "đường chuyền bị ép ở x<30 mỗi đội-trận", per), ("BQ2", "cú sút ròng của số đường ấy", per * bz["net"] / 100),
           ("BQ2", "xG ròng của số đường ấy", per * netx), ("BQ3", "đợt đỏ mỗi đội-trận", red["episodes_per_team_match"]), ("BQ3", "điểm % bàn thua thêm trong 10 phút sau một phút đỏ", 100 * (red["opp_goal_next10"] - off["opp_goal_next10"])),
           ("BQ4", "quả thêm tới vùng bị báo, khi có báo", al("BQ4")), ("BQ4", "xG của số quả ấy", al("BQ4") * kv), ("BQ5", "điểm % đợt tấn công có mặt, hơn người ngẫu nhiên", 100 * (w["share_of_team_chains"] - w["share_random"])),
           ("BQ5", "đợt tấn công có cú sút mỗi đội-trận", c.sql("SELECT count(*)/3034 FROM (SELECT DISTINCT match_id, possession FROM e WHERE type='Shot' AND subtype<>'Penalty' AND team=poss_team AND play_pattern NOT IN ('From Corner','From Free Kick'))").fetchall()[0][0])]
    pl.DataFrame(val, orient="row", schema=["bq", "what", "value"]).write_csv(f"{a.out}/bq_value.csv", float_precision=4)


if __name__ == "__main__":
    main()
