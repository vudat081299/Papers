"""So Gold với kết quả EDA (DuckDB, đọc thẳng JSON gốc): mọi số ở mục cuối docs/bq.md và từng dòng của results/eda khi có.

submit.sh check_gold.py [--run-id <mã>]      mặc định: bản con trỏ đang chỉ. In ĐẠT/TRƯỢT, dòng CHECK để ghi results/pipeline/gold_check.csv
Dung sai là nửa đơn vị cuối của file CSV (đã làm tròn khi ghi), cộng 1e-9; số đếm phải bằng tuyệt đối.
"""
import argparse
import json
import sys

import numpy as np
import pandas as pd

from common import GOLD, HERE, SILVER, session
from publish import current_run, gold_path

ap = argparse.ArgumentParser()
ap.add_argument("--run-id")
a = ap.parse_args()
s = session("check_gold")
RID = a.run_id or current_run(s)
FOCUS, SECOND, CITY = 3754290, 3754124, 36
WIDE = {"nách trái": "giữa cánh trái và trung lộ", "nách phải": "giữa cánh phải và trung lộ"}
OUT = []


def eda(name, **k):
    return pd.read_csv(f"{HERE}/../results/eda/{name}.csv", keep_default_na=False, na_values=[""], **k)


def gold(table, where="true"):
    d = s.read.parquet(gold_path(table, RID)).where(where).toPandas()
    for c in d.columns:
        if c.endswith("date"):
            d[c] = d[c].astype(str)
    return d


def add(bq, what, ref, rows, bad, diff="", status=None, note=""):
    st = status or ("ĐẠT" if bad == 0 and rows else "TRƯỢT")
    OUT.append(st)
    print(f"{st:7} {bq:4} {what} | {rows} dòng, {int(bad)} lệch{f', chênh lớn nhất {diff}' if diff != '' else ''} | {ref} {note}", flush=True)
    print("CHECK " + json.dumps({"run_id": RID, "bq": bq, "check": what, "reference": ref, "rows": int(rows), "mismatch": int(bad), "max_diff": diff, "status": st, "note": note}, ensure_ascii=False), flush=True)


def same(bq, what, ref, want, got, key, exact=(), near=None):
    """Ghép ngoài theo khoá: dòng thiếu ở một bên cũng là lệch. near: {cột: số chữ số thập phân của CSV}."""
    m = want.merge(got, on=key, how="outer", suffixes=("_w", "_g"), indicator=True)
    bad, top = (m._merge != "both").to_numpy(), 0.0
    both = lambda c: (m[f"{c}_w"], m[f"{c}_g"])
    for c in exact:
        x, y = both(c)
        bad |= ((x != y) & ~(x.isna() & y.isna())).to_numpy()
    for c, d in (near or {}).items():
        x, y = (pd.to_numeric(v).astype(float).to_numpy() for v in both(c))
        e = np.abs(x - y)
        bad |= (np.isnan(x) != np.isnan(y)) | (e > .5 * 10.0 ** -d + 1e-9)
        top = max(top, float(np.nanmax(e))) if np.isfinite(e).any() else top
    if bad.any():
        print(m[bad].head(4).to_string(), flush=True)
    add(bq, what, ref, len(m), bad.sum(), f"{top:.1e}" if near else "")


def skip(bq, what, ref, why):
    add(bq, what, ref, 0, 0, status="BỎ QUA", note=why)


mt = s.read.parquet(f"{SILVER}/matches").where("big4").toPandas()
mt["match_date"] = mt.match_date.astype(str)
team = dict(zip(mt.home_id, mt.home_name))
day = dict(zip(mt.match_id, mt.match_date))
city = mt[((mt.home_id == CITY) | (mt.away_id == CITY)) & (mt.match_date >= day[FOCUS])]
opp = {r.match_id: r.away_id if r.home_id == CITY else r.home_id for r in city.itertuples()}  # 14 đối thủ còn lại của City

# Silver
t = eda("profile_total").iloc[0]
ev = s.read.parquet(f"{SILVER}/events")
got = (ev.count(), ev.select("match_id").distinct().count())
add("–", "sự kiện; trận", "profile_total.csv", 2, (got[0] != t.events) + (got[1] != t.matches), note=f"{got[0]}; {got[1]}")
dq = s.read.parquet(f"{GOLD}/dq_result/run_id={RID}/stage=silver").where("rule in ('D4','D6')").toPandas().set_index("rule").observed.astype(int)
add("–", "trận lệch tỷ số; dòng sửa timestamp", "quality.csv", 2, (dq.D4 != 0) + (dq.D6 != 576), note=f"{dq.D4}; {dq.D6}")

