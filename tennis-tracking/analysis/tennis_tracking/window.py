"""The 6 x 90 model input and the rule that turns probabilities into a stroke kind."""

from __future__ import annotations

import numpy as np

from . import config


def window_times(center: float) -> np.ndarray:
    return center - config.WINDOW_BEFORE + np.arange(config.WINDOW_SAMPLES) / config.WINDOW_RATE


def make_window(t, acc, gyro, center: float) -> np.ndarray | None:
    """Channels first, float32. None when data is missing or a gap over 0.05 s falls inside."""
    t = np.asarray(t, dtype=np.float64)
    grid = window_times(center)
    if len(t) < 2 or t[0] > grid[0] or t[-1] < grid[-1]:
        return None
    first = max(np.searchsorted(t, grid[0], side="right") - 1, 0)
    last = np.searchsorted(t, grid[-1], side="left")
    part = t[first : last + 1]
    if np.any(np.diff(part) > config.GAP_SECONDS):
        return None
    channels = np.concatenate([np.asarray(acc)[first : last + 1], np.asarray(gyro)[first : last + 1]], axis=1)
    return np.stack([np.interp(grid, part, channels[:, c].astype(np.float64)) for c in range(6)]).astype(np.float32)


def classify(probabilities, classes=config.MODEL_CLASSES) -> tuple[str, float]:
    p = np.asarray(probabilities, dtype=np.float64)
    best = int(np.argmax(p))
    confidence = float(p[best])
    return (classes[best] if confidence >= config.MIN_CONFIDENCE else "unknown"), confidence
