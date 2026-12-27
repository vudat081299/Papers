"""Hai ứng viên thay BQ4: "kế hoạch trước trận còn đúng không?"

python3 -I 11_bq4_candidates.py --pq <thư mục parquet> --out <project/results/eda> [--match 3754290]

A. Đối thủ dồn vào làn khác kế hoạch?   B. Pressing của ta còn ăn không?
Định trước khi chạy: 9 biến thể (A 5, B 4). Ngưỡng báo = phân vị 90 của z trên nửa CHỌN (trận thứ chẵn
theo ngày). Biến thể tốt nhất = "còn lệch" trừ đối chứng xáo trộn lớn nhất trên nửa CHỌN. Mọi kết luận
đọc trên nửa KIỂM. Đứng vững khi, trên nửa KIỂM: còn lệch >= 65%; hơn xáo trộn, 95% không chứa 0;
hậu quả (đối thủ có sút) hơn đối chứng, 95% không chứa 0.
Thêm sau khi thấy kết quả vòng một (không phải biến thể mới): hai phép kiểm cho mỗi báo động B 30 phút,
(1) lúc đang báo thì ép có hết lời không, (2) có thêm gì so với tín hiệu lấn sân của BQ3 không. Và một lần chấm trên các giải-mùa
chưa dùng ở đây, cho "thoát, 30 phút". Biến thể này KHÔNG do luật chọn đưa ra: nó được lấy vì nhìn đẹp trên nửa KIỂM.
"""
import argparse

import duckdb
import numpy as np
import polars as pl

NEXT, MIN_MATCHES, MIN_N, LAST = 15, 5, 8, 75
LANES = ["cánh trái", "nách trái", "trung lộ", "nách phải", "cánh phải"]
LANE = "CASE WHEN {y}<18 THEN 0 WHEN {y}<30 THEN 1 WHEN {y}<=50 THEN 2 WHEN {y}<=62 THEN 3 ELSE 4 END"
LIVE = "coalesce(subtype,'') NOT IN ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')"
MOVE = f"team=poss_team AND ((type='Pass' AND outcome IS NULL AND {LIVE}) OR type='Carry')"
BOX = "end_x>=102 AND end_y BETWEEN 18 AND 62 AND NOT (x>=102 AND y BETWEEN 18 AND 62)"
MN = "((period-1)*45+least(ts_ms//60000,44))::int"


def prepare(c, pq, where):
    c.sql(f"CREATE OR REPLACE TABLE s AS SELECT * FROM '{pq}/silver.parquet' WHERE period<=2 AND {where}")
    ms = c.sql("SELECT DISTINCT match_id, date, home, away, comp_id, season_id FROM s ORDER BY date, match_id").pl()
    # khoá đội và giải theo mùa: mức nền không chảy từ mùa này sang mùa khác
    team = ms.select("home", "away").to_numpy() * 1000 + ms["season_id"].to_numpy()[:, None]
    return ms, ms["date"].to_numpy(), team, (ms["comp_id"] * 1000 + ms["season_id"]).to_numpy(), load(c, ms)


