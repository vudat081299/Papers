"""BQ4. Cầu thủ nào đang ít tham gia hẳn so với chính họ?

python3 -I 09_bq4.py --pq <thư mục parquet> --out <project/results/eda> [--match 3754290]

So số đường chuyền 30 phút qua với mức thường của chính cầu thủ (tỉ trọng trong số đường chuyền
của đội, từ >=5 trận đá chính trước đó). Phần tracking kiểm riêng: chạy có giảm theo thời gian không.
Định nghĩa đầy đủ ở docs/bq.md.
"""
import argparse

import duckdb
import numpy as np
import polars as pl

WIN, MIN_MATCHES, Z, MIN_EXP = 30, 5, -1.5, 5


def events_part(c, a):
    c.sql("""CREATE TABLE ps AS SELECT match_id, team, player, (period-1)*45+least(ts_ms//60000,44) mn, count(*) n
             FROM s WHERE type='Pass' AND period<=2 GROUP BY ALL""")
    st = c.sql(f"""WITH o AS (SELECT match_id, player, min((period-1)*45+least(ts_ms//60000,44)) off FROM s
            WHERE period<=2 AND (type='Substitution' OR card IN ('Red Card','Second Yellow')) GROUP BY ALL),
        d AS (SELECT DISTINCT match_id, date, comp_id FROM s)
        SELECT t.match_id, t.team, t.player, t.position, coalesce(o.off,90)::int off, d.date, d.comp_id
        FROM read_parquet('{a.pq}/starters.parquet') t JOIN d USING(match_id) LEFT JOIN o USING(match_id, player)
        WHERE t.position<>'Goalkeeper' ORDER BY date, match_id, team, player""").pl()
    n = len(st)
    row = {k: i for i, k in enumerate(zip(st["match_id"], st["player"]))}
    X, T, tix = np.zeros((n, 90)), {}, []
    for m, t, p, mn, k in c.sql("SELECT * FROM ps").pl().rows():
        T.setdefault((m, t), np.zeros(90))[mn] += k
        i = row.get((m, p))
        if i is not None:
            X[i, mn] += k
    TX = np.stack([T[k] for k in zip(st["match_id"], st["team"])])
    cx, ct = (np.concatenate([np.zeros((n, 1)), v.cumsum(1)], 1) for v in (X, TX))
    off, player, date = st["off"].to_numpy(), st["player"].to_numpy(), st["date"].to_numpy()

    # mức thường của chính cầu thủ: chỉ các trận trước
    base, acc = np.full(n, np.nan), {}
    for i in range(n):  # st đã xếp theo ngày; một cầu thủ không đá hai trận một ngày
        h = acc.setdefault(player[i], [0.0, 0.0, 0])
        if h[2] >= MIN_MATCHES:
            base[i] = h[0] / h[1]
        h[0] += cx[i, off[i]]
        h[1] += ct[i, off[i]]
        h[2] += 1

    def z_at(t, w):
        o, e = cx[:, t] - cx[:, t - w], base * (ct[:, t] - ct[:, t - w])
        return o, e, np.divide(o - e, np.sqrt(e), out=np.full(n, np.nan), where=e > 0)

    rows = []
    for t in (60, 75):
        for w in (15, 30):
            o, e, z = z_at(t, w)
            no, ne, nz = z_at(min(t + 15, 90), 15)
            ok = ~np.isnan(base) & (off >= t) & (e >= MIN_EXP)
            full = ok & (off >= t + 15) & (ne > 0)
            tm = len({(m, k) for m, k, q in zip(st["match_id"], st["team"], ok) if q})
            for lab, m in (("mọi cầu thủ", ok), ("không báo", ok & (z > Z)), ("z<=-1.5", ok & (z <= Z)), ("z<=-2", ok & (z <= -2)), ("z<=-2.5", ok & (z <= -2.5))):
                f = m & full
                rows.append((t, w, lab, int(m.sum()), m.sum() / ok.sum(), m.sum() / tm, o[m].sum() / e[m].sum(), no[f].sum() / ne[f].sum(),
                             (no[f] < .7 * ne[f]).mean(), ((off[m] < 90)).mean(), np.corrcoef(z[full], nz[full])[0, 1]))
    v = pl.DataFrame(rows, orient="row", schema=["minute", "window", "group", "players", "share", "per_team_match", "vs_own_normal_in_window",
                                                 "vs_own_normal_next15", "still_below_70pct_next15", "substituted_later", "r_window_next15"])
    v.write_csv(f"{a.out}/bq4_validation.csv", float_precision=4)
    print(v)

    names = dict(c.sql(f"SELECT player, any_value(coalesce(nickname, player_name)) FROM '{a.pq}/lineups.parquet' GROUP BY 1").fetchall())
    teams = dict(c.sql(f"SELECT home, any_value(home_name) FROM '{a.pq}/matches.parquet' GROUP BY 1").fetchall())
    i = np.where(st["match_id"].to_numpy() == a.match)[0]
    fr = []
    for t in range(30, 91):
        o, e, z = z_at(t, WIN)
        fr += [(teams[st["team"][j]], names[player[j]], st["position"][j], int(off[j]), t, o[j], e[j], o[j] / e[j], z[j], bool(z[j] <= Z and e[j] >= MIN_EXP)) for j in i.tolist() if off[j] >= t and not np.isnan(base[j])]
    f = pl.DataFrame(fr, orient="row", schema=["team", "player", "position", "minute_off", "minute", "passes_30min", "expected_30min", "ratio", "z", "flag"])
    f.filter(pl.col("minute").is_in([60, 75])).write_csv(f"{a.out}/bq4_focus_timeline.csv", float_precision=3)  # câu đã loại: chỉ giữ hai mốc được chấm
    print(f.filter(pl.col("minute") == 60).sort("team", "z"), f.filter("flag").group_by("team", "player", "minute_off").agg(pl.col("minute").min().alias("first"), pl.col("minute").max().alias("last"), pl.len()))


