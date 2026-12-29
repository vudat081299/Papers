"""Where the forearm points around a stroke, and which way the back of the hand faces (SPEC section 4, "Cẳng tay").

The frame belongs to the stroke: z up, y the way the hand goes in the fast part of the swing, x to the right of it.
The Watch knows no compass direction worth trusting, so nothing here says where the net is."""

from __future__ import annotations

import base64

import numpy as np

from . import config

COUNT = round((config.WEB_ARM_TO_S - config.WEB_ARM_FROM_S) / config.WEB_ARM_STEP_S) + 1
UNIT = 360 / 256  # degrees in one step of a byte


def hand_side(force: np.ndarray) -> int:
    """+1 when the x axis of the Watch points to the hand, −1 to the elbow, 0 when it cannot be told.

    Over a session the hand hangs below the elbow, whichever way round the Watch is worn."""
    along = float(np.mean(force[:, 0])) if len(force) else 0.0
    return 0 if abs(along) < config.ARM_MIN_HANG_G else -int(np.sign(along))


def _turn(v: np.ndarray) -> np.ndarray:
    """Rotation matrices of rotation vectors, n x 3."""
    angle = np.linalg.norm(v, axis=1)
    x, y, z = (v / np.maximum(angle, 1e-12)[:, None]).T
    zero = np.zeros(len(v))
    k = np.stack([zero, -z, y, z, zero, -x, -y, x, zero], axis=1).reshape(-1, 3, 3)
    return np.eye(3) + np.sin(angle)[:, None, None] * k + (1 - np.cos(angle))[:, None, None] * k @ k


def _between(t: np.ndarray, values: np.ndarray, at) -> np.ndarray:
    return np.stack([np.interp(at, t, values[:, i]) for i in range(3)], axis=-1)


def path(t: np.ndarray, force: np.ndarray, gyro: np.ndarray, center: float, side: int) -> tuple[np.ndarray, np.ndarray] | None:
    """Two COUNT x 3 arrays: the unit vector from elbow to hand, and the one out of the back of the hand.
    None without every sample of the window, or when the hand hardly goes any level way."""
    first, last = np.searchsorted(t, center - config.ARM_WINDOW_S, side="right") - 1, np.searchsorted(t, center + config.ARM_WINDOW_S)
    if side == 0 or first < 0 or last >= len(t):
        return None
    t = np.asarray(t[first : last + 1], np.float64)
    step = np.diff(t)
    if np.any(step > config.GAP_SECONDS):
        return None
    force, gyro = np.asarray(force[first : last + 1], np.float64), np.asarray(gyro[first : last + 1], np.float64)
    turned = np.empty((len(t), 3, 3))
    turned[0] = np.eye(3)
    for i, r in enumerate(_turn((gyro[1:] + gyro[:-1]) / 2 * step[:, None])):
        turned[i + 1] = turned[i] @ r
    # Over the window the speed of the hand changes little, so what is left of the force is gravity.
    up = np.einsum("nij,nj->ni", turned, force).mean(axis=0)
    size = np.linalg.norm(up)
    if size < config.ARM_MIN_UP_G:
        return None
    up /= size
    hand, back = side * turned[:, :, 0], turned[:, :, 2]
    aim = _between(t, hand, center + config.ARM_AIM_TO_S) - _between(t, hand, center + config.ARM_AIM_FROM_S)
    aim -= (aim @ up) * up
    level = np.linalg.norm(aim)
    if level < config.ARM_MIN_AIM:
        return None
    ahead = aim / level
    frame = np.stack([np.cross(ahead, up), ahead, up], axis=1)
    at = center + config.WEB_ARM_FROM_S + np.arange(COUNT) * config.WEB_ARM_STEP_S
    hand, back = _between(t, hand, at) @ frame, _between(t, back, at) @ frame
    hand /= np.linalg.norm(hand, axis=1, keepdims=True)
    back -= (back * hand).sum(axis=1, keepdims=True) * hand
    return hand, back / np.linalg.norm(back, axis=1, keepdims=True)


def angles(hand: np.ndarray, back: np.ndarray) -> np.ndarray:
    """COUNT x 3 degrees. Azimuth: 0 ahead, + to the left. Elevation: + up.
    Roll: 0 with the back of the hand turned up as far as the forearm lets it, + clockwise seen from the elbow."""
    x, y, z = hand.T
    azimuth, elevation = np.arctan2(-x, y), np.arctan2(z, np.hypot(x, y))
    rest = np.stack([np.sin(azimuth) * np.sin(elevation), -np.cos(azimuth) * np.sin(elevation), np.cos(elevation)], axis=1)
    roll = np.arctan2((back * np.cross(hand, rest)).sum(axis=1), (back * rest).sum(axis=1))
    return np.degrees(np.stack([azimuth, elevation, roll], axis=1))


def pack(degrees: np.ndarray) -> str:
    """Three signed bytes a point, 1/256 of a turn each, so ±180° is one value; base64."""
    steps = np.asarray(degrees).ravel() / UNIT
    whole = (np.copysign(np.floor(np.abs(steps) + 0.5), steps)).astype(int)
    return base64.b64encode(((whole + 128) % 256 - 128).astype(np.int8).tobytes()).decode()


def unpack(text: str) -> np.ndarray:
    return np.frombuffer(base64.b64decode(text), dtype=np.int8).reshape(-1, 3) * UNIT


def make(t: np.ndarray, force: np.ndarray, gyro: np.ndarray, center: float, side: int) -> str | None:
    found = path(t, force, gyro, center, side)
    return None if found is None else pack(angles(*found))
