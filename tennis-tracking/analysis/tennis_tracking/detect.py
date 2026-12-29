"""Stroke detection: the behaviour of scipy.signal.find_peaks, with distance in seconds."""

from __future__ import annotations

import numpy as np

from . import config


def gyro_dps(gyro: np.ndarray) -> np.ndarray:
    """Norm of gyro (n x 3, rad/s) in degrees per second."""
    return np.linalg.norm(np.asarray(gyro, dtype=np.float64), axis=1) * 180.0 / np.pi


def local_maxima(x: np.ndarray) -> np.ndarray:
    """Interior maxima; a flat top gives its middle sample, (first + last) // 2."""
    x = np.asarray(x, dtype=np.float64)
    if len(x) < 3:
        return np.empty(0, dtype=np.int64)
    starts = np.flatnonzero(np.r_[True, x[1:] != x[:-1]])
    ends = np.r_[starts[1:] - 1, len(x) - 1]
    level = x[starts]
    inner = np.arange(1, len(starts) - 1)
    keep = inner[(level[inner] > level[inner - 1]) & (level[inner] > level[inner + 1])]
    return (starts[keep] + ends[keep]) // 2


def find_peaks(t, x, height: float, distance: float) -> np.ndarray:
    """Highest peak first; at equal height the later one first (scipy leaves that open)."""
    t = np.asarray(t, dtype=np.float64)
    x = np.asarray(x, dtype=np.float64)
    peaks = local_maxima(x)
    peaks = peaks[x[peaks] >= height]
    times = t[peaks]
    keep = np.ones(len(peaks), dtype=bool)
    for j in np.argsort(x[peaks], kind="stable")[::-1]:
        if not keep[j]:
            continue
        lo = np.searchsorted(times, times[j] - distance, side="right")
        hi = np.searchsorted(times, times[j] + distance, side="left")
        keep[lo:hi] = False
        keep[j] = True
    return peaks[keep]


def stroke_peaks(t, dps) -> np.ndarray:
    return find_peaks(t, dps, config.STROKE_THRESHOLD_DPS, config.STROKE_MIN_DISTANCE)


def swing_dps(t: np.ndarray, dps: np.ndarray, center: float) -> float | None:
    """Peak rotation speed within +-0.25 s of a stroke."""
    lo = np.searchsorted(t, center - config.SWING_HALF_WINDOW, side="left")
    hi = np.searchsorted(t, center + config.SWING_HALF_WINDOW, side="right")
    return float(dps[lo:hi].max()) if hi > lo else None