E = s.read.parquet(gold_path("bq_evidence", RID)).cache()
cnt = E.groupBy("bq").agg({"*": "count", "shot_event_id": "count"}).toPandas().rename(columns={"count(1)": "n_rows", "count(shot_event_id)": "with_shot"})
cnt["late_rows"] = cnt.bq.map(E.where("late").groupBy("bq").count().toPandas().set_index("bq")["count"]).fillna(0).astype(int)
cnt["matches"] = cnt.bq.map(E.select("bq", "match_id").distinct().groupBy("bq").count().toPandas().set_index("bq")["count"])
same("mọi", "số dòng bằng chứng, dòng có sút, dòng late", "evidence_counts.csv", eda("evidence_counts"), cnt, ["bq"], exact=["n_rows", "with_shot", "late_rows", "matches"])

# BQ1, BQ4
A = gold("pre_match_answer")
played = E.where("bq in ('BQ1','BQ4')").groupBy("bq", "match_id", "team_id", "part").count().toPandas()
lane = eda("bq1_lane_value").rename(columns={"lane_name": "part", "entries": "n"})[["part", "n"]]
same("BQ1", "lượt vào vòng cấm, năm làn", "bq1_lane_value.csv", lane, played[played.bq == "BQ1"].groupby("part", as_index=False)["count"].sum().rename(columns={"count": "n"}), ["part"], exact=["n"])
z = eda("bq_setpiece_zone_value")
z = z[(z.kind == "goc") & z.share.notna()].rename(columns={"grp": "part", "kicks": "n"})[["part", "n"]]
same("BQ4", "phạt góc theo năm vùng", "bq_setpiece_zone_value.csv", z, played[played.bq == "BQ4"].groupby("part", as_index=False)["count"].sum().rename(columns={"count": "n"}), ["part"], exact=["n"])
LN = ["cánh trái", "nách trái", "trung lộ", "nách phải", "cánh phải"]
w = eda("bq1_entries_pl").rename(columns={"team": "team_id"}).melt(["match_id", "team_id"], [f"z{k}" for k in range(5)], "part", "n")
w["part"] = w.part.map(lambda x: LN[int(x[1])])
pl_ids = set(w.match_id)
g = w[["match_id", "team_id", "part"]].merge(played[(played.bq == "BQ1") & played.match_id.isin(pl_ids)].rename(columns={"count": "n"}).drop(columns="bq"), how="outer").fillna({"n": 0})
same("BQ1", "Premier League, từng đội-trận từng làn", "bq1_entries_pl.csv", w, g, ["match_id", "team_id", "part"], exact=["n"])

X = A[A.bq.isin(["BQ1", "BQ4"])].merge(played.rename(columns={"team_id": "opponent_id", "count": "in_match"}), how="left", on=["bq", "match_id", "opponent_id", "part"]).fillna({"in_match": 0})
gb = X.groupby(["bq", "match_id", "opponent_id"])
X["total"], X["total_in_match"], X["top_part"] = gb.n.transform("sum"), gb.in_match.transform("sum"), X["rank"] == 1
X["level"], X["part_raw"], X["part"] = gb.label.transform("first"), X.part, X.part.replace(WIDE)
X["level"] = X[X["rank"] == 1].set_index(["bq", "match_id", "opponent_id"]).label.reindex(pd.MultiIndex.from_frame(X[["bq", "match_id", "opponent_id"]])).to_numpy()
Y = X[[opp.get(m) == o for m, o in zip(X.match_id, X.opponent_id)]]
D4 = dict.fromkeys(["share", "league_share", "z"], 4)
same("BQ1,4", "14 đối thủ của City, từng ô: số, tỉ trọng, mức chung, z, mức", "viz_shares.csv", eda("viz_shares").drop(columns=["date", "opponent"]), Y, ["match_id", "bq", "part"], exact=["n", "total", "top_part", "level", "in_match", "total_in_match"], near=D4)
same("BQ1,4", "hai trận ví dụ, kèm sai số", "bq_examples.csv", eda("bq_examples").drop(columns="opponent"), Y[Y.match_id.isin([FOCUS, SECOND])], ["match_id", "bq", "part"], exact=["n", "top_part", "level", "in_match"], near={**D4, "excess": 4, "se": 4})
O, h = eda("bq_opponents"), Y[Y.top_part]
for bq in ("bq1", "bq4"):
    k = ["level", "part", "share", "league", "z", "in_match", "total_in_match"]
    same(bq.upper(), "14 đối thủ của City, câu trả lời", "bq_opponents.csv", O[["match_id", *[f"{bq}_{c}" for c in k]]].set_axis(["match_id", *k], axis=1), h[h.bq == bq.upper()].rename(columns={"league_share": "league"}), ["match_id"],
         exact=["level", "part", "in_match", "total_in_match"], near={"share": 3, "league": 3, "z": 3})
