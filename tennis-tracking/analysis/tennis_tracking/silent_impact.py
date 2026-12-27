"""The public Silent Impact recordings: 20 players, both the cut strokes and whole sessions.

Racket arm only, Xsens DOT at 120 Hz. The authors' text calls the acceleration linear, but at
rest its length is 9.8 m/s2, so gravity is still in it: it is specific force. They have already
mirrored the three left-handed players."""

from __future__ import annotations

import pickle
from pathlib import Path

import numpy as np

from . import config
from .datasets import Windows, _collect
from .recordings import OTHER, Recording

CREDIT = "Silent Impact (Park et al., UIST 2024, doi 10.1145/3654777.3676403), CC BY 4.0"
RATE = 120.0
UNITS = np.array([1 / 9.80665] * 3 + [np.pi / 180] * 3)
CLIP_KINDS = ("forehand", "backhand", "forehand_volley", "backhand_volley", "overhead", "overhead")
# Codes 1, 3, 4, 6, 7, 8 are certain: their counts are the ones printed in the paper. Codes 2, 5
# and 9 are the strokes it leaves out (slices, drop shots, lobs) and no file says which is which.
SESSION_KINDS = {1: "forehand", 3: "forehand_volley", 4: "backhand", 6: "backhand_volley", 7: "overhead", 8: "overhead"}
# A guess, for training only and never for scoring: the paper names "Forehand Other" and "Backhand
# Other", and codes 2 and 5 turn the body the way forehands and backhands do.
LIKELY_KINDS = {2: "forehand", 5: "backhand"}
FIRST_PEAK = 60  # frames: the swing is never in the first half second of a clip
LABEL_AT = 120  # frames from the start of a label to the swing, give or take 0.15 s
MAX_HOLD = 14  # frames repeated at an end of a clip, as `train.augment` also does

ALLOWED = {(f"numpy.{core}.{module}", name) for core in ("core", "_core") for module, name in (("multiarray", "_reconstruct"), ("numeric", "_frombuffer"))}
ALLOWED |= {("numpy", "ndarray"), ("numpy", "dtype"), ("_codecs", "encode")}


class _ArraysOnly(pickle.Unpickler):
    """A pickle can run code; this one can only build numpy arrays."""

    def find_class(self, module, name):
        if (module, name) not in ALLOWED:
            raise pickle.UnpicklingError(f"refused {module}.{name}: not a plain array")
        return super().find_class(module, name)


def read_array(path) -> np.ndarray:
    path = Path(path)
    if path.suffix == ".npy":
        return np.load(path, mmap_mode="r", allow_pickle=False)
    with open(path, "rb") as f:
        return _ArraysOnly(f).load()


def _name(person) -> str:
    return f"silent-{int(person):02d}"


def clips(array: np.ndarray) -> tuple[Windows, dict]:
    """Rows of 1 + 180 frames x 6; the first frame holds the kind and the player."""
    if array.ndim != 3 or array.shape[1:] != (181, 6):
        raise ValueError(f"clips: expected n x 181 x 6, got {array.shape}")
    items, dropped = [], {"no_swing": 0, "too_short": 0}
    grid = np.round((np.arange(config.WINDOW_SAMPLES) / config.WINDOW_RATE - config.WINDOW_BEFORE) * RATE).astype(int)
    for row in array:
        kind, person, x = CLIP_KINDS[int(row[0, 0])], row[0, 1], np.asarray(row[1:], np.float64)
        speed = np.linalg.norm(x[:, 3:], axis=1)
        peak = FIRST_PEAK + int(np.argmax(speed[FIRST_PEAK:]))
        if speed[peak] < config.STROKE_THRESHOLD_DPS:
            dropped["no_swing"] += 1
            continue
        at = peak + grid
        if -at[0] > MAX_HOLD or at[-1] - (len(x) - 1) > MAX_HOLD:
            dropped["too_short"] += 1
            continue
        items.append(((x[at.clip(0, len(x) - 1)] * UNITS).T.astype(np.float32), kind, _name(person), f"{_name(person)}-clips"))
    return _collect(items, False, (CREDIT,)), dropped


def sessions(array: np.ndarray, guess: bool = False) -> list[Recording]:
    """Rows of 1 + frames x 7; the first frame holds the length and the player, column 7 the label.
    `guess` names codes 2 and 5 as well."""
    kinds = SESSION_KINDS | (LIKELY_KINDS if guess else {})
    if array.ndim != 3 or array.shape[2] != 7:
        raise ValueError(f"sessions: expected n x frames x 7, got {array.shape}")
    out = []
    for i, row in enumerate(array):
        length, person = int(row[0, 0]), row[0, 1]
        x = np.asarray(row[1 : length + 1], np.float64)
        codes = x[:, 6].astype(int)
        starts = np.flatnonzero((codes > 0) & (np.r_[0, codes[:-1]] != codes))
        x = x[:, :6] * UNITS
        out.append(Recording(f"{_name(person)}-session-{i:02d}", _name(person), np.arange(length) / RATE, x[:, :3], x[:, 3:],
                             [(s + LABEL_AT) / RATE for s in starts], [kinds.get(int(codes[s]), OTHER) for s in starts]))
    return out
