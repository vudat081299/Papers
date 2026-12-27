"""Clap detection and the clock map t_video = a * t_watch + b."""

from __future__ import annotations

import numpy as np

from . import config
from .detect import find_peaks

Cluster = list[float]


def rhythm_clusters(times) -> list[Cluster]:
    """Consecutive triples with a short then a long interval; a peak belongs to one cluster only."""
    times = [float(x) for x in times]
    found, i = [], 0
    while i + 2 < len(times):
        short, long = times[i + 1] - times[i], times[i + 2] - times[i + 1]
        if config.CLAP_SHORT[0] <= short <= config.CLAP_SHORT[1] and config.CLAP_LONG[0] <= long <= config.CLAP_LONG[1]:
            found.append(times[i : i + 3])
            i += 3
        else:
            i += 1
    return found


def watch_claps(t, acc) -> list[Cluster]:
    t = np.asarray(t, dtype=np.float64)
    norm = np.linalg.norm(np.asarray(acc, dtype=np.float64), axis=1)
    return rhythm_clusters(t[find_peaks(t, norm, config.CLAP_WATCH_G, config.CLAP_MIN_DISTANCE)])


def audio_energy(samples, sample_rate: float, start_time: float) -> tuple[np.ndarray, np.ndarray]:
    """Mean square of each whole 5 ms frame, timed at the middle of the frame."""
    size = max(1, int(round(sample_rate * config.CLAP_AUDIO_FRAME)))
    count = len(samples) // size
    x = np.asarray(samples[: count * size], dtype=np.float64).reshape(count, size)
    return start_time + (np.arange(count) + 0.5) * size / sample_rate, np.mean(x * x, axis=1)


def audio_onsets(samples, sample_rate: float, start_time: float) -> np.ndarray:
    t, energy = audio_energy(samples, sample_rate, start_time)
    if not len(t):
        return np.empty(0)
    # Digital silence has a zero median; the tiny floor keeps silent frames out.
    height = max(config.CLAP_AUDIO_RATIO * float(np.median(energy)), 1e-12)
    return t[find_peaks(t, energy, height, config.CLAP_MIN_DISTANCE)]


def audio_claps(samples, sample_rate: float, start_time: float) -> list[Cluster]:
    return rhythm_clusters(audio_onsets(samples, sample_rate, start_time))


def _agree(p: tuple, q: tuple) -> bool:
    """Two pairs fit one clock when their offsets differ by no more than clap jitter plus allowed drift."""
    return abs(p[0] - q[0]) <= config.CLAP_OFFSET_TOLERANCE + config.SYNC_MAX_DRIFT * abs(p[1][0] - q[1][0])


def _group(anchor: tuple, pairs: list[tuple]) -> list[tuple]:
    """Pairs that agree with the anchor, closest offset first, each cluster used once."""
    chosen: list[tuple] = []
    for p in sorted(pairs, key=lambda p: (abs(p[0] - anchor[0]), p[1][0])):
        if _agree(anchor, p) and not any(p[1] is q[1] or p[2] is q[2] for q in chosen):
            chosen.append(p)
    return chosen


def pair_clusters(watch: list[Cluster], video: list[Cluster]) -> list[tuple[Cluster, Cluster]] | None:
    """The largest set of pairs with one rhythm and one clock, in time order.

    None when two clocks that disagree explain equally many pairs: a guess could be minutes off.
    """
    pairs = [(float(np.median(np.subtract(v, w))), w, v) for w in watch for v in video
             if np.abs(np.diff(w) - np.diff(v)).max() <= config.CLAP_GAP_TOLERANCE]
    if not pairs:
        return []
    groups = [(anchor, _group(anchor, pairs)) for anchor in pairs]
    most = max(len(g) for _, g in groups)
    best = [(a, g) for a, g in groups if len(g) == most]
    if not all(_agree(a, b) for a, _ in best for b, _ in best):
        return None
    _, group = min(best, key=lambda x: sum(abs(p[0] - x[0][0]) for p in x[1]))
    return sorted(((w, v) for _, w, v in group), key=lambda p: p[0][0])


def _line(x: np.ndarray, y: np.ndarray) -> tuple[float, float]:
    mx, my = x.mean(), y.mean()
    a = float(((x - mx) * (y - my)).sum() / ((x - mx) ** 2).sum())
    return a, float(my - a * mx)


def fit(watch: list[Cluster], video: list[Cluster]) -> dict:
    """The record of sync.json. A slope is fitted only when the claps span 10 minutes or more:
    over less, a few ms of clap jitter would be mistaken for drift."""
    pairs = pair_clusters(watch, video) or []
    n = len(pairs)
    held = n // 2 if n >= 3 else None
    anchors = [
        {"t_watch": float(p), "t_video": float(q), "use": "check" if i == held else "fit"}
        for i, pair in enumerate(pairs)
        for p, q in zip(*pair)
    ]
    result = {"a": 1.0, "b": 0.0, "status": "failed", "holdout_error_s": None, "anchors": anchors, "stroke_offset_s": None}
    if n == 0:
        return result
    x = np.array([p["t_watch"] for p in anchors if p["use"] == "fit"])
    y = np.array([p["t_video"] for p in anchors if p["use"] == "fit"])
    a, b = 1.0, float(np.median(y - x))
    if pairs[-1][0][0] - pairs[0][0][0] >= config.SYNC_MIN_SPAN:
        a, b = _line(x, y)
    result |= {"a": a, "b": b, "status": "unverified"}
    if held is not None:
        error = max(abs(a * p + b - q) for p, q in zip(*pairs[held]))
        result |= {"holdout_error_s": float(error), "status": "ok" if error <= config.SYNC_MAX_HOLDOUT else "failed"}
    if abs(a - 1) > config.SYNC_MAX_DRIFT:
        result["status"] = "failed"
    return result


def _nearest_differences(watch: np.ndarray, video: np.ndarray, shift: float) -> np.ndarray:
    """video - watch for each watch stroke whose nearest video stroke is within tolerance."""
    moved = watch + shift
    right = np.clip(np.searchsorted(video, moved), 1, len(video) - 1)
    near = np.where(moved - video[right - 1] <= video[right] - moved, right - 1, right)
    error = video[near] - moved
    return (video[near] - watch)[np.abs(error) < config.ALIGN_TOLERANCE]


def align_strokes(watch, video, max_shift: float) -> dict | None:
    """Offset to add to watch times. Equal counts are settled by the smallest total error."""
    watch, video = np.sort(np.asarray(watch, float)), np.sort(np.asarray(video, float))
    if min(len(watch), len(video)) < config.ALIGN_MIN_STROKES:
        return None
    steps = int(np.floor(max_shift / config.ALIGN_STEP + 1e-9))
    best, best_key = None, None
    for k in range(-steps, steps + 1):
        shift = k * config.ALIGN_STEP
        diffs = _nearest_differences(watch, video, shift)
        key = (len(diffs), -round(float(np.abs(diffs - shift).sum()), 9))
        if best_key is None or key > best_key:
            best, best_key = diffs, key
    if len(best) < config.ALIGN_MIN_STROKES:
        return None
    return {"offset": float(np.median(best)), "matches": int(len(best))}
