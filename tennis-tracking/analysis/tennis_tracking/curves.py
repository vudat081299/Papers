"""Wrist speed around a stroke, every 0.02 s from 1 s before it to 1 s after it."""

from __future__ import annotations

import numpy as np

from . import config
from .numbers import rounded


def make(t: np.ndarray, dps: np.ndarray, center: float) -> list[int | None]:
    n = round(-2 * config.WEB_CURVE_FROM_S / config.WEB_CURVE_STEP_S) + 1
    at = center + config.WEB_CURVE_FROM_S + np.arange(n) * config.WEB_CURVE_STEP_S
    after = np.clip(np.searchsorted(t, at), 0, len(t) - 1)
    near = np.minimum(np.abs(t[after] - at), np.abs(t[np.maximum(after - 1, 0)] - at)) <= config.WEB_CURVE_REACH_S
    return [rounded(float(v), 0) if ok else None for v, ok in zip(np.interp(at, t, dps), near)]


def usual(curves: list[list[int | None]]) -> tuple[list[float | None], list[float | None]] | None:
    """The middle half at every point: (low, high). None with fewer than 30 curves; empty at a point fewer than 30 of them reach."""
    if len(curves) < config.SWING_MIN_STROKES:
        return None
    points = [[c[i] for c in curves if c[i] is not None] for i in range(len(curves[0]))]
    low, high = ([float(np.quantile(p, q)) if len(p) >= config.SWING_MIN_STROKES else None for p in points] for q in (0.25, 0.75))
    return low, high


def turn_in(curve: list[int | None] | None, snap_s: float | None, kind: str) -> float | None:
    """How fast the wrist turns just before the hit, °/s: the mean of four points, or the fastest of ten for a serve or smash.
    The peak of the curve is mostly the jolt of the ball. None for a volley, an unnamed stroke, or without a snap."""
    if curve is None or snap_s is None or kind not in ("forehand", "backhand", "overhead"):
        return None
    points = config.TURN_IN_SERVE_POINTS if kind == "overhead" else config.TURN_IN_POINTS
    at = (snap_s - np.arange(points, 0, -1) * config.WEB_CURVE_STEP_S - config.WEB_CURVE_FROM_S) / config.WEB_CURVE_STEP_S
    first = np.clip(np.floor(at), 0, len(curve) - 2).astype(int)
    ends = [(curve[i], curve[i + 1]) for i in first]
    if any(None in pair for pair in ends):
        return None
    got = [a + (b - a) * (q - i) for (a, b), q, i in zip(ends, at, first)]
    return float(max(got) if kind == "overhead" else sum(got) / points)
