"""The two sample files of pages/tennis-dashboard.html (SPEC section 7).

`real` holds strokes measured on one player of the Silent Impact recordings, and nothing that was not measured.
`made_up` is a season that never happened; its swings are measured ones of the same player, mixed again."""

from __future__ import annotations

import uuid
from pathlib import Path

import numpy as np

from . import config, curves, detect, season, silent_impact, webexport, wrist
from .numbers import rounded
from .recordings import OTHER, Recording
from .season_play import Effects
from .season_swing import Way, ways

PLAYER = "silent-17"  # the one with the most sessions
DRILL = "Silent Impact"
PEAK_REACH = 0.3  # seconds: a label is that near to the fastest turn of its swing
EXPORTED_AT = "2026-12-27T14:00:00Z"
NAMES = ("tennis-dashboard-sample.json", "tennis-dashboard-real.json")
SENSOR = {
    "kind": "other", "maker": "Xsens", "model": "DOT", "os": None, "placement": "right_wrist", "axes": "core_motion",
    "note": f"Not an Apple Watch. {silent_impact.CREDIT}. Changed: only what was computed around each stroke is kept.",
    "channels": [{"name": n, "unit": u, "rate_hz": 120, "limit": None} for n, u in (("acceleration", "g"), ("rotation", "°/s"), ("gravity", "g"))],
}


def _peaks(r: Recording, dps: np.ndarray) -> list[tuple[float, str]]:
    """The fastest turn near each label, with the kind the label gives it."""
    found = {}
    for label, kind in zip(r.label_times, r.label_kinds):
        first, last = np.searchsorted(r.t, (label - PEAK_REACH, label + PEAK_REACH))
        if last > first and dps[at := first + int(np.argmax(dps[first:last]))] >= config.STROKE_THRESHOLD_DPS:
            found.setdefault(at, kind)
    return [(float(r.t[at]), kind) for at, kind in sorted(found.items())]


def _real_session(r: Recording, number: int) -> dict:
    dps, side = detect.gyro_dps(r.gyro), wrist.hand_side(r.force)
    session = str(uuid.uuid5(uuid.NAMESPACE_URL, r.id))
    strokes = []
    for i, (t, name) in enumerate(_peaks(r, dps)):
        kind = "unknown" if name == OTHER else name
        strokes.append({
            "id": f"{session[:8]}-{i:04d}", "t": rounded(t, 3), "kind": kind, "model_kind": kind, "confidence": None, "corrected": False,
            "marked": False, "outcome": None, "filmed": None, "bpm": None, "swing_dps": rounded(detect.swing_dps(r.t, dps, t), 0), "run_mps": None,
            "depth_m": None, "x": None, "y": None, "curve": curves.make(r.t, dps, t),
        } | wrist.make(r.t, r.force, r.gyro, t, side))
    return {
        "session_id": session, "player_id": None, "started_at": f"2024-01-{number:02d}T00:00:00Z", "drill": DRILL, "racket_hand": "right", "watch_wrist": "right",
        "watch_model": None, "phone_model": None, "synthetic": False, "duration_s": rounded(float(r.t[-1] - r.t[0]), 3), "gap_s": None,
        "measures_swing": True, "sync_status": None, "strokes": strokes, "rejected": [],
        "curve_from_s": config.WEB_CURVE_FROM_S, "curve_step_s": config.WEB_CURVE_STEP_S,
        "wrist_from_s": config.WEB_WRIST_FROM_S, "wrist_step_s": config.WEB_WRIST_STEP_S, "track": None, "blocks": [], "devices": [SENSOR],
        "heart": None, "energy_kcal": None, "distance_watch_m": None, "plays": None, "film_s": None, "film_paused_s": None,
    }


def _file(sessions: list[dict], synthetic: bool, answers: dict | None) -> dict:
    return {"kind": webexport.KIND, "schema": config.WEB_SCHEMA, "exported_at": EXPORTED_AT, "source": "python", "synthetic": synthetic,
            "sessions": sessions, "answers": answers}


def real(recordings: list[Recording]) -> dict:
    """The recordings carry no date: the days only keep their order."""
    return _file([_real_session(r, i) for i, r in enumerate(recordings, 1)], False, None)


def swings(measured: dict) -> dict[str, list[Way]]:
    """The ways of each kind."""
    played = sorted(measured["sessions"], key=lambda s: s["started_at"])
    return {kind: ways([[k for k in s["strokes"] if k["kind"] == kind] for s in played]) for kind in config.STROKE_KINDS}


def made_up(shapes: dict[str, list[Way]], seed: int = 4, effects: Effects = Effects()) -> dict:
    return _file(*season.build(shapes, seed, effects))


def write_all(array: np.ndarray, out, seed: int = 4) -> list[Path]:
    recordings = [r for r in silent_impact.sessions(array) if r.person == PLAYER]
    if not recordings:
        raise ValueError(f"no session of {PLAYER} in this file; give the detection file of the racket arm")
    named = [r for r in silent_impact.sessions(array, guess=True) if r.person == PLAYER]  # slices too, for the second way
    paths = [Path(out) / name for name in NAMES]
    for path, value in zip(paths, (made_up(swings(real(named)), seed), real(recordings))):
        webexport.write(value, path)
    return paths
