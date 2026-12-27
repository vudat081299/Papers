"""Strokes from a watch on the wrist without the racket.

That wrist has no clear peak of rotation at the hit, so the model is asked every 0.1 s whether a
stroke is centred there, and the best moments are kept."""

from __future__ import annotations

import numpy as np

from . import config, detect, window

NONE = config.MODEL_CLASSES.index("none")


def scan_times(t: np.ndarray) -> np.ndarray:
    first = t[0] + config.WINDOW_BEFORE
    last = t[-1] - ((config.WINDOW_SAMPLES - 1) / config.WINDOW_RATE - config.WINDOW_BEFORE)
    if last < first:
        return np.zeros(0)
    return first + np.arange(int((last - first) / config.SCAN_STEP) + 1) * config.SCAN_STEP


def pick(times: np.ndarray, p: np.ndarray) -> list[tuple[float, str, float]]:
    """(time, kind, confidence) from one row of probabilities per scan time."""
    if len(p) < 3:
        return []
    padded = np.zeros((len(p) + 2 * (config.SCAN_SMOOTH // 2), len(config.MODEL_CLASSES)))
    padded[:, NONE] = 1
    padded[config.SCAN_SMOOTH // 2 : len(padded) - config.SCAN_SMOOTH // 2] = p
    smooth = np.stack([np.convolve(c, np.ones(config.SCAN_SMOOTH) / config.SCAN_SMOOTH, "valid") for c in padded.T], axis=1)
    strokes = np.delete(smooth, NONE, axis=1)
    found = []
    for i in detect.find_peaks(times, strokes.sum(axis=1), config.SCAN_THRESHOLD, config.STROKE_MIN_DISTANCE):
        best = int(np.argmax(strokes[i]))
        kind, share = config.MODEL_CLASSES[best], float(strokes[i, best] / strokes[i].sum())
        # Volleys cannot be told apart from this wrist.
        found.append((float(times[i]), kind if share >= config.MIN_CONFIDENCE and not kind.endswith("_volley") else "unknown", share))
    return found


def scan(t, force, gyro, predict) -> list[tuple[float, str, float]]:
    t = np.asarray(t, dtype=np.float64)
    if len(t) < 2:
        return []
    times = scan_times(t)
    p = np.zeros((len(times), len(config.MODEL_CLASSES)))
    p[:, NONE] = 1
    for start in range(0, len(times), 4096):
        part = [window.make_window(t, force, gyro, c) for c in times[start : start + 4096]]
        ready = [i for i, w in enumerate(part) if w is not None]
        if ready:
            p[[start + i for i in ready]] = predict(np.stack([part[i] for i in ready]))
    return pick(times, p)
