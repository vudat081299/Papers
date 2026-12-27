"""BQ5 và BQ6: hai câu trước trận ở mức cầu thủ.

python3 -I 14_players.py --pq <thư mục parquet> --out <project/results/eda> [--match 3754290]

BQ5. Cầu thủ nào của đối thủ là đầu mối tạo cơ hội, nhận bóng ở đâu?
BQ6. Nên ép ai khi đối thủ triển khai bóng?

Định trước khi chạy. Trận xếp theo ngày: thứ chẵn để CHỌN biến thể, thứ lẻ để KIỂM.
Chuỗi: một possession có cú sút (không tính phạt đền) của đội cầm bóng, không bắt đầu từ phạt góc hay đá phạt.
BQ5, ba biến thể xếp hạng, đều quy về 90 phút trên sân:
  chuoi    số chuỗi có mặt (ít nhất một Pass, Carry, Dribble hoặc Shot);
  chuoi_xg tổng xG của các chuỗi ấy;
  cuoi     số chuỗi có mặt trong 15 giây cuối trước cú sút.
  Thước chấm: ai có mặt trong nhiều chuỗi nhất ở trận ấy. Chọn: tỉ lệ đứng đầu cao nhất.
  Phần "ai" đứng vững khi nửa KIỂM đạt cả bốn: đứng đầu hơn chọn ngẫu nhiên; hơn xếp theo số đường chuyền;
  hơn xếp theo số bàn (95% không chứa 0); thuộc ba người đứng đầu >= 50%.
  Phần "ở đâu" đứng vững khi: đúng hơn đối chứng, số lần nhận / kỳ vọng trên 1 (95%), r nửa mùa hơn xáo trộn.
BQ6, ba biến thể, bóng ở x < 40: ep_vung (bị ép như BQ2, kỳ vọng theo vai x vùng), ep_vung_dai (thêm độ dài),
  mat_bong (bị ép theo cờ under_pressure, tính cả mất bóng dưới chân).
  Đứng vững khi nửa KIỂM đạt cả bốn: hỏng / kỳ vọng trên 1; hơn đồng đội không bị chỉ (95%);
  r nửa mùa hơn xáo trộn; ít nhất 10% đội-trận có người để chỉ.
Sửa sau lần chạy đầu: phép xáo trộn của r nửa mùa. Bản đầu xáo tên trong cùng đội, cùng vị trí; nhiều vị trí chỉ có
một người đá gần cả mùa nên xáo xong vẫn như cũ. Nay tráo dữ liệu giữa mọi cầu thủ-trận cùng vị trí trong giải, như BQ1.
Ngưỡng của bản đầu vẫn ghi ở cột r_shuffled_team_p95.
Thêm sau phản biện độc lập, không đổi luật chọn hay tiêu chuẩn: nơi nhận bóng chỉ tính các chuỗi mà cầu thủ có mặt
trong 15 giây cuối (cùng thước với phần "ai"); ba mốc so (cú sút + kiến tạo sút, chỉ nhìn vị trí, chưa có đội hình);
khoảng 95% của từng người; bảng ba đầu mối của mọi đối thủ còn lại của City.
"""
import argparse
import sys

import duckdb
import numpy as np
import polars as pl

LIVE = "coalesce(subtype,'') NOT IN ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')"
CLOCK = "((period-1)*45+least(ts_ms/60000.0,45))"
LANES, BANDS = ["cánh trái", "nách trái", "trung lộ", "nách phải", "cánh phải"], ["x<60", "60-80", "x>=80"]
ZN = [f"{b}, {l}" for b in BANDS for l in LANES]
ZONE = "(CASE WHEN x<60 THEN 0 WHEN x<80 THEN 5 ELSE 10 END + CASE WHEN y<18 THEN 0 WHEN y<30 THEN 1 WHEN y<=50 THEN 2 WHEN y<=62 THEN 3 ELSE 4 END)"
POS = {"Goalkeeper": "GK", "Left Back": "LB", "Left Wing Back": "LB", "Right Back": "RB", "Right Wing Back": "RB", "Left Center Back": "LCB", "Right Center Back": "RCB", "Center Back": "CB",
       "Left Defensive Midfield": "LDM", "Right Defensive Midfield": "RDM", "Center Defensive Midfield": "CDM", "Center Midfield": "CDM", "Left Center Midfield": "LCM", "Right Center Midfield": "RCM",
       "Left Midfield": "LW", "Left Wing": "LW", "Right Midfield": "RW", "Right Wing": "RW", "Center Attacking Midfield": "AM", "Left Attacking Midfield": "AM", "Right Attacking Midfield": "AM",
       "Center Forward": "ST", "Left Center Forward": "LST", "Right Center Forward": "RST", "Secondary Striker": "ST"}
WHO, SIMPLE = ["chuoi", "chuoi_xg", "cuoi"], ["passes", "goals", "shot_kp"]
EXTRA = ["position_only", "no_lineup"]
PRESS = ["ep_vung", "ep_vung_dai", "mat_bong"]
PERMS = 200