def load(c, ms):
    """Mảng [trận, đội, phút 0..89, ...]; đội 0 = nhà, 1 = khách."""
    mi = {m: i for i, m in enumerate(ms["match_id"])}

    def grid(sql, k=1):
        a = np.zeros((len(ms), 2, 90, k))
        for m, s, t, j, v in c.sql(sql).pl().rows():
            a[mi[m], s, t, j] = v
        return a

    g = {
        "final_third_pass": grid(f"SELECT match_id,(team=away)::int,{MN},{LANE.format(y='y')},count(*)::DOUBLE FROM s WHERE type='Pass' AND x>=80 AND {LIVE} GROUP BY ALL", 5),
        "final_third_entry": grid(f"SELECT match_id,(team=away)::int,{MN},{LANE.format(y='end_y')},count(*)::DOUBLE FROM s WHERE {MOVE} AND x<80 AND end_x>=80 GROUP BY ALL", 5),
        "box_entry": grid(f"SELECT match_id,(team=away)::int,{MN},{LANE.format(y='y')},count(*)::DOUBLE FROM s WHERE {MOVE} AND {BOX} GROUP BY ALL", 5),
        "shot": grid(f"SELECT match_id,(team=away)::int,{MN},0,count(*)::DOUBLE FROM s WHERE type='Shot' AND subtype<>'Penalty' GROUP BY ALL"),
        "tilt": grid(f"SELECT match_id,(team=away)::int,{MN},0,count(*)::DOUBLE FROM s WHERE type='Pass' AND x>=80 GROUP BY ALL"),
        "goal": grid(f"SELECT match_id,(team=away)::int,{MN},0,count(*)::DOUBLE FROM s WHERE (type='Shot' AND outcome='Goal') OR type='Own Goal For' GROUP BY ALL"),
        # cú sút có lượt vào vòng cấm trong 15 giây trước: gán cho làn của lượt gần nhất
        "lane_shot": grid(f"""WITH n AS (SELECT match_id, team, period, idx, ts_ms, {LANE.format(y='y')} lane FROM s WHERE {MOVE} AND {BOX}),
            h AS (SELECT h.match_id, h.team, h.away, h.period, h.ts_ms, arg_max(n.lane, n.idx) lane FROM s h JOIN n ON n.match_id=h.match_id AND n.team=h.team AND n.period=h.period
                  AND n.idx<h.idx AND h.ts_ms-n.ts_ms<=15000 WHERE h.type='Shot' AND h.subtype='Open Play' GROUP BY h.match_id, h.team, h.away, h.period, h.ts_ms, h.idx)
            SELECT match_id,(team=away)::int,{MN},lane,count(*)::DOUBLE FROM h GROUP BY ALL""", 5),
    }
    # B: đường chuyền bóng sống ở x<40; 0 = tổng, 1 = bị ép trong 5 giây trước, 2 = qua giữa sân (x>=60) trong 20 giây sau
    c.sql(f"""CREATE OR REPLACE TABLE b AS WITH w AS (SELECT match_id, period, ts_ms, type, subtype, team, poss_team, away, x,
          max((type='Pressure' AND team=home)::int) OVER p ph, max((type='Pressure' AND team=away)::int) OVER p pa,
          max((type IN ('Pass','Carry') AND x>=60 AND team=home)::int) OVER f fh, max((type IN ('Pass','Carry') AND x>=60 AND team=away)::int) OVER f fa,
          max((type='Shot' AND subtype<>'Penalty' AND team=home)::int) OVER q qh, max((type='Shot' AND subtype<>'Penalty' AND team=away)::int) OVER q qa
          FROM s WHERE type IN ('Pass','Carry','Pressure','Shot')
          WINDOW p AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 5000 PRECEDING AND CURRENT ROW),
                 f AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 1 FOLLOWING AND 20000 FOLLOWING),
                 q AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 1 FOLLOWING AND 30000 FOLLOWING))
        SELECT match_id, (team=away)::int s, {MN} mn, {MN.replace('ts_ms', '(ts_ms+20000)')} mn_known, CASE WHEN team=away THEN ph ELSE pa END pr,
               coalesce(CASE WHEN team=away THEN fa ELSE fh END,0) esc,
               coalesce(CASE WHEN team=away THEN qa ELSE qh END,0) shot_opp, coalesce(CASE WHEN team=away THEN qh ELSE qa END,0) shot_us FROM w WHERE type='Pass' AND team=poss_team AND x<40 AND {LIVE}""")
    g["press"] = grid("SELECT match_id,s,mn,unnest([0,1]),unnest([count(*),sum(pr)])::DOUBLE FROM b GROUP BY match_id,s,mn", 2)
    # chỉ tính vào phút mà kết quả 20 giây đã biết: không nhìn trước tương lai
    g["escape"] = grid("SELECT match_id,s,mn_known,unnest([0,1]),unnest([count(*),sum(esc)])::DOUBLE FROM b GROUP BY match_id,s,mn_known", 2)
    return g


def prior_sum(X, team, date):
    """Tổng cả trận của đội trong các trận trước ngày đấu (cần >=5)."""
    tot, out = X.sum(2), np.full((*team.shape, X.shape[-1]), np.nan)
    for t in np.unique(team):
        ix = sorted((date[i], i, s) for i, s in zip(*np.where(team == t)))
        for j, (_, i, s) in enumerate(ix):
            if j >= MIN_MATCHES:
                out[i, s] = sum(tot[a, b] for _, a, b in ix[:j])
    return out


