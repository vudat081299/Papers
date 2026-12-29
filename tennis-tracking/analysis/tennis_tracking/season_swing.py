"""Swings of the made-up season: the measured average of each kind, and a wobble that was never measured."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import arm, config
from .numbers import rounded
from .season_court import smooth_noise


@dataclass
class Swing:
    """The average swing of one kind, as measured."""

    speed: float
    shape: np.ndarray  # of the wrist speed, 1 at the peak
    frames: np.ndarray  # points x 3 x 2: the hand, the back of the hand

    @staticmethod
    def average(strokes: list[dict]) -> Swing:
        frames = np.mean([directions(arm.unpack(k["arm"])) for k in strokes], axis=0)
        shape = np.mean([np.array(k["curve"]) / k["swing_dps"] for k in strokes], axis=0)
        # Every curve is 1 at its peak, so their mean has a spike there that no curve has.
        near = np.exp(-0.5 * (np.arange(-6, 7) / 2.2) ** 2)
        shape, middle = np.convolve(np.pad(shape, 6, "edge"), near / near.sum(), "valid"), len(shape) // 2
        return Swing(float(np.median([k["swing_dps"] for k in strokes])), np.minimum(shape / shape[middle], 1), upright(frames))


def upright(frames: np.ndarray) -> np.ndarray:
    """Unit length, and the back of the hand square to the forearm."""
    hand = frames[..., 0] / np.linalg.norm(frames[..., 0], axis=1, keepdims=True)
    back = frames[..., 1] - (frames[..., 1] * hand).sum(axis=1, keepdims=True) * hand
    return np.stack([hand, back / np.linalg.norm(back, axis=1, keepdims=True)], axis=2)


def directions(degrees: np.ndarray) -> np.ndarray:
    """The inverse of `arm.angles`."""
    a, e, r = np.radians(degrees).T
    hand = np.stack([-np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)], axis=1)
    rest = np.stack([np.sin(a) * np.sin(e), -np.cos(a) * np.sin(e), np.cos(e)], axis=1)
    return np.stack([hand, np.cos(r)[:, None] * rest + np.sin(r)[:, None] * np.cross(hand, rest)], axis=2)


def wobbled_arm(rng, swing: Swing, own_way: np.ndarray, drop_deg: float) -> str:
    """The average swing, turned by this session's way of swinging and by a smooth wobble of 20 to 30 degrees."""
    wobble = np.radians(own_way + 9 * rng.normal(size=3) + 10 * smooth_noise(rng, arm.COUNT, 5, 3))
    frames = arm._turn(wobble) @ swing.frames
    if drop_deg:
        t = config.WEB_ARM_FROM_S + np.arange(arm.COUNT) * config.WEB_ARM_STEP_S
        level = np.cross(frames[..., 0], [0.0, 0.0, 1.0])
        level /= np.maximum(np.linalg.norm(level, axis=1, keepdims=True), 1e-6)
        size = np.radians(-drop_deg) * np.exp(-0.5 * ((t + 0.12) / 0.085) ** 2)
        frames = arm._turn(level * size[:, None]) @ frames
    return arm.pack(arm.angles(frames[..., 0], frames[..., 1]))


def wobbled_curve(rng, swing: Swing, dps: float) -> list[int]:
    n = len(swing.shape)
    noise = 0.16 * smooth_noise(rng, n, 2.5, 1)[:, 0]
    shape = swing.shape * np.exp(noise - noise[n // 2])
    return [rounded(float(v), 0) for v in np.minimum(shape, 1) * dps]