def build(c, pq):
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE TABLE s AS SELECT * EXCLUDE position, position pos_raw FROM '{pq}/silver.parquet' WHERE big4 AND period<=2")
    c.sql("CREATE TABLE pos AS SELECT unnest($a) pos_raw, unnest($b) g", params={"a": list(POS), "b": list(POS.values())})
    c.sql("""CREATE TABLE ch AS SELECT match_id, possession, any_value(poss_team) team, round(sum(xg::DOUBLE),6) xg, max(ts_ms) last_ms, count(*) shots, max((outcome='Goal')::int) goal FROM s
        WHERE type='Shot' AND subtype<>'Penalty' AND team=poss_team AND play_pattern NOT IN ('From Corner','From Free Kick') GROUP BY match_id, possession""")
    c.sql("""CREATE TABLE inv AS SELECT s.match_id, s.team, s.player, s.possession, any_value(ch.xg) xg, max((ch.last_ms-s.ts_ms BETWEEN 0 AND 15000)::int) late
        FROM s JOIN ch ON ch.match_id=s.match_id AND ch.possession=s.possession AND ch.team=s.team WHERE type IN ('Pass','Carry','Dribble','Shot') AND s.player IS NOT NULL GROUP BY ALL""")
    c.sql(f"""CREATE TABLE rec AS SELECT s.match_id, s.team, s.player, s.date, s.idx, s.eid, s.period, s.ts_ms, s.x, s.y, s.possession, coalesce(p.g,'CDM') g, {ZONE} z
        FROM s JOIN inv i ON i.match_id=s.match_id AND i.possession=s.possession AND i.team=s.team AND i.player=s.player AND i.late=1 LEFT JOIN pos p USING(pos_raw) WHERE type='Ball Receipt*' AND outcome IS NULL AND s.player IS NOT NULL""")
    # phút trên sân: đá chính từ 0, vào thay từ lúc thay; ra khi bị thay, thẻ đỏ, hoặc hết phút 90
    c.sql(f"""CREATE TABLE mins AS WITH o AS (SELECT match_id, player, min({CLOCK}) t FROM s WHERE type='Substitution' OR card IN ('Red Card','Second Yellow') GROUP BY ALL),
        i AS (SELECT match_id, team::BIGINT team, player::BIGINT player, 0.0 t0, true starter FROM read_parquet('{pq}/starters.parquet') WHERE match_id IN (SELECT match_id FROM s)
              UNION ALL SELECT match_id, team, replacement, min({CLOCK}), false FROM s WHERE type='Substitution' GROUP BY match_id, team, replacement)
        SELECT i.match_id, i.team, i.player, starter, greatest(coalesce(o.t,90)-t0,0)::DOUBLE mins FROM i LEFT JOIN o ON o.match_id=i.match_id AND o.player=i.player""")
    # bóng ở x < 40: bị ép theo BQ2 (có Pressure của đối phương trong 5 giây trước)
    c.sql("""CREATE TABLE pr AS SELECT *, CASE WHEN team=away THEN ph ELSE pa END pressed, coalesce(CASE WHEN team=away THEN qh ELSE qa END,0) shot_us, coalesce(CASE WHEN team=away THEN qa ELSE qh END,0) shot_opp FROM (
        SELECT match_id, idx, eid, period, ts_ms, date, type, subtype, outcome, team, poss_team, player, pos_raw, x, y, length, under_pressure, away,
          max((type='Pressure' AND team=home)::int) OVER p ph, max((type='Pressure' AND team=away)::int) OVER p pa,
          max((type='Shot' AND subtype<>'Penalty' AND team=home)::int) OVER q qh, max((type='Shot' AND subtype<>'Penalty' AND team=away)::int) OVER q qa
        FROM s WHERE type IN ('Pass','Pressure','Shot','Dispossessed','Miscontrol','Dribble')
        WINDOW p AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 5000 PRECEDING AND CURRENT ROW), q AS (PARTITION BY match_id, period ORDER BY ts_ms RANGE BETWEEN 1 FOLLOWING AND 30000 FOLLOWING)) WHERE x<40""")
    c.sql(f"""CREATE TABLE pas AS SELECT match_id, idx, eid, period, ts_ms, date, team, player, x, y, pressed, coalesce(under_pressure,false) up, shot_us, shot_opp, (outcome IS NOT NULL)::int fail,
        CASE WHEN g='GK' THEN 0 WHEN g IN ('LB','RB','LCB','RCB','CB') THEN 1 ELSE 2 END role3,
        least(floor(x/10),3)::int*3 + CASE WHEN y<80/3.0 THEN 0 WHEN y<=160/3.0 THEN 1 ELSE 2 END cell, CASE WHEN length<10 THEN 0 WHEN length<20 THEN 1 WHEN length<35 THEN 2 ELSE 3 END len4, true is_pass
        FROM pr LEFT JOIN pos USING(pos_raw) WHERE type='Pass' AND team=poss_team AND {LIVE} AND coalesce(outcome,'') NOT IN ('Unknown','Injury Clearance') AND player IS NOT NULL
        UNION ALL SELECT match_id, idx, eid, period, ts_ms, date, team, player, x, y, 0, true, shot_us, shot_opp, 1,
        CASE WHEN g='GK' THEN 0 WHEN g IN ('LB','RB','LCB','RCB','CB') THEN 1 ELSE 2 END, least(floor(x/10),3)::int*3 + CASE WHEN y<80/3.0 THEN 0 WHEN y<=160/3.0 THEN 1 ELSE 2 END, 0, false
        FROM pr LEFT JOIN pos USING(pos_raw) WHERE player IS NOT NULL AND ((type IN ('Dispossessed','Miscontrol') AND (type='Dispossessed' OR under_pressure)) OR (type='Dribble' AND outcome='Incomplete'))""")
    return c.sql("""WITH a AS (SELECT match_id, team, player, count(*) chuoi, round(sum(xg),6) chuoi_xg, sum(late) cuoi FROM inv GROUP BY ALL),
        b AS (SELECT match_id, team, player, count(*) FILTER (type='Pass') passes, count(*) FILTER (type='Shot' AND outcome='Goal' AND subtype<>'Penalty') goals,
              count(*) FILTER ((type='Shot' AND subtype<>'Penalty') OR (type='Pass' AND (shot_assist OR goal_assist))) shot_kp FROM s WHERE player IS NOT NULL GROUP BY ALL),
        g AS (SELECT match_id, team, player, g FROM (SELECT match_id, team, player, coalesce(g,'CDM') g, row_number() OVER (PARTITION BY match_id, team, player ORDER BY count(*) DESC, coalesce(g,'CDM')) rn FROM s LEFT JOIN pos USING(pos_raw) WHERE player IS NOT NULL GROUP BY match_id, team, player, coalesce(g,'CDM')) WHERE rn=1),
        r AS (SELECT match_id, team, player, """ + ",".join(f"count(*) FILTER (z={k}) z{k}" for k in range(15)) + """ FROM rec GROUP BY ALL),
        d AS (SELECT DISTINCT match_id, date, comp_id FROM s), k AS (SELECT match_id, team, count(*) team_chains FROM ch GROUP BY ALL)
        SELECT m.match_id, d.date, d.comp_id, m.team, m.player, m.starter, m.mins, coalesce(g.g,'?') g, coalesce(k.team_chains,0)::DOUBLE team_chains,
          """ + ",".join(f"coalesce({v},0)::DOUBLE {v}" for v in WHO + SIMPLE + [f"z{k}" for k in range(15)]) + """
        FROM mins m JOIN d USING(match_id) LEFT JOIN a USING(match_id,team,player) LEFT JOIN b USING(match_id,team,player) LEFT JOIN g USING(match_id,team,player) LEFT JOIN r USING(match_id,team,player)
        LEFT JOIN k USING(match_id,team) ORDER BY date, match_id, team, player""").pl()