def expected(X, team, comp, date):
    """Tỉ lệ mong đợi cho đối thủ s: đối thủ khi có bóng + ta khi không bóng - mức chung giải (đều trước ngày đấu)."""
    P, Q = prior_sum(X, team, date), prior_sum(X[:, ::-1], team, date)[:, ::-1]
    lg = np.full(len(X), np.nan)
    for i in range(len(X)):
        q = X[(comp == comp[i]) & (date < date[i])].sum((0, 1, 2))
        lg[i] = q[1] / q[0] if q[0] else np.nan
    with np.errstate(all="ignore"):
        return np.clip(P[..., 1] / P[..., 0] + Q[..., 1] / Q[..., 0] - lg[:, None], .02, .98)[:, :, None]


def press_pays(c, ms, al, ok, T, metric):
    """Lợi ròng của việc ép (như BQ2, x<40) với các đường chuyền trong phút ngay sau mốc báo / không báo."""
    b = c.sql("SELECT match_id, s, mn, pr, shot_us, shot_opp FROM b ORDER BY ALL").pl()
    mi = {m: i for i, m in enumerate(ms["match_id"])}
    i = np.array([mi[m] for m in b["match_id"]])
    q, k, p, u1, u2 = (b[v].to_numpy().astype(int) for v in ("s", "mn", "pr", "shot_us", "shot_opp"))
    f = (k >= T[0]) & (k <= T[-1])
    i, q, k, p, net, out = i[f], q[f], k[f] - T[0], p[f], (u1 - u2)[f], []
    for lab, m in (("đang báo", al[i, q, k]), ("không báo", ok[i, q, k] & ~al[i, q, k])):
        d, u = 0.0, np.zeros(len(ms))
        for v, sg in ((1, 1), (0, -1)):
            t = m & (p == v)
            d += sg * net[t].mean()
            np.add.at(u, i[t], sg * (net[t] - net[t].mean()) / t.sum())
        se = np.sqrt((u ** 2).sum())
        out.append(("ép còn lời không (cú sút ròng /100 đường chuyền)", metric, lab, int((m & (p == 1)).sum()), 100 * d, 100 * (d - 1.96 * se), 100 * (d + 1.96 * se)))
    return out


def confirm(c, pq, thr, rng):
    """Một biến thể lấy sau khi đã nhìn nửa KIỂM (thoát, 30 phút), ngưỡng giữ nguyên, trên các giải-mùa từ 100 trận ngoài bốn giải."""
    ms, date, team, comp, g = prepare(c, pq, f"(comp_id, season_id) IN (SELECT (comp_id, season_id) FROM '{pq}/matches.parquet' GROUP BY comp_id, season_id HAVING count(*)>=100) AND NOT big4")
    E = expected(g["escape"], team, comp, date)
    O, F, T = roll(g["escape"], 30)
    N = O[..., 0]
    with np.errstate(all="ignore"):
        z = (O[..., 1] - N * E) / np.sqrt(N * E * (1 - E))
    ok = (N >= MIN_N) & ~np.isnan(np.broadcast_to(E, N.shape))
    al = ok & (z >= thr)
    p = rng.permutation(len(ms))
    res = lambda ix: (F[ix][..., 1] > F[ix][..., 0] * E[ix], (F[ix][..., 0] >= 1) & ~np.isnan(np.broadcast_to(E[ix], N.shape)))
    (hit, v), (ph, pv) = res(np.arange(len(ms))), res(p)
    sh, every = roll(g["shot"], 30)[1][..., 0] > 0, np.ones(len(ms), bool)
    m, no, pm = al & v, ok & ~al & v, al & pv
    ep, el = episodes(al), ok.any(2)
    tag = ("xác nhận", "escape")
    return [(*tag, "trận; đội-trận có mức nền", len(ms), float(el.sum()), None, None), (*tag, "phút báo", int(m.sum()), 100 * m.sum() / (m.sum() + no.sum()), None, None),
            (*tag, "đợt báo mỗi đội-trận; % đội-trận có báo", int(ep[el].sum()), ep[el].sum() / el.sum(), 100 * (ep[el] > 0).mean(), None),
            (*tag, "còn lệch 15 phút sau, đang báo (%)", int(m.sum()), 100 * hit[m].mean(), None, None), (*tag, "còn lệch, không báo (%)", int(no.sum()), 100 * hit[no].mean(), None, None),
            (*tag, "còn lệch: báo - xáo trộn (điểm %)", int(m.sum()), 100 * (hit[m].mean() - ph[pm].mean()), *(100 * boot((m, hit), (pm, ph), every, rng))),
            (*tag, "đối thủ có sút 15 phút: báo - không báo (điểm %)", int(m.sum()), 100 * (sh[m].mean() - sh[no].mean()), *(100 * boot((m, sh), (no, sh), every, rng))),
            *[("xác nhận: " + x[0], *x[1:]) for x in press_pays(c, ms, al, ok, T, "escape")]]


