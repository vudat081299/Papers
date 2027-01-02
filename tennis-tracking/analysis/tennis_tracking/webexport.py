"""The file pages/tennis-dashboard.html opens (SPEC section 7): analysed sessions of one player, no raw samples."""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

from . import config, curves, detect, devices, heart, pipeline, stats, window, wrist
from .formats import FormatError, Session, read_json
from .numbers import rounded
from .report import _right_wrist
from .shots import ShotRow, latest, seen_track
from .stats import movement
from .track import position_at

KIND = "tennis-tracking-export"
MARK_REACH = 10.0  # `Marks.reach` of the app
INFO_KEYS = ("session_id", "started_at", "drill", "racket_hand", "watch_wrist", "watch_model", "phone_model")
MISS_KEYS = ("verdict", "n", "available", "next_look", "without_position", "unfinished", "coefficient", "ci_low", "ci_high",
             "running_rate", "standing_rate", "saved")
FATIGUE_KEYS = ("verdict", "n", "sessions", "available", "next_look", "unfinished", "coefficient", "ci_low", "ci_high", "drill")


def fold(point) -> tuple[float, float]:
    """`Court.fold` of the app: a point of the far end is turned around."""
    x, y = float(point[0]), float(point[1])
    return (x, y) if x <= config.COURT_LENGTH / 2 else (config.COURT_LENGTH - x, config.COURT_WIDTH - y)


def marked(marks, strokes: list[tuple[str, float]]) -> set[str]:
    """`Marks.strokes` of the app: the last stroke at most 10 s before each mark."""
    found = set()
    for mark in marks:
        before = [(t, e) for e, t in strokes if t <= mark]
        if before and mark - max(before)[0] <= MARK_REACH:
            found.add(max(before)[1])
    return found


def path(t_video: np.ndarray, points: np.ndarray, to_session) -> dict | None:
    """The smoothed track every 0.5 s of the session; empty inside a break over 1 s."""
    if not len(t_video):
        return None
    t = np.array([to_session(v) for v in t_video])
    step = config.WEB_TRACK_STEP_S
    first, last = math.ceil(t[0] / step), math.floor(t[-1] / step)
    if last < first:
        return None
    at = np.arange(first, last + 1) * step
    after = np.clip(np.searchsorted(t, at), 1, max(len(t) - 1, 1)) if len(t) > 1 else np.zeros(len(at), int)
    known = np.ones(len(at), bool) if len(t) == 1 else (np.diff(t_video)[after - 1] <= config.WEB_TRACK_MAX_GAP_S) | np.isin(at, t)
    x, y = (np.interp(at, t, points[:, i]) for i in (0, 1))
    return {"step_s": step, "from_s": first * step, "x": [rounded(float(v), 2) if k else None for v, k in zip(x, known)],
            "y": [rounded(float(v), 2) if k else None for v, k in zip(y, known)]}


def is_synthetic(session: Session) -> bool:
    return session.synthetic or (session.path / "truth.json").exists()