def ci(M, f, rng, k=2000):
    """95% lấy lại mẫu theo trận; M = tổng theo trận, f = hàm của tổng."""
    b = [f(M[rng.integers(0, len(M), len(M))].sum(0)) for _ in range(k)]
    return np.percentile(b, [2.5, 97.5])


def by_match(ids, *cols):
    g = np.unique(ids, return_inverse=True)[1]
    return np.stack([np.bincount(g, np.asarray(v, float)) for v in cols], 1)


def prior(rows, X, mins, player):
    """Tổng trước trận của từng cầu thủ trong đội: {player: (số trận, phút, tổng X)}."""
    out = {}
    for p in np.unique(player[rows]):
        r = rows[player[rows] == p]
        r = r[mins[r] > 0]
        out[p] = (len(r), mins[r].sum(), X[r].sum(0))
    return out


def lean(Z, L):
    """Z = [trận, vùng] của một cầu thủ; L = mức chung cùng vị trí."""
    T, n = Z.sum(1), len(Z)
    S = Z.sum(0) / T.sum()
    se = np.sqrt(((Z - S * T[:, None]) ** 2).sum(0) * n / (n - 1)) / T.sum()
    return S, np.divide(S - L, se, out=np.zeros(len(S)), where=se > 0)


def bq5(d, rng, cases, names, tn):
    mid, team, player, comp, date, mins, start, grp = (d[k].to_numpy() for k in ("match_id", "team", "player", "comp_id", "date", "mins", "starter", "g"))
    met = WHO + SIMPLE
    late = met.index("cuoi")
    X, Z = d.select(met).to_numpy(), d.select([f"z{k}" for k in range(15)]).to_numpy()
    tgt, tgt2 = d["chuoi"].to_numpy(), d["shot_kp"].to_numpy()
    groups = {g: i for i, g in enumerate(sorted(set(grp)))}
    gi = np.array([groups[g] for g in grp])
    order = {m: i for i, m in enumerate(dict.fromkeys(mid))}
    odd = np.array([order[m] % 2 for m in mid]) == 1
    byteam = {t: np.where(team == t)[0] for t in np.unique(team)}
    bycomp = {k: np.where(comp == k)[0] for k in np.unique(comp)}
    who, where = [], []
    tc = d["team_chains"].to_numpy()
    keepers = {t: {p for p in np.unique(player[r]) if (grp[r][player[r] == p] == "GK").mean() > .5} for t, r in byteam.items()}

    def zone_answer(t, p, D, k):
        """Vùng nhận bóng của p vượt mức chung của người cùng vị trí ở các đội khác (trước ngày D)."""
        r = byteam[t][(player[byteam[t]] == p) & (date[byteam[t]] < D)]
        r = r[Z[r].sum(1) > 0]
        if len(r) < 5 or Z[r].sum() < 20:
            return None
        lg = bycomp[k][(date[bycomp[k]] < D) & (team[bycomp[k]] != t)]
        G = np.zeros((len(groups), 15))
        np.add.at(G, gi[lg], Z[lg])
        w = np.bincount(gi[r], Z[r].sum(1), len(groups))
        w[G.sum(1) == 0] = 0
        L = (w[:, None] * G / np.maximum(G.sum(1, keepdims=True), 1)).sum(0) / w.sum()
        S, z = lean(Z[r], L)
        q = int((S - L).argmax())
        return S, L, z, q, int(np.bincount(gi[r]).argmax()), Z[r].sum()

    # mức "chỉ nhìn vị trí": số chuỗi mỗi 90 phút của mọi người đá chính ở vị trí ấy, bốn giải, trước ngày đấu
    posrate = {}
    for D in np.unique(date):
        q = (date < D) & start
        posrate[D] = np.bincount(gi[q], X[q, late], len(groups)) / np.maximum(np.bincount(gi[q], mins[q], len(groups)), 1)

    for (m, t), rows in {(m, t): None for m, t in zip(mid, team)}.items():
        rt = byteam[t]
        now = rt[(mid[rt] == m) & start[rt] & (grp[rt] != "GK")]
        D, k = date[now[0]], comp[now[0]]
        pre = prior(rt[date[rt] < D], X, mins, player)
        cand = [i for i in now if player[i] in pre and pre[player[i]][0] >= 5 and pre[player[i]][1] >= 450]
        if len(cand) < 6 or tgt[now].max() == 0:
            continue
        R = np.array([pre[player[i]][2] / pre[player[i]][1] * 90 for i in cand])
        lead = lambda v: (v[now] == v[now].max()) / (v[now] == v[now].max()).sum()
        l1, l2, l3 = (dict(zip(now, lead(v))) for v in (tgt, tgt2, X[:, late]))
        top3 = {i: (tgt[now] > tgt[i]).sum() < 3 for i in now}
        base = (np.mean([l1[i] for i in cand]), np.mean([l2[i] for i in cand]), np.mean([top3[i] for i in cand]), np.mean([tgt[i] for i in cand]), 3 * np.mean([l1[i] for i in cand]), np.mean([l3[i] for i in cand]))
        for j, v in enumerate(met):
            rank = [cand[int(q)] for q in np.lexsort((-mins[cand], -R[:, j]))]
            i = rank[0]
            who.append((m, odd[i], v, l1[i], l2[i], top3[i], tgt[i], tc[i], *base, sum(l1[q] for q in rank[:3]), l3[i]))
            if v in WHO:
                a = zone_answer(t, player[i], D, k)
                if a and a[2][a[3]] >= 2 and Z[i].sum() > 0:
                    S, L, z, q, g, _ = a
                    o = bycomp[k][(gi[bycomp[k]] == g) & (team[bycomp[k]] != t)]
                    o = o[Z[o].sum(1) > 0]
                    where.append((m, odd[i], v, Z[i, q] / Z[i].sum() > L[q], (Z[o, q] / Z[o].sum(1) > L[q]).mean(), Z[i, q], L[q] * Z[i].sum(), 1))
                elif a:
                    where.append((m, odd[i], v, 0, 0, 0, 0, 0))
        p_min = lambda i: pre[player[i]][1]
        i = max(cand, key=lambda q: (posrate[D][gi[q]], p_min(q)))
        names3 = sorted(cand, key=lambda q: (-posrate[D][gi[q]], -p_min(q)))[:3]
        who.append((m, odd[i], "position_only", l1[i], l2[i], top3[i], tgt[i], tc[i], *base, sum(l1[q] for q in names3), l3[i]))
        out_ = {p: v for p, v in pre.items() if v[0] >= 5 and v[1] >= 450 and p not in keepers[t]}
        here = {player[q]: q for q in now}
        three = sorted(out_, key=lambda p: (-out_[p][2][late] / out_[p][1], -out_[p][1]))[:3]
        g_ = lambda dic, p: float(dic[here[p]]) if p in here else 0.0
        who.append((m, odd[i], "no_lineup", g_(l1, three[0]), g_(l2, three[0]), g_(top3, three[0]), g_(tgt, three[0]), tc[i], *base, sum(g_(l1, p) for p in three), g_(l3, three[0])))
    W = pl.DataFrame(who, orient="row", schema=["match", "odd", "metric", "top1", "top1_shotkp", "top3", "chains", "team_chains", "rnd1", "rnd2", "rnd3", "rnd_chains", "rnd_three", "rnd_late", "three", "top1_late"], infer_schema_length=None)
    best = W.filter(~pl.col("odd") & pl.col("metric").is_in(WHO)).group_by("metric").agg(pl.col("top1").mean()).sort("top1", descending=True)["metric"][0]
    out = []
    for h, hv in (("chọn", False), ("kiểm", True)):
        w = W.filter(pl.col("odd") == hv)
        ref = {v: w.filter(pl.col("metric") == v)["top1"].to_numpy() for v in met + EXTRA}
        ids = w.filter(pl.col("metric") == met[0])["match"].to_numpy()
        for v in met + EXTRA:
            q = w.filter(pl.col("metric") == v)
            one, dif = np.ones(len(q)), lambda b: ci(by_match(ids, one, ref[v] - b), lambda s: s[1] / s[0], rng)
            c1, c2, c3 = dif(q["rnd1"].to_numpy()), dif(ref["passes"]), dif(ref["goals"])
            out.append((h, v, v == best, len(q), q["top1"].mean(), q["rnd1"].mean(), *c1, *c2, *c3, q["top3"].mean(), q["rnd3"].mean(), q["chains"].sum() / q["team_chains"].sum(), q["rnd_chains"].sum() / q["team_chains"].sum(),
                        q["top1_shotkp"].mean(), q["rnd2"].mean(), *dif(ref["shot_kp"]), *dif(ref["position_only"]), q["three"].mean(), q["rnd_three"].mean(), q["top1_late"].mean(), q["rnd_late"].mean(), bool(v in WHO and c1[0] > 0 and c2[0] > 0 and c3[0] > 0 and q["top3"].mean() >= .5)))
    who_v = pl.DataFrame(out, orient="row", schema=["half", "metric", "selected", "team_matches", "top1", "top1_random", "vs_random_lo", "vs_random_hi", "vs_passes_lo", "vs_passes_hi", "vs_goals_lo", "vs_goals_hi",
                                                    "top3", "top3_random", "share_of_team_chains", "share_random", "top1_shot_or_keypass", "top1_shot_or_keypass_random", "vs_shotkp_lo", "vs_shotkp_hi", "vs_position_lo", "vs_position_hi",
                                                    "leader_in_three_names", "leader_in_three_random", "top1_late_target", "top1_late_random", "passes_all"])

    # ổn định nửa mùa: tỉ lệ mỗi 90 phút trừ trung bình đội; và tỉ trọng vùng trừ mức chung cùng vị trí
    def halves(pl_lab, q=slice(None)):
        mins_, X_, Z_ = mins[q], X[q], Z[q]
        A, B, ZA, ZB = [], [], [], []
        for t, r in byteam.items():
            ms = list(dict.fromkeys(mid[r]))
            first = np.isin(mid[r], ms[:len(ms) // 2])
            a, b = ({p: (mins_[r[h & (pl_lab[r] == p)]].sum(), X_[r[h & (pl_lab[r] == p)]].sum(0), Z_[r[h & (pl_lab[r] == p)]].sum(0), gi[r[pl_lab[r] == p]]) for p in np.unique(pl_lab[r])} for h in (first, ~first))
            keep = [p for p in a if a[p][0] >= 450 and b[p][0] >= 450 and (np.array(list(groups))[np.bincount(a[p][3]).argmax()] != "GK")]
            ra, rb = (np.array([x[p][1] / x[p][0] * 90 for p in keep]) for x in (a, b))
            A.append(ra - ra.mean(0)); B.append(rb - rb.mean(0))
            for p in keep:
                if a[p][2].sum() >= 20 and b[p][2].sum() >= 20:
                    L = PG[np.bincount(a[p][3]).argmax()]
                    ZA.append(a[p][2] / a[p][2].sum() - L); ZB.append(b[p][2] / b[p][2].sum() - L)
        A, B = np.concatenate(A), np.concatenate(B)
        return [np.corrcoef(A[:, j], B[:, j])[0, 1] for j in range(len(met))] + [np.corrcoef(np.ravel(ZA), np.ravel(ZB))[0, 1]], len(A), len(ZA)

    PG = np.zeros((len(groups), 15))
    np.add.at(PG, gi, Z)
    PG /= np.maximum(PG.sum(1, keepdims=True), 1)
    r_true, n_p, n_z = halves(player)
    sh = []
    for _ in range(PERMS):  # xáo tên trong cùng đội, cùng vị trí ở vùng; giữ số trận mỗi người
        lab = player.copy()
        for r in byteam.values():
            for g in np.unique(gi[r]):
                q = r[gi[r] == g]
                lab[q] = rng.permutation(player[q])
        sh.append(halves(lab)[0])
    p95_team, sh = np.percentile(sh, 95, 0), []
    cells = [np.where((comp == k) & (gi == g) & (start == s_))[0] for k in np.unique(comp) for g in np.unique(gi) for s_ in (True, False)]
    for _ in range(PERMS):
        q = np.arange(len(mid))
        for x in cells:
            q[x] = rng.permutation(x)
        sh.append(halves(player, q)[0])
    p95 = np.percentile(sh, 95, 0)
    stab = pl.DataFrame([(v, r_true[j], p95[j], p95_team[j], n_p if j < len(met) else n_z) for j, v in enumerate(met + ["vùng nhận bóng"])], orient="row", schema=["what", "r_half_season", "r_shuffled_p95", "r_shuffled_team_p95", "players"])

    H = pl.DataFrame(where, orient="row", schema=["match", "odd", "metric", "hit", "ctrl", "n", "exp", "alert"])
    out = []
    for h, hv in (("chọn", False), ("kiểm", True)):
        for v in WHO:
            q = H.filter((pl.col("odd") == hv) & (pl.col("metric") == v))
            al = q.filter(pl.col("alert") == 1)
            M = by_match(al["match"].to_numpy(), np.ones(len(al)), al["hit"], al["ctrl"], al["n"], al["exp"])
            c1, c2 = ci(M, lambda s: (s[1] - s[2]) / s[0], rng), ci(M, lambda s: s[3] / s[4], rng)
            out.append((h, v, v == best, len(q), len(al) / len(q), al["hit"].mean(), al["ctrl"].mean(), *c1, al["n"].sum() / al["exp"].sum(), *c2, bool(c1[0] > 0 and c2[0] > 1 and r_true[-1] > p95[-1])))
    where_v = pl.DataFrame(out, orient="row", schema=["half", "metric", "selected", "team_matches", "share_alert", "hit", "hit_control", "diff_lo", "diff_hi", "receipts_vs_expected", "ratio_lo", "ratio_hi", "passes_all"])

    # bảng trước trận: mọi người đủ điều kiện của hai đội ở từng trận được hỏi
    foc, zon = [], []
    for match in cases:
        f = np.where(mid == match)[0]
        for t in np.unique(team[f]):
            rt = byteam[t]
            D, k = date[f[0]], comp[f[0]]
            pre = prior(rt[date[rt] < D], np.column_stack([X, tc]), mins, player)
            for p, (n, mm, v) in pre.items():
                if n < 5 or mm < 450:
                    continue
                now = f[(player[f] == p) & (team[f] == t)]
                h = rt[(player[rt] == p) & (date[rt] < D) & (mins[rt] > 0)]
                gs = list(grp[h])
                g = max(sorted(set(gs)), key=gs.count)
                if g == "GK":
                    continue
                c_, w_ = X[h, late], n / (n - 1)
                rate, share = c_.sum() / mm, c_.sum() / tc[h].sum()
                ci_r = 1.96 * 90 * np.sqrt(((c_ - rate * mins[h]) ** 2).sum() * w_) / mm
                ci_s = 1.96 * np.sqrt(((c_ - share * tc[h]) ** 2).sum() * w_) / tc[h].sum()
                on = len(now) > 0
                foc.append((match, tn[t], names[p], int(p), g, n, mm, *(v[:-1] / mm * 90), ci_r, int(c_.sum()), share, ci_s, bool(on and start[now[0]]), X[now[0], late] if on else None, tc[f[team[f] == t][0]]))
                a = zone_answer(t, p, D, k) if match in cases[:2] else None
                if a:
                    S, L, z, q, _, N = a
                    zon += [(match, tn[t], names[p], int(p), ZN[j], S[j] * N, S[j], L[j], S[j] - L[j], z[j], bool(j == q and z[j] >= 2), Z[now[0], j] if on else None) for j in range(15)]
    foc = pl.DataFrame(foc, orient="row", schema=["as_of_match", "team", "player", "player_id", "position", "matches", "minutes", *[f"{v}_p90" for v in met], "cuoi_p90_ci", "attacks", "share_of_team_attacks", "share_ci", "started", "attacks_in_match", "team_attacks_in_match"], infer_schema_length=None)
    foc = foc.sort("as_of_match", "team", f"{best}_p90", descending=[False, False, True])
    zon = pl.DataFrame(zon, orient="row", schema=["as_of_match", "team", "player", "player_id", "zone", "receipts", "share", "position_share", "excess", "z", "answer", "in_match"], infer_schema_length=None)
    return best, who_v, where_v, stab, foc, zon


def bq6(c, d, rng, match, names, tn):
    q = c.sql("SELECT * FROM pas ORDER BY date, match_id, idx").pl()
    a = {k: q[k].to_numpy() for k in q.columns}
    st = {(m, t, p) for m, t, p, s in d.select("match_id", "team", "player", "starter").rows() if s}
    comp = dict(d.select("match_id", "comp_id").unique().rows())
    order = {m: i for i, m in enumerate(dict.fromkeys(d["match_id"]))}
    rows, stab, foc, keep = [], [], [], {}
    for v in PRESS:
        sel = (a["pressed"] == 1) & a["is_pass"] if v != "mat_bong" else a["up"].astype(bool)
        i = np.where(sel)[0]
        cell = a["role3"][i] * 12 + a["cell"][i]
        if v == "ep_vung_dai":
            cell = cell * 4 + a["len4"][i]
        fail, date, nc = a["fail"][i].astype(float), a["date"][i], cell.max() + 1
        # kỳ vọng: tỉ lệ hỏng cùng vai, cùng vùng ở mọi trận trước ngày ấy, kéo nhẹ về mức chung khi ô ít mẫu
        e, N, F = np.full(len(i), np.nan), np.zeros(nc), np.zeros(nc)
        for D in np.unique(date):
            r = np.where(date == D)[0]
            if N.sum() >= 3000:
                e[r] = ((F + 20 * F.sum() / N.sum()) / (N + 20))[cell[r]]
            np.add.at(N, cell[r], 1)
            np.add.at(F, cell[r], fail[r])
        ok = ~np.isnan(e)
        g = pl.DataFrame({"match_id": a["match_id"][i][ok], "date": date[ok], "team": a["team"][i][ok].astype(np.int64), "player": a["player"][i][ok].astype(np.int64), "role3": a["role3"][i][ok], "f": fail[ok], "e": e[ok], "su": a["shot_us"][i][ok]})
        pm = g.group_by("match_id", "date", "team", "player").agg(n=pl.len(), f=pl.col("f").sum(), e=pl.col("e").sum(), su=pl.col("su").sum(), role3=pl.col("role3").mode().min()).sort("date", "match_id", "team", "player")
        P = {k: pm[k].to_numpy() for k in pm.columns}
        byteam = {t: np.where(P["team"] == t)[0] for t in np.unique(P["team"])}

        def table(t, D, who):
            out = []
            r = byteam[t][P["date"][byteam[t]] < D]
            for p in who:
                k = r[P["player"][r] == p]
                n = P["n"][k].sum()
                if len(k) >= 5 and n >= 30:
                    u, m = P["f"][k] - P["e"][k], len(k)
                    x = u.sum() / n
                    se = np.sqrt(((u - x * P["n"][k]) ** 2).sum() * m / (m - 1)) / n
                    out.append((p, x, x / se if se else 0, n, P["f"][k].sum(), P["e"][k].sum(), int(P["role3"][k][-1])))
            return out

        for m, t in dict.fromkeys(zip(P["match_id"], P["team"])):
            r = byteam[t][P["match_id"][byteam[t]] == m]
            D = P["date"][r[0]]
            cand = table(t, D, [p for p in P["player"][r] if (m, t, p) in st])
            if len(cand) < 3:
                continue
            top = max(cand, key=lambda x: x[1])
            now = {P["player"][k]: k for k in r}
            oth = [now[x[0]] for x in cand if x[0] != top[0]]
            k = now[top[0]]
            rows.append((v, m, order[m] % 2 == 1, top[2] >= 2, P["f"][k], P["e"][k], P["n"][k], P["su"][k], P["f"][oth].sum(), P["e"][oth].sum(), P["n"][oth].sum(), P["su"][oth].sum()))

        def half(lab, q=slice(None)):
            pf, pe, pn = P["f"][q], P["e"][q], P["n"][q]
            A, B = [], []
            for t, r in byteam.items():
                ms = list(dict.fromkeys(P["match_id"][r]))
                h1 = np.isin(P["match_id"][r], ms[:len(ms) // 2])
                for p in np.unique(lab[r]):
                    x, y = r[h1 & (lab[r] == p)], r[~h1 & (lab[r] == p)]
                    if pn[x].sum() >= 30 and pn[y].sum() >= 30:
                        A.append((pf[x] - pe[x]).sum() / pn[x].sum()); B.append((pf[y] - pe[y]).sum() / pn[y].sum())
            return np.corrcoef(A, B)[0, 1], len(A)
        r_, n_ = half(P["player"])
        sh = []
        for _ in range(PERMS):  # xáo tên trong cùng đội, cùng vai
            lab = P["player"].copy()
            for r in byteam.values():
                for g3 in range(3):
                    x = r[P["role3"][r] == g3]
                    lab[x] = rng.permutation(lab[x])
            sh.append(half(lab)[0])
        p95_team, sh = np.percentile(sh, 95), []
        cm = np.array([comp[m] for m in P["match_id"]])
        for _ in range(PERMS):
            q = np.arange(len(cm))
            for k in np.unique(cm):
                for g3 in range(3):
                    x = np.where((cm == k) & (P["role3"] == g3))[0]
                    q[x] = rng.permutation(x)
            sh.append(half(P["player"], q)[0])
        stab.append((v, r_, np.percentile(sh, 95), p95_team, n_))
        D = d.filter(pl.col("match_id") == match)["date"][0]
        for t in d.filter(pl.col("match_id") == match)["team"].unique().sort():
            for p, x, z, n, f_, e_, ro in sorted(table(t, D, np.unique(P["player"][byteam[t]])), key=lambda x: -x[1]):
                k = byteam[t][(P["match_id"][byteam[t]] == match) & (P["player"][byteam[t]] == p)]
                foc.append((v, tn[t], names[p], int(p), ["thủ môn", "hậu vệ", "khác"][ro], int(n), f_ / n, e_ / n, x, z, int(P["n"][k[0]]) if len(k) else None, P["f"][k[0]] if len(k) else None))
    T = pl.DataFrame(rows, orient="row", schema=["variant", "match", "odd", "alert", "f", "e", "n", "su", "of", "oe", "on", "osu"])
    out = []
    S = {v: x for v, *x in stab}
    ratio = lambda s: s[0] / s[1]
    pick = T.filter(~pl.col("odd") & pl.col("alert")).group_by("variant").agg(x=pl.col("f").sum() / pl.col("e").sum()).sort("x", descending=True)["variant"][0]
    for h, hv in (("chọn", False), ("kiểm", True)):
        for v in PRESS:
            w = T.filter((pl.col("odd") == hv) & (pl.col("variant") == v))
            al = w.filter("alert")
            M = by_match(al["match"].to_numpy(), al["f"], al["e"], al["of"], al["oe"])
            # hiệu này nằm sát 0: lấy mẫu 50.000 lần để kết luận không phụ thuộc hạt giống
            c1, c2 = ci(M, ratio, rng), ci(M, lambda s: s[0] / s[1] - s[2] / s[3], np.random.default_rng(1), 50000)
            out.append((h, v, v == pick, len(w), len(al) / len(w), al["n"].mean(), ratio(M.sum(0)), *c1, M.sum(0)[2] / M.sum(0)[3], *c2, w["f"].sum() / w["e"].sum(), 100 * al["su"].sum() / al["n"].sum(), 100 * al["osu"].sum() / al["on"].sum(), *S[v],
                        bool(c1[0] > 1 and c2[0] > 0 and S[v][0] > S[v][1] and len(al) / len(w) >= .1)))
    val = pl.DataFrame(out, orient="row", schema=["half", "variant", "selected", "team_matches", "share_alert", "pressed_per_match", "fail_vs_expected", "ratio_lo", "ratio_hi", "teammates_vs_expected", "diff_lo", "diff_hi", "top_any_z_vs_expected",
                                                  "our_shot_30s_per100", "our_shot_30s_teammates", "r_half_season", "r_shuffled_p95", "r_shuffled_team_p95", "players", "passes_all"])
    foc = pl.DataFrame(foc, orient="row", schema=["variant", "team", "player", "player_id", "role", "pressed", "fail_rate", "expected", "excess", "z", "pressed_in_focus", "failed_in_focus"], infer_schema_length=None)
    # theo vai, chỉ mô tả: ép vào ai thì đường chuyền hỏng nhiều hơn, và cú sút theo sau
    role = c.sql("""SELECT role3, (pressed=1) pressed, count(*) passes, avg(fail) fail_rate, 100*avg(shot_us) our_shot_30s, 100*avg(shot_opp) opp_shot_30s FROM pas WHERE is_pass AND x<30 GROUP BY 1,2 ORDER BY 1,2""").pl()
    role = role.with_columns(pl.col("role3").replace_strict({0: "thủ môn", 1: "hậu vệ", 2: "khác"}).alias("role")).drop("role3")
    return pick, val, foc, role


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--match", type=int, default=3754290)
    ap.add_argument("--second", type=int, default=0, help="trận minh hoạ thứ hai; 0 = City gặp Manchester United 2016-03-20")
    ap.add_argument("--us", type=int, default=36)
    a = ap.parse_args()
    c, rng = duckdb.connect(), np.random.default_rng(0)
    d = build(c, a.pq)
    names = dict(c.sql(f"SELECT player, any_value(player_name) FROM (SELECT player, player_name FROM '{a.pq}/lineups.parquet' WHERE match_id IN (SELECT match_id FROM s) ORDER BY ALL) GROUP BY 1").fetchall())
    tn = dict(c.sql(f"SELECT DISTINCT home, home_name FROM '{a.pq}/matches.parquet' WHERE season_id=27 AND comp_id IN (2,7,11,12)").fetchall())
    sys.stdout.reconfigure(line_buffering=True)
    fx = [m for m, in c.sql(f"SELECT DISTINCT match_id, date FROM s WHERE {a.us} IN (home, away) AND date>=(SELECT any_value(date) FROM s WHERE match_id={a.match}) ORDER BY date").pl().select("match_id").rows()]
    second = a.second or c.sql("SELECT any_value(match_id) FROM s WHERE home=36 AND away=39 AND date='2016-03-20'").fetchall()[0][0]
    cases = [a.match, second] + [m for m in fx if m not in (a.match, second)]
    best, who, where, stab, foc, zon = bq5(d, rng, cases, names, tn)
    # ba đầu mối đá chính của mọi đối thủ còn lại của "ta", mỗi trận chỉ dùng dữ liệu trước ngày ấy
    fix = foc.filter((pl.col("team") != tn[a.us]) & pl.col("started")).group_by("as_of_match", maintain_order=True).head(3)
    foc = foc.filter(pl.col("as_of_match").is_in(cases[:2]))
    pick, val6, foc6, role = bq6(c, d, rng, a.match, names, tn)
    for n, x in (("bq5_who", who), ("bq5_where", where), ("bq5_stability", stab), ("bq5_pre_match", foc), ("bq5_city_fixtures", fix), ("bq5_pre_match_zones", zon.filter(pl.col("team") != tn[a.us])), ("bq6_validation", val6), ("bq6_pre_match", foc6), ("bq6_role", role)):
        x.write_csv(f"{a.out}/{n}.csv", float_precision=4)
    print("BQ5 chọn:", best, "| BQ6 chọn:", pick)


if __name__ == "__main__":
    main()
