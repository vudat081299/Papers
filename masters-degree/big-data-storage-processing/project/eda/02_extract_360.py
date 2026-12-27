"""three-sixty -> 1 dòng mỗi khung hình (event_uuid), kèm số đếm quanh bóng.

python3 -I 02_extract_360.py --data <open-data/data> --out <thư mục parquet> [--procs 3]

File JSON hỏng: không dừng, không âm thầm bỏ. Ghi vào three_sixty_quarantine.json.
Toạ độ theo hướng của đội thực hiện sự kiện (tấn công về x = 120).
"""
import argparse
import glob
import json
import os
import re
from multiprocessing import get_context

import orjson
import polars as pl

COLS = {"match_id": pl.Int32, "eid": pl.Int64, "n_mate": pl.Int8, "n_opp": pl.Int8, "n_actor": pl.Int8,
        "opp_keeper": pl.Boolean, "ax": pl.Float32, "ay": pl.Float32, "opp10": pl.Int8, "opp15": pl.Int8,
        "mate15": pl.Int8, "opp_level": pl.Int8, "opp_goalside": pl.Int8, "opp_last_x": pl.Float32,
        "vis_min_x": pl.Float32, "vis_max_x": pl.Float32, "vis_area": pl.Float32,
        "n_outside": pl.Int8, "n_same_pos": pl.Int8, "n_pos": pl.Int8}


def key(u):
    return int(u[:8] + u[9:13] + u[14:18], 16) - (1 << 63)


def frame(mid, f):
    ff, va = f["freeze_frame"], f.get("visible_area") or []
    xs, ys = va[0::2], va[1::2]
    area = abs(sum(xs[i] * ys[i + 1] - xs[i + 1] * ys[i] for i in range(len(xs) - 1))) / 2 if xs else None
    act = next((p["location"] for p in ff if p["actor"]), None)
    mate = [p["location"] for p in ff if p["teammate"] and not p["actor"]]
    opp = [p["location"] for p in ff if not p["teammate"] and not p["keeper"]]
    keeper = any(p["keeper"] and not p["teammate"] for p in ff)
    out = sum(not (0 <= p["location"][0] <= 120 and 0 <= p["location"][1] <= 80) for p in ff)
    near = (None,) * 5
    if act:
        d = [((x - act[0]) ** 2 + (y - act[1]) ** 2) ** .5 for x, y in opp]
        dm = [((x - act[0]) ** 2 + (y - act[1]) ** 2) ** .5 for x, y in mate]
        level = sum(x <= act[0] + 10 for x, _ in opp)
        near = (sum(v <= 10 for v in d), sum(v <= 15 for v in d), sum(v <= 15 for v in dm), level, len(opp) - level)
    return (mid, key(f["event_uuid"]), len(mate) + bool(act), len(opp) + keeper, sum(p["actor"] for p in ff), keeper,
            *(act or (None, None)), *near, max((x for x, _ in opp), default=None),
            min(xs, default=None), max(xs, default=None), area, out,
            len(ff) - len({tuple(p["location"]) for p in ff}), len(ff))


def job(a):
    n, files, out = a
    rows, bad = [], []
    for f in files:
        mid = int(os.path.basename(f)[:-5])
        with open(f, "rb") as fh:
            raw = fh.read()
        try:
            rows += [frame(mid, x) for x in orjson.loads(raw)]
        except orjson.JSONDecodeError as e:
            txt = raw.decode("utf-8", "replace")
            bad.append({"match_id": mid, "bytes": len(raw), "error": str(e), "line": e.lineno,
                        "longest_blank_nul_run": max(map(len, re.findall(r"[\s\x00]{200,}", txt)), default=0),
                        "event_uuid_seen": txt.count('"event_uuid"')})
    pl.DataFrame(rows, schema=COLS, orient="row", strict=False).write_parquet(f"{out}/frames360/part-{n:03d}.parquet")
    return bad, len(rows), sum(r[-1] for r in rows)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--procs", type=int, default=3)
    a = ap.parse_args()
    os.makedirs(f"{a.out}/frames360", exist_ok=True)
    files = sorted(glob.glob(f"{a.data}/three-sixty/*.json"))
    jobs = [(i, files[k:k + 12], a.out) for i, k in enumerate(range(0, len(files), 12))]
    bad, nf, npos = [], 0, 0
    with get_context("spawn").Pool(a.procs) as p:
        for b, r, n in p.imap_unordered(job, jobs):
            bad += b
            nf += r
            npos += n
    s = {"files": len(files), "files_ok": len(files) - len(bad), "frames": nf, "player_rows": npos, "quarantine": bad}
    with open(f"{a.out}/three_sixty_quarantine.json", "w") as fh:
        json.dump(s, fh, indent=1)
    print(s)


if __name__ == "__main__":
    main()
