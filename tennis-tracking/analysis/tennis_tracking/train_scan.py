"""The model for a watch on the wrist without the racket: trained to be asked every 0.1 s (`scan.py`)."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from sklearn.model_selection import GroupKFold

from . import config, evaluate, model, scan, silent_impact, train
from .recordings import OTHER, Recording

EPOCHS = 8
BATCH = 128
FOLDS = 5
NEAR = 0.1  # s: a stroke is also taught this far off centre, since the scan rarely lands on it
FAR = 0.5  # s: nothing closer to a stroke than this is taught as "none"
CLIP_CENTRE = 120  # frame of the swing in a cut clip, give or take NEAR
CLASSES = config.MODEL_CLASSES
NONE = scan.NONE


def _clip_windows(array: np.ndarray, rng) -> list[tuple[np.ndarray, int, str]]:
    grid = np.round((np.arange(config.WINDOW_SAMPLES) / config.WINDOW_RATE - config.WINDOW_BEFORE) * silent_impact.RATE).astype(int)
    out, near = [], round(NEAR * silent_impact.RATE)
    for row in array:
        x = np.asarray(row[1:], np.float64) * silent_impact.UNITS
        at = CLIP_CENTRE + rng.integers(-near, near + 1) + grid
        out.append((x[at.clip(0, len(x) - 1)].T.astype(np.float32), CLASSES.index(silent_impact.CLIP_KINDS[int(row[0, 0])]), silent_impact._name(row[0, 1])))
    return out


def _session_windows(r: Recording, rng) -> list[tuple[np.ndarray, int, str]]:
    out = []
    for at, kind in zip(r.label_times, r.label_kinds):
        if kind == OTHER:
            continue
        for shift in (-NEAR, 0.0, NEAR):
            if (w := r.window(at + shift)) is not None:
                out.append((w.astype(np.float32), CLASSES.index(kind), r.person))
    times = scan.scan_times(r.t)
    if len(r.label_times):
        times = times[np.abs(times[:, None] - np.array(r.label_times)).min(axis=1) > FAR]
    windows = [w.astype(np.float32) for c in times if (w := r.window(c)) is not None]
    # Lively moments are drawn more often: standing still is easy.
    lively = np.array([np.linalg.norm(w[3:], axis=0).max() for w in windows]) + 0.3
    count = min(len(windows), 30 * len(r.label_times) + 600)
    return out + [(windows[i], NONE, r.person) for i in rng.choice(len(windows), count, replace=False, p=lively / lively.sum())]


def _score(r: Recording, net) -> dict:
    found = scan.scan(r.t, r.force, r.gyro, lambda w: model.predict(net, w))
    return evaluate.score(r, np.array([t for t, _, _ in found]), [k for _, k, _ in found])


def run(clips: np.ndarray, sessions: np.ndarray, out, epochs: int = EPOCHS, seed: int = 0, folds: int = FOLDS) -> dict:
    """The other-arm arrays of Silent Impact. Every session is scored by a model that never saw its player."""
    rng = np.random.default_rng(seed)
    items = _clip_windows(clips, rng)
    for r in silent_impact.sessions(sessions, guess=True):
        items += _session_windows(r, rng)
    x, y, person = np.stack([w for w, _, _ in items]), np.array([k for _, k, _ in items]), np.array([p for _, _, p in items])
    fit = lambda use: train.train_cnn(x[use], y[use], len(CLASSES), epochs, seed, BATCH, balanced=False)  # noqa: E731
    recordings = silent_impact.sessions(sessions)
    parts, clip_hits = [], np.zeros(len(clips), bool)
    metrics = {"synthetic": False, "credits": [silent_impact.CREDIT], "windows": len(y), "epochs": epochs, "seed": seed}
    for learn, test in GroupKFold(folds).split(x, groups=person):
        net, held = fit(learn), set(person[test])
        parts += [_score(r, net) | {"person": r.person} for r in recordings if r.person in held]
        cut = test[test < len(clips)]
        clip_hits[cut] = model.predict(net, x[cut])[:, :NONE].argmax(1) == y[cut]
        print(f"{len(parts)} of {len(recordings)} sessions scored", flush=True)
    metrics["evaluation"] = {"split": f"{folds} folds grouped by person", "end_to_end": evaluate.total(parts), "sessions": parts,
                             "cut_strokes_right": float(clip_hits.mean()),
                             "cut_strokes_right_by_person": {p: float(clip_hits[person[: len(clips)] == p].mean()) for p in sorted(set(person[: len(clips)]))}}
    net = fit(np.arange(len(y)))
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    metrics["parameters"] = model.parameter_count(net)
    metrics["model_version"] = model.save(out / "model.pt", net, CLASSES, person, [r.id for r in recordings], False, [silent_impact.CREDIT])
    (out / "metrics.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return metrics
