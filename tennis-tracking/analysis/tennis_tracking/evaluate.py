"""Scores: per class and per person on windows, and end to end on continuous recordings."""

from __future__ import annotations

import numpy as np
from sklearn.metrics import confusion_matrix, f1_score

from . import config, window
from .recordings import OTHER, Recording, label_peaks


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


def end_to_end(r: Recording, predict, classes) -> dict:
    """Detect, classify, then match to labels within 0.5 s. `unknown` counts as not named.
    Strokes labelled OTHER have no right answer: they are counted on their own."""
    times = r.peaks()
    windows = [r.window(c) for c in times]
    ready = [i for i, w in enumerate(windows) if w is not None]
    kinds = ["unknown"] * len(times)
    if ready:
        for i, p in zip(ready, predict(np.stack([windows[i] for i in ready]))):
            kinds[i] = window.classify(p, classes)[0]
    return score(r, times, kinds) | {"peaks": len(times)}


def score(r: Recording, times: np.ndarray, kinds: list[str]) -> dict:
    truth = [(t, k) for t, k in zip(r.label_times, r.label_kinds) if k in config.STROKE_KINDS or k == OTHER]
    kept = [i for i, k in enumerate(kinds) if k != "none"]
    matched = label_peaks(times[kept], [t for t, _ in truth], [k for _, k in truth])
    pairs = [(kinds[i], m) for i, m in zip(kept, matched)]
    named = [(k, m) for k, m in pairs if m != OTHER]
    return {
        "labels": sum(k != OTHER for _, k in truth), "reported": len(named), "matched": sum(m is not None for _, m in named),
        "named_right": sum(m is not None and m == k for k, m in named),
        "named_wrong": sum(m is not None and k not in ("unknown", m) for k, m in named),
        "unknown": sum(k == "unknown" for k, _ in named),
        "other_labels": sum(k == OTHER for _, k in truth), "other_reported": len(pairs) - len(named),
        "seconds": float(r.t[-1] - r.t[0]),
        "kinds": {kind: {"labels": sum(k == kind for _, k in truth), "named": sum(k == kind for k, _ in named),
                         "right": sum(k == m == kind for k, m in named), "named_other": sum(k == kind and m == OTHER for k, m in pairs)}
                  for kind in config.STROKE_KINDS},
    }


def _ratio(a, b):
    return a / b if b else None


def _kind_scores(parts: list[dict], kind: str) -> dict:
    """`precision_worst` counts every unclear stroke that got this name as a mistake."""
    n = {k: sum(p["kinds"][kind][k] for p in parts) for k in ("labels", "named", "right", "named_other")}
    return n | {"recall": _ratio(n["right"], n["labels"]), "precision": _ratio(n["right"], n["named"]),
                "precision_worst": _ratio(n["right"], n["named"] + n["named_other"]), "f1": _ratio(2 * n["right"], n["labels"] + n["named"])}


def total(parts: list[dict]) -> dict:
    """Add counts over sessions, then rates; a rate without a denominator is None."""
    names = ("labels", "reported", "matched", "named_right", "named_wrong", "unknown", "other_labels", "other_reported", "peaks", "seconds")
    out = {k: sum(p.get(k, 0) for p in parts) for k in names}
    kinds = {k: _kind_scores(parts, k) for k in config.STROKE_KINDS}
    scored = [v["f1"] for v in kinds.values() if v["labels"]]
    return out | {
        "detection_recall": _ratio(out["matched"], out["labels"]), "detection_precision": _ratio(out["matched"], out["reported"]),
        "end_to_end_f1": _ratio(2 * out["named_right"], out["labels"] + out["reported"]),
        "mean_kind_f1": float(np.mean(scored)) if scored else None, "kinds": kinds, "sessions": len(parts),
    }
