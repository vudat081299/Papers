"""Parts of a film with a ball in play (SPEC section 4). All times are on the video clock."""

from __future__ import annotations

from . import config

CONFIG = {"play_before": config.PLAY_BEFORE, "play_after": config.PLAY_AFTER, "play_min_gap": config.PLAY_MIN_GAP, "play_people_reach": config.PLAY_PEOPLE_REACH}


def find(hits, strokes, looks, start: float, end: float) -> list[dict]:
    """`hits`: sounds of the ball. `strokes`: from the Watch, never left out. `looks`: (time, somebody was in the picture).
    `start`, `end`: the ends of the film."""
    heard: list[float] = []
    for hit in sorted(map(float, hits)):
        if not heard or hit - heard[-1] >= config.PLAY_MIN_GAP:
            heard.append(hit)
    marks = [(h, "hits") for h in heard if _has_people(h, looks)] + [(float(s), "strokes") for s in strokes]
    found: list[dict] = []
    for t, name in sorted(marks):
        a, b = max(start, t - config.PLAY_BEFORE), min(end, t + config.PLAY_AFTER)
        if b <= a:
            continue
        if not found or a > found[-1]["end_t"]:
            found.append({"start_t": a, "end_t": b, "hits": 0, "strokes": 0})
        found[-1]["end_t"] = b
        found[-1][name] += 1
    return [p | {"sure": p["strokes"] > 0 or p["hits"] >= 2} for p in found]


def _has_people(hit: float, looks) -> bool:
    """Without a look nothing speaks against the sound."""
    near = [sees for t, sees in looks if abs(t - hit) <= config.PLAY_PEOPLE_REACH]
    return not near or any(near)
