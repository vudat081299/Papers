"""Court landmarks and the image -> court homography. Metres; x along the court, y across it."""

from __future__ import annotations

import numpy as np

from . import config

_X = {"near_base": 0.0, "near_service": 5.485, "net": 11.885, "far_service": 18.285, "far_base": 23.77}
_Y = {"left_doubles": 0.0, "left_singles": 1.372, "center": 5.485, "right_singles": 9.598, "right_doubles": 10.97}


def _exists(across: str, along: str) -> bool:
    """Every line across has a middle, on a baseline its short mark; the doubles lines meet no service line."""
    return "doubles" not in along or "service" not in across


POINTS: dict[str, tuple[float, float]] = {
    f"{a}_{b}": (x, y) for a, x in _X.items() for b, y in _Y.items() if _exists(a, b)
}


def depth(x):
    """Distance behind the nearer baseline; negative means inside the court."""
    return np.maximum(-np.asarray(x, float), np.asarray(x, float) - config.COURT_LENGTH)


def is_far(x: float) -> bool:
    """Beyond the net one pixel is many centimetres, so a player who stands still seems to run."""
    return x > _X["net"]


def _normaliser(p: np.ndarray) -> np.ndarray | None:
    """Hartley: centroid at the origin, mean distance sqrt(2)."""
    c = p.mean(axis=0)
    mean = np.linalg.norm(p - c, axis=1).mean()
    if not mean > 0:
        return None
    s = np.sqrt(2) / mean
    return np.array([[s, 0, -s * c[0]], [0, s, -s * c[1]], [0, 0, 1]])


def apply(h, points) -> np.ndarray:
    p = np.atleast_2d(np.asarray(points, float))
    q = np.c_[p, np.ones(len(p))] @ np.asarray(h, float).reshape(3, 3).T
    return q[:, :2] / q[:, 2:]


def fit_homography(image, court) -> np.ndarray | None:
    """3 x 3 matrix with last element 1, or None for too few or degenerate points."""
    image, court = np.asarray(image, float), np.asarray(court, float)
    if len(image) != len(court) or len(image) < config.HOMOGRAPHY_MIN_POINTS:
        return None
    ti, tc = _normaliser(image), _normaliser(court)
    if ti is None or tc is None:
        return None
    rows = []
    for (x, y), (u, v) in zip(apply(ti, image), apply(tc, court)):
        rows.append([-x, -y, -1, 0, 0, 0, u * x, u * y, u])
        rows.append([0, 0, 0, -x, -y, -1, v * x, v * y, v])
    _, s, vt = np.linalg.svd(np.array(rows))
    if s[7] < 1e-9 * s[0]:
        return None
    h = np.linalg.inv(tc) @ vt[-1].reshape(3, 3) @ ti
    if abs(h[2, 2]) < 1e-12 * np.abs(h).max():
        return None
    h = h / h[2, 2]
    # Three points on a line leave a rank-2 solution that maps the plane onto a line.
    unit = vt[-1].reshape(3, 3)
    return h if abs(np.linalg.det(unit)) > 1e-9 else None


def calibration(points: list[dict], width: int, height: int, valid_from: float = 0.0) -> dict | None:
    """One record of calibration.json from tapped points [{name, px, py}]."""
    image = [(p["px"], p["py"]) for p in points]
    court = [POINTS[p["name"]] for p in points]
    h = fit_homography(image, court)
    if h is None:
        return None
    rms = float(np.sqrt(np.mean(np.sum((apply(h, image) - np.array(court)) ** 2, axis=1))))
    return {
        "valid_from": valid_from, "image_width": width, "image_height": height,
        "points": points, "homography": [float(v) for v in h.ravel()], "rms_m": rms,
    }
