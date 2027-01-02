"""A season that never happened, with habits put in on purpose (`season_play.Effects`) so that the questions of the page have something to find."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

import numpy as np

from . import config, court, health, heart, plays, webexport, wrist
from .numbers import rounded
from .season_court import seen
from .season_play import CROSS, FED, FILM, MATCH, OTHER_WRIST, SERVE, Effects, Hit, Play
from .season_swing import Way, swing
from .shots import ShotRow
from .stats import trial_plan
from .track import position_at, run_speed

# Thursdays and Sundays. The last 30 days hold nine sessions; the bad day comes just before them.
PLAN = ("cross match cross fed cross serve cross match cross wrist cross cross match cross cross cross "
        "film cross match cross cross cross cross match serve match cross match serve match fed cross").split()
DRILLS = {"cross": CROSS, "match": MATCH, "serve": SERVE, "fed": FED, "wrist": OTHER_WRIST, "film": FILM}
BAD_DAY = 22
UNVERIFIED, WITHOUT_HEART = (1, 9, 15, 26), (5, 18)
LAST_DAY = datetime(2026, 12, 27, 9, 8, tzinfo=timezone.utc)
MONTH = timedelta(days=30)
TRIALS = (  # title, sessions, blocks planned, blocks in each session
    # What the page advises from the twelfth session on, under the name the app gives it. The new way stands `Effects.closer_m` nearer.
    ("Đứng gần vạch hơn", (13, 14, 17), 30, 10),
    ("Đến sớm, bước nhỏ", (31,), 26, 6),
)
KIND_SPEED = 0.10  # one standard deviation of the speed within a session, as a logarithm


def _uuid(rng) -> str:
    return str(uuid.UUID(bytes=rng.bytes(16), version=4))


def _heart(rng, t_seen, points, hits: list[Hit], duration: float) -> list[dict]:
    """Follows how hard the last half minute was: up in a rally, down at the bench."""
    grid = np.arange(0, duration, 1.0)
    where = np.stack([np.interp(grid, t_seen, points[:, i]) for i in (0, 1)], axis=1)
    speed = np.minimum(np.r_[0, np.linalg.norm(np.diff(where, axis=0), axis=1)], 4)
    work = 13 * speed + 26 * np.histogram(np.array([h.t for h in hits]), np.r_[grid, duration])[0]
    bpm, goal, out, due = 92 + 8 * rng.random(), 0.0, [], 2.0
    for t, w in zip(grid, work):
        goal += (w - goal) / 14
        level = min(184, 100 + 3.6 * goal + 14 * t / duration)
        bpm += (level - bpm) / (16 if level > bpm else 30) + rng.normal(0, 0.25)
        if t >= due:
            out.append({"t": float(t) + round(float(rng.random()), 1), "bpm": int(round(bpm))})
            due = t + rng.uniform(4, 6)
    return out


def _watch_metres(track: dict, seed: int, number: int) -> int:
    """What a Watch would have counted: the way on the court, some steps outside of the picture, and its own error. A stream of its own."""
    return int(round(health.on_film(track)[0] * np.random.default_rng([seed, number, 7]).normal(1.12, 0.05)))


def _devices(with_watch: bool, wrist: str, heart_rate: bool) -> list[dict]:
    def block(kind, placement, axes, channels):
        return {"kind": kind, "maker": None, "model": "synthetic", "os": None, "placement": placement, "axes": axes, "note": None,
                "channels": [dict(zip(("name", "unit", "rate_hz", "limit"), c)) for c in channels]}

    watch = [("acceleration", "g", 100, None), ("rotation", "°/s", 100, None), ("gravity", "g", 100, None), ("attitude", "quaternion", 100, None)]
    watch += [("heart_rate", "bpm", None, None), ("energy", "kcal", None, None), ("distance", "m", None, None)] if heart_rate else []
    phone = block("phone", "tripod", None, [("video", "px", 60, 1080), ("audio", "Hz", 48000, None)])
    return [block("watch", f"{wrist}_wrist", "core_motion", watch), phone] if with_watch else [phone]


def _kinds(rng, kind: str) -> tuple[str, str, float, bool]:
    """(kind shown, kind of the model, its confidence, corrected by hand)."""
    if rng.random() > 0.05:
        return kind, kind, float(np.clip(1 - rng.gamma(2, 0.05), 0.61, 0.995)), False
    unsure = float(rng.uniform(0.41, 0.6))
    if rng.random() < 0.4:
        return "unknown", "unknown", unsure, False
    return kind, "unknown", unsure, True


def _strokes(rng, play: Play, t_seen, points, readings, shapes: dict[str, list[Way]], session: str, measures: bool, e: Effects):
    today, own_way, strap = np.exp(0.04 * rng.normal()), 0.025 * rng.normal(size=3), 6 * rng.normal()
    strokes, rows = [], []
    for i, h in enumerate(play.hits):
        place = position_at(h.t, t_seen, points)
        far = place is not None and court.is_far(place[0])
        x, y = webexport.fold(place) if place is not None else (None, None)
        depth = float(court.depth(place[0])) if place is not None else None
        run = run_speed(h.t, t_seen, points) if not far else None
        shown, guess, confidence, corrected = _kinds(rng, h.kind)
        second = h.second and len(shapes[h.kind]) > 1
        way = shapes[h.kind][int(second)]
        dps = rounded(way.speed * today * float(np.exp(KIND_SPEED * h.z - e.fade * h.t / 600)), 0) if measures else None
        outcome = str(rng.choice(["net", "out"])) if h.miss else "in"
        if h.block is None and rng.random() < 0.04:
            outcome = "unsure" if rng.random() < 0.6 else None
        drop = e.drop_m if h.miss and h.kind == "forehand" and not second else 0.0
        event = f"{session[:8]}-{i:04d}"
        strokes.append({
            "id": event, "t": rounded(h.t, 3), "kind": shown, "model_kind": guess, "confidence": rounded(confidence, 3), "corrected": corrected,
            "marked": bool(rng.random() < 0.015), "outcome": outcome, "filmed": None, "bpm": heart.at(h.t, readings), "swing_dps": dps, "run_mps": rounded(run, 2),
            "depth_m": rounded(depth, 2), "x": rounded(x, 2), "y": rounded(y, 2),
        } | (swing(rng, way, h.z, dps, own_way, strap, drop) if measures else {"curve": None} | wrist.NOTHING))
        rows.append(ShotRow(event, session, shown, dps, run, depth, h.t / 60, outcome, filmed=True, t_video=h.t))
    return strokes, rows


@dataclass
class _Known:
    """What `webexport.answers` asks of a session folder."""

    info: dict
    blocks: list[dict]
    status: str | None

    def records(self, _name: str) -> list[dict]:
        return self.blocks

    def sync(self) -> dict:
        return {"status": self.status}


def _trial_of(number: int, plans: list[list[str]]) -> tuple[int, int, list[str]] | None:
    """(which trial, blocks played before this session, the ways of this session's blocks)."""
    for k, (_, sessions, _, each) in enumerate(TRIALS):
        if number in sessions:
            before = sessions.index(number) * each
            return k, before, plans[k][before : before + each]
    return None


def _blocks(play: Play, number: int, plans, ids) -> list[dict]:
    found = _trial_of(number, plans)
    if found is None:
        return []
    k, before, ways = found
    out = []
    for i, way in enumerate(ways):
        times = [h.t for h in play.hits if h.block == i]
        out.append({"block_id": f"{ids[k]}-{before + i + 1}", "trial_id": ids[k], "drill": TRIALS[k][0], "arm": way,
                    "start_t": times[0] - 0.9, "end_t": times[-1] + 0.9, "planned_blocks": TRIALS[k][2]})
    return out


def _plays(rng, play: Play) -> list[dict]:
    stray = rng.uniform(5, play.duration - 5, 5)  # the court next door
    looks = [(t, True) for t in np.arange(0, play.duration, 1)]
    found = plays.find([*play.sounds, *stray], [h.t for h in play.hits], looks, 0.0, play.duration)
    return [{"start_s": rounded(p["start_t"], 3), "end_s": rounded(p["end_t"], 3), "sure": p["sure"]} for p in found]


def build(shapes: dict[str, list[Way]], seed: int, e: Effects) -> tuple[list[dict], bool, dict]:
    """(sessions, synthetic, answers) of the file."""
    base = np.random.default_rng([seed, 99])
    ids = [_uuid(base) for _ in TRIALS]
    plans = [trial_plan(planned // 2, seed + k) for k, (_, _, planned, _) in enumerate(TRIALS)]
    sessions, known, tables = [], [], []
    for number, name in enumerate(PLAN):
        rng = np.random.default_rng([seed, number])
        drill, weeks_left = DRILLS[name], (len(PLAN) - 1 - number) // 2
        thursday = (len(PLAN) - 1 - number) % 2 == 1
        start = LAST_DAY - timedelta(weeks=weeks_left, days=3 if thursday else 0) + timedelta(minutes=int(rng.integers(0, 25)) + 115 * thursday)
        trial = _trial_of(number, plans)
        count = 100 if trial and len(trial[2]) == 10 else int(rng.integers(76, 127))
        day = e.form * rng.normal() + (e.month if LAST_DAY - start < MONTH else 0) + (e.bad_day if number == BAD_DAY else 0)
        play = Play(rng, drill, count, day, e, trial[2] if trial else [], LAST_DAY - start < MONTH, closer=trial is not None and trial[0] == 0)
        film_only, other_wrist = name == "film", name == "wrist"
        session, status = _uuid(rng), "unverified" if number in UNVERIFIED else "ok"
        t_seen, points = seen(rng, play.feet, play.duration, play.far)
        measured = not film_only and number not in WITHOUT_HEART
        readings = _heart(rng, t_seen, points, play.hits, play.duration) if measured else []
        strokes, rows = ([], []) if film_only else _strokes(rng, play, t_seen, points, readings, shapes, session, not other_wrist, e)
        blocks = _blocks(play, number, plans, ids)
        info = {"session_id": session, "player_id": None, "started_at": start.strftime("%Y-%m-%dT%H:%M:%SZ"), "drill": None if film_only or other_wrist else drill,
                "racket_hand": "right", "watch_wrist": "left" if other_wrist else "right",
                "watch_model": None if film_only else "synthetic", "phone_model": "synthetic"}
        duration = rounded(play.duration, 3)
        track = None if film_only else webexport.path(t_seen, points, lambda t: t)
        sessions.append(info | {
            "synthetic": True, "duration_s": None if film_only else duration, "gap_s": None if film_only else 0.4 if number % 11 == 7 else 0.0,
            "measures_swing": not (film_only or other_wrist), "sync_status": None if film_only else status, "strokes": strokes, "rejected": [],
            "curve_from_s": config.WEB_CURVE_FROM_S, "curve_step_s": config.WEB_CURVE_STEP_S,
            "wrist_from_s": config.WEB_WRIST_FROM_S, "wrist_step_s": config.WEB_WRIST_STEP_S,
            "track": track,
            "blocks": [{k: b[k] for k in ("block_id", "trial_id", "drill", "arm")} | {f"{end}_s": rounded(b[f"{end}_t"], 3) for end in ("start", "end")} for b in blocks],
            "devices": _devices(not film_only, "left" if other_wrist else "right", measured),
            "heart": {"t": [rounded(r["t"], 3) for r in readings], "bpm": [r["bpm"] for r in readings]} if readings else None,
            "energy_kcal": rounded(play.duration / 60 * 8.4, 0) if measured else None,
            "distance_watch_m": _watch_metres(track, seed, number) if measured else None, "plays": _plays(rng, play), "film_s": duration, "film_paused_s": None,
        })
        known.append(_Known(info, blocks, status))
        tables.append(rows)
    return sessions, True, webexport.answers(known, tables)
