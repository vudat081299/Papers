"""Scores: per class and per person on windows, and end to end on continuous recordings."""

from __future__ import annotations

import numpy as np
from sklearn.metrics import confusion_matrix, f1_score

from . import config, detect, shots, window
from .datasets import label_peaks, labelled
from .formats import Session


def window_scores(y, predicted, person, classes, confidence=None) -> dict:
    """Mean F1 is over the classes that occur in y."""
    y, predicted, person = map(np.asarray, (y, predicted, person))
    present = [c for c in classes if (y == c).any()]

    def mean_f1(mask):
        here = [c for c in present if (y[mask] == c).any()]
        return float(f1_score(y[mask], predicted[mask], labels=here, average="macro", zero_division=0))

    per_class = f1_score(y, predicted, labels=present, average=None, zero_division=0)
    out = {
        "n": len(y), "classes": list(classes), "mean_f1": mean_f1(np.ones(len(y), bool)),
        "f1": {c: float(v) for c, v in zip(present, per_class)}, "support": {c: int((y == c).sum()) for c in present},
        "confusion": confusion_matrix(y, predicted, labels=list(classes)).tolist(),
        "per_person": {str(p): {"n": int((person == p).sum()), "mean_f1": mean_f1(person == p)} for p in np.unique(person)},
    }
    if confidence is not None:
        out["unknown_share"] = float(np.mean(np.asarray(confidence) < config.MIN_CONFIDENCE))
    return out


def end_to_end(session: Session, predict, classes) -> dict:
    """Detect, classify, then match to labels within 0.5 s. `unknown` counts as not named."""
    motion = session.motion()
    t = motion["t"]
    times = t[detect.stroke_peaks(t, detect.gyro_dps(motion["gyro"]))]
    windows = [window.make_window(t, motion["acc"], motion["gyro"], c) for c in times]
    ready = [i for i, w in enumerate(windows) if w is not None]
    kinds = ["unknown"] * len(times)
    if ready:
        for i, p in zip(ready, predict(np.stack([windows[i] for i in ready]))):
            kinds[i] = window.classify(p, classes)[0]
    truth = [r for r in shots.latest(session.records("labels")).values() if not r["deleted"] and r["kind"] in config.STROKE_KINDS]
    kept = [i for i, k in enumerate(kinds) if k != "none"]
    matched = label_peaks(times[kept], [r["t_watch"] for r in truth], [r["kind"] for r in truth])
    return {
        "labels": len(truth), "reported": len(kept), "matched": sum(m is not None for m in matched),
        "named_right": sum(m is not None and m == kinds[i] for i, m in zip(kept, matched)),
        "named_wrong": sum(m is not None and kinds[i] not in ("unknown", m) for i, m in zip(kept, matched)),
        "unknown": sum(kinds[i] == "unknown" for i in kept),
    }


def recordings(sessions: list[Session], predict, classes) -> dict | None:
    """End-to-end totals over the labelled sessions; None when there is none."""
    parts = [end_to_end(s, predict, classes) for s in labelled(sessions, "end-to-end scoring")]
    return total(parts) if parts else None


def total(parts: list[dict]) -> dict:
    """Add counts over sessions, then rates; a rate without a denominator is None."""
    out = {k: sum(p[k] for p in parts) for k in ("labels", "reported", "matched", "named_right", "named_wrong", "unknown")}

    def ratio(a, b):
        return a / b if b else None

    return out | {
        "detection_recall": ratio(out["matched"], out["labels"]), "detection_precision": ratio(out["matched"], out["reported"]),
        "end_to_end_f1": ratio(2 * out["named_right"], out["labels"] + out["reported"]), "sessions": len(parts),
    }
