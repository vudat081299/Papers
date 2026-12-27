"""SkillCorner tracking (10 khung/giây) -> 1 dòng = 1 cầu thủ trong 1 khung.

python3 -I 03_extract_tracking.py --data <skillcorner/matches> --out <thư mục parquet> [--procs 3]

Ra: tracking/<id>.parquet, tracking_players.parquet, tracking_frames.json (số khung, khung null).
"""
import argparse
import glob
import json
import os
from multiprocessing import get_context

import orjson
import polars as pl

SCHEMA = {"match_id": pl.Int32, "frame": pl.Int32, "period": pl.Int8, "t_ms": pl.Int32, "player": pl.Int32,
          "x": pl.Float32, "y": pl.Float32, "detected": pl.Boolean, "poss": pl.String}


def job(a):
    d, out = a
    mid = int(os.path.basename(d))
    rows, s = [], {"match_id": mid, "frames": 0, "null_period": 0, "empty_players": 0, "ball_null": 0,
                   "ball_not_detected": 0, "poss_null": 0, "not_22": 0, "frame_gaps": 0, "ts_back": 0}
    last_f, last_t = None, {}
    with open(f"{d}/{mid}_tracking_extrapolated.jsonl", "rb") as fh:
        for line in fh:
            f = orjson.loads(line)
            s["frames"] += 1
            s["frame_gaps"] += last_f is not None and f["frame"] != last_f + 1
            last_f = f["frame"]
            if f["period"] is None:
                s["null_period"] += 1
                continue
            p = f["player_data"]
            b = f["ball_data"]
            h, m, sec = f["timestamp"].split(":")
            t = round((int(h) * 3600 + int(m) * 60 + float(sec)) * 1000)
            s["ts_back"] += t <= last_t.get(f["period"], -1)
            last_t[f["period"]] = t
            s["empty_players"] += not p
            s["not_22"] += len(p) != 22
            s["ball_null"] += b["x"] is None
            s["ball_not_detected"] += b["is_detected"] is False
            poss = f["possession"]["group"]
            s["poss_null"] += poss is None
            rows += [(mid, f["frame"], f["period"], t, q["player_id"], q["x"], q["y"], q["is_detected"], poss) for q in p]
    pl.DataFrame(rows, schema=SCHEMA, orient="row").write_parquet(f"{out}/tracking/{mid}.parquet")
    s["rows"] = len(rows)
    with open(f"{d}/{mid}_match.json", "rb") as fh:
        m = orjson.loads(fh.read())
    per = m["match_periods"]
    players = []
    for q in m["players"]:
        tot = (q["playing_time"] or {}).get("total") or {}
        players.append((mid, q["id"], q["short_name"], q["team_id"], q["team_id"] == m["home_team"]["id"],
                        q["player_role"]["position_group"], q["player_role"]["acronym"], q["start_time"], q["end_time"],
                        tot.get("minutes_played"), tot.get("start_frame"), tot.get("end_frame")))
    s |= {"pitch": f'{m["pitch_length"]}x{m["pitch_width"]}', "minutes": round(sum(x["duration_minutes"] for x in per), 1),
          "score": f'{m["home_team_score"]}-{m["away_team_score"]}', "date": m["date_time"][:10]}
    return s, players


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--procs", type=int, default=2)
    a = ap.parse_args()
    os.makedirs(f"{a.out}/tracking", exist_ok=True)
    stats, players = [], []
    with get_context("spawn").Pool(a.procs, maxtasksperchild=2) as p:
        for s, q in p.imap_unordered(job, [(d, a.out) for d in sorted(glob.glob(f"{a.data}/[0-9]*"))]):
            stats.append(s)
            players += q
    pl.DataFrame(sorted(players), orient="row", infer_schema_length=None, schema=[
        "match_id", "player", "name", "team", "is_home", "pos_group", "role", "start_time", "end_time",
        "minutes", "start_frame", "end_frame"]).write_parquet(f"{a.out}/tracking_players.parquet")
    with open(f"{a.out}/tracking_frames.json", "w") as fh:
        json.dump(sorted(stats, key=lambda s: s["match_id"]), fh, indent=1)
    print({k: sum(s[k] for s in stats) for k in stats[0] if isinstance(stats[0][k], int) and k != "match_id"})


if __name__ == "__main__":
    main()
