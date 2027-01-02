"""Swings of the made-up season: measured ones of one player, mixed again and bent a little; the bends were never measured."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import config, groups, wrist
from .numbers import rounded
from .season_court import smooth_noise

LIKE = 0.85  # how much of what makes a measured stroke differ from its average is kept
MIX = 3  # measured strokes in one made-up stroke: drawing whole ones from a small pool would make clumps, and clumps look like groups


@dataclass
class Way:
    """The measured strokes of one group: a player hits a forehand in more than one way."""

    speed: float
    points: np.ndarray  # strokes x points x 3
    pull: np.ndarray
    curves: np.ndarray  # 1 at the peak
    snaps: np.ndarray
    holds: np.ndarray  # height and roll, the roll against `level`
    watches: np.ndarray  # strokes x 2 x 3: where the face and the top edge of the Watch point
    hand: int = 1  # +1 when the crown side of the Watch is the side of the hand

    @staticmethod
    def of(strokes: list[dict], level: float) -> Way:
        paths = [wrist.unpack(k["wrist"]) for k in strokes]
        height, roll = np.array([[k["height_deg"], k["roll_deg"]] for k in strokes], float).T
        watches = np.array([[k["face"], k["top"]] for k in strokes])
        crown_up = np.cross(watches[:, 1], watches[:, 0])[:, 2]
        return Way(float(np.median([k["swing_dps"] for k in strokes])), np.array([p.points for p in paths]), np.array([p.pull for p in paths]),
                   np.array([np.array(k["curve"]) / k["swing_dps"] for k in strokes]), np.array([k["snap_s"] for k in strokes]),
                   np.stack([height, (roll - level + 180) % 360 - 180], axis=1), watches, 1 if crown_up @ np.sin(np.radians(height)) >= 0 else -1)


def ways(sessions: list[list[dict]]) -> list[Way]:
    """The strokes of one kind, session by session as they were played; the larger way first."""
    kept = [[k for k in s if k["snap_s"] is not None and k["height_deg"] is not None and None not in k["curve"]] for s in sessions]
    strokes = [k for s in kept for k in s]
    shapes = np.array([groups.shape(wrist.unpack(k["wrist"])) for k in strokes])
    found = groups.letters(shapes, groups.learn(shapes, np.cumsum([len(s) for s in kept]).tolist())[1])
    names = sorted({g for g in found if g}, key=lambda g: -found.count(g))
    sorted_out = [[k for k, g in zip(strokes, found) if g == name] for name in names]
    level = np.angle(np.exp(1j * np.radians([k["roll_deg"] for k in sorted_out[0]])).sum(), deg=True) if sorted_out else 0.0
    return [Way.of(own, float(level)) for own in sorted_out]


def swing(rng, way: Way, z: float, dps: float, own_way: np.ndarray, strap_deg: float, drop_m: float) -> dict:
    """The keys of one stroke in the export. `own_way`: how far this session bends every path, metres. `drop_m`: how much lower the way in is."""
    picks = rng.integers(len(way.points), size=MIX)
    i, middle = int(picks[0]), way.points.mean(axis=0)
    share = rng.normal(size=MIX)
    own = np.tensordot(share / np.linalg.norm(share), way.points[picks] - middle, axes=1)
    far = np.minimum(np.abs(wrist.GRID) / 0.2, 1)[:, None]  # nothing moves the origin
    points = middle + LIKE * own + far * (own_way + 0.02 * smooth_noise(rng, wrist.COUNT, 5, 3))
    points[:, 2] -= drop_m * np.exp(-0.5 * ((wrist.GRID + 0.14) / 0.045) ** 2) * far[:, 0]
    curve = way.curves[i] * np.exp(0.06 * smooth_noise(rng, len(way.curves[i]), 2.5, 1)[:, 0])
    curve[len(curve) // 2] = 1
    height, roll = way.holds[i] + rng.normal(0, 3, 2) + (0, strap_deg)
    # A strap that sits turned on the arm turns the Watch about the forearm.
    crown = np.cross(way.watches[i][1], way.watches[i][0])
    face, top = way.watches[i] @ wrist.turns(np.radians(way.hand * strap_deg) * crown[None] / np.linalg.norm(crown))[0].T
    path = wrist.Path((points - points[wrist.CENTER]) * np.exp(0.05 * z), way.pull[i])
    return {"curve": [rounded(float(v), 0) for v in np.minimum(curve, 1) * dps], "snap_s": rounded(float(way.snaps[i]), 3), "wrist": wrist.pack(path),
            "height_deg": rounded(float(height), 0), "roll_deg": rounded((float(roll) + 180) % 360 - 180, 0),
            "face": [rounded(float(v), 2) for v in face], "top": [rounded(float(v), 2) for v in top]}