def tracking_part(c, a):
    """SkillCorner: quãng đường và chạy nhanh theo khối 15 phút. Nguồn khác, không ghép với StatsBomb."""
    c.sql(f"""CREATE TABLE v AS SELECT match_id, player, period, t_ms, detected, CASE WHEN g=5 THEN sqrt(dx*dx+dy*dy)*2 END v FROM (
        SELECT match_id, player, period, t_ms, detected, frame-lag(frame,5) OVER w g, x-lag(x,5) OVER w dx, y-lag(y,5) OVER w dy
        FROM read_parquet('{a.pq}/tracking/*.parquet') WINDOW w AS (PARTITION BY match_id, period, player ORDER BY frame))""")
    q = c.sql("""SELECT count(*) n_rows, 100*avg(detected::int) pct_detected, count(*) FILTER (v>10) speed_over_10, 100*avg((v>=5.5)::int) FILTER (detected) pct_fast_detected,
        100*avg((v>=5.5)::int) FILTER (NOT detected) pct_fast_extrapolated FROM v""").pl()
    print(q)
    b = c.sql(f"""SELECT v.match_id, v.player, any_value(pos_group) pos, ((period-1)*3+least((t_ms-(period-1)*2700000)//900000,2))::int block, count(v) n, avg(detected::int) det,
        600*avg(v*0.1) FILTER (v<=10) m_per_min, 600*avg(CASE WHEN v>=5.5 THEN v*0.1 ELSE 0 END) FILTER (v<=10) fast_m_per_min,
        600*avg(v*0.1) FILTER (v<=10 AND detected) m_per_min_seen
        FROM v JOIN read_parquet('{a.pq}/tracking_players.parquet') p USING(match_id, player) WHERE p.pos_group<>'Other' AND p.minutes>=88 GROUP BY ALL""").pl()
    full = b.filter(pl.col("n") > 1500).group_by("match_id", "player").len().filter(pl.col("len") == 6)
    b = b.join(full, on=["match_id", "player"]).sort("match_id", "player", "block")
    s = b.group_by("block").agg(pl.len().alias("player_matches"), pl.col("m_per_min", "fast_m_per_min", "m_per_min_seen", "det").mean()).sort("block")
    s = s.with_columns((pl.col("block") * 15).alias("from_minute"))
    s.write_csv(f"{a.out}/bq4_tracking_blocks.csv", float_precision=3)
    print(s)
    for k in ("m_per_min", "fast_m_per_min", "m_per_min_seen"):
        X = b[k].to_numpy().reshape(-1, 6)
        r = np.log(np.maximum(X, .1) / X[:, :3].mean(1, keepdims=True))
        print(k, "người", len(X), "khối cuối/khối đầu (trung vị)", round(np.median(X[:, 5] / X[:, 0]), 3), "giảm", round((X[:, 5] < X[:, 0]).mean(), 3),
              "r tụt khối 60-75 với khối 75-90", round(np.corrcoef(r[:, 4], r[:, 5])[0, 1], 3))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--match", type=int, default=3754290)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE VIEW s AS SELECT * FROM '{a.pq}/silver.parquet' WHERE big4")
    pl.Config.set_tbl_cols(20), pl.Config.set_tbl_width_chars(230), pl.Config.set_tbl_rows(60), pl.Config.set_tbl_hide_column_data_types(True)
    events_part(c, a)
    tracking_part(c, a)


if __name__ == "__main__":
    main()
