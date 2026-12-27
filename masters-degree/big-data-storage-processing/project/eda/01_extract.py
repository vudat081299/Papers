"""JSON StatsBomb -> Parquet phẳng để đếm nhanh.

python3 -I 01_extract.py --data <open-data/data> --out <thư mục parquet> [--procs 3]

Ra: events/part-*.parquet (1 dòng = 1 sự kiện), matches.parquet, lineups.parquet,
    starters.parquet (đội hình ra sân), fields.json (đường dẫn trường theo loại sự kiện).
"""
import argparse
import glob
import json
import os
from collections import Counter
from multiprocessing import get_context

import orjson
import polars as pl

EV = {
    "match_id": pl.Int32, "idx": pl.Int32, "eid": pl.Int64, "period": pl.Int8, "ts_ms": pl.Int32,
    "minute": pl.Int16, "second": pl.Int8, "type": pl.String, "possession": pl.Int16,
    "poss_team": pl.Int32, "play_pattern": pl.String, "team": pl.Int32, "player": pl.Int32,
    "position": pl.String, "x": pl.Float32, "y": pl.Float32, "duration": pl.Float32,
    "under_pressure": pl.Boolean, "counterpress": pl.Boolean, "off_camera": pl.Boolean, "out": pl.Boolean,
    "end_x": pl.Float32, "end_y": pl.Float32, "outcome": pl.String, "subtype": pl.String,
    "body_part": pl.String, "technique": pl.String, "height": pl.String, "recipient": pl.Int32,
    "length": pl.Float32, "is_cross": pl.Boolean, "is_switch": pl.Boolean, "shot_assist": pl.Boolean,
    "goal_assist": pl.Boolean, "xg": pl.Float32, "key_pass": pl.Int64, "replacement": pl.Int32,
    "card": pl.String, "recovery_failure": pl.Boolean, "related": pl.List(pl.Int64),
}


def key(uuid):
    """64 bit đầu của UUID, đủ để dò trùng trên 14 triệu dòng."""
    return int(uuid[:8] + uuid[9:13] + uuid[14:18], 16) - (1 << 63) if uuid else None


def ms(ts):
    h, m, s = ts.split(":")
    return round((int(h) * 3600 + int(m) * 60 + float(s)) * 1000)


def walk(o, path, seen):
    for k, v in o.items():
        p = f"{path}.{k}" if path else k
        if isinstance(v, dict):
            walk(v, p, seen)
        else:
            seen.add(p)


def oid(o):
    return o["id"] if o else None


def oname(o):
    return o["name"] if o else None


SUB = {"Goal Keeper": "goalkeeper", "Ball Receipt*": "ball_receipt", "50/50": "50_50"}


def flat(mid, e):
    typ = e["type"]["name"]
    sub = e.get(SUB.get(typ) or typ.lower().replace(" ", "_")) or {}
    loc = e.get("location") or [None, None]
    end = sub.get("end_location") or [None, None]
    return (
        mid, e["index"], key(e["id"]), e["period"], ms(e["timestamp"]), e["minute"], e["second"], typ,
        e.get("possession"), oid(e.get("possession_team")), oname(e.get("play_pattern")), oid(e.get("team")),
        oid(e.get("player")), oname(e.get("position")), loc[0], loc[1], e.get("duration"),
        e.get("under_pressure"), e.get("counterpress"), e.get("off_camera"), e.get("out"),
        end[0], end[1], oname(sub.get("outcome")), oname(sub.get("type")), oname(sub.get("body_part")),
        oname(sub.get("technique")), oname(sub.get("height")), oid(sub.get("recipient")), sub.get("length"),
        sub.get("cross"), sub.get("switch"), sub.get("shot_assist"), sub.get("goal_assist"),
        sub.get("statsbomb_xg"), key(sub.get("key_pass_id")), oid(sub.get("replacement")),
        oname(sub.get("card")), sub.get("recovery_failure"), [key(r) for r in e.get("related_events") or []],
    )


