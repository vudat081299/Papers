#!/usr/bin/env python3
"""Sinh số cho các hình của masters-degree/big-data-storage-processing/football-data-platform.html từ kết quả của đồ án. Không số nào gõ tay.

  python3 masters-degree/big-data-storage-processing/tools/build-football-data-platform-figures.py            ghi masters-degree/big-data-storage-processing/data/football-data-platform-{figures,evidence}.json
  python3 masters-degree/big-data-storage-processing/tools/build-football-data-platform-figures.py --check    chỉ so file đang có với bản sinh lại; khác thì thoát mã 1

Vào: masters-degree/big-data-storage-processing/project/results/{eda,pipeline,bench}/ (viz_*.csv do eda/17_figures.py ghi).
figures.json   số của mọi hình; tải ngay.
evidence.json  từng pha của 14 đối thủ; chỉ tải khi người đọc bấm một con số.
"""
import csv
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
RES = os.path.join(ROOT, "masters-degree/big-data-storage-processing/project/results")
OUT = os.path.join(ROOT, "masters-degree/big-data-storage-processing/data/football-data-platform-")
LANES = ["cánh trái", "giữa cánh trái và trung lộ", "trung lộ", "giữa cánh phải và trung lộ", "cánh phải"]
CORNERS = ["ngắn", "cột gần", "trước khung thành", "cột xa", "ngoài vòng cấm"]
LEVELS = ["Giữ cân, đừng dồn", "Nghiêng nhẹ", "Dồn người"]
BANDS, NARROW = ["x<60", "60-80", "x>=80"], ["cánh trái", "nách trái", "trung lộ", "nách phải", "cánh phải"]
FOCUS = "3754290"


def rows(name, where=lambda r: True):
    with open(os.path.join(RES, name + ".csv"), encoding="utf-8", newline="") as f:
        return [r for r in csv.DictReader(f) if where(r)]


def num(v, d=4):
    if v in ("", None):
        return None
    x = round(float(v), d)
    return int(x) if x == int(x) else x


def zone(text):
    band, lane = text.split(", ")
    return BANDS.index(band) * 5 + NARROW.index(lane)