def roll(X, w):
    """Tổng w phút vừa qua tại cuối mỗi mốc T=w..75, và 15 phút kế tiếp."""
    cs = np.concatenate([np.zeros_like(X[:, :, :1]), X.cumsum(2)], 2)
    T = np.arange(w, LAST + 1)
    return cs[:, :, T] - cs[:, :, T - w], cs[:, :, T + NEXT] - cs[:, :, T], T


def episodes(x):
    n, gap = np.zeros(x.shape[:2]), np.full(x.shape[:2], 99)
    for k in range(x.shape[2]):
        n += x[:, :, k] & (gap > 5)
        gap = np.where(x[:, :, k], 0, gap + 1)
    return n


def boot(a, b, half, rng, k=1000):
    """95% của tỉ lệ(a) - tỉ lệ(b), lấy lại mẫu theo trận. a, b = (mặt nạ, kết quả 0/1)."""
    f = lambda m, y: np.stack([m.sum((1, 2)), (m & y).sum((1, 2))], 1)[half].astype(float)
    A, B = f(*a), f(*b)
    out = []
    for _ in range(k):
        i = rng.integers(0, len(A), len(A))
        p, q = A[i].sum(0), B[i].sum(0)
        out.append(p[1] / p[0] - q[1] / q[0])
    return np.percentile(out, [2.5, 97.5])


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--match", type=int, default=3754290)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    ms, date, team, comp, g = prepare(c, a.pq, "big4")
    n = len(ms)
    choose = np.arange(n) % 2 == 0
    rng = np.random.default_rng(0)
    # đối chứng: báo động của trận này đem chấm trên một trận khác cùng nửa
    perm = np.arange(n)
    for h in (choose, ~choose):
        perm[h] = rng.permutation(np.where(h)[0])
    lead = np.concatenate([np.zeros((n, 2, 1)), (g["goal"] - g["goal"][:, ::-1])[..., 0].cumsum(2)], 2)  # đối thủ (chỉ số s) đang dẫn
    rows, focus = [], []
    names = dict(c.sql(f"SELECT home, any_value(home_name) FROM '{a.pq}/matches.parquet' GROUP BY 1").fetchall())
    fi = ms["match_id"].to_list().index(a.match)

    def judge(cand, metric, w, z, sel_ok, T, hit_of, extra):
        thr = np.quantile(z[choose][sel_ok[choose]], .9)
        al = sel_ok & (z >= thr)
        _, fs, _ = roll(g["shot"], w)
        _, fg, _ = roll(g["goal"], w)
        ld = lead[:, :, T] > 0
        for half, hn in ((choose, "chọn"), (~choose, "kiểm")):
            H = half[:, None, None]
            hit, valid, ratio = hit_of(np.arange(n))
            phit, pvalid, _ = hit_of(perm)  # báo của trận i, chấm trên trận perm[i]
            m, no, pm = al & valid & H, sel_ok & ~al & valid & H, al & pvalid & H
            sh, gl = fs[..., 0] > 0, fg[..., 0] > 0
            ct = extra(al & H, half) if extra else (None,) * 5
            d_hit = boot((m, hit), (pm, phit), half, rng)
            d_sh = boot((m, sh), (no, sh), half, rng)
            elig = (sel_ok & H).any(2)
            ep = episodes(al & H)
            rows.append((cand, metric, w, hn, thr, int(m.sum()), ep[elig].sum() / elig.sum(), (ep[elig] > 0).mean(), ratio[0][m].sum() / ratio[1][m].sum(), ratio[2][m].sum() / ratio[3][m].sum(),
                         hit[m].mean(), hit[no].mean(), phit[pm].mean(), *d_hit, sh[m].mean(), sh[no].mean(), *d_sh, gl[m].mean(), gl[no].mean(), ld[m].mean(), ld[no].mean(), *ct))
        for s in (0, 1):
            for k, t in enumerate(T):
                if al[fi, s, k]:
                    focus.append((cand, metric, w, names[team[fi, s] // 1000], int(t), float(z[fi, s, k]), LANES[lane_of[fi, s, k]] if cand == "A" else "", float(lead[fi, s, t])))

    diag = []

    def beyond_bq3(metric, al, ok, T):
        """Chênh lệch P(đối thủ sút trong 15 phút) báo - không báo, trong cùng ngũ phân vị của R15 (BQ3)."""
        X = g["tilt"]
        D = X - X[:, ::-1]
        r_ = prior_sum(D[:, :, :90], team, date)[..., 0]
        cnt = np.array([[sum((team[date < date[i]] == team[i, s]).any(1)) for s in (0, 1)] for i in range(n)])
        r_ = r_ / np.maximum(cnt, 1) / 90
        o15, _, _ = roll(D, 15)
        R = (o15[:, :, T - 15, 0] - 15 * ((r_ - r_[:, ::-1]) / 2)[:, :, None])
        _, fs, _ = roll(g["shot"], int(T[0]))
        sh = fs[..., 0] > 0
        v = ok & ~np.isnan(R)
        q = np.digitize(R, np.quantile(R[v], [.2, .4, .6, .8]))
        A_, B_ = np.zeros((n, 5, 2)), np.zeros((n, 5, 2))
        for j in range(5):
            for M, arr in ((v & al & (q == j), A_), (v & ~al & (q == j), B_)):
                arr[:, j, 0], arr[:, j, 1] = M.sum((1, 2)), (M & sh).sum((1, 2))

        def d(ix):
            x, y = A_[ix].sum(0), B_[ix].sum(0)
            return ((x[:, 1] / x[:, 0] - y[:, 1] / y[:, 0]) * x[:, 0]).sum() / x[:, 0].sum()
        bt = [d(rng.integers(0, n, n)) for _ in range(1000)]
        diag.append(("thêm gì so với BQ3: P(đối thủ sút 15 phút), cùng mức lấn sân (điểm %)", metric, "báo - không báo", int((v & al).sum()), 100 * d(np.arange(n)), *(100 * np.percentile(bt, [2.5, 97.5]))))

    # ---- A: s là đối thủ đang tấn công; kế hoạch = tỉ trọng làn của họ trước trận
    for metric, w in (("final_third_pass", 15), ("final_third_pass", 30), ("final_third_entry", 15), ("final_third_entry", 30), ("box_entry", 30)):
        X = g[metric]
        S = prior_sum(X, team, date)
        S = (S / S.sum(-1, keepdims=True))[:, :, None, :]
        O, F, T = roll(X, w)
        N, NF = O.sum(-1, keepdims=True), F.sum(-1)
        with np.errstate(all="ignore"):
            zz = (O - N * S) / np.sqrt(N * S * (1 - S))
        ok = (N[..., 0] >= MIN_N) & ~np.isnan(S[..., 0])
        zz = np.where(ok[..., None], zz, -np.inf)
        lane_of = zz.argmax(-1)
        z = zz.max(-1)
        pick = lambda Y, L: np.take_along_axis(np.broadcast_to(Y, (*L.shape, 5)), L[..., None], -1)[..., 0]

        def hit_a(p):
            f, nf, s_ = F[p], NF[p], S[p]
            exp = nf * pick(s_, lane_of)
            v = (nf >= 1) & ~np.isnan(exp)
            return pick(f, lane_of) > exp, v, (pick(O, lane_of), N[..., 0] * pick(S, lane_of), pick(f, lane_of), exp)

        _, LS, _ = roll(g["lane_shot"], w)

        def lane_consequence(al, half):
            """P(đối thủ sút qua đúng làn bị báo trong 15 phút sau), so với cùng làn ấy ở trận khác."""
            y, yp = pick(LS, lane_of) > 0, pick(LS[perm], lane_of) > 0
            lo, hi = boot((al, y), (al, yp), half, rng)
            return y[al].mean(), yp[al].mean(), lo, hi, None

        judge("A", metric, w, z, ok, T, hit_a, lane_consequence)

    # ---- B: s là đối thủ triển khai bóng; "ta" là đội kia. Mong đợi = ta trước trận + đối thủ trước trận - mức chung
    for metric, sign in (("press", -1), ("escape", 1)):
        X = g[metric]
        E = expected(X, team, comp, date)
        for w in (15, 30):
            O, F, T = roll(X, w)
            N = O[..., 0]
            with np.errstate(all="ignore"):
                z = sign * (O[..., 1] - N * E) / np.sqrt(N * E * (1 - E))
            ok = (N >= MIN_N) & ~np.isnan(np.broadcast_to(E, N.shape))
            z = np.where(ok, z, -np.inf)

            def hit_b(p):
                exp = F[p][..., 0] * E[p]
                return sign * (F[p][..., 1] - exp) > 0, (F[p][..., 0] >= 1) & ~np.isnan(exp), (O[..., 1], N * E, F[p][..., 1], exp)

            judge("B", metric, w, z, ok, T, hit_b, None)
            if w == 30:
                al = ok & (z >= np.quantile(z[choose][ok[choose]], .9))
                diag += press_pays(c, ms, al, ok, T, metric)
                thr_escape = np.quantile(z[choose][ok[choose]], .9)  # vòng lặp kết thúc ở escape
                beyond_bq3(metric, al, ok, T)

    cols = ["candidate", "metric", "window", "half", "z_threshold", "alert_minutes", "episodes_per_team_match", "team_matches_with_alert", "obs_vs_expected_window", "obs_vs_expected_next15",
            "still_off_next15", "still_off_no_alert", "still_off_shuffled", "diff_shuffled_lo", "diff_shuffled_hi", "opp_shot_next15", "opp_shot_no_alert", "shot_diff_lo", "shot_diff_hi",
            "opp_goal_next15", "opp_goal_no_alert", "opp_leading_alert", "opp_leading_no_alert", "lane_shot_next15", "lane_shot_shuffled", "lane_shot_diff_lo", "lane_shot_diff_hi", "_"]
    r = pl.DataFrame(rows, orient="row", schema=cols, infer_schema_length=None).drop("_")
    # luật chọn định trước: trên nửa CHỌN, "còn lệch" hơn xáo trộn nhiều nhất trong mỗi ứng viên
    best = (r.filter(pl.col("half") == "chọn").with_columns(d=pl.col("still_off_next15") - pl.col("still_off_shuffled"))
            .sort("d", descending=True).group_by("candidate", maintain_order=True).first().select("candidate", "metric", "window", selected=pl.lit(True)))
    r = r.join(best, on=["candidate", "metric", "window"], how="left", maintain_order="left").with_columns(pl.col("selected").fill_null(False))
    r = r.with_columns(passes=(pl.col("still_off_next15") >= .65) & (pl.col("diff_shuffled_lo") > 0) & (pl.col("shot_diff_lo") > 0))
    print(r.filter("selected").select("candidate", "metric", "window", "half", "still_off_next15", "still_off_shuffled", "passes"))
    r.write_csv(f"{a.out}/bq4_candidates.csv", float_precision=4)
    pl.DataFrame(focus, orient="row", schema=["candidate", "metric", "window", "opponent", "minute", "z", "lane", "opp_goal_lead"]).write_csv(f"{a.out}/bq4_candidates_focus.csv", float_precision=2)
    diag += confirm(c, a.pq, thr_escape, rng)
    dg = pl.DataFrame(diag, orient="row", schema=["check", "metric", "group", "n", "value", "lo", "hi"])
    dg.write_csv(f"{a.out}/bq4_candidates_checks.csv", float_precision=2)
    print(*dg.rows(), sep="\n")
    with pl.Config(tbl_cols=30, tbl_rows=40, tbl_width_chars=210, tbl_hide_column_data_types=True, float_precision=3):
        for k in (cols[:15], cols[:4] + cols[15:27]):
            print(r.select(k))


if __name__ == "__main__":
    main()