for bq, f, col in (("BQ1", "bq1_pre_match", "lane"), ("BQ4", "bq_setpiece_pre_match", "zone")):
    w = eda(f)
    w = (w[w.variant == "goc5"] if bq == "BQ4" else w).rename(columns={col: "part"})
    g = X[(X.bq == bq) & (X.match_id.map(day) == day[FOCUS]) & X.match_id.isin(pl_ids)].assign(team=lambda d: d.opponent_id.map(team), part=lambda d: d.part_raw, answer=lambda d: d.is_answer)
    same(bq, "đội Premier League đá đúng ngày tâm điểm, từng ô", f"{f}.csv", w[w.team.isin(g.team)], g, ["team", "part"], exact=["answer"], near={"share": 4, "league_share": 4, "excess": 4, "z": 4})
# cả mùa: số đội-trận mỗi mức, tỉ lệ đúng, số lượt so với kỳ vọng
T = X[X.top_part & X.z.notna() & (X.total_in_match > 0)].assign(hit=lambda d: d.in_match / d.total_in_match > d.league_share, exp=lambda d: d.league_share * d.total_in_match)
g = T.groupby(["bq", "level"], as_index=False).agg(team_matches=("hit", "size"), hit=("hit", "mean"), k=("in_match", "sum"), e=("exp", "sum"), per_match=("in_match", "mean")).assign(vs_expected=lambda d: d.k / d.e)
w = eda("bq_levels")
same("BQ1,4", "cả mùa: số đội-trận mỗi mức, tỉ lệ đúng, so với kỳ vọng", "bq_levels.csv", w[w.half == "cả mùa"].drop(columns="half"), g, ["bq", "level"], exact=["team_matches"], near={"hit": 4, "vs_expected": 4, "per_match": 4})

# BQ2
Z = gold("bq2_zone")
CI = {"gain": 4, "risk": 4, "net": 4, "net_lo": 4, "net_hi": 4}
cut = {"benefit": "gain", "ci_lo": "net_lo", "ci_hi": "net_hi", "n_not": "n_free"}
xg = {"benefit_xg": "gain", "risk_xg": "risk", "net_xg": "net", "xg_ci_lo": "net_lo", "xg_ci_hi": "net_hi", "n_not": "n_free"}
base = ["scope", "zone", "n_pressed", "n_not"]
sh, sx = Z[base + ["benefit", "risk", "net", "ci_lo", "ci_hi"]].rename(columns=cut), Z[base + ["benefit_xg", "risk_xg", "net_xg", "xg_ci_lo", "xg_ci_hi"]].rename(columns=xg)
w = eda("bq2_zone")
for what, data, g in (("cú sút, bốn giải", "big4_2015_16", sh[sh.scope == "bon_giai"]), ("cú sút, trận khác", "other_matches", sh[sh.scope == "giai_khac"]), ("xG, bốn giải", "big4_xg", sx[sx.scope == "bon_giai"])):
    same("BQ2", f"tám vùng: {what}", "bq2_zone.csv", w[w.data == data], g[g.zone < 10], ["zone"], exact=["n_pressed", "n_free"], near=CI)
