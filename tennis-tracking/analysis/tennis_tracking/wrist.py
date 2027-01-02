"""The way the wrist goes around a stroke, from the acceleration of the Watch (SPEC section 4, "Đường cổ tay").

Metres, seen by somebody who moves along with the player: a steady run cannot be felt. Zero is where the jerk of the
impact begins, y the way the wrist goes just before it, z up, x to the right. Nothing here says where the net is."""

from __future__ import annotations

import base64
from dataclasses import dataclass

import numpy as np

from . import config
from .numbers import rounded

GRAVITY = 9.80665
COUNT = round((config.WEB_WRIST_TO_S - config.WEB_WRIST_FROM_S) / config.WEB_WRIST_STEP_S) + 1
CENTER = round(-config.WEB_WRIST_FROM_S / config.WEB_WRIST_STEP_S)
AIM = round(config.WRIST_AIM_S / config.WEB_WRIST_STEP_S)
GRID = config.WEB_WRIST_FROM_S + np.arange(COUNT) * config.WEB_WRIST_STEP_S


@dataclass
class Path:
    points: np.ndarray  # COUNT x 3, metres
    pull: np.ndarray  # COUNT, how hard the wrist is accelerated, g
    hold: tuple[float, float] | None = None  # height and roll of the forearm just before `center`, degrees
    watch: np.ndarray | None = None  # where the face and the top edge of the Watch point at that moment: two unit vectors, in the frame of `points`


def hand_side(force: np.ndarray) -> int:
    """+1 when the x axis of the Watch points to the hand, −1 to the elbow, 0 when it cannot be told.

    Over a session the hand hangs below the elbow, whichever way round the Watch is worn."""
    along = float(np.mean(force[:, 0])) if len(force) else 0.0
    return 0 if abs(along) < config.WRIST_MIN_HANG_G else -int(np.sign(along))


def snap(t: np.ndarray, force: np.ndarray, center: float) -> float | None:
    """When the force jumps within one sample: nearly always the ball, but a frame or the ground feels the same.
    None when nothing jumps, as when the ball was missed."""
    first, last = np.searchsorted(t, center - config.SNAP_BEFORE_S), np.searchsorted(t, center + config.SNAP_AFTER_S, side="right")
    first, last = max(first, 1), min(last, len(t) - 1)
    if last <= first:
        return None
    t, force = np.asarray(t[first - 1 : last + 1], np.float64), np.asarray(force[first - 1 : last + 1], np.float64)
    size = np.linalg.norm(force[1:-1] - (force[:-2] + force[2:]) / 2, axis=1)
    size[np.maximum(t[1:-1] - t[:-2], t[2:] - t[1:-1]) > config.GAP_SECONDS] = 0
    top = int(np.argmax(size))
    if size[top] < config.SNAP_MIN_G:
        return None
    # The racket rings after the hit, and the ringing can be the larger part.
    began = (size >= config.SNAP_ONSET * size[top]) & (t[1:-1] >= t[1 + top] - config.SNAP_ONSET_S)
    return float(t[1 + int(np.argmax(began))])


def turns(v: np.ndarray) -> np.ndarray:
    """Rotation matrices of rotation vectors, n x 3."""
    angle = np.linalg.norm(v, axis=1)
    x, y, z = (v / np.maximum(angle, 1e-12)[:, None]).T
    zero = np.zeros(len(v))
    k = np.stack([zero, -z, y, z, zero, -x, -y, x, zero], axis=1).reshape(-1, 3, 3)
    return np.eye(3) + np.sin(angle)[:, None, None] * k + (1 - np.cos(angle))[:, None, None] * k @ k


def _summed(t: np.ndarray, values: np.ndarray) -> np.ndarray:
    """The integral up to every sample, by trapezoids."""
    return np.concatenate([np.zeros((1, 3)), np.cumsum((values[1:] + values[:-1]) / 2 * np.diff(t)[:, None], axis=0)])


def _axis(t: np.ndarray, turned: np.ndarray, axis: int) -> np.ndarray:
    """Where this axis of the Watch points just before the hit: 0 along the screen, 1 to its top edge, 2 out of the face."""
    found = np.array([np.interp(-config.WRIST_HOLD_S, t, turned[:, i, axis]) for i in range(3)])
    return found / np.linalg.norm(found)


def _hold(t: np.ndarray, turned: np.ndarray, up: np.ndarray, side: int) -> tuple[float, float]:
    """Height: the forearm above the level. Roll: how far the back of the hand is turned about it from as far up as it goes,
    + clockwise seen from the elbow."""
    hand, back = side * _axis(t, turned, 0), _axis(t, turned, 2)
    return float(np.degrees(np.arcsin(np.clip(hand @ up, -1, 1)))), float(np.degrees(np.arctan2(back @ np.cross(hand, up), back @ up - (back @ hand) * (hand @ up))))