def build():
    short = {r["player"]: r["short"] for r in rows("eda/viz_names")}
    share, grid, zn = rows("eda/viz_shares"), rows("eda/viz_grid"), rows("eda/viz_zones")
    hubs = rows("eda/bq5_city_fixtures")
    opp = []
    for o in rows("eda/bq_opponents"):
        m = o["match_id"]
        side = {}
        for bq, parts in (("BQ1", LANES), ("BQ4", CORNERS)):
            r = {x["part"]: x for x in share if x["match_id"] == m and x["bq"] == bq}
            top = next(p for p in parts if r[p]["top_part"] == "true")
            side[bq] = {"rows": [[int(r[p]["n"]), num(r[p]["share"]), num(r[p]["league_share"]), int(r[p]["in_match"])] for p in parts], "top": parts.index(top),
                        "level": LEVELS.index(r[top]["level"]), "total": int(r[top]["total"]), "matches": int(r[top]["matches"]), "played": int(r[top]["total_in_match"])}
        three = []
        for h in (x for x in hubs if x["as_of_match"] == m):
            z = next(x for x in zn if x["as_of_match"] == m and x["player"] == h["player"])
            g = [x for x in grid if x["as_of_match"] == m and x["player"] == h["player"]]
            n, b = [0] * 96, [0] * 96
            for x in g:
                i = int(x["x0"]) // 10 * 8 + int(x["y0"]) // 10
                n[i], b[i] = int(x["n"]), round(float(x["base_share"]) * 10000)
            assert sum(n) == int(z["receipts"]), (m, h["player"])
            three.append({"name": short[h["player"]], "share": num(h["share_of_team_attacks"]), "ci": num(h["share_ci"]), "attacks": int(h["attacks"]), "matches": int(h["matches"]), "p90": num(h["cuoi_p90"], 2),
                          "played": [num(h["attacks_in_match"]), num(h["team_attacks_in_match"])], "receipts": int(z["receipts"]), "zone": [zone(z["zone"]), num(z["share"]), num(z["position_share"]), z["answer"] == "true"], "grid": n, "base": b})
        opp.append({"id": int(m), "date": o["date"], "name": o["opponent"], "lanes": side["BQ1"], "corners": side["BQ4"], "hubs": three})

    lv = {}
    for r in rows("eda/bq_levels", lambda r: r["half"] == "cả mùa"):
        lv.setdefault(r["bq"], [None] * 3)[LEVELS.index(r["level"])] = {k: num(r[k]) for k in ("share", "share_by_chance", "hit", "hit_control", "vs_expected")}
    who = next(r for r in rows("eda/bq5_who") if r["half"] == "kiểm" and r["metric"] == "cuoi")

    press = {k: [] for k in ("big4_2015_16", "other_matches", "big4_xg")}
    for r in rows("eda/bq2_zone", lambda r: r["data"] in press):
        press[r["data"]].append({k: num(r[k]) for k in ("n_pressed", "n_free", "us_pressed", "us_free", "opp_pressed", "opp_free", "net", "net_lo", "net_hi")})

    # BQ3: trận tâm điểm nhìn từ City; dương = Leicester lấn sân
    mins = [[int(r["period"]), int(r["minute_end"]), num(r["own_f3"]), num(r["opp_f3"]), num(r["excess_5min"], 2), num(r["excess_15min"], 2), ["", "vàng", "đỏ"].index(r["signal"]), num(r["own_goals"]), num(r["opp_goals"])]
            for r in rows("eda/bq3_focus_timeline", lambda r: r["team"] == "Manchester City")]
    assert len(mins) == 90 and [m[1] for m in mins] == list(range(1, 91))
    val = {r["signal"]: {"still": num(r["still_above_normal_next10"]), "goal": num(r["opp_goal_next10"]), "minutes": num(r["share_minutes"]), "episodes": num(r["episodes_per_team_match"])} for r in rows("eda/bq3_validation")}
    red = [[1 if r["team"] == "Leicester City" else 0, r["clock"], short.get(r["player"], r["player"]), *(num(r[k], 1) for k in ("x", "y", "end_x", "end_y")), 1 if r["note"] == "chuyền tới" else 0]
           for r in rows("eda/evidence_events", lambda r: r["bq"] == "BQ3" and r["as_of_match"] == FOCUS)]

    total = rows("eda/profile_total")[0]
    br = next(r for r in rows("pipeline/steps") if r["step"] == "bronze_events" and r["label"] == "full")
    assert int(br["files_in"]) == int(total["event_files"]) and int(br["rows_out"]) == int(total["events"])
    q = {r["code"]: [int(r["n_bad"]), int(r["n_total"])] for r in rows("eda/quality")}
    with open(os.path.join(RES, "eda/viz_mess.json"), encoding="utf-8") as f:
        mess = json.load(f)
    for k in ("jump", "ties"):
        mess[k] = [[r["index"], r["period"], r["ts_ms"], r["type"], r["player"] and short.get(r["player"], r["player"])] for r in mess[k]]

    main = max(int(r["matches"]) for r in rows("eda/evidence_counts"))
    figures = {
        "matches": {"all": int(total["matches"]), "main": main, "other": int(total["matches"]) - main},
        "opponents": opp, "levels": lv, "hubs": {"top1": num(who["top1"]), "random": num(who["top1_random"]), "three": num(who["leader_in_three_names"]), "three_random": num(who["leader_in_three_random"])},
        "laneXg": [num(r["xg_per_entry"]) for r in rows("eda/bq1_lane_value")],
        "cornerXg": [num(next(r for r in rows("eda/bq_setpiece_zone_value") if r["kind"] == "goc" and r["grp"] == p)["xg_15s"]) for p in CORNERS],
        "press": {"main": press["big4_2015_16"], "again": press["other_matches"], "xg": press["big4_xg"]},
        "pressBands": {r["unit"] + " " + r["band"]: [num(r["net"]), num(r["net_lo"]), num(r["net_hi"])] for r in rows("eda/bq2_metres")},
        "match": {"minutes": mins, "red": red, "signals": val},
        "files": {"files": int(br["files_in"]), "packed": int(br["files_out"]), "events": int(br["rows_out"]), "mb": num(br["raw_mb"], 1), "packedMb": num(br["out_mb"], 1), "maxMb": num(next(r for r in rows("eda/profile_events_per_match") if r["grp"] == "tất cả")["mb_max"], 2)},
        "quality": q, "mess": mess, **bench()}

    # từng pha: [trận, phút:giây, người, x, y, x cuối, y cuối, ô, 0 chuyền | 1 dẫn bóng | 2 rê qua người | 3 sút | 4 nhận bóng, 0 không sút | 1 có sút | 2 thành bàn]
    kinds, players, ev = ["Pass", "Carry", "Dribble", "Shot", "Ball Receipt*"], {}, {}
    for r in rows("eda/viz_evidence"):
        d = ev.setdefault(r["as_of_match"], {"matches": [], "BQ1": [], "BQ4": [], "BQ5": [], "_": {}})
        if r["match_id"] not in d["_"]:
            d["_"][r["match_id"]] = len(d["matches"])
            d["matches"].append([r["match_date"], r["opponent"]])
        p = r["part"]
        part = LANES.index(p) if r["bq"] == "BQ1" else CORNERS.index(p) if r["bq"] == "BQ4" else zone(p.split(": ")[1]) if p.startswith("nhận") else 15
        shot = 2 if "thành bàn" in r["note"] else 0 if r["note"].startswith("không") else 1
        d[r["bq"]].append([d["_"][r["match_id"]], r["clock"], players.setdefault(short.get(r["player"], r["player"]), len(players)), *(num(r[k], 1) for k in ("x", "y", "end_x", "end_y")), part, kinds.index(r["event_type"]), shot])
    for o in opp:
        d = ev[str(o["id"])]
        del d["_"]
        for bq, k in (("BQ1", "lanes"), ("BQ4", "corners")):
            assert [sum(e[7] == j for e in d[bq]) for j in range(5)] == [r[0] for r in o[k]["rows"]], o["name"]
        for h in o["hubs"]:
            mine = [e for e in d["BQ5"] if e[2] == players[h["name"]]]
            assert sum(e[7] == 15 for e in mine) == h["attacks"] and sum(e[7] < 15 for e in mine) == h["receipts"], h["name"]
    return {"figures": figures, "evidence": {"players": list(players), "opponents": ev}}