w = eda("bq2_band").assign(scope=lambda d: d.data.map({"big4_2015_16": "bon_giai", "other_matches": "giai_khac"}), zone=lambda d: d.band.map({"0-30": 10, "30-70": 11, "70-80": 7})).dropna(subset=["scope"])
same("BQ2", "dải 0–30, 30–70, 70–80, hai tập", "bq2_band.csv", w, sh[sh.zone.isin([10, 11, 7])], ["scope", "zone"], exact=["n_pressed", "n_free"], near=dict.fromkeys(CI, 3))
w = eda("bq2_metres").assign(zone=lambda d: d.band.map({"0-20": 12, "0-30": 10, "20-30": 2, "30-70": 11}))
g = pd.concat([sh.assign(unit="cú sút"), sx.assign(unit="xG")])
same("BQ2", "dải theo mét, cú sút và xG", "bq2_metres.csv", w, g[(g.scope == "bon_giai") & g.zone.isin([12, 10, 2, 11])], ["unit", "zone"], exact=["n_pressed", "n_free"], near=CI)
M = gold("bq2_match", "big4")
f = M[M.match_id == FOCUS].assign(us=lambda d: d.us.map(team), own_third=lambda d: d.zone < 4).groupby(["us", "pressed", "own_third"], as_index=False)[["n", "shot_us", "shot_opp"]].sum()
same("BQ2", "trận tâm điểm", "bq2_focus_actual.csv", eda("bq2_focus_actual"), f, ["us", "pressed", "own_third"], exact=["n", "shot_us", "shot_opp"])
f = M[(M.match_date < day[FOCUS]) & (M.competition_id == 2) & (M.zone < 4)].groupby(["opponent_id", "pressed"])[["n", "shot_us", "shot_opp"]].sum().unstack()
r = 100 * f[["shot_us", "shot_opp"]].div(f["n"], level=1)
g = pd.DataFrame({"opp": f.index, "n_pressed": f["n"][1].values, "n_free": f["n"][0].values, "gain": (r["shot_us"][1] - r["shot_us"][0]).values, "risk": (r["shot_opp"][1] - r["shot_opp"][0]).values}).assign(net=lambda d: d.gain - d.risk)
same("BQ2", "20 đội Premier League trước trận tâm điểm", "bq2_pre_match.csv", eda("bq2_pre_match"), g, ["opp"], exact=["n_pressed", "n_free"], near={"gain": 3, "risk": 3, "net": 3})

# BQ3
B = gold("bq3_normal")
w = eda("bq3_baseline_pl").dropna(subset=["home_expected_per_min"]).rename(columns={"home_expected_per_min": "e_home"})
same("BQ3", "mức thường, Premier League từng trận", "bq3_baseline_pl.csv", w, B[B.match_id.isin(pl_ids)], ["match_id"], near={"home_prior_rate": 5, "away_prior_rate": 5, "e_home": 5})
e = B.set_index("match_id").e_home[FOCUS]
add("BQ3", "e của City ở trận tâm điểm", "bq.md: −0,61296", 1, abs(e + .61296) > 5.1e-6, note=f"{e:.5f}")
K = gold("bq3_minute_batch")
two = pd.concat([K.assign(sign=1, me="home"), K.assign(sign=-1, me="away")])
two["team"] = np.where(two.me == "home", two.home_id, two.away_id)
two["team"], two["minute_end"] = two.team.map(team), two.minute + 1 + 45 * (two.period - 1)
two["excess_5min"], two["excess_15min"] = two.sign * two.r5, two.sign * two.r15
two["signal"] = np.where(two.signal_side == two.me, two.signal.map({"do": "đỏ", "vang": "vàng", "": ""}), "")
TL = ["match_id", "team", "minute_end"]


def timeline(ref, w):
    miss = sorted(set(w.match_id) - set(K.match_id))
    if miss:
        skip("BQ3", f"từng phút, trận {' '.join(map(str, miss))}", ref, "ngoài mốc as_of của bản này")
    w = w[~w.match_id.isin(miss)]
    if len(w):
        n, w = len(w), w[w.excess_5min.notna()].fillna({"signal": ""})
        g = two[two.match_id.isin(w.match_id)]
        src = "; ".join(f"{m}: {x}" for m, x in g.drop_duplicates("match_id").set_index("match_id").source.items())
        same("BQ3", f"từng phút: {n} dòng, {len(w)} chấm được ({src})", ref, w, g, TL, exact=["signal"], near={"excess_5min": 2, "excess_15min": 2})


timeline("bq3_focus_timeline.csv", eda("bq3_focus_timeline").assign(match_id=FOCUS))
timeline("bq3_examples.csv", eda("bq3_examples"))
if K.match_id.nunique() == len(B):
    q = two[(two.minute >= 14) & (two.minute < 35)]
    v = eda("bq3_validation").set_index("signal").minutes
    got = {"mọi phút": len(q), "không báo": int((q.signal == "").sum()), "vàng nhưng chưa đỏ": int((q.signal == "vàng").sum()), "đỏ": int((q.signal == "đỏ").sum())}
    add("BQ3", "cả mùa: số phút mỗi tín hiệu", "bq3_validation.csv", 4, sum(v[k] != x for k, x in got.items()), note="; ".join(f"{k} {x}" for k, x in got.items()))