def job(a):
    n, files, out = a
    rows, starters, sizes, fields = [], [], [], Counter()
    for f in files:
        mid = int(os.path.basename(f)[:-5])
        with open(f, "rb") as fh:
            raw = fh.read()
        evs = orjson.loads(raw)
        sizes.append((mid, len(raw), len(evs)))
        for e in evs:
            rows.append(flat(mid, e))
            seen = set()
            walk(e, "", seen)
            fields.update((e["type"]["name"], p) for p in seen)
            if e["type"]["name"] == "Starting XI":
                starters += [(mid, e["team"]["id"], p["player"]["id"], p["position"]["name"])
                             for p in e["tactics"]["lineup"]]
    pl.DataFrame(rows, schema=EV, orient="row", strict=False).write_parquet(
        f"{out}/events/part-{n:03d}.parquet", compression="zstd")
    return starters, sizes, fields


def matches(data):
    rows = []
    for f in sorted(glob.glob(f"{data}/matches/*/*.json")):
        with open(f, "rb") as fh:
            for m in orjson.loads(fh.read()):
                h, a, c, s = m["home_team"], m["away_team"], m["competition"], m["season"]
                meta = m.get("metadata") or {}
                rows.append({
                    "match_id": m["match_id"], "date": m["match_date"], "kick_off": m.get("kick_off"),
                    "comp_id": c["competition_id"], "comp": c["competition_name"], "country": c.get("country_name"),
                    "season_id": s["season_id"], "season": s["season_name"],
                    "home": h["home_team_id"], "home_name": h["home_team_name"], "gender": h.get("home_team_gender"),
                    "away": a["away_team_id"], "away_name": a["away_team_name"],
                    "home_score": m.get("home_score"), "away_score": m.get("away_score"),
                    "week": m.get("match_week"), "stage": (m.get("competition_stage") or {}).get("name"),
                    "has_referee": bool(m.get("referee")), "has_stadium": bool(m.get("stadium")),
                    "status": m.get("match_status"), "status_360": m.get("match_status_360"),
                    "shot_fidelity": meta.get("shot_fidelity_version"), "xy_fidelity": meta.get("xy_fidelity_version"),
                    "data_version": meta.get("data_version")})
    return pl.DataFrame(rows, infer_schema_length=None)


def lineups(data):
    rows = []
    for f in sorted(glob.glob(f"{data}/lineups/*.json")):
        mid = int(os.path.basename(f)[:-5])
        with open(f, "rb") as fh:
            for t in orjson.loads(fh.read()):
                for p in t["lineup"]:
                    pos = p.get("positions") or []
                    rows.append((mid, t["team_id"], t["team_name"], p["player_id"], p["player_name"],
                                 p.get("player_nickname"), len(pos), pos[0]["position"] if pos else None,
                                 bool(p.get("country"))))
    return pl.DataFrame(rows, orient="row", infer_schema_length=None, schema=[
        "match_id", "team", "team_name", "player", "player_name", "nickname", "n_pos", "position", "has_country"])


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--procs", type=int, default=3)
    ap.add_argument("--chunk", type=int, default=40)
    a = ap.parse_args()
    os.makedirs(f"{a.out}/events", exist_ok=True)

    m = matches(a.data)
    lineups(a.data).write_parquet(f"{a.out}/lineups.parquet")
    # thứ tự file theo match_id: chạy lại ra đúng các part cũ
    files = sorted(glob.glob(f"{a.data}/events/*.json"), key=lambda f: int(os.path.basename(f)[:-5]))
    jobs = [(i, files[k:k + a.chunk], a.out) for i, k in enumerate(range(0, len(files), a.chunk))]
    starters, sizes, fields = [], [], Counter()
    # spawn: polars đã mở thread, fork sẽ treo
    with get_context("spawn").Pool(a.procs) as p:
        for s, z, c in p.imap_unordered(job, jobs):
            starters += s
            sizes += z
            fields.update(c)
    pl.DataFrame(sorted(starters), orient="row", schema=["match_id", "team", "player", "position"]).write_parquet(
        f"{a.out}/starters.parquet")
    z = pl.DataFrame(sizes, orient="row", schema={"match_id": pl.Int64, "bytes": pl.Int64, "n_events": pl.Int64})
    m.join(z, on="match_id", how="left").write_parquet(f"{a.out}/matches.parquet")
    with open(f"{a.out}/fields.json", "w") as fh:
        json.dump([[t, p, n] for (t, p), n in sorted(fields.items())], fh)
    print("matches", m.height, "files", len(files), "events", z["n_events"].sum(), "bytes", z["bytes"].sum())


if __name__ == "__main__":
    main()
