"""Heart rate of a session: `heart` of the manifest, in time order."""

from __future__ import annotations

from bisect import bisect_left

from . import config


def at(t: float, readings: list[dict]) -> int | None:
    """The reading nearest to a stroke, the earlier of two equally near; None when none is within 15 s."""
    after = bisect_left(readings, t, key=lambda r: r["t"])
    near = min(readings[max(after - 1, 0) : after + 1], key=lambda r: abs(r["t"] - t), default=None)
    return near["bpm"] if near and abs(near["t"] - t) <= config.HEART_REACH_S else None
