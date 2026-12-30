"""The effort of a session (SPEC section 4, Thể lực), from the session as it is exported. None: nobody measured it, which is not 0."""

from __future__ import annotations

import math

from . import config

ZONES = 6  # below the first zone, and the five zones
HR_MAX_RANGE = (120, 230)
HR_MAX_BASE = 220  # highest heart rate minus age
NUMBERS = ("played_s", "energy_kcal", "bpm_mean", "bpm_max", "zones_s", "watch_m", "video_m", "video_seen_s")


def zone(bpm: int, highest: int) -> int:
    """1-5 from 50, 60, 70, 80 and 90 % of the highest heart rate on; 0 below."""
    return min(5, max(0, 10 * bpm // highest - 4))


def hr_max(own: int | None, birth_year: int | None, year: int) -> int | None:
    """The player's own number, else one from the year of birth."""
    low, high = HR_MAX_RANGE
    if own is not None and low <= own <= high:
        return own
    guess = None if birth_year is None or not 0 <= birth_year <= year else HR_MAX_BASE - (year - birth_year)
    return guess if guess is not None and low <= guess <= high else None


def _played(s: dict) -> float | None:
    """The Watch records during a pause of the camera, too, so its time comes first."""
    length, away = (s["film_s"], s.get("film_paused_s")) if s["duration_s"] is None else (s["duration_s"], s["gap_s"])
    return None if length is None else max(0.0, length - (away or 0))


def _zones(heart: dict, highest: int) -> list[float]:
    seconds = [0.0] * ZONES
    for t, after, bpm in zip(heart["t"], heart["t"][1:], heart["bpm"]):
        seconds[zone(bpm, highest)] += min(after - t, config.HEART_REACH_S)
    return seconds


def on_film(track: dict | None) -> tuple[float | None, float | None]:
    """(metres, the seconds they add up to): only between two places next to each other."""
    if not track:
        return None, None
    places = list(zip(track["x"], track["y"]))
    steps = [math.dist(a, b) for a, b in zip(places, places[1:]) if None not in (*a, *b)]
    return (math.fsum(steps), len(steps) * track["step_s"]) if steps else (None, None)


def session(s: dict, highest: int | None = None) -> dict:
    heart = s["heart"]
    metres, seen = on_film(s["track"])
    return {
        "played_s": _played(s), "energy_kcal": s["energy_kcal"],
        "bpm_mean": sum(heart["bpm"]) / len(heart["bpm"]) if heart else None, "bpm_max": max(heart["bpm"]) if heart else None,
        "zones_s": _zones(heart, highest) if heart and highest else None,
        "watch_m": s.get("distance_watch_m"), "video_m": metres, "video_seen_s": seen,
    }


def total(sessions: list[dict], highest: int | None = None) -> dict:
    """The numbers of several sessions, and `n`: how many of them had each."""
    each = [session(s, highest) for s in sessions]
    known = {k: [one[k] for one in each if one[k] is not None] for k in NUMBERS}
    beats = [bpm for s in sessions if s["heart"] for bpm in s["heart"]["bpm"]]
    found = {k: sum(v) if v else None for k, v in known.items() if k not in ("bpm_mean", "bpm_max", "zones_s")}
    found |= {
        "bpm_mean": sum(beats) / len(beats) if beats else None, "bpm_max": max(known["bpm_max"], default=None),
        "zones_s": [sum(z) for z in zip(*known["zones_s"])] or None,
    }
    return {k: found[k] for k in NUMBERS} | {"n": {k: len(v) for k, v in known.items()}}
