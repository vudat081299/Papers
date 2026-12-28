"""The 6 x 90 model input and the rule that turns probabilities into a stroke kind."""

from __future__ import annotations

import numpy as np

from . import config


def channels(motion, racket_hand: str) -> tuple[np.ndarray, np.ndarray]:
    """Specific force (g) and rotation (rad/s) of samples in the Watch format, as the model wants them.

    Core Motion's gravity + userAcceleration points the other way from specific force. A left
    racket hand is mirrored to a right one: a mirror flips one axis of a force and the other
    two axes of a rotation."""
    force = -(np.asarray(motion["acc"], dtype=np.float64) + np.asarray(motion["gravity"], dtype=np.float64))
    gyro = np.asarray(motion["gyro"], dtype=np.float64)
    return mirror(force, gyro) if racket_hand == "left" else (force, gyro)


def mirror(force: np.ndarray, gyro: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    return force * (-1, 1, 1), gyro * (1, -1, -1)


def mirrored(windows: np.ndarray) -> np.ndarray:
    """The same windows, n x 6 x 90, of a player with the other hand."""
    return windows * np.array([-1, 1, 1, 1, -1, -1], dtype=np.float32)[:, None]


def window_times(center: float) -> np.ndarray:
    return center - config.WINDOW_BEFORE + np.arange(config.WINDOW_SAMPLES) / config.WINDOW_RATE


def make_window(t, force, gyro, center: float) -> np.ndarray | None:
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
    channels = np.concatenate([np.asarray(force)[first : last + 1], np.asarray(gyro)[first : last + 1]], axis=1)
    return np.stack([np.interp(grid, part, channels[:, c].astype(np.float64)) for c in range(6)]).astype(np.float32)


def classify(probabilities, classes=config.MODEL_CLASSES) -> tuple[str, float]:
    p = np.asarray(probabilities, dtype=np.float64)
    best = int(np.argmax(p))
    confidence = float(p[best])
    needed = config.MIN_CONFIDENCE_VOLLEY if classes[best].endswith("_volley") else config.MIN_CONFIDENCE
    return (classes[best] if confidence >= needed else "unknown"), confidence