else:
    skip("BQ3", "cả mùa: số phút mỗi tín hiệu", "bq3_validation.csv", "ngoài mốc as_of của bản này")

# BQ5
n = E.where("bq='BQ5'").select("match_id", "shot_event_id").distinct().count()
add("BQ5", "đợt tấn công có cú sút", "bq.md: 21.587", 1, n != 21587, note=str(n))
F = gold("bq5_player_form", f"match_id in ({','.join(map(str, opp))})").rename(columns={"match_id": "as_of_match"})
F["matches"] = F.matches.astype(int)
near = {"minutes": 4, **{f"{v}_p90": 4 for v in ("chuoi", "chuoi_xg", "cuoi", "passes", "goals", "shot_kp")}, "cuoi_p90_ci": 4, "share_of_team_attacks": 4, "share_ci": 4, "attacks_in_match": 4, "team_attacks_in_match": 4}
w, g = eda("bq5_pre_match"), F[F.as_of_match.isin([FOCUS, SECOND])]
same("BQ5", "hai trận ví dụ: mọi cầu thủ đủ điều kiện", "bq5_pre_match.csv", w, g, ["as_of_match", "player_id"], exact=["position", "matches", "attacks", "started"], near=near)
w = eda("bq5_city_fixtures")
g = F[(F["rank"] <= 3) & (F.team_id == F.as_of_match.map(opp))]
same("BQ5", "ba đầu mối trước 14 trận của City", "bq5_city_fixtures.csv", w, g, ["as_of_match", "player_id"], exact=["position", "matches", "attacks", "started"], near=near)
tops = A[(A.bq == "BQ5") & ~A.part.str.contains(":")]
g = tops[[opp.get(m) == o for m, o in zip(tops.match_id, tops.opponent_id)]].assign(share_ci=lambda d: 1.96 * d.se, attacks=lambda d: d.n)
same("BQ5", "ba tên trong pre_match_answer", "bq5_city_fixtures.csv", w.rename(columns={"as_of_match": "match_id", "share_of_team_attacks": "share"}), g, ["match_id", "player_id"], exact=["attacks"], near={"share": 4, "share_ci": 4})
V = gold("bq5_player_zone", f"match_id in ({','.join(map(str, opp))})").rename(columns={"match_id": "as_of_match"})
g = V[V.as_of_match.isin([FOCUS, SECOND]) & (V.team_id == V.as_of_match.map(opp))]  # file EDA chỉ xuất đối thủ của City
same("BQ5", "hai trận ví dụ: 15 khu nhận bóng mỗi người", "bq5_pre_match_zones.csv", eda("bq5_pre_match_zones"), g, ["as_of_match", "player_id", "zone"], exact=["answer"],
     near={"receipts": 4, "share": 4, "position_share": 4, "excess": 4, "z": 4, "in_match": 4})
w = eda("viz_zones").merge(w[["as_of_match", "player", "player_id"]])
g = V[(V["rank"] <= 3) & (V.zone_rank == 1) & (V.team_id == V.as_of_match.map(opp))]
same("BQ5", "khu lệch nhất của ba đầu mối, 14 trận", "viz_zones.csv", w[(w.matches >= 5) & (w.receipts >= 20)], g, ["as_of_match", "player_id"], exact=["zone", "answer"], near={"share": 4, "position_share": 4, "z": 4})
ids = eda("bq5_city_fixtures")[["as_of_match", "player", "player_id"]]
w = eda("viz_grid").merge(ids, on=["as_of_match", "player"])
R = gold("player_grid_ref", f"match_id in ({','.join(map(str, opp))})")
R = R[R.opponent_id == R.match_id.map(opp)].assign(as_of_match=lambda d: d.match_id, x0=lambda d: d.gx * 10, y0=lambda d: d.gy * 10, base_share=lambda d: d.share)
key = ["as_of_match", "player_id", "x0", "y0"]
G = gold("player_grid", f"team_id in ({','.join(str(x) for x in set(opp.values()))})")
g = ids.assign(d=ids.as_of_match.map(day), team_id=ids.as_of_match.map(opp)).merge(G, on=["team_id", "player_id"])
g = g[g.match_date < g.d].assign(x0=lambda d: d.gx * 10, y0=lambda d: d.gy * 10).groupby(key, as_index=False).n.sum()
g = g.merge(R[key + ["base_share"]], on=key, how="outer").fillna(0)
# file EDA chỉ giữ ô có n hoặc base_share khác 0
same("BQ5", "lưới nhận bóng và lưới người cùng vị trí, 14 trận", "viz_grid.csv", w[key + ["n", "base_share"]], g[g.n + g.base_share > 0], key, exact=["n"], near={"base_share": 4})

