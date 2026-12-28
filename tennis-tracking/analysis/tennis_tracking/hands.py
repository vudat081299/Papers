"""Do the strokes fit the hands the player declared? Only a reason to ask, never to change anything.

A stroke of a left-hander looks like another stroke of a right-hander, but not quite: the model is surer
of the right version. And it is seldom sure of anything on the wrist without the racket."""

from __future__ import annotations

import numpy as np

from . import config, detect, window

NONE = config.MODEL_CLASSES.index("none")
FINE, TOO_FEW = "fine", "too_few"
RACKET_HAND_SWAPPED, NOT_ON_RACKET_HAND, ON_RACKET_HAND = "racket_hand_swapped", "not_on_racket_hand", "on_racket_hand"


def verdict(declared, mirrored, worn: bool) -> str:
    """One row of probabilities of the racket-hand model per peak: windows as declared, and the same ones
    mirrored. `worn`: the watch was declared to be on the racket hand."""
    count = len(declared)
    if count == 0:
        return TOO_FEW
    ours, theirs = (np.delete(np.asarray(p, dtype=np.float64), NONE, axis=1).max(axis=1) for p in (declared, mirrored))
    surer = np.maximum(ours, theirs)
    clear = float(np.mean(surer >= config.HAND_SURE))
    if not worn:
        if count < config.HAND_MIN_PEAKS:
            return TOO_FEW
        return ON_RACKET_HAND if clear >= config.HAND_RACKET_ARM_FROM else FINE
    if count >= config.HAND_MIN_PEAKS and clear <= config.HAND_OTHER_ARM_UPTO:
        return NOT_ON_RACKET_HAND
    strokes = surer >= config.MIN_CONFIDENCE
    if strokes.sum() < config.HAND_MIN_STROKES:
        return TOO_FEW
    return RACKET_HAND_SWAPPED if np.mean(theirs[strokes] > ours[strokes]) > config.HAND_SWAPPED_SHARE else FINE


def check(motion, info: dict, predict) -> str:
    """`predict`: the model for the racket hand, whichever wrist was declared."""
    t = motion["t"]
    force, gyro = window.channels(motion, info["racket_hand"])
    found = (window.make_window(t, force, gyro, c) for c in t[detect.stroke_peaks(t, detect.gyro_dps(motion["gyro"]))])
    windows = [w for w in found if w is not None]
    worn = info["watch_wrist"] == info["racket_hand"]
    if not windows:
        return verdict([], [], worn)
    x = np.stack(windows)
    return verdict(predict(x), predict(window.mirrored(x)), worn)