def path(t: np.ndarray, force: np.ndarray, gyro: np.ndarray, center: float, side: int = 0) -> Path | None:
    """None without every sample of the window, or when the wrist hardly goes any level way into `center`."""
    first, last = np.searchsorted(t, center - config.WRIST_WINDOW_S, side="right") - 1, np.searchsorted(t, center + config.WRIST_WINDOW_S)
    if first < 0 or last >= len(t):
        return None
    t = np.asarray(t[first : last + 1], np.float64) - center
    step = np.diff(t)
    if np.any(step > config.GAP_SECONDS):
        return None
    force, gyro = np.asarray(force[first : last + 1], np.float64), np.asarray(gyro[first : last + 1], np.float64)
    turned = np.empty((len(t), 3, 3))
    turned[0] = np.eye(3)
    for i, r in enumerate(turns((gyro[1:] + gyro[:-1]) / 2 * step[:, None])):
        turned[i + 1] = turned[i] @ r
    # Over the window the hand ends about as fast as it began, so the mean force is gravity ...
    felt = np.einsum("nij,nj->ni", turned, force)
    up = felt.mean(axis=0)
    size = np.linalg.norm(up)
    if size < config.WRIST_MIN_UP_G:
        return None
    pull, up = felt - up, up / size
    # ... and it stays with the player, so its mean speed is the speed of the player: none, for this path.
    speed = _summed(t, pull * GRAVITY)
    speed -= _summed(t, speed)[-1] / (t[-1] - t[0])
    way = _summed(t, speed)
    points = np.stack([np.interp(GRID, t, way[:, i]) for i in range(3)], axis=1)
    points -= points[CENTER]
    aim = -points[CENTER - AIM]
    aim -= (aim @ up) * up
    level = np.linalg.norm(aim)
    if level < config.WRIST_MIN_AIM_M:
        return None
    ahead = aim / level
    hard = np.linalg.norm(pull, axis=1)
    near = np.abs(t[:, None] - GRID) <= config.WEB_WRIST_REACH_S  # a jerk lasts one sample and must not fall between two points
    frame = np.stack([np.cross(ahead, up), ahead, up], axis=1)
    return Path(points @ frame, np.maximum(np.interp(GRID, t, hard), np.where(near, hard[:, None], 0).max(axis=0)),
                _hold(t, turned, up, side) if side else None, np.array([_axis(t, turned, 2), _axis(t, turned, 1)]) @ frame)


def _whole(values: np.ndarray) -> np.ndarray:
    return (np.copysign(np.floor(np.abs(values) + 0.5), values)).astype(int)


def pack(found: Path) -> str:
    """Four bytes a point: the step from the point before it, three signed bytes, then the pull, one unsigned; base64."""
    steps = np.diff(_whole(found.points / config.WEB_WRIST_UNIT_M), axis=0, prepend=_whole(found.points[:1] / config.WEB_WRIST_UNIT_M))
    out = np.empty((len(steps), 4), np.uint8)
    out[:, :3] = np.clip(steps, -127, 127).astype(np.int8).view(np.uint8)
    out[:, 3] = np.clip(_whole(found.pull / config.WEB_WRIST_UNIT_G), 0, 255)
    return base64.b64encode(out.tobytes()).decode()


def unpack(text: str) -> Path:
    raw = np.frombuffer(base64.b64decode(text), np.uint8).reshape(-1, 4)
    points = np.cumsum(raw[:, :3].copy().view(np.int8).astype(int), axis=0) * config.WEB_WRIST_UNIT_M
    return Path(points - points[CENTER], raw[:, 3] * config.WEB_WRIST_UNIT_G)


NOTHING = {"snap_s": None, "wrist": None, "height_deg": None, "roll_deg": None, "face": None, "top": None}


def make(t: np.ndarray, force: np.ndarray, gyro: np.ndarray, center: float, side: int, hand: str = "right") -> dict:
    """The keys of one stroke in the export. Without a snap the fastest turn of the wrist stands in for it, and how the arm
    was held is not told. The roll of a left-handed player is mirrored, so that the same way of holding has the same sign."""
    at = snap(t, force, center)
    found = path(t, force, gyro, center if at is None else at, side)
    if found is None:
        return NOTHING
    face, top = (None, None) if at is None else ([rounded(float(v), 2) for v in axis] for axis in found.watch)
    height, roll = found.hold if found.hold and at is not None else (None, None)
    return {"snap_s": None if at is None else rounded(at - center, 3), "wrist": pack(found), "height_deg": rounded(height, 0),
            "roll_deg": rounded(-roll if hand == "left" and roll is not None else roll, 0), "face": face, "top": top}