# bằng chứng: từng pha của hai đối thủ ví dụ
w = eda("evidence_events")
ask = {FOCUS: 22, SECOND: 39}
hubs = {m: set(ids[ids.as_of_match == m].player_id) for m in ask}
P = E.where("bq<>'BQ3' and team_id in (22,39)").toPandas()
P["match_date"], P["part"] = P.match_date.astype(str), P.part.str.replace(r"^\d+:", "", regex=True)
got = [P[(P.team_id == o) & (P.match_date < day[m]) & ((P.bq != "BQ5") | ((P.late == True) & P.player_id.isin(hubs[m])))].assign(as_of_match=m) for m, o in ask.items()]  # noqa: E712
v3 = w[w.bq == "BQ3"]
Q = E.where(f"bq='BQ3' and match_id={FOCUS}").toPandas()
Q["match_date"] = Q.match_date.astype(str)
got = pd.concat([*got, Q[Q.part.isin(v3.part)].assign(as_of_match=FOCUS)])
for c in ("x", "y", "end_x", "end_y"):
    got[c] = got[c].astype(float)
got["shot_event_id"] = got.shot_event_id.replace({None: np.nan})
same("mọi", "từng pha của hai đối thủ: id, giờ, toạ độ, ô, ghi chú, cú sút", "evidence_events.csv", w, got, ["as_of_match", "bq", "event_id", "part"], exact=["match_id", "match_date", "opponent", "period", "clock", "event_type", "note", "shot_event_id"],
     near={"x": 1, "y": 1, "end_x": 1, "end_y": 1, "shot_xg": 3})
w = eda("evidence_matches")
w = w[w.bq != "BQ3"]
H = gold("evidence_match", "team_id in (22,39)")
rows = []
nm = {r.player_id: r.player for r in ids.itertuples()}
for m, o in ask.items():
    q = H[(H.team_id == o) & (H.match_date < day[m])].copy()
    pid = pd.to_numeric(q.part.str.extract(r"^(\d+):")[0]).where(q.bq == "BQ5")
    q = q[(q.bq != "BQ5") | pid.isin(hubs[m])].assign(pid=pid)
    q["player"] = q.pid.map(nm).fillna("")
    q["kind"] = np.where(q.part.str.contains("tham gia"), "đợt tấn công", np.where(q.bq == "BQ5", "nhận bóng", "sự kiện"))
    rows.append(q.groupby(["bq", "player", "kind", "match_id"], as_index=False)[["n", "shots"]].sum().assign(as_of_match=m))
same("mọi", "từ câu trả lời ra trận", "evidence_matches.csv", w.fillna({"player": ""}).rename(columns={"with_shot": "shots"}), pd.concat(rows), ["as_of_match", "bq", "player", "kind", "match_id"], exact=["n", "shots"])
w = eda("viz_evidence")
w = w.assign(part=w.part.replace({v: k for k, v in WIDE.items()}))
w = w.groupby(["as_of_match", "bq", "match_id", "part"], as_index=False).size()
P = s.read.parquet(gold_path("evidence_match", RID)).where(f"bq<>'BQ2' and team_id in ({','.join(str(x) for x in set(opp.values()))})").toPandas()
P["match_date"] = P.match_date.astype(str)
rows = []
for m, o in opp.items():
    q = P[(P.team_id == o) & (P.match_date < day[m])]
    pid = pd.to_numeric(q.part.str.extract(r"^(\d+):")[0])
    q = q[(q.bq != "BQ5") | pid.isin(set(ids[ids.as_of_match == m].player_id))]
    q = q.assign(as_of_match=m, part=q.part.str.replace(r"^\d+:", "", regex=True))
    rows.append(q.groupby(["as_of_match", "bq", "match_id", "part"], as_index=False).n.sum().rename(columns={"n": "size"}))
same("BQ1,4,5", "số pha mỗi trận mỗi ô, 14 đối thủ", "viz_evidence.csv", w, pd.concat(rows), ["as_of_match", "bq", "match_id", "part"], exact=["size"])

bad = OUT.count("TRƯỢT")
print(f"{RID}: {OUT.count('ĐẠT')} đạt, {bad} trượt, {OUT.count('BỎ QUA')} bỏ qua", flush=True)
s.stop()
sys.exit(1 if bad else 0)
