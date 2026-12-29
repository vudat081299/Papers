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