def bench():
    """Ba hình đo thật (viz-faults, viz-perf, viz-placement), từ results/bench/. Giây trong faults tính từ lúc tắt máy."""
    def got(code):
        out = {}
        for r in rows("bench/" + code):
            if r["metric"] not in ("hypothesis", "verdict"):
                out.setdefault((r["variant"], r["metric"]), []).append(r["value"])
        return out

    def med(d, variant, metric="seconds", nd=2):
        v = sorted(float(x) for x in d[variant, metric])
        return round((v[(len(v) - 1) // 2] + v[len(v) // 2]) / 2, nd)

    ser = {}
    for r in rows("bench/series"):
        ser.setdefault((r["test"], r["variant"], r["rep"]), []).append((float(r["t_s"]), r["series"], r["value"]))

    def mark(key, text):
        return next(t for t, s, v in ser[key] if s == "mark" and v.startswith(text))

    f2, f4, f6, f7, m1 = (got(c) for c in ("F2", "F4", "F6", "F7", "M1"))
    gone = "mất worker2"
    base, runs = med(m1, "50%", nd=1), [round(float(x), 1) for x in f2[gone, "seconds"]]
    mid = runs.index(sorted(runs)[1])                                          # vẽ lần đứng giữa
    k = ("F2", gone, str(mid + 1))
    t0 = mark(k, "tắt")
    work = {}
    for t, name, v in ser[k]:
        if name.startswith("done_"):
            work.setdefault(name[-1], []).append([round(t - t0), int(v)])
    f2o = {"runs": runs, "base": base, "end": round(runs[mid] - t0, 1), "baseEnd": round(base - t0, 1), "seen": round(next(t for t, s, v in ser[k] if s == "live" and v == "2") - t0, 1),
           "from": -t0, "work": work, "redone": [int(x) for x in f2[gone, "tasks_redone"]], "rows": int(f2[gone, "rows"][0]), "ok": all(x == "1" for x in f2[gone, "correct"])}
    k = ("F4", "mất kafka2", "1")
    t0, first = mark(k, "tắt"), lambda n, v: next(t for t, s, x in ser[k] if s == n and x == v and t > t0)
    f4o = {"lost": round(first("brokers", "2") - t0, 1), "back": round(mark(k, "bật") - t0, 1), "full": round(first("min_isr", "3") - t0, 1), "replayEnd": round(mark(k, "phát xong") - t0, 1), "done": round(mark(k, "đủ số") - t0, 1), "from": -round(t0, 1),
           "wait": [float(x) for x in f4["mất kafka2", "max_ack_wait"]], "slow": [float(x) for x in f4["mất kafka2", "batch_max"]], "sent": int(f4["mất kafka2", "sent"][0]), "errors": sum(int(x) for x in f4["mất kafka2", "producer_errors"]), "off": sum(int(x) for x in f4["mất kafka2", "teams_off"])}
    k, v7 = ("F7", "mất máy có driver", "1"), "mất máy có driver"
    t0 = mark(k, "tắt")
    f7o = {"dead": int(f7[v7, "driver_host"][0][-1]), "new": int(f7[v7, "new_driver_host"][0][-1]), "app": [round(float(x), 2) for x in f7[v7, "seconds_to_attempt_2"]], "done": [round(float(x), 2) for x in f7[v7, "seconds_to_correct"]],
           "replayEnd": float(f7[v7, "replay_end_after_kill"][0]), "from": -round(t0, 1), "ticks": sorted({round(t - t0, 1) for t, s, _ in ser[k] if s == "batch_s"}), "off": sum(int(x) for x in f7[v7, "teams_off"])}
    k = ("F6", "tắt lần lượt hai app", "1")
    t0 = mark(k, "tắt archive")
    f6o = {"archive": [0, round(mark(k, "bật archive") - t0, 1)], "speed": [round(mark(k, a + " speed") - t0, 1) for a in ("tắt", "bật")], "done": round(mark(k, "đủ số") - t0, 1), "from": -round(t0, 1),
           "replayEnd": round(mark(k, "phát xong") - t0, 1), "ticks": sorted({round(t - t0, 1) for t, s, _ in ser[k] if s == "batch_s"}), "kept": int(f6["tắt lần lượt hai app", "archive_rows_readable"][0])}

    m2, m3, m4, m6, m9, m10, m11, m12, m13, m14 = (got(c) for c in ("M2", "M3", "M4", "M6", "M9", "M10", "M11", "M12", "M13", "M14"))
    perf = {
        "M1": [med(m1, v, nd=1) for v in ("25%", "50%", "100%")], "M2": [med(m2, f"{n}_executor") for n in (1, 2, 3)], "M3": [med(m3, "json"), med(m3, "parquet")],
        "M4": [med(m4, "gz400"), med(m4, "gz4")], "M4load": [med(m4, "raw400", "load_seconds", 1), med(m4, "gz4", "load_seconds", 1)],
        "M6": [med(m6, "khoang"), med(m6, "o_5_giay")], "M6pairs": [int(m6["khoang", "pairs"][0]), int(m6["o_5_giay", "pairs"][0])], "M9": [med(m9, "mapreduce", "wall_seconds", 1), med(m9, "spark_rdd", "wall_seconds", 1)],
        "M10": [med(m3, "json"), med(m10, "duckdb_json")], "M11": [[round(med(m11, v, "in_per_s", 0)), med(m11, v, "batch_p95")] for v in ("2000 khung/giây", "5000 khung/giây", "10000 khung/giây")],
        "M12": [med(m12, "1 trận", "batch_p95"), med(m12, "12 trận", "batch_p95")], "M12late": [med(m12, "1 trận", "latency_p95"), med(m12, "12 trận", "latency_p95")],
        "M13": [med(m13, "cassandra_" + v, "p95", 1) for v in ("truoc_tran", "bang_chung", "phut_bq3")], "M14": [med(m14, "tay_khong_cache"), med(m14, "tay_cache")]}
    holds = {r["code"]: r["hypothesis_holds"] for r in rows("bench/summary") if r["code"][0] == "M"}
    assert sorted(c for c, v in holds.items() if v.startswith("sai")) == ["M12", "M2", "M4", "M6"] and len(holds) == 11

    s2, s3 = got("S2"), got("S3")
    blocks = [int(s2["rf1", f"block_{i}_host"][0][-1]) for i in range(8)]
    keys = [int(s3["rf1", f"keys_cassandra{n}"][0]) for n in (1, 2, 3)]
    assert [blocks.count(n) for n in (1, 2, 3)] == [int(s2["rf1", f"blocks_worker{n}"][0]) for n in (1, 2, 3)] and int(s2["mất worker2", "missing_blocks"][0]) == blocks.count(2)
    assert int(s3["rf1", "keys_readable_lost_cassandra3"][0]) == sum(keys[:2]) and int(s3["rf3", "keys_readable_lost_cassandra3"][0]) == sum(keys) == 80
    return {"faults": {"F2": f2o, "F4": f4o, "F6": f6o, "F7": f7o}, "perf": perf, "holds": holds, "placement": {"blocks": blocks, "keys": keys}}


def dump(x):
    return json.dumps(x, ensure_ascii=False, separators=(",", ":")) + "\n"


def main():
    bad = 0
    for name, data in build().items():
        path, text = OUT + name + ".json", dump(data)
        if "--check" in sys.argv:
            same = os.path.exists(path) and open(path, encoding="utf-8").read() == text
            print(("khớp  " if same else "LỆCH  ") + os.path.relpath(path, ROOT))
            bad |= not same
        else:
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
            print(os.path.relpath(path, ROOT), len(text) // 1024, "KB")
    sys.exit(bad)


if __name__ == "__main__":
    main()
