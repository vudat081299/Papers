"""Constant-velocity Kalman, RTS smoothing and running speed. Which person is the player is decided in the app only.

Both axes share the same model and noise, so one 2 x 2 covariance serves both and the
state is a 2 x 2 array: rows position and velocity, columns x and y.
"""

from __future__ import annotations

import numpy as np

from . import config

_R = config.TRACK_NOISE_M**2


def _step(dt: float) -> tuple[np.ndarray, np.ndarray]:
    f = np.array([[1.0, dt], [0.0, 1.0]])
    g = np.array([dt * dt / 2, dt])
    return f, np.outer(g, g) * config.TRACK_ACCEL**2


def _start(point) -> tuple[np.ndarray, np.ndarray]:
    return np.array([point, (0.0, 0.0)], dtype=float), np.diag([_R, config.TRACK_INITIAL_SPEED**2])


def _correct(x, p, point):
    gain = p[:, 0] / (p[0, 0] + _R)
    x = x + np.outer(gain, np.asarray(point, float) - x[0])
    return x, p - np.outer(gain, p[0])


def _smooth_segment(t: np.ndarray, z: np.ndarray) -> np.ndarray:
    n = len(t)
    xs, ps = np.empty((n, 2, 2)), np.empty((n, 2, 2))
    xp, pp, fs = np.empty((n, 2, 2)), np.empty((n, 2, 2)), np.empty((n, 2, 2))
    xs[0], ps[0] = _start(z[0])
    for k in range(1, n):
        fs[k], q = _step(t[k] - t[k - 1])
        xp[k], pp[k] = fs[k] @ xs[k - 1], fs[k] @ ps[k - 1] @ fs[k].T + q
        xs[k], ps[k] = _correct(xp[k], pp[k], z[k])
    for k in range(n - 2, -1, -1):
        c = ps[k] @ fs[k + 1].T @ np.linalg.inv(pp[k + 1])
        xs[k] = xs[k] + c @ (xs[k + 1] - xp[k + 1])
    return xs[:, 0, :]


def smooth(t, points) -> np.ndarray:
    """Forward Kalman then Rauch-Tung-Striebel; a break over 1 s starts a new track."""
    t, z = np.asarray(t, float), np.asarray(points, float).reshape(-1, 2)
    out = z.copy()
    if not len(t):
        return out
    cuts = np.r_[0, np.flatnonzero(np.diff(t) > config.TRACK_LOST_SECONDS) + 1, len(t)]
    for lo, hi in zip(cuts[:-1], cuts[1:]):
        out[lo:hi] = _smooth_segment(t[lo:hi], z[lo:hi])
    return out


def position_at(at: float, t, points) -> np.ndarray | None:
    """Linear interpolation; None outside the track or inside a break over 1 s."""
    t, points = np.asarray(t, float), np.asarray(points, float)
    if not len(t) or at < t[0] or at > t[-1]:
        return None
    hi = int(np.searchsorted(t, at, side="left"))
    if t[hi] == at:
        return points[hi]
    if t[hi] - t[hi - 1] > config.TRACK_LOST_SECONDS:
        return None
    w = (at - t[hi - 1]) / (t[hi] - t[hi - 1])
    return points[hi - 1] * (1 - w) + points[hi] * w


def run_speed(at: float, t, points) -> float | None:
    """Mean speed over the 0.5 s before `at`; points must already be smoothed."""
    now, before = position_at(at, t, points), position_at(at - config.SPEED_SPAN, t, points)
    if now is None or before is None:
        return None
    return float(np.linalg.norm(now - before) / config.SPEED_SPAN)


def movement(mps: float) -> str:
    if mps < config.STANDING_BELOW:
        return "standing"
    return "running" if mps >= config.RUNNING_FROM else "between"
