"""Clap detection and the clock map t_video = a * t_watch + b."""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, lfilter

from . import config
from .detect import find_peaks

Cluster = list[float]
NO_MATCH = {"a": 1.0, "b": 0.0, "status": "failed", "holdout_error_s": None, "anchors": [], "stroke_offset_s": None}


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


def high_pass(samples, sample_rate: float) -> np.ndarray:
    """Second-order Butterworth. A constant level before the first sample leaves no click at the start."""
    x = np.asarray(samples, dtype=np.float64)
    if not len(x) or sample_rate <= 2 * config.CLAP_HIGHPASS_HZ:
        return x
    return lfilter(*butter(2, config.CLAP_HIGHPASS_HZ, "highpass", fs=sample_rate), x - x[0])


def audio_energy(samples, sample_rate: float, start_time: float) -> tuple[np.ndarray, np.ndarray]:
    """Mean square of each whole 5 ms frame, timed at the middle of the frame."""
    size = max(1, int(round(sample_rate * config.CLAP_AUDIO_FRAME)))
    count = len(samples) // size
    x = np.asarray(samples[: count * size], dtype=np.float64).reshape(count, size)
    return start_time + (np.arange(count) + 0.5) * size / sample_rate, np.mean(x * x, axis=1)


def audio_onsets(samples, sample_rate: float, start_time: float) -> np.ndarray:
    t, energy = audio_energy(high_pass(samples, sample_rate), sample_rate, start_time)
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


def pair_clusters(watch: list[Cluster], video: list[Cluster], allowed=lambda offset: True) -> list[tuple[Cluster, Cluster]] | None:
    """The largest set of pairs with one rhythm and one clock, in time order.

    None when two clocks that disagree explain equally many pairs: a guess could be minutes off.
    `allowed(offset)` leaves out pairs that something else rules out.
    """
    pairs = [(float(np.median(np.subtract(v, w))), w, v) for w in watch for v in video
             if np.abs(np.diff(w) - np.diff(v)).max() <= config.CLAP_GAP_TOLERANCE]
    pairs = [p for p in pairs if allowed(p[0])]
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


def fit(watch: list[Cluster], video: list[Cluster], allowed=lambda offset: True) -> dict:
    """The record of sync.json from claps alone. A slope is fitted only when the claps span 10 minutes or more:
    over less, a few ms of clap jitter would be mistaken for drift."""
    pairs = pair_clusters(watch, video, allowed) or []
    n = len(pairs)
    held = n // 2 if n >= 3 else None
    anchors = [
        {"t_watch": float(p), "t_video": float(q), "use": "check" if i == held else "fit"}
        for i, pair in enumerate(pairs)
        for p, q in zip(*pair)
    ]
    result = NO_MATCH | {"anchors": anchors}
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
    """Offset to add to watch times. Equal counts are settled by the smallest total error.
    `runner_up`: the most strokes any other offset explains."""
    watch, video = np.sort(np.asarray(watch, float)), np.sort(np.asarray(video, float))
    if min(len(watch), len(video)) < config.ALIGN_MIN_STROKES:
        return None
    steps = int(np.floor(max_shift / config.ALIGN_STEP + 1e-9))
    shifts = np.arange(-steps, steps + 1) * config.ALIGN_STEP
    counts, best, best_key = np.zeros(len(shifts), int), None, None
    for i, shift in enumerate(shifts):
        diffs = _nearest_differences(watch, video, shift)
        counts[i] = len(diffs)
        key = (len(diffs), -round(float(np.abs(diffs - shift).sum()), 9))
        if best_key is None or key > best_key:
            best, best_key, at = diffs, key, i
    if len(best) < config.ALIGN_MIN_STROKES:
        return None
    near = round(config.ALIGN_RIVAL_SECONDS / config.ALIGN_STEP)
    runner_up = int(np.r_[0, counts[: max(0, at - near)], counts[at + near + 1 :]].max())
    return {"offset": float(np.median(best)), "matches": int(len(best)), "runner_up": runner_up}


def is_clear(matches: int, runner_up: int) -> bool:
    """Rallies have a rhythm, so many offsets match many strokes by chance; the true one stands out."""
    return matches - runner_up >= config.ALIGN_CLEAR * np.sqrt(runner_up)


def resolve(watch_claps, video_claps, watch_strokes, video_hits, expected: float, knows_real_time: bool) -> dict:
    """The record of sync.json from everything heard and felt. `expected`: the offset the two clocks should have, from the
    real time both devices know, or else from the start of the two recordings. With enough strokes, claps count only when
    they fit the strokes."""
    window = config.SYNC_WALL_WINDOW if knows_real_time else config.SYNC_START_WINDOW
    nearby = fit(watch_claps, video_claps, lambda offset: abs(offset - expected) <= window)
    strokes = np.asarray(watch_strokes, float)
    found = align_strokes(strokes + expected, video_hits, window)
    if found is None:
        return nearby

    def align(claps, max_shift):
        return align_strokes(claps["a"] * strokes + claps["b"], video_hits, max_shift) or {}

    def checked(claps):
        return claps | {"stroke_offset_s": align(claps, 1.0).get("offset")}

    offset = expected + found["offset"]
    agreeing = fit(watch_claps, video_claps, lambda o: abs(o - offset) <= config.CLAP_OFFSET_TOLERANCE)
    if is_clear(found["matches"], found["runner_up"]):
        return checked(agreeing) if agreeing["status"] != "failed" else NO_MATCH | {"b": offset, "status": "unverified"}

    # The strokes alone do not say. With many claps around, one pair that suits them is an ordinary coincidence.
    for claps in (agreeing, nearby):
        if claps["status"] != "failed" and (knows_real_time or len(claps["anchors"]) >= 6):
            if not is_clear(found["matches"], align(claps, 0.0).get("matches", 0)):
                return checked(claps)
    # Three pairs at the right time of day hold without strokes, for example when the microphone hears no hits.
    return nearby if knows_real_time and nearby["status"] == "ok" else NO_MATCH