def export_session(session: Session, rows: list[ShotRow], web_player: str | None = None) -> dict:
    manifest, clock, film, film_only = session.manifest(), session.sync(), session.film(), session.film_only
    motion = None
    if film_only:
        clock = {"a": 1.0, "b": 0.0, "status": None}  # its own clock is the one of the video
    else:
        try:
            motion = session.motion()
        except FormatError as error:
            pipeline.warn(f"{session.id}: {error}; no swing curves")
    start = film["from_t"] if film_only else manifest["first_t"] if manifest else float(motion["t"][0]) if motion is not None else 0.0
    measures = _right_wrist(session) and not film_only and devices.measures(session, "rotation")
    dps = detect.gyro_dps(motion["gyro"]) if motion is not None and len(motion) and measures else None

    force, side = None, 0
    if dps is not None and devices.can_name_kinds(session) and len(rows) <= config.WEB_WRIST_MAX_STROKES:
        force = window.channels(motion, "right")[0]  # as measured: a left hand stays a left hand
        side = wrist.hand_side(force)

    def to_session(t_video):
        return (t_video - clock["b"]) / clock["a"] - start

    placed = bool(clock) and clock["status"] != "failed"
    t_seen, points = seen_track(session.records("positions")) if placed else (np.empty(0), np.empty((0, 2)))
    readings, found_plays = (manifest or {}).get("heart") or [], session.plays()
    model, label = {s["event_id"]: s for s in (session.strokes() or {"strokes": []})["strokes"]}, latest(session.records("labels"))
    t_watch = {r.event_id: (model.get(r.event_id) or label.get(r.event_id))["t_watch"] for r in rows}
    marks = marked((manifest or {}).get("marks", []), list(t_watch.items()))

    strokes = []
    for r in rows:
        found = model.get(r.event_id)
        place = position_at(r.t_video, t_seen, points) if r.t_video is not None else None
        x, y = fold(place) if place is not None else (None, None)
        strokes.append({
            "id": r.event_id, "t": rounded(t_watch[r.event_id] - start, 3), "kind": r.kind, "model_kind": found and found["kind"],
            "confidence": rounded(found and found["confidence"], 3), "corrected": r.event_id in label, "marked": r.event_id in marks,
            "outcome": r.outcome, "filmed": r.filmed, "bpm": heart.at(t_watch[r.event_id], readings), "swing_dps": rounded(r.swing_dps, 0) if measures else None, "run_mps": rounded(r.run_mps, 2),
            "depth_m": rounded(r.depth_m, 2), "x": rounded(x, 2), "y": rounded(y, 2),
            "curve": curves.make(motion["t"], dps, t_watch[r.event_id]) if dps is not None else None,
        } | (wrist.make(motion["t"], force, motion["gyro"], t_watch[r.event_id], side, session.info["racket_hand"]) if force is not None else wrist.NOTHING))
    t_found = {e: s["t_watch"] for e, s in model.items()}
    rejected = [{"id": e, "t": rounded(t_found.get(e, l["t_watch"]) - start, 3)} for e, l in label.items() if l["deleted"] or l["kind"] == "none"]
    blocks = [
        {k: b.get(k) for k in ("block_id", "trial_id", "drill", "arm")}
        | {f"{end}_s": rounded(to_session(b[f"{end}_t"]), 3) if placed and b.get(f"{end}_t") is not None else None for end in ("start", "end")}
        for b in session.records("blocks")
    ]
    return {k: session.info.get(k) for k in INFO_KEYS} | {
        "player_id": web_player,
        "synthetic": is_synthetic(session),
        "duration_s": rounded(manifest["last_t"] - manifest["first_t"], 3) if manifest else None,
        "gap_s": rounded(math.fsum(g["seconds"] for g in manifest["gaps"]), 3) if manifest else None,
        "measures_swing": measures, "sync_status": clock["status"] if clock else None, "strokes": strokes,
        "rejected": sorted(rejected, key=lambda r: (r["t"], r["id"])),
        "curve_from_s": config.WEB_CURVE_FROM_S, "curve_step_s": config.WEB_CURVE_STEP_S,
        "wrist_from_s": config.WEB_WRIST_FROM_S, "wrist_step_s": config.WEB_WRIST_STEP_S,
        "track": path(t_seen, points, to_session) if placed else None, "blocks": blocks,
        "devices": [{k: v for k, v in devices.worn(d["device"], session.info["watch_wrist"]).items() if k != "id"} for d in (manifest, film) if d and d.get("device")],
        "heart": {"t": [rounded(r["t"] - start, 3) for r in readings], "bpm": [r["bpm"] for r in readings]} if readings else None,
        "energy_kcal": rounded((manifest or {}).get("energy_kcal"), 0), "distance_watch_m": rounded((manifest or {}).get("distance_m"), 0),
        "plays": [{"start_s": rounded(to_session(p["start_t"]), 3), "end_s": rounded(to_session(p["end_t"]), 3), "sure": p["sure"]} for p in found_plays["plays"]]
        if placed and found_plays else None,
        "film_s": rounded(film["to_t"] - film["from_t"], 3) if film else None, "film_paused_s": rounded((film or {}).get("paused_s"), 3),
    }


