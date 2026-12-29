"""Where a made-up player walks and runs. Every move starts and ends at rest and stays within what legs can do."""

from __future__ import annotations

import numpy as np

from . import config

RUN_MPS, RUN_MPS2 = 5.5, 7.0  # the fastest moment of a run, the hardest push
WALK_MPS = 1.0  # mean of a walk
STEP = 0.1


class Feet:
    """Moves one after the other. Each follows the smoothest curve between its ends (minimum jerk), a little bowed."""

    def __init__(self, place):
        self.moves = [(-1.0, 0.0, np.array(place, float), np.zeros(2), np.zeros(2))]

    @property
    def free(self) -> float:
        return self.moves[-1][1]

    @property
    def place(self) -> np.ndarray:
        _, _, start, way, _ = self.moves[-1]
        return start + way

    def go(self, start: float, end: float, target, bow: float = 0.0) -> np.ndarray:
        """Runs towards the target; stops short of it when there is too little time. Returns where it ends."""
        start = max(start, self.free)
        time = end - start
        if time < 0.2:
            return self.place
        way = np.asarray(target, float) - self.place
        far = np.linalg.norm(way)
        most = min(RUN_MPS * time / 1.875, RUN_MPS2 * time**2 / 5.774)  # peaks of the minimum-jerk curve
        way = way * min(1.0, most / max(far, 1e-9))
        self.moves.append((start, end, self.place, way, bow * np.array([-way[1], way[0]])))
        return self.place

    def change_ends(self, at: float) -> None:
        """The same spot, seen from the other end."""
        at = max(at, self.free)
        self.moves.append((at, at + 0.01, turned(self.place), np.zeros(2), np.zeros(2)))

    def walk(self, start: float, target) -> float:
        """Returns when it arrives."""
        start = max(start, self.free)
        end = start + max(0.8, np.linalg.norm(np.asarray(target, float) - self.place) / WALK_MPS)
        self.go(start, end, target, 0.05)
        return end

    def at(self, t) -> np.ndarray:
        t = np.atleast_1d(np.asarray(t, float))
        starts = np.array([m[0] for m in self.moves])
        out = np.empty((len(t), 2))
        which = np.clip(np.searchsorted(starts, t, side="right") - 1, 0, None)
        for i in np.unique(which):
            start, end, origin, way, bow = self.moves[i]
            s = np.clip((t[which == i] - start) / (end - start), 0, 1)[:, None]
            out[which == i] = origin + way * s**3 * (10 - 15 * s + 6 * s**2) + bow * np.sin(np.pi * s) ** 2
        return out


def turned(p) -> np.ndarray:
    return np.array([config.COURT_LENGTH, config.COURT_WIDTH]) - p


def smooth_noise(rng, n: int, width: float, columns: int) -> np.ndarray:
    """Unit variance, correlated over about `width` rows."""
    reach = int(np.ceil(3 * width))
    kernel = np.exp(-0.5 * (np.arange(-reach, reach + 1) / width) ** 2)
    kernel /= np.sqrt((kernel**2).sum())
    raw = rng.normal(size=(n + 2 * reach, columns))
    return np.stack([np.convolve(raw[:, i], kernel, "valid") for i in range(columns)], axis=1)


def seen(rng, feet: Feet, duration: float, far) -> tuple[np.ndarray, np.ndarray]:
    """What the camera makes of it: times and points, with a sway, a few breaks, and none of it exact.
    `far(t)`: is the player at the far end at that time."""
    t = np.arange(1.0, duration - 0.5, STEP)
    p = feet.at(t)
    away = np.array([far(v) for v in t])
    p[away] = turned(p[away])
    kernel = np.exp(-0.5 * (np.arange(-4, 5) * STEP / 0.12) ** 2)  # nobody stops dead
    padded = np.pad(p, ((4, 4), (0, 0)), "edge")
    p = np.stack([np.convolve(padded[:, i], kernel / kernel.sum(), "valid") for i in range(2)], axis=1)
    p += 0.07 * smooth_noise(rng, len(t), 6, 2) + 0.03 * smooth_noise(rng, len(t), 2, 2)
    p[away] += 0.12 * smooth_noise(rng, len(t), 8, 2)[away]
    keep = np.ones(len(t), bool)
    for _ in range(rng.integers(3, 7)):
        start = rng.uniform(20, duration - 10)
        keep &= (t < start) | (t > start + rng.uniform(1.5, 7))
    return t[keep], p[keep]
