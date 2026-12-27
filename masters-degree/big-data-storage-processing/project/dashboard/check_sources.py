"""So hai nguồn của dashboard: cụm (Cassandra, bản đang công bố) và CSV (results/eda), qua đúng các hàm mà màn hình gọi.

infra/c.sh exec -T dashboard python /app/check_sources.py      in ĐẠT/TRƯỢT, thoát mã 1 nếu lệch
"""
import sys

import numpy as np

import data as dt

A, B = dt.Csv("/results"), dt.Cluster()
bad = 0


def check(name, n, off):
    global bad
    bad += bool(off) or not n
    print(f"{'TRƯỢT' if off or not n else 'ĐẠT  '} {name}: {n} so, {len(off)} lệch {off[:3] if off else ''}", flush=True)


near = lambda a, b, e=6e-5: abs(float(a) - float(b)) <= e
opens = A.openings()
missing = [x for x in opens if x not in set(B.openings())]
check("trận có đáp án trước trận", len(opens), missing)
rows, hubs, plays, grids = [], [], [], []
n = dict.fromkeys(("rows", "hubs", "plays", "grids"), 0)
for m, o in opens:
    a, b = A.prematch(m, o), B.prematch(m, o)
    for bq in ("BQ1", "BQ4"):
        x, y = a[bq], b[bq]
        n["rows"] += 5
        rows += [(m, bq, k, x[k], y[k]) for k in ("top", "level", "total", "matches") if x[k] != y[k]]
        rows += [(m, bq, p.part) for p, q in zip(x["rows"].itertuples(), y["rows"].itertuples()) if p.part != q.part or p.n != q.n or not near(p.share, q.share) or not near(p.league, q.league)]
        for p in x["rows"].part:
            c, d = A.plays(m, o, bq, p), B.plays(m, o, bq, p)
            n["plays"] += len(c)
            key = lambda t: sorted(zip(t.match_id, t.date, t.period, t.clock, t.player.fillna(""), t.x.astype(float).round(1), t.y.astype(float).round(1), t.result))
            if key(c) != key(d):
                plays.append((m, bq, p, len(c), len(d)))
    n["hubs"] += len(a["BQ5"])
    for x, y in zip(a["BQ5"], b["BQ5"]):
        if x["id"] != y["id"] or x["name"] != y["name"] or x["attacks"] != y["attacks"] or not near(x["share"], y["share"]) or not near(x["ci"], y["ci"]) or bool(x["zone"]) != bool(y["zone"]) or (x["zone"] and x["zone"]["text"] != y["zone"]["text"]):
            hubs.append((m, x["name"], y["name"]))
        c, d = A.plays(m, o, "BQ5", x["id"]), B.plays(m, o, "BQ5", x["id"])
        n["plays"] += len(c)
        if len(c) != len(d):
            plays.append((m, x["name"], len(c), len(d)))
        for k, (g, h) in enumerate(zip(A.grid(m, o, x["id"]), B.grid(m, o, x["id"]))):
            n["grids"] += 1
            z = np.zeros((2, 12, 8))
            for i, t in enumerate((g, h)):
                for r in t.itertuples():
                    z[i, int(r.x0) // 10, int(r.y0) // 10] = r.n
            if np.abs(z[0] - z[1]).max() > (0 if k == 0 else 5.1e-5 * z[0].sum().clip(1)):  # CSV ghi tỉ trọng bốn chữ số
                grids.append((m, x["name"], ["riêng", "cùng vị trí"][k], float(np.abs(z[0] - z[1]).max())))
check("BQ1, BQ4: từng ô", n["rows"], rows)
check("BQ5: ba tên, phần trăm, khoảng, khu chặn", n["hubs"], hubs)
check("BQ5: hai bản đồ nhiệt", n["grids"], grids)
check("từng pha", n["plays"], plays)
p, q = (s.press().sort_values(["scope", "zone"]).reset_index(drop=True) for s in (A, B))
check("BQ2: tám vùng, hai tập", len(p), [] if len(p) == len(q) and np.allclose(p[["net", "lo", "hi"]].astype(float), q[["net", "lo", "hi"]].astype(float), atol=6e-5) else ["press"])
off = []
for s in [x for x in B.live() if not x["replay_id"]]:
    f, g = B.fixture(s["match_id"]), B.score(s, 90)
    off += [(s["match_id"], g)] if g != (f.home_score, f.away_score) else []
check("tỷ số tới phút 90 bằng tỷ số trận", len([x for x in B.live() if not x["replay_id"]]), off)
a = A.minutes(None)
for s in [x for x in B.live() if x["match_id"] == 3754290]:
    b = B.minutes(s)
    j = a[a.r5.notna()].merge(b, on="minute", suffixes=("_a", "_b"))
    off = [int(r.minute) for r in j.itertuples() if not near(r.r5_a, r.r5_b, .0051) or r.signal_a != r.signal_b and r.r5_a > 0]
    check(f"BQ3: {s['label']}", len(j) if len(j) == 82 or s["replay_id"] else 0, off)
sys.exit(1 if bad else 0)