def _unverified(sessions: list[Session], tables: list[list[ShotRow]], used: int) -> int:
    """`SessionRows.unverified` of the app: an answer rests on the first `used` sessions, by when their results were entered."""
    entered = []
    for i, (s, rows) in enumerate(zip(sessions, tables)):
        if not stats.miss_analysis(rows)["sessions"]:
            continue
        times = sorted(r.recorded_at or 0.0 for r in rows if r.kind == "forehand" and r.outcome is not None and r.depth_m is not None
                       and r.run_mps is not None and movement(r.run_mps) != "between")
        entered.append((times[(len(times) - 1) // 2] if times else 0.0, i, (s.sync() or {}).get("status") == "unverified"))
    return sum(unverified for _, _, unverified in sorted(entered)[:used])


def answers(sessions: list[Session], tables: list[list[ShotRow]], seed: int = 1) -> dict:
    miss = stats.miss_analysis([r for rows in tables for r in rows])
    drills = [(s.info.get("drill") or "").strip() for s in sessions]
    by_drill = {d: [r for e, rows in zip(drills, tables) if e == d for r in rows] for d in drills}
    drill = stats.fatigue_drill(by_drill)
    tired = stats.fatigue(by_drill[drill] if drill else []) | {"drill": drill}
    same = [i for i, d in enumerate(drills) if drill and d == drill]
    played = stats.trials([(s.records("blocks"), rows) for s, rows in zip(sessions, tables)])
    trials = []
    for trial_id, trial in sorted(played.items()):
        r = stats.trial_result(trial, seed)
        trials.append({"trial_id": trial_id, "title": r["drill"] or None, "verdict": r["verdict"], "blocks_done": r["done"],
                       "blocks_planned": r["planned"], "diff": r["diff"], "p": r["p"]})
    return {
        "miss": {k: miss[k] for k in MISS_KEYS}
        | {"running_count": miss["n_running"], "standing_count": miss["n_standing"],
           "unverified_sessions": _unverified(sessions, tables, miss["sessions"])},
        "fatigue": {k: tired[k] for k in FATIGUE_KEYS}
        | {"unverified_sessions": _unverified([sessions[i] for i in same], [tables[i] for i in same], tired["sessions"])},
        "trials": trials, "hr_max_bpm": None,  # only a player can say, on the phone or on the page
    }


def one_player(sessions: list[Session], player: str | None = None) -> list[Session]:
    """The file has no player name in it, so it can only be about one person."""
    players = sorted({s.info["player_id"] for s in sessions})
    if player is None and len(players) > 1:
        raise ValueError(f"these sessions belong to {len(players)} players; choose one with --player: {', '.join(players)}")
    if player is not None and player not in players:
        raise ValueError(f"no session of player {player}; found: {', '.join(players)}")
    kept = [s for s in sessions if player is None or s.info["player_id"] == player]
    return sorted(kept, key=lambda s: (s.info["started_at"], s.id))


def left_out(sessions: list[Session]) -> int:
    """Other sessions of the same player beside the given ones: the answers must rest on all of them."""
    given, player = {s.id for s in sessions}, sessions[0].info["player_id"]
    beside = {p.resolve(): p for s in sessions for p in s.path.resolve().parent.glob("*/session.json")}
    infos = [read_json(p) for p in beside.values()]
    return len({i["session_id"] for i in infos if i.get("player_id") == player} - given)


def is_ready(session: Session) -> bool:
    """Analysed, so there is something to show."""
    return (session.plays() if session.film_only else session.strokes()) is not None


def export(sessions: list[Session], player: str | None = None, seed: int = 1, exported_at: str | None = None, web_player: str | None = None) -> dict:
    """`web_player`: the random id of a phone. The `player_id` of a session may be a name, so it never goes into the file."""
    given = one_player(sessions, player)
    sessions = [s for s in given if is_ready(s)]
    if not sessions:
        raise ValueError("none of these sessions is analysed; run analyse first")
    if len(sessions) < len(given):
        pipeline.warn(f"{len(given) - len(sessions)} sessions are not analysed and stay out of the file")
    tables = [pipeline.load_rows(s) for s in sessions]
    return {
        "kind": KIND, "schema": config.WEB_SCHEMA,
        "exported_at": exported_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "python", "synthetic": any(map(is_synthetic, sessions)),
        "sessions": [export_session(s, rows, web_player) for s, rows in zip(sessions, tables)],
        "answers": None if left_out(given) else answers(sessions, tables, seed),
    }


def write(value: dict, out) -> int:
    """One line of JSON; returns its size in bytes."""
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    data = (json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode()
    out.write_bytes(data)
    return len(data)
