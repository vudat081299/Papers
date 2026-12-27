"""Which video frames to look at. Every time is on the 1/30 s grid, so levels share frames."""

from __future__ import annotations

import math

from . import config


def plan(duration: float, strokes) -> list[tuple[float, int]]:
    """Sorted (time, level); a frame wanted by both levels is listed once, at level 2."""
    fps = config.FRAMES_STROKE_FPS
    last = math.ceil(duration * fps - 1e-9) - 1
    levels = {k: 1 for k in range(0, last + 1, round(fps / config.FRAMES_BASE_FPS))}
    for s in strokes:
        lo = max(0, math.ceil((s - config.FRAMES_STROKE_HALF) * fps - 1e-9))
        hi = min(last, math.floor((s + config.FRAMES_STROKE_HALF) * fps + 1e-9))
        levels.update((k, 2) for k in range(lo, hi + 1))
    return [(k / fps, levels[k]) for k in sorted(levels)]


def recovery(lost_at: float, duration: float) -> list[tuple[float, int]]:
    """Level 3: 10 frames per second for the second after the player is lost."""
    count = round(config.FRAMES_LOST_FPS * config.FRAMES_LOST_SECONDS)
    times = (lost_at + (i + 1) / config.FRAMES_LOST_FPS for i in range(count))
    return [(t, 3) for t in times if t < duration]
