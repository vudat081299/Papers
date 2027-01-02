"""Shared answers for the Swift tests (SPEC section 6). Deterministic: same code, same files.

Keys beyond the spec (`note`, `extra_cases`, `plans`, ...) explain a choice or add a case.
"""

from __future__ import annotations

import base64
import json
import tempfile
import uuid
import zlib
from dataclasses import replace
from pathlib import Path

import numpy as np

from . import config, court, curves, detect, devices, formats, groups, hands, health, heart, losses, plays, questions, scan, stats, sync, track, webexport, window, wrist
from .shots import ShotRow


def _f32(values) -> list[float]:
    """Shortest decimals that read back as the same Float."""
    return [float(str(np.float32(v))) for v in np.asarray(values).ravel()]


def _samples_json(samples: np.ndarray) -> list[dict]:
    return [
        {"t": float(s["t"]), "seq": int(s["seq"]), "flags": int(s["flags"]),
         **{k: _f32(s[k]) for k in ("acc", "gyro", "gravity", "quat")}}
        for s in samples
    ]


def _random_samples(rng, t: np.ndarray) -> np.ndarray:
    s = np.zeros(len(t), dtype=formats.SAMPLE)
    s["t"], s["seq"] = t, np.arange(len(t)) + 100
    phase = (t - t.mean())[:, None]
    bump = np.exp(-((phase / 0.1) ** 2))
    s["acc"] = np.round(rng.normal(0, 0.2, (len(t), 3)) + bump * [2.0, -1.0, 0.5], 4)
    s["gyro"] = np.round(rng.normal(0, 0.5, (len(t), 3)) + bump * [18.0, 9.0, -6.0], 4)
    g = rng.normal(size=(len(t), 3)) * 0.1 + [0, 0, -1]
    s["gravity"] = np.round(g / np.linalg.norm(g, axis=1, keepdims=True), 5)
    s["quat"] = np.round(rng.uniform(-0.5, 0.5, (len(t), 3)), 5)
    return s


def motion(rng) -> dict:
    t = np.round(1234.5 + np.arange(12) * 0.01, 6)
    t[7:] += 0.12
    s = _random_samples(rng, t)
    s["flags"][7] = config.FLAG_GAP
    s["flags"][9] = config.FLAG_SATURATED
    data = formats.encode_motion(s, 3)
    return {"samples": _samples_json(s), "chunk_index": 3, "file_base64": base64.b64encode(data).decode(),
            "crc32": zlib.crc32(data[32:]), "gaps": formats.find_gaps(s)}


def recovery(rng) -> dict:
    """Files that a cut-off recording leaves behind, and what is still of use in them."""
    s = _random_samples(rng, np.round(1234.5 + np.arange(24) * 0.01, 6))
    closed, zeros = formats.encode_motion(s[:12], 0), bytes(64 * 3)
    no_time, back = s[12:].copy(), s[12:].copy()
    no_time["t"][5], back["t"][7] = np.nan, s["t"][15]
    cases = []

    def add(name, kept, *files):
        with tempfile.TemporaryDirectory() as root:
            (Path(root) / "motion").mkdir()
            for i, data in enumerate(files):
                formats.chunk_path(root, i).write_bytes(data)
            m, left = formats.recover_motion(Path(root), "s"), formats.read_motion(Path(root))
        assert left.tobytes() == s[:kept].tobytes(), name
        cases.append({"name": name, "files": [base64.b64encode(data).decode() for data in files],
                      "expected": {k: m[k] for k in ("sample_count", "first_t", "last_t", "gaps")} | {"chunks": [[c["count"], c["crc32"]] for c in m["chunks"]]}})

    def left_open(samples, index=1):
        return formats.encode_motion(samples, index, closed=False)

    add("between two writes", 24, closed, left_open(s[12:]))
    add("in the middle of a sample", 23, closed, left_open(s[12:])[:-10])
    add("zeros after the last sample", 24, closed, left_open(s[12:]) + zeros + bytes(10))
    add("zeros after the last sample of the only chunk", 9, left_open(s[:9], 0) + zeros)
    add("zeros between samples", 18, closed, left_open(s[12:18]) + zeros + left_open(s[18:])[32:])
    add("nothing but zeros in the last chunk", 12, closed, left_open(s[:0]) + zeros)
    add("a time that is no number", 17, closed, left_open(no_time))
    add("a time that goes back", 19, closed, left_open(back))
    return {"cases": cases}


def peaks(rng) -> dict:
    cases = []

    def add(name, t, dps):
        t, dps = np.round(np.asarray(t, float), 6), np.round(np.asarray(dps, float), 3)
        cases.append({"name": name, "t": t.tolist(), "dps": dps.tolist(), "expected": detect.stroke_peaks(t, dps).tolist()})

    step = np.arange(12) * 1.0
    add("empty", [], [])
    add("two samples", [0, 1], [500, 900])
    add("no peak at either end", step[:5], [900, 500, 450, 500, 900])
    add("threshold is inclusive", step[:7], [0, 400, 0, 399.999, 0, 400.001, 0])
    add("flat top of 3 and of 4: middle, rounded down", step, [0, 700, 700, 700, 0, 0, 800, 800, 800, 800, 0, 0])
    add("flat top that touches the end is not a peak", step[:6], [0, 500, 0, 600, 600, 600])
    add("closer than 0.8 s: the higher stays", np.arange(9) * 0.3, [0, 500, 0, 900, 0, 600, 0, 700, 0])
    add("a removed peak does not remove its neighbours", np.arange(7) * 0.35, [0, 600, 0, 700, 0, 800, 0])
    add("equal heights: the later stays", np.arange(5) * 0.3, [0, 600, 0, 600, 0])
    add("distance is in seconds, not samples", [0, 0.1, 0.2, 1.3, 1.4, 1.5], [0, 600, 0, 0, 650, 0])
    t = np.arange(600) / 50 + np.round(rng.uniform(-0.004, 0.004, 600), 5)
    dps = np.abs(rng.normal(60, 40, 600))
    for c, h in ((1.5, 900), (2.0, 700), (4.1, 420), (6.0, 1500), (6.7, 1501), (9.5, 390), (11.0, 1100)):
        dps += h * np.exp(-(((t - c) / 0.07) ** 2))
    add("noisy trace", t, dps)
    return {"cases": cases}


def window_case(rng) -> dict:
    t = np.round(499.7 + np.arange(165) * 0.01 + rng.uniform(-0.002, 0.002, 165), 5)
    s = _random_samples(rng, t)
    center = 500.82
    right, left = (window.make_window(s["t"], *window.channels(s, hand), center) for hand in ("right", "left"))
    return {"samples": _samples_json(s), "center": center, "expected": _f32(right), "expected_left": _f32(left)}


def _pulses(t, times, height, width):
    return sum(h * np.exp(-(((t - c) / width) ** 2)) for c, h in zip(times, height))


def claps(rng) -> dict:
    t = np.round(np.arange(0, 14, 0.02) + 800.0, 4)
    # One cluster, three evenly spaced hits that are not a cluster, then a second cluster.
    hits = [801.2, 801.72, 802.9, 805.0, 805.5, 806.0, 808.5, 809.1, 810.42]
    x = _pulses(t, hits, [4.2, 3.9, 4.6, 5, 5, 5, 3.1, 3.4, 3.0], 0.025) + _pulses(t, [812.0], [2.3], 0.03)
    acc = np.round(np.c_[0.8 * x, 0.6 * x, np.zeros_like(x)] + rng.normal(0, 0.05, (len(t), 3)), 4)
    acc = acc.astype(np.float32)
    rate, start = 4000.0, 60.25
    n = int(rate * 5)
    at = np.arange(n) / rate
    audio = rng.normal(0, 0.004, n)
    for c, h in ((0.3, 0.5), (1.2, 0.5), (1.75, 0.4), (2.95, 0.6), (4.2, 0.5)):
        after = at - c
        audio += np.where(after >= 0, h * np.exp(-np.clip(after, 0, None) / 0.012), 0) * rng.uniform(-1, 1, n)
    audio += 0.3 * np.sin(2 * np.pi * 9 * at) * (1 + np.sin(2 * np.pi * 0.7 * at)) / 2  # gusts of wind: loud and low
    audio = np.round(np.clip(audio, -1, 1), 4).astype(np.float32)
    return {
        "note": "Peaks: same rule as strokes, at least 0.25 s apart. Consecutive triples only, each peak used once. "
                "Audio: 1 kHz high-pass, mean square of whole 5 ms frames, threshold 8 x median, time = middle of the frame.",
        "watch": {"samples": [{"t": float(a), "acc": _f32(b)} for a, b in zip(t, acc)], "expected": sync.watch_claps(t, acc)},
        "audio": {"sample_rate": rate, "start_time": start, "samples": _f32(audio),
                  "onsets": sync.audio_onsets(audio, rate, start).tolist(),
                  "expected": sync.audio_claps(audio, rate, start)},
    }


def clocks(rng) -> dict:
    cases = []

    def add(name, starts, a=1.0, b=37.5, jitter=0.004, shift_middle=0.0):
        watch = [[round(s + d, 6) for d in (0, 0.5, 1.7)] for s in starts]
        video = [[round(a * w + b + float(e), 6) for w, e in zip(c, rng.normal(0, jitter, 3))] for c in watch]
        if shift_middle:
            video[len(video) // 2] = [round(v + shift_middle, 6) for v in video[len(video) // 2]]
        r = sync.fit(watch, video)
        cases.append({"name": name, "watch": watch, "video": video,
                      "expected": {k: r[k] for k in ("a", "b", "status", "holdout_error_s")}})
        return r["status"]

    assert add("no cluster", []) == "failed"
    assert add("one cluster", [1000.0]) == "unverified"
    assert add("two clusters", [1000.0, 2800.0], a=1 + 4e-5) == "unverified"
    assert add("two clusters, drift over the limit", [1000.0, 2800.0], a=1 + 3e-4) == "failed"
    assert add("three clusters", [1000.0, 1900.0, 4600.0], a=1 - 6e-5) == "ok"
    assert add("three clusters, the middle one 0.2 s off", [1000.0, 1900.0, 4600.0], shift_middle=0.2) == "failed"
    assert add("three clusters, drift over the limit", [1000.0, 1900.0, 4600.0], a=1 - 5e-4) == "failed"
    assert add("two hours, drift 5e-5", [1000.0, 4600.0, 8200.0], a=1 + 5e-5) == "ok"
    assert add("two hours, drift 2.2e-4: paired, then over the limit", [1000.0, 4600.0, 8200.0], a=1 + 2.2e-4) == "failed"
    assert add("four clusters: index 2 is the check", [1000.0, 1900.0, 3000.0, 4600.0], a=1 + 2e-5) == "ok"
    assert add("two clusters less than 600 s apart: no slope", [1000.0, 1599.0], a=1 + 1e-4) == "unverified"
    assert add("three clusters in 145 s: no slope, still checked", [1000.0, 1035.0, 1145.0], a=1 + 1e-4) == "ok"
    same = [0, 0.5, 1.7]

    def both(name, watch, video, status):
        r = sync.fit(watch, video)
        assert r["status"] == status, (name, r)
        cases.append({"name": name, "watch": watch, "video": video, "expected": {k: r[k] for k in ("a", "b", "status", "holdout_error_s")}})

    def at(start, rhythm=same):
        return [round(start + d, 6) for d in rhythm]

    slow, quick = [0, 0.7, 2.1], [0, 0.4, 1.35]
    both("tie: one watch cluster fits three video clusters", [at(1900)], [at(137.5), at(1937.5), at(3737.5)], "failed")
    both("tie: two offsets with two pairs each", [at(1000), at(1300)], [at(1000), at(1300), at(5000), at(5300)], "failed")
    both("one watch cluster, only one video cluster has its rhythm", [at(1900, slow)], [at(137.5), at(1937.5, slow), at(3737.5, quick)], "unverified")
    both("rhythms that cannot be the same claps", [at(1000, quick)], [at(1037.5, slow)], "failed")
    both("three each, but one is heard by one device only", [at(400), at(1900), at(3700)], [at(1937.5), at(3737.5), at(5437.5)], "unverified")
    both("a missed cluster in the middle", [at(1000), at(1700, slow), at(3000), at(4600)], [at(1037.5), at(3037.51), at(4637.52)], "ok")
    both("rhythm differs by 0.05 s: same claps", [at(1000)], [at(1037.5, [0, 0.55, 1.75])], "unverified")
    both("rhythm differs by 0.07 s: other claps", [at(1000)], [at(1037.5, [0, 0.57, 1.77])], "failed")
    gaps = rng.uniform(1.2, 6.0, 45)
    watch = np.round(200 + np.cumsum(gaps), 4)
    keep = rng.random(45) > 0.15
    video = np.sort(np.round(np.r_[watch[keep] - 3.27 + rng.normal(0, 0.02, keep.sum()), rng.uniform(200, 340, 6)], 4))
    return {
        "note": "holdout_error_s: largest absolute error over the 3 claps of pair n // 2, which is not used in the fit. "
                "The offset of a pair is the median of its three differences; the span is first clap to first clap on the watch.",
        "cases": cases,
        "strokes": {"watch": watch.tolist(), "video": video.tolist(), "max_shift": 10.0,
                    "expected": sync.align_strokes(watch, video, 10.0)},
        "resolve": _clocks_from_everything(rng),
    }


def _clocks_from_everything(rng) -> list[dict]:
    """Claps against strokes: which of them the clock is taken from."""
    cases = []
    rallies = np.round(1000 + np.cumsum(rng.uniform(1.5, 7.0, 60)), 3)
    even = np.round(1000 + np.arange(60) * 5.0, 3)
    offset, same = -900.0, [0, 0.5, 1.7]

    def at(*starts):
        return [[round(s + d, 3) for d in same] for s in starts]

    def heard(strokes):
        kept = strokes[rng.random(len(strokes)) > 0.2]
        return np.sort(np.round(np.r_[kept + offset + rng.normal(0, 0.02, len(kept)), rng.uniform(100, 500, 10)], 3))

    def add(name, status, right, watch, video, strokes, hits, expected=offset + 2, knows_real_time=False):
        r = sync.resolve(watch, video, strokes, hits, expected, knows_real_time)
        assert r["status"] == status and (status == "failed" or abs(r["b"] + (r["a"] - 1) * 1000 - offset) < 0.1) == right, (name, r)
        cases.append({"name": name, "watch_claps": watch, "video_claps": video, "watch_strokes": np.asarray(strokes).tolist(),
                      "video_hits": np.asarray(hits).tolist(), "expected_offset": expected, "knows_real_time": knows_real_time,
                      "expected": {k: r[k] for k in ("a", "b", "status", "stroke_offset_s")} | {"anchors": len(r["anchors"])}})

    three, moved = at(990, 1130, 1290), at(90, 230, 390)
    add("claps and strokes agree", "ok", True, three, moved, rallies, heard(rallies))
    add("one pair of claps that are not the same claps", "unverified", True, at(990), at(230), rallies, heard(rallies))
    add("no claps", "unverified", True, [], [], rallies, heard(rallies))
    add("even strokes say nothing alone", "failed", True, [], [], even, even[3:] + offset)
    add("even strokes with claps that suit them", "unverified", True, at(992, 1132), at(92, 232), even, even[3:] + offset)
    add("noise only", "failed", True, [], [], rallies, np.sort(np.round(rng.uniform(100, 400, 70), 3)))
    add("few strokes: claps alone", "ok", True, three, moved, rallies[:10], rallies[:10] + offset)
    add("few strokes, the clocks rule the claps out", "failed", True, at(990), at(230), rallies[:10], rallies[:10] + offset, knows_real_time=True)
    add("no hit heard, three claps at the right time of day", "ok", True, three, moved, rallies, np.sort(np.round(rng.uniform(100, 400, 70), 3)), knows_real_time=True)
    return cases


def _camera() -> np.ndarray:
    """Court -> image for a phone behind the near baseline, 1920 x 1080."""
    focal, height, back, tilt = 1000.0, 3.0, 6.0, np.radians(9)
    c, s = np.cos(tilt), np.sin(tilt)
    # Camera axes in court coordinates: right = -y... kept as +y so left lines are on the left.
    right, forward = np.array([0, 1.0, 0]), np.array([c, 0, -s])
    down = np.array([-s, 0, -c])
    rotation = np.stack([right, down, forward])
    position = np.array([-back, 5.485, height])
    k = np.array([[focal, 0, 960], [0, focal, 540], [0, 0, 1.0]])
    return k @ np.c_[rotation[:, :2], -rotation @ position]


def camera_points(names) -> np.ndarray:
    return court.apply(_camera(), [court.POINTS[n] for n in names])


def homography(rng) -> dict:
    def case(names, noise):
        image = np.round(camera_points(names) + rng.normal(0, noise, (len(names), 2)), 3)
        target = np.array([court.POINTS[n] for n in names])
        h = court.fit_homography(image, target)
        pixels = np.round(camera_points(names)[:3].mean(axis=0) + np.array([[0, 0], [140, 35], [-210, 60], [55, 90]]), 2)
        return {"image": image.tolist(), "court": target.tolist(), "expected_m": h.ravel().tolist(),
                "probes": [{"image": p.tolist(), "court": q.tolist()} for p, q in zip(pixels, court.apply(h, pixels))]}

    twelve = ["near_base_left_doubles", "near_base_left_singles", "near_base_right_singles", "near_base_right_doubles",
              "near_service_left_singles", "near_service_center", "near_service_right_singles", "net_left_doubles",
              "net_right_doubles", "far_service_center", "far_base_left_singles", "far_base_right_singles"]
    four = ["near_base_left_singles", "near_base_right_singles", "far_service_left_singles", "far_service_right_singles"]
    main = case(twelve, 1.5)
    return {"note": "Top level: 12 points tapped with noise. extra_cases: 4 points without noise. "
                    "Hartley: mean distance sqrt(2), on both planes.",
            **main, "extra_cases": [case(four, 0.0)], "landmarks": [{"name": n, "x": x, "y": y} for n, (x, y) in court.POINTS.items()]}


def tracks(rng) -> dict:
    t = np.round(np.r_[np.arange(0, 6, 0.1), np.arange(6, 9, 0.5), np.arange(11, 14, 0.1)], 4)
    x = np.where(t < 2, -1.5, np.where(t < 4, -1.5 + 3 * (t - 2), 4.5))
    y = 5 + 2 * np.sin(t / 2)
    z = np.round(np.c_[x, y] + rng.normal(0, config.TRACK_NOISE_M, (len(t), 2)), 4)
    s = track.smooth(t, z)
    speeds = [{"at": at, "expected": track.run_speed(at, t, s)} for at in (0.3, 0.5, 1.0, 2.45, 3.333, 5.0, 7.25, 10.0, 11.2, 12.5, 13.9, 15.0)]
    return {
        "note": "First point of a track: position = measurement, velocity 0, covariance diag(0.15^2, 3^2) per axis. "
                "Process noise: piecewise constant acceleration, Q = 3^2 * [dt^4/4, dt^3/2; dt^3/2, dt^2]. "
                "A break over 1 s starts a new track. Speed: linear interpolation of smoothed points; null outside the "
                "track or inside such a break.",
        "t": t.tolist(), "points": z.tolist(), "smoothed": s.tolist(), "speeds": speeds,
    }


def miss_rows(rng, n, *, sessions=1, run_share=0.35, base=-1.2, run_effect=0.0, unsure=0.02, prefix=0) -> list[ShotRow]:
    ids = [str(uuid.UUID(int=(prefix + 1) * 1000 + 7 * k)) for k in range(sessions)]
    rows = []
    for i in range(n):
        kind = "forehand" if rng.random() < 0.85 else "backhand"
        running = rng.random() < run_share
        speed = rng.uniform(2.0, 4.5) if running else rng.uniform(0.05, 0.99)
        if rng.random() < 0.08:
            speed = rng.uniform(1.0, 1.99)
        depth = rng.normal(0.4 + 0.8 * running, 0.9)
        minute = (i % (n // sessions + 1)) * 0.25
        p = 1 / (1 + np.exp(-(base + run_effect * running + 0.35 * depth)))
        outcome = "unsure" if rng.random() < unsure else ("net" if rng.random() < 0.5 else "out") if rng.random() < p else "in"
        if rng.random() < 0.03:
            outcome = None
        lost = rng.random() < 0.04
        rows.append(ShotRow(f"e{i}", ids[i * sessions // n], kind, round(rng.normal(1450, 220), 1),
                            None if lost else round(speed, 3), None if lost else round(depth, 3), round(minute, 3), outcome))
    return rows


MISS_KEYS = ("verdict", "n", "coefficient", "ci_low", "ci_high", "running_rate", "standing_rate", "saved", "available", "next_look", "without_position", "unfinished")


def misses(rng) -> dict:
    cases = []

    def add(name, wanted, rows):
        report = stats.miss_analysis(rows)
        assert report["verdict"] == wanted, (name, report)
        cases.append({"name": name, "rows": [{k: v for k, v in r.to_dict().items() if k != "t_video" and (k, v) not in (("recorded_at", None), ("filmed", None))} for r in rows],
                      "expected": {k: report[k] for k in MISS_KEYS}, "fatigue": stats.fatigue(rows)})

    add("run effect, five sessions", "more_misses", miss_rows(rng, 420, sessions=5, run_effect=2.2))
    add("running helps", "fewer_misses", miss_rows(rng, 400, sessions=4, base=0.8, run_effect=-3.0, prefix=1))
    add("no effect", "no_difference_seen", miss_rows(rng, 400, sessions=4, prefix=2))
    add("too few sessions", "not_enough", miss_rows(rng, 400, sessions=3, run_effect=3.0, prefix=15))
    add("too few strokes", "not_enough", miss_rows(rng, 60, sessions=4, run_effect=3.0, prefix=3))
    add("too few running", "not_enough", miss_rows(rng, 380, sessions=4, run_share=0.05, prefix=4))
    add("over 10% unsure comes before not_enough", "too_many_unsure", miss_rows(rng, 80, unsure=0.3, prefix=5))
    all_in = miss_rows(rng, 370, sessions=4, unsure=0.0, prefix=6)
    for r in all_in:
        r.outcome = "in"
    add("never missed", "not_enough", all_in)
    add("no rows", "not_enough", [])
    for name, wanted, out, p in (("every running stroke missed", "more_misses", "net", 0.25), ("no running stroke missed", "fewer_misses", "in", 0.45)):
        rows = []
        for i in range(280):
            running = i % 7 == 0
            missed = rng.random() < p
            rows.append(ShotRow(f"q{i}", str(uuid.UUID(int=90_000 + i // 70)), "forehand", round(rng.normal(1450, 220), 1), 3.0 if running else 0.4,
                                round(rng.normal(0.5, 0.8), 3), round(i * 0.2, 3), out if running else "out" if missed else "in"))
        add(name, wanted, rows)
    mixed = miss_rows(rng, 420, sessions=4, run_effect=2.4, prefix=8)
    alone = miss_rows(rng, 150, base=2.5, run_share=0.0, prefix=9)
    for r in alone:  # a bad day on which the player never ran
        r.event_id = "x" + r.event_id
        r.run_mps = r.run_mps and min(r.run_mps, 0.9)
    add("a session with standing strokes only is left out", "more_misses", mixed + alone)
    halves = miss_rows(rng, 300, sessions=2, run_share=0.5, prefix=10)
    add("two sessions with one group each", "not_enough",
        [r for r in halves if r.run_mps is None or (r.run_mps >= 1) == (r.session_id == halves[0].session_id)])
    add("over 10% unsure in four sessions: BQ5 gives the same reason", "too_many_unsure", miss_rows(rng, 160, sessions=4, unsure=0.3, prefix=11))
    late = miss_rows(rng, 420, sessions=4, prefix=12)
    for r in late:  # misses become likelier with time
        if r.outcome in stats.CLEAR:
            r.outcome = "out" if rng.random() < 0.05 + 0.8 * r.minute / 26 else "in"
    add("misses rise with time", "no_difference_seen", late)
    assert cases[-1]["fatigue"]["verdict"] == "more_misses"
    long = miss_rows(rng, 1650, sessions=12, run_effect=0.4, prefix=13)
    add("only the sessions up to the last milestone count", stats.miss_analysis(long)["verdict"], long)
    assert stats.miss_analysis(long)["n"] < stats.miss_analysis(long)["available"]
    # Entered newest session first, and one session only half entered.
    order = miss_rows(rng, 900, sessions=5, run_effect=0.5, prefix=14)
    ids = list(dict.fromkeys(r.session_id for r in order))
    for i, r in enumerate(order):
        k = ids.index(r.session_id)
        r.recorded_at = float(1000 * (5 - k) + i % 50)
        if k == 3 and i % 2:
            r.outcome = r.recorded_at = None
    add("results entered out of order, one session unfinished", stats.miss_analysis(order)["verdict"], order)
    assert stats.miss_analysis(order)["unfinished"] > 20 and stats.miss_analysis(order)["coefficient"] is not None
    part = miss_rows(rng, 90, sessions=2, run_effect=2.2, prefix=16)
    for i, r in enumerate(part):  # the film has holes: a third of the strokes is not in it, and a few of those have a result all the same
        r.filmed = i % 3 != 0
        if not r.filmed and i % 30:
            r.outcome = None
    add("strokes that were not filmed are not waited for", "not_enough", part)
    assert stats.miss_analysis(part)["unfinished"] == 0 < stats.miss_analysis([replace(r, filmed=None) for r in part])["unfinished"]
    return {"note": "The likelihood in the interval includes the ridge term of every coefficient but the intercept, the fixed one too. "
                    "An empty ci_low or ci_high with a coefficient means there is no crossing inside [-10, 10].", "cases": cases}


def unusual_cases(rng) -> dict:
    history = [0.62, 0.66, 0.70, 0.64, 0.68] * 2
    same = [0.70, 0.70, 0.70, 0.65, 0.75] * 2
    speeds = [1410.0, 1455.0, 1433.0, 1502.0, 1398.0, 1447.0] * 2
    noise = stats.rate_noise(history, 40, 260)
    small = stats.rate_noise(same, 50, 250)
    swing = stats.swing_noise(1320.0, 1560.0, 45, 300)
    cases = [
        {"name": name, "value": value, "noise": n, "history": h, "expected": stats.unusual(value, n, h)["verdict"]}
        for name, value, n, h in (
            ("nine earlier sessions", 0.1, 0.05, history[:9]), ("same as before", 0.65, noise, history),
            ("inside the noise band", 0.55, noise, history), ("below", 0.30, noise, history), ("above", 0.95, noise, history),
            ("no spread in history: noise decides, inside", 0.72, small, same), ("no spread in history: noise decides, outside", 0.95, small, same),
            ("wide history: 3 MAD decides, inside", 0.75, 0.01, [0.5, 0.6, 0.65, 0.7, 0.8]),
            ("swing speed, usual", 1465.0, swing, speeds), ("swing speed, low", 1200.0, swing, speeds),
        )
    ]
    assert {c["expected"] for c in cases} == {"not_enough", "usual", "low", "high"}
    strong = [(v, 60) for v in (0.80, 0.75, 0.85, 0.70, 0.90)] * 2
    rates = []
    for name, value, n, earlier in (
        ("strong player, a very good day", 0.99, 100, strong), ("strong player, a good day", 0.90, 60, strong),
        ("strong player, a bad day", 0.35, 60, strong), ("all balls in, small session", 1.0, 30, [(0.95, 40)] * 10),
        ("weaker player, no spread before", 0.50, 30, [(0.60, 100)] * 10), ("no ball in", 0.0, 40, [(0.60, 100)] * 10),
    ):
        r = stats.unusual_rate(value, n, earlier)
        rates.append({"name": name, "value": value, "n": n, "earlier": [{"value": v, "n": k} for v, k in earlier],
                      "low": r["low"], "high": r["high"], "expected": r["verdict"]})
    assert {r["expected"] for r in rates} == {"usual", "low", "high"}
    return {
        "cases": cases,
        "rates": rates,
        "rate_noise": [{"history": history, "n": 40, "n_history": 260, "expected": noise},
                       {"history": [1.0] * 5, "n": 30, "n_history": 150, "expected": stats.rate_noise([1.0] * 5, 30, 150)}],
        "swing_noise": [{"q25": 1320.0, "q75": 1560.0, "n": 45, "n_history": 300, "expected": swing}],
    }


def trials(rng) -> dict:
    cases = []

    def add(name, wanted, per_arm, p_old, p_new, seed):
        blocks = [{"arm": arm, "in": int(rng.binomial(10, p_new if arm == "new" else p_old)), "total": 10}
                  for arm in stats.trial_plan(per_arm, seed)]
        if wanted == "unclear":
            blocks[0] |= {"in": min(blocks[0]["in"], 7), "total": 7}
        r = stats.trial_analysis(blocks, seed)
        assert r["verdict"] == wanted, (name, r)
        cases.append({"name": name, "blocks": blocks, "seed": seed, "expected": {k: r[k] for k in ("verdict", "diff", "p")}})

    add("better", "works", 15, 0.5, 0.85, 42)
    add("worse", "worse", 13, 0.8, 0.45, 7)
    add("same", "unclear", 14, 0.6, 0.62, 2024)
    add("12 blocks each", "not_enough", 12, 0.3, 0.95, 1)
    return {
        "note": "The label array is shuffled in place: round k starts from the result of round k - 1. One SplitMix64 for all rounds.",
        "cases": cases,
        "plans": [{"blocks_per_arm": n, "seed": s, "expected": stats.trial_plan(n, s)} for n, s in ((3, 1), (13, 99))],
    }


def scans(rng) -> dict:
    """The other wrist: probabilities every 0.1 s and the strokes picked from them."""
    n, none = 160, scan.NONE
    p = rng.dirichlet([0.05] * 5 + [6.0], n)
    # (row, kind, height): two clear strokes, a volley, one with two kinds nearly equal, one too weak, two too close.
    for at, kind, height in [(12, 0, 0.98), (30, 1, 0.96), (48, 2, 0.95), (66, 4, 0.97), (84, 0, 0.45), (100, 0, 0.97), (105, 1, 0.99), (130, 0, 0.9)]:
        for i in range(at - 3, at + 4):
            row = np.full(len(config.MODEL_CLASSES), 0.0)
            share = height * (1 - 0.04 * abs(i - at))
            row[kind], row[none] = share, 1 - share
            if at == 130:
                row[0], row[1] = share * 0.55, share * 0.45
            p[i] = row
    missing = [0, 1, 70, 71, 150, n - 1]
    p[missing] = np.eye(len(config.MODEL_CLASSES))[none]
    times = scan.scan_times(np.array([5.0, 5.0 + (n - 1) * config.SCAN_STEP + 89 / 60 + 1e-6]))
    assert len(times) == n
    found = scan.pick(times, p)
    assert [k for _, k, _ in found] == ["forehand", "backhand", "unknown", "overhead", "backhand", "unknown"]
    rows = [None if i in missing else row.tolist() for i, row in enumerate(p)]
    return {"first": 5.0, "last": 5.0 + (n - 1) * config.SCAN_STEP + 89 / 60 + 1e-6, "times": times.tolist(), "probabilities": rows,
            "expected": [{"t": t, "kind": k, "confidence": c} for t, k, c in found]}


def hand_cases(rng) -> dict:
    """Both versions of every peak, and what follows for the declared hands."""
    kinds = len(config.STROKE_KINDS)
    cases = []

    def rows(tops) -> np.ndarray:
        """One row per peak whose best stroke kind has this probability."""
        p = np.zeros((len(tops), kinds + 1))
        for row, top in zip(p, tops):
            best = rng.integers(kinds)
            row[best], row[kinds] = top, 1 - top
            row[(best + 1) % kinds] = min(1 - top, top) * 0.4  # a second kind, never the best one
            row[kinds] -= row[(best + 1) % kinds]
        return np.round(p, 4)

    def add(name, worn, expected, *groups) -> None:
        """`groups`: (count, top of the declared version, top of the mirrored one)."""
        ours, theirs = ([top[k] for top in groups for _ in range(top[0])] for k in (1, 2))
        order = rng.permutation(len(ours))
        a, b = rows(np.array(ours)[order]), rows(np.array(theirs)[order])
        assert hands.verdict(a, b, worn) == expected, name
        cases.append({"name": name, "declared": a.tolist(), "mirrored": b.tolist(), "worn": worn, "expected": expected})

    add("nothing happened", True, "too_few", (12, 0.2, 0.1))
    add("the declared hand wins", True, "fine", (25, 0.97, 0.8), (3, 0.7, 0.9), (40, 0.1, 0.2))
    add("the other hand wins", True, "racket_hand_swapped", (25, 0.8, 0.97), (3, 0.9, 0.7), (40, 0.1, 0.2))
    add("11 of 20 is not enough", True, "fine", (11, 0.7, 0.95), (9, 0.95, 0.7))
    add("12 of 20 is", True, "racket_hand_swapped", (12, 0.7, 0.95), (8, 0.95, 0.7))
    add("a tie is no vote", True, "fine", (10, 0.7, 0.95), (10, 0.95, 0.95))
    add("19 strokes are too few", True, "too_few", (19, 0.7, 0.95), (30, 0.3, 0.55))
    add("hardly a clear peak", True, "not_on_racket_hand", (4, 0.95, 0.5), (6, 0.5, 0.9), (30, 0.6, 0.7), (60, 0.1, 0.2))
    add("the same with 99 peaks", True, "racket_hand_swapped", (3, 0.95, 0.5), (6, 0.5, 0.9), (30, 0.6, 0.7), (60, 0.1, 0.2))
    add("between the two", True, "fine", (16, 0.95, 0.5), (20, 0.7, 0.5), (64, 0.1, 0.2))
    add("clear strokes on the other wrist", False, "on_racket_hand", (2, 0.95, 0.5), (20, 0.5, 0.9), (78, 0.3, 0.2))
    add("the other wrist as declared", False, "fine", (21, 0.5, 0.95), (79, 0.3, 0.2))
    add("the other wrist, 99 peaks", False, "too_few", (60, 0.5, 0.95), (39, 0.3, 0.2))
    return {"cases": cases}


def play_cases(rng) -> dict:
    """Plays, heart rate and the usual curve."""
    cases = []

    def add(name, hits, strokes=(), looks=(), start=0.0, end=100.0, count=None):
        found = plays.find(hits, strokes, looks, start, end)
        assert count is None or len(found) == count, name
        cases.append({"name": name, "hits": list(map(float, hits)), "strokes": list(map(float, strokes)), "looks": [{"t": float(t), "sees": bool(s)} for t, s in looks],
                      "from": start, "to": end, "expected": found})

    add("nothing heard", [], count=0)
    add("one sound is kept, but not sure", [40.0], count=1)
    add("the parts just touch", [20.0, 26.0], count=1)
    add("the parts do not touch", [20.0, 26.5], count=2)
    add("an echo is no second ball", [20.0, 20.15, 20.3], count=1)
    add("echoes only", [20.0, 20.1], count=1)
    add("cut at both ends", [1.0, 99.5], count=2)
    add("one stroke is sure", [], [50.0], count=1)
    add("a sound with nobody there", [30.0, 60.0], looks=[(29.0, False), (31.0, False), (59.0, False), (60.5, True)], count=1)
    add("nobody there, but the Watch felt a stroke", [30.0], [30.1], [(29.0, False), (31.0, False)], count=1)
    add("nobody was looking", [30.0], looks=[(20.0, False), (40.0, False)], count=1)
    hits = np.cumsum(np.where(rng.random(150) < 0.2, rng.uniform(5, 25, 150), rng.uniform(0.1, 2.5, 150))) + 3
    looks = [(t, not 200 < t < 300 and rng.random() < 0.9) for t in np.arange(0, hits[-1] + 5, 0.5) if not 100 < t < 140]
    add("a long film", np.round(hits, 3), np.round(hits[::9] + rng.normal(0, 0.03, len(hits[::9])), 3), looks, 0.0, float(round(hits[-1] + 2, 3)))

    readings = [{"t": round(100 + 5.1 * i, 2), "bpm": int(b)} for i, b in enumerate(rng.integers(90, 170, 12))]
    readings += [{"t": 200.0, "bpm": 133}, {"t": 210.0, "bpm": 141}]
    at = [0.0, 85.0, 84.9, 99.0, 103.0, 171.2, 175.0, 205.0, 206.0, 225.0, 225.1]
    probes = [{"t": t, "expected": heart.at(t, readings)} for t in at]
    assert [p["expected"] is None for p in probes].count(True) == 5

    top = rng.normal(1200, 150, 34)
    grid = np.linspace(-1, 1, 21)
    given = [[None if i < 5 and j < 4 else int(v) for j, v in enumerate(a * np.exp(-((grid / 0.2) ** 2)) + rng.normal(60, 10, 21))] for i, a in enumerate(top)]
    low, high = curves.usual(given)
    assert low[0] is None and low[4] is not None and curves.usual(given[:29]) is None
    return {"plays": cases, "heart": {"readings": readings, "probes": probes}, "usual": {"curves": given, "low": low, "high": high}}


WEB_FILES = ("session", "film", "sync", "strokes", "plays", "labels", "outcomes", "positions", "blocks")


def web_folder(given: dict, root: Path) -> formats.Session:
    """The session folder that one element of `input.sessions` of web-export.json stands for."""
    folder = Path(root) / given["session"]["session_id"]
    folder.mkdir(parents=True, exist_ok=True)
    for name in WEB_FILES:
        if name in given:
            formats.write_json(folder / f"{name}.json", given[name])
    if "frames" in given:
        (folder / "frames.tfrm").write_bytes(formats.encode_frames(given["frames"]))
    if "manifest" not in given:
        return formats.Session(folder)
    s = np.zeros(len(given["samples"]["t"]), dtype=formats.SAMPLE)
    s["t"], s["seq"] = given["samples"]["t"], np.arange(len(s))
    s["gyro"] = np.stack([given["samples"][k] for k in ("gyro_x", "gyro_y", "gyro_z")], axis=1)
    formats.write_motion(folder, folder.name, s, given["manifest"]["sample_rate"], given["manifest"]["marks"],
                         **{k: v for k, v in given["manifest"].items() if k in formats.EXTRA_KEYS})
    return formats.Session(folder)


def _web_input(rng, number: int, t0: float, length: float, strokes: list, holes, *, wrist: str, clock: dict, hand="right", away=(), marks=()) -> dict:
    """`strokes`: (seconds, kind of the model or None when the player added it, confidence, label, outcome).
    Label: a kind, "deleted" or None. `holes`: no samples there. `away`: nobody seen there."""
    session_id = str(uuid.UUID(int=0x3EB_000 + number))
    t = np.round(t0 + np.arange(0, length, 0.025) + rng.uniform(-0.003, 0.003, int(np.ceil(length / 0.025))), 5)
    t[0] = t0
    swing = _pulses(t, [t0 + s[0] for s in strokes], rng.uniform(14, 30, len(strokes)), 0.08)
    gyro = np.round(rng.normal(0, 0.4, (len(t), 3)) + swing[:, None] * [0.4, -0.5, 0.77], 2)
    keep = ~np.any([(t > t0 + a) & (t < t0 + b) for a, b in holes], axis=0)
    t, gyro = t[keep], gyro[keep]
    dps = detect.gyro_dps(gyro)

    def to_video(at):
        return clock["a"] * at + clock["b"]

    ids = [f"w{number}-{i:02d}" for i in range(len(strokes))]
    at = [round(t0 + s[0], 3) for s in strokes]
    found = [{"event_id": e, "t_watch": w, "t_video": None if clock["status"] == "failed" else to_video(w), "peak_dps": detect.swing_dps(t, dps, w), "kind": s[1], "confidence": s[2]}
             for e, w, s in zip(ids, at, strokes) if s[1]]
    labels = [{"event_id": e, "t_watch": w, "kind": "forehand" if s[3] == "deleted" else s[3], "deleted": s[3] == "deleted", "author": "player", "updated_at": 1.8e9 + i}
              for i, (e, w, s) in enumerate(zip(ids, at, strokes)) if s[3]]
    outcomes = [{"event_id": e, "t_watch": w, "outcome": s[4], "updated_at": 1.8e9 + 100 + i} for i, (e, w, s) in enumerate(zip(ids, at, strokes)) if s[4]]
    outcomes[-1] |= {"event_id": "of-an-earlier-analysis", "t_watch": outcomes[-1]["t_watch"] + 0.1}
    # Two strokes on the run, one standing, and so on; the far end in the second half.
    q = np.arange(0.137, length - 1, 0.25)
    x = np.where(q < length / 2, -0.8 - 0.05 * q, 24.4 + 0.02 * q)
    pace = [0.2 if i % 3 == 1 else 3.0 for i in range(len(strokes))]
    y = np.interp(q, [s[0] + d for s in strokes for d in (-1.1, 0.5)], [5.1 + d * v for v in pace for d in (-1.1, 0.5)])
    positions = [{"t_video": round(to_video(t0 + a), 4), "x": round(float(b), 3), "y": round(float(c), 3), "seen": True}
                 if not any(lo < a < hi for lo, hi in away) else {"t_video": round(to_video(t0 + a), 4), "x": None, "y": None, "seen": False}
                 for a, b, c in zip(q, x + rng.normal(0, 0.05, len(q)), y + rng.normal(0, 0.05, len(q)))]
    trial = str(uuid.UUID(int=0x7A1))
    blocks = [{"block_id": f"{trial}-{2 * number + k}", "trial_id": trial, "start_t": to_video(t0 + a), "end_t": to_video(t0 + b), "drill": "Đánh cao qua lưới",
               "arm": arm, "planned_strokes": 10, "planned_blocks": 26} for k, (a, b, arm) in enumerate(((0.2, length * 0.3, "old"), (length * 0.5, length - 0.4, "new")))]
    blocks.append({"block_id": f"plain-{number}", "trial_id": None, "start_t": to_video(t0 + 1.25), "end_t": to_video(t0 + 2.5), "drill": None, "arm": None,
                   "planned_strokes": None, "planned_blocks": None})
    s = np.zeros(len(t), dtype=formats.SAMPLE)
    s["t"], s["seq"] = t, np.arange(len(t))
    return {
        "session": {"schema": config.SCHEMA, "session_id": session_id, "player_id": "synthetic-1", "racket_hand": hand, "watch_wrist": wrist,
                    "started_at": f"2026-01-0{number}T08:00:00Z", "watch_model": "synthetic", "phone_model": "synthetic", "drill": "synthetic"},
        "manifest": {"session_id": session_id, "sample_rate": 40.0, "sample_count": len(t), "first_t": float(t[0]), "last_t": float(t[-1]),
                     "gaps": formats.find_gaps(s), "marks": [round(t0 + m, 3) for m in marks], "chunks": []},
        "sync": clock | {"holdout_error_s": None, "anchors": [], "stroke_offset_s": None},
        "strokes": {"model_version": "synthetic", "config": {}, "strokes": found},
        "labels": labels, "outcomes": outcomes, "positions": positions, "blocks": blocks,
        "samples": {"t": t.tolist(), **{f"gyro_{k}": _f32(gyro[:, i]) for i, k in enumerate("xyz")}},
    }


def _camera_block(note=None) -> dict:
    return devices.block(str(uuid.UUID(int=0xCA)), "phone", "tripod", [devices.channel("video", 60.0, 1080.0), devices.channel("audio", 48000.0)],
                         model="synthetic", note=note)


def _with_devices(given: dict) -> dict:
    """The same session from a Watch that reads the heart, and a film with plays."""
    m, clock = given["manifest"], given["sync"]
    channels = [devices.channel("rotation", 40.0, config.GYRO_LIMIT_DPS), devices.channel("heart_rate"), devices.channel("energy"),
                devices.channel("distance")]
    m["device"] = devices.block(str(uuid.UUID(int=0xA7)), "watch", "right_wrist", channels, maker="synthetic", os="0", axes="core_motion")
    m["heart"] = [{"t": round(m["first_t"] + s, 4), "bpm": b} for s, b in ((1.2346, 98), (6.0, 104), (11.1, 117), (15.9, 123), (21.0, 131))]
    m["energy_kcal"], m["distance_m"] = 41.5, 812.5
    start, end = (round(clock["a"] * m[k] + clock["b"], 4) for k in ("first_t", "last_t"))
    strokes = [s["t_video"] for s in given["strokes"]["strokes"]]
    hits = [round(t + 0.013, 4) for t in strokes[::2]] + [round(start + 30.5, 4)]
    # A break in the film: the volley in it cannot be scored.
    given["frames"] = [round(start + 0.5 * i, 4) for i in range(int(2 * (end - start)) + 1) if not 39 < 0.5 * i < 42]
    given["film"] = {"device": _camera_block("Máy dựng sẵn"), "keeps": "all", "from_t": start, "to_t": end}
    given["plays"] = {"config": plays.CONFIG, "hits": sorted(hits), "plays": plays.find(hits, strokes, [], start, end)}
    return given


def _film_only(rng, number: int) -> dict:
    """Filmed without a Watch: no motion, no strokes, times from Start on."""
    start, end = 731.25, 791.7505
    hits = np.round(start + np.r_[1.5, 2.9, 4.6, 25.0, 40.2, 41.7, 59.9], 4).tolist()
    t = np.round(start + np.arange(0.4, 12, 0.5), 4)
    return {
        "session": {"schema": config.SCHEMA, "session_id": str(uuid.UUID(int=0x3EB_000 + number)), "player_id": "synthetic-1", "racket_hand": "right", "watch_wrist": "right",
                    "started_at": f"2026-01-0{number}T08:00:00Z", "watch_model": None, "phone_model": "synthetic", "drill": "synthetic"},
        "film": {"device": _camera_block(), "keeps": "plays", "from_t": start, "to_t": end, "without_watch": True, "paused_s": 12.3456},
        "plays": {"config": plays.CONFIG, "hits": hits, "plays": plays.find(hits, [], [], start, end)},
        "labels": [], "outcomes": [],
        "positions": [{"t_video": float(a), "x": round(float(-1 - 0.05 * i), 3), "y": round(float(5 + b), 3), "seen": True} for i, (a, b) in enumerate(zip(t, rng.normal(0, 0.2, len(t))))],
        "blocks": [{"block_id": f"plain-{number}", "trial_id": None, "start_t": start + 1.25, "end_t": start + 20.0, "drill": None, "arm": None, "planned_strokes": None, "planned_blocks": None}],
    }


WEB_PLAYER = "0c6f7a52-3f0e-4d0b-9f57-2f8f6b1f0a11"


def web_export(rng) -> dict:
    first = _web_input(rng, 1, 5000.25, 52.0, [
        (0.62, "forehand", 0.912, None, "in"),  # the curve starts before the recording
        (4.104, "backhand", 0.704, "forehand", "net"), (7.31, "forehand", 0.655, None, "in"),
        (10.52, "none", 0.88, None, None), (13.25, "forehand_volley", 0.861, "deleted", None),
        (16.733, None, None, "overhead", "out"),  # added by the player
        (19.9, "unknown", 0.482, None, "unsure"), (23.417, "forehand", 0.973, "forehand", "in"),
        (37.05, "none", 0.61, "backhand", "in"),  # the player says it was a stroke
        (40.226, "backhand_volley", 0.9, None, None), (43.5, "forehand", 0.78, "none", None),
        (46.81, "forehand", 0.83, None, "out"),
    ], holes=[(7.7, 8.05), (22.9, 22.965), (26.3, 35.2), (40.9, 41.6)], wrist="right", clock={"a": 1.00002, "b": 731.4, "status": "unverified"},
        away=[(19.1, 21.6), (30.0, 30.8), (33.2, 35.9)], marks=[5.2, 14.0, 34.5, 45.1])
    second = _web_input(rng, 2, 9100.5, 14.0, [(3.2, "forehand", 0.71, None, "in"), (6.75, "unknown", 0.44, "backhand", "net"), (10.4, None, None, "forehand", "out")],
                        holes=[(8.0, 8.4)], wrist="left", clock={"a": 1.0, "b": 0.0, "status": "failed"}, marks=[7.5])
    first, third = _with_devices(first), _film_only(rng, 3)
    # Begun on the Watch, which did not know yet that the player is left-handed.
    fourth = _web_input(rng, 4, 700.5, 6.0, [(2.5, "forehand", 0.9, None, "in")], holes=[(5.0, 5.1)], hand="left", wrist="left", clock={"a": 1.0, "b": 12.0, "status": "ok"}) | {"outcomes": [], "blocks": []}
    fourth["manifest"]["device"] = first["manifest"]["device"]
    with tempfile.TemporaryDirectory() as root:
        sessions = [web_folder(given, root) for given in (first, second, third, fourth)]
        expected = webexport.export(sessions, exported_at="2026-01-03T08:00:00Z", web_player=WEB_PLAYER)
    a, b, c, d = expected["sessions"]
    for given, session in zip((first, second, third, fourth), (a, b, c, d)):
        given["filmed"] = [s["id"] for s in session["strokes"] if s["filmed"]]
    assert [(s["kind"], s["outcome"]) for s in a["strokes"] if not s["filmed"]] == [("backhand_volley", None)] and not second["filmed"]
    curves = [s["curve"] for s in a["strokes"]]
    assert curves[0][0] is None and curves[0][-1] is not None and any(None in c for c in curves[1:])
    assert None in [s["x"] for s in a["strokes"]] and None in a["track"]["x"] and max(v or 0 for v in a["track"]["x"]) > 20
    assert [s["marked"] for s in a["strokes"]].count(True) == 3 and a["blocks"][0]["start_s"] is not None
    assert {s["wrist"] for s in a["strokes"]} == {None} == {s["snap_s"] for s in a["strokes"]}  # rotation alone does not tell which way is up
    assert not b["measures_swing"] and b["track"] is None and {s["curve"] for s in b["strokes"]} == {None} == {k["start_s"] for k in b["blocks"]}
    pulses = [s["bpm"] for s in a["strokes"]]
    assert None in pulses and 98 in pulses and a["energy_kcal"] == 42 and a["distance_watch_m"] == 813 and a["film_paused_s"] is None and len(a["devices"]) == 2 and a["plays"] and a["film_s"] > 0
    assert (b["devices"], b["heart"], b["energy_kcal"], b["distance_watch_m"], b["plays"], b["film_s"]) == ([], None, None, None, None, None)
    assert c["strokes"] == [] and c["duration_s"] is None and c["film_paused_s"] == 12.346 and c["sync_status"] is None and [p["sure"] for p in c["plays"]] == [True, False, True, False] and c["track"]
    assert first["manifest"]["device"]["placement"] == "right_wrist" and [x["devices"][0]["placement"] for x in (a, d)] == ["right_wrist", "left_wrist"] and d["measures_swing"]
    assert expected["answers"]["miss"]["n"] > 0 and expected["answers"]["trials"][0]["blocks_done"] > 0
    return {
        "note": "Synthetic. input.sessions[i]: `session`, `manifest`, `sync`, `strokes`, `labels`, `outcomes`, `positions`, `blocks` are the whole JSON files of one "
                "folder, `film` and `plays` too when the session has them; `frames` are some times of its pictures (video clock), `filmed` the strokes between them; a session filmed without a Watch has no `manifest`, `sync`, `strokes`, `samples`. `samples` holds columns t (s, Watch clock) and gyro_x, gyro_y, gyro_z (rad/s), every other channel is 0 and `manifest.chunks` is empty. "
                "`expected` is the exported file for all of input.sessions; `exported_at` and `source` differ by writer.",
        "input": {"web_player": WEB_PLAYER, "sessions": [first, second, third, fourth]}, "expected": expected,
    }


def _swing(rng, *, sweep: float, heading: float = 0.0, other_way: bool = False, jolt: float = 6.0, hole: tuple | None = None) -> np.ndarray:
    """2.6 s of a wrist that goes round `sweep` degrees to the left while it rises, and is jolted by a ball. The forearm goes with it."""
    t = np.round(50 + np.arange(260) * 0.01 + rng.uniform(-0.001, 0.001, 260), 5)

    def angles(u):
        ramp = 1 / (1 + np.exp(-u / 0.06))
        return heading + sweep * (ramp - 0.5), -20 + 45 * ramp, 60 - 70 / (1 + np.exp(-(u - 0.03) / 0.05))

    def place(u):
        azimuth, elevation, _ = np.radians(angles(u))
        ahead = np.radians(heading) + np.sign(sweep) * np.pi / 2
        reach = 0.55 * np.stack([np.cos(azimuth) * np.cos(elevation), np.sin(azimuth) * np.cos(elevation), np.sin(elevation)], axis=1)
        return reach + (0.25 * np.tanh(u / 0.15))[:, None] * abs(sweep) / 150 * np.array([np.cos(ahead), np.sin(ahead), 0])

    u, h = t - 51.3, 1e-3
    pull = (place(u + h) - 2 * place(u) + place(u - h)) / h**2 / wrist.GRAVITY
    turned = np.array([wrist.turns(np.radians([[0, 0, a]]))[0] @ wrist.turns(np.radians([[0, -e, 0]]))[0] @ wrist.turns(np.radians([[r, 0, 0]]))[0]
                       for a, e, r in zip(*angles(u))])
    if other_way:
        turned = turned @ np.diag([-1.0, -1.0, 1.0])
    # The rate that carries each sample to the next, split evenly over the two.
    between = np.einsum("nji,njk->nik", turned[:-1], turned[1:])
    axis = np.stack([between[:, 2, 1] - between[:, 1, 2], between[:, 0, 2] - between[:, 2, 0], between[:, 1, 0] - between[:, 0, 1]], axis=1) / 2
    rate = axis / np.diff(t)[:, None]
    s = np.zeros(len(t), dtype=formats.SAMPLE)
    s["t"], s["seq"] = t, np.arange(len(t))
    s["gyro"] = np.round(np.concatenate([rate[:1], (rate[1:] + rate[:-1]) / 2, rate[-1:]]) + rng.normal(0, 0.01, (len(t), 3)), 4)
    s["gravity"] = np.round(-turned[:, 2, :], 5)
    felt = np.einsum("nji,nj->ni", turned, pull) + rng.normal(0, 0.03, (len(t), 3))
    hit = 130 + 2
    felt[hit] += jolt * np.array([0.3, 0.8, 0.52])
    felt[hit + 1] -= 1.2 * jolt * np.array([0.3, 0.8, 0.52])  # it rings, and the ringing is the larger part
    s["acc"] = np.round(-felt, 4)
    return s if hole is None else s[(u < hole[0]) | (u > hole[1])]


def wrists(rng) -> dict:
    cases = []

    def add(name, side, there, snapped=True, held=True, hand="right", **how):
        s = _swing(rng, **how)
        made = wrist.make(s["t"], window.channels(s, "right")[0], s["gyro"], 51.3, side, hand)
        assert (made["wrist"] is not None, made["snap_s"] is not None, made["height_deg"] is not None) == (there, there and snapped, there and snapped and held), name
        cases.append({"name": name, "samples": {"t": s["t"].tolist()} | {c: np.round(s[c].astype(float), 5).tolist() for c in ("acc", "gyro", "gravity")},
                      "center": 51.3, "side": side, "hand": hand, "expected": made})

    add("a forehand", 1, True, sweep=150, heading=40)
    add("the Watch worn the other way round", -1, True, sweep=150, heading=170, other_way=True)
    add("a backhand", 1, True, sweep=-140, heading=-75)
    add("the forehand of a left-handed player", 1, True, sweep=-150, heading=10, hand="left")
    add("no ball: the fastest turn stands in", 1, True, snapped=False, sweep=150, heading=0, jolt=0.5)
    add("which way the hand is cannot be told", 0, True, held=False, sweep=150, heading=0)
    add("samples missing", 1, False, sweep=150, heading=0, hole=(0.5, 0.58))
    add("the wrist goes nowhere on the level", 1, False, sweep=1, heading=0)
    sides = [{"force_x": _f32(v), "expected": wrist.hand_side(np.array([[x, 0, 0] for x in v]).reshape(-1, 3))} for v in ([-0.9, -0.5, 0.2], [0.7, 0.6], [0.1, -0.4], [])]
    assert [p["expected"] for p in sides] == [1, -1, 0, 0]
    points, pull = np.zeros((wrist.COUNT, 3)), np.zeros(wrist.COUNT)
    points[:3], pull[:3] = [[0.1, -0.1, 0.006], [0.102, 0.9, -0.0019], [0.1059, 0.9, 0]], [0.09, 0.11, 99]  # halves, a step too long, a pull too hard
    return {"cases": cases, "sides": sides, "pack": {"points": points[:3].tolist(), "pull": pull[:3].tolist(), "expected": wrist.pack(wrist.Path(points[:3], pull[:3]))}}


def _ways(rng, plan: list[tuple[int, int]]) -> tuple[np.ndarray, list[int], list[str]]:
    """Made-up paths of two ways of hitting: `plan` says how many of each a session has."""
    rows, ends = [], []
    u = wrist.GRID
    for one, two in plan:
        for low in rng.permutation([False] * one + [True] * two):
            wide, rise, push = 0.6 + 0.05 * rng.normal(), (-0.5 if low else 0.9) + 0.18 * rng.normal(), (3.2 if low else 6.0) + 0.5 * rng.normal()
            turn = push / wide * u
            bend = 0.03 * rng.normal(size=3) * np.sin(3 * u + rng.uniform(0, 6))[:, None]
            points = np.stack([-wide * (1 - np.cos(turn)), wide * np.sin(turn), rise * u + 0.8 * u * np.abs(u)], axis=1) + bend
            rows.append(wrist.pack(wrist.Path(points - points[wrist.CENTER], 4 + 9 * np.exp(-0.5 * (u / 0.02) ** 2))))
        ends.append(len(rows))
    return rows, ends


def group_cases(rng) -> dict:
    cases = []

    def add(name, plan, state, count):
        rows, ends = _ways(rng, plan)
        shapes = np.array([groups.shape(wrist.unpack(r)) for r in rows])
        found, learnt = groups.learn(shapes, ends)
        assert (found, len(learnt)) == (state, count), (name, found, len(learnt))
        cases.append({"name": name, "wrists": rows, "ends": ends, "expected": {"state": found, "letters": groups.letters(shapes, learnt)}})

    add("two ways", [(25, 6), (20, 12), (22, 9)], "split", 2)
    add("one way", [(30, 0), (28, 0), (20, 0)], "one", 1)
    add("too few to tell", [(12, 0), (13, 0)], "few", 1)
    add("the second way comes later and overtakes the first, which keeps its letter", [(35, 0), (5, 30), (5, 40)], "split", 2)
    return {"cases": cases}


def advice_cases(rng) -> dict:
    """Seasons with one weak spot each, and what the page and the app both have to say about them."""
    cases = []

    def stroke(chance, i: int, t: float, only: str | None = None) -> dict:
        kind = only or str(rng.choice(["forehand", "backhand", "overhead", "forehand_volley"], p=[0.45, 0.4, 0.1, 0.05]))
        depth = float(np.round(rng.normal(1.1, 0.8), 3))
        way = {"forehand": "right-forehand-", "backhand": "right-backhand-"}.get(kind)
        way = None if way is None else "odd" if rng.random() < 0.04 else way + ("B" if rng.random() < 0.35 else "A")
        miss = rng.random() < chance(kind, losses.zone(depth), way)
        return {"id": str(i), "t": round(t, 2), "kind": kind, "way": way, "depth_m": depth, "run_mps": round(float(rng.gamma(2, 0.7)), 2),
                "outcome": (str(rng.choice(["net", "out"])) if miss else "in"), "marked": bool(rng.random() < 0.03), "can_watch": bool(rng.random() < 0.9)}

    def add(name, chance, expected, count=8, each=60, change=lambda number, s: s, only=None, hand=None) -> None:
        sessions = []
        for number in range(count):
            t = np.cumsum(rng.uniform(3, 12, each))
            sessions.append([change(number, stroke(chance, i, at, only)) for i, at in enumerate(t)])
        hands = [hand(number) if hand else "right" for number in range(count)]
        rows = [[losses.Stroke(**s, hand=held) for s in session] for held, session in zip(hands, sessions)]
        found, last = losses.lost(rows), rows[-1]
        top = found.top
        said = (found.grade, (top.scope, *([top.hand] if hand else []), top.kind, top.zone, top.way) if found.found else found.why)
        assert said == expected, (name, said, found.r)
        lost = {"grade": found.grade, "why": found.why, "need": found.need, "n": found.n, "k": found.k, "tests": len(found.cells),
                "top": top and {"scope": top.scope, "hand": top.hand, "kind": top.kind, "zone": top.zone, "way": top.way, "n": top.n, "k": top.k, "score": top.score},
                "d": found.r.d, "lo": found.r.lo, "hi": found.r.hi, "p": found.r.p, "sessions": found.r.sessions, "same": found.r.same}
        columns = [({"hand": held} if hand else {}) | {key: [s[key] for s in session] for key in session[0]} for held, session in zip(hands, sessions)]
        cases.append({"name": name, "sessions": columns, "expected": {"lost": lost, "next": found.next(), "review": [list(r) for r in losses.review(last, found)], "rates": losses.rates(last)}})

    def bare(_, s):
        return s | {"outcome": None}

    def crowded(_, s):
        """Eight forehands in nine from 1-2 m behind the baseline, and half of those missed."""
        if s["kind"] != "forehand":
            return s
        i, rare = int(s["id"]), int(s["id"]) % 9 == 0
        return s | {"way": None, "depth_m": 0.5 if rare else 1.5, "outcome": "out" if i % 2 and not rare else "in"}

    def alike(_, s):
        """Eight strokes in nine are forehands from one place, and half of those missed."""
        i, rare = int(s["id"]), int(s["id"]) % 9 == 0
        return s | {"kind": "backhand" if rare else "forehand", "way": None, "depth_m": 0.5, "outcome": "out" if i % 2 and not rare else "in"}

    add("backhands from 1-2 m behind the baseline", lambda k, z, w: 0.6 if (k, z) == ("backhand", "mid") else 0.15, ("clear", ("zone", "backhand", "mid", None)), count=12)
    add("every backhand", lambda k, z, w: 0.5 if k == "backhand" else 0.12, ("clear", ("kind", "backhand", None, None)), count=14)
    add("one way of hitting a forehand", lambda k, z, w: 0.55 if w == "right-forehand-B" else 0.15, ("hint", ("way", "forehand", None, "right-forehand-B")), count=14)
    add("only serves are missed more: they are not looked at", lambda k, z, w: 0.6 if k == "overhead" else 0.2, ("few", "strokes"))
    add("a weak spot before the first milestone", lambda k, z, w: 0.6 if (k, z) == ("backhand", "mid") else 0.15, ("few", "strokes"), count=4)
    add("sessions after the last milestone wait for the next one", lambda k, z, w: 0.15, ("clear", ("kind", "backhand", None, None)), count=15,
        change=lambda number, s: s | {"outcome": "out" if s["kind"] == "backhand" and (int(s["id"]) % 2 == 0) == (number < 10) else "in"})
    add("a hint", lambda k, z, w: 0.5 if (k, z) == ("backhand", "mid") else 0.18, ("hint", ("zone", "backhand", "mid", None)), count=10, each=66)
    add("no positions", lambda k, z, w: 0.45 if k == "backhand" else 0.15, ("hint", ("kind", "backhand", None, None)), change=lambda _, s: s | {"depth_m": None, "way": None})
    add("backhands scored only when missed, in every other session", lambda k, z, w: 0.2, ("few", "strokes"),
        change=lambda number, s: s | {"outcome": None} if number % 2 and s["kind"] == "backhand" and s["outcome"] == "in" else s)
    add("a weak spot of long ago", lambda k, z, w: 0.2, ("none", None), count=52, each=24,
        change=lambda number, s: s | {"outcome": "out"} if number < 5 and s["kind"] == "backhand" else s)
    add("nothing scored yet", lambda k, z, w: 0.2, ("few", "results"), count=2, change=bare)
    add("one kind from one place", lambda k, z, w: 0.3, ("few", "cells"), count=3, only="forehand", change=lambda _, s: s | {"depth_m": 0.5, "way": None})
    add("two sessions", lambda k, z, w: 0.6 if k == "backhand" else 0.1, ("few", "sessions"), count=2)
    add("nearly every forehand is from one place: that place is not a cell of its own", lambda k, z, w: 0.12, ("clear", ("kind", "forehand", None, None)), count=10, change=crowded)
    add("nearly every stroke is a forehand: forehands are not a cell of their own", lambda k, z, w: 0.05, ("few", "cells"), count=6, change=alike)
    add("a miss at 1.997 m/s is on the run", lambda k, z, w: 0.1, ("few", "results"), count=1, each=14,
        change=lambda _, s: s | {"marked": False, "way": None, "can_watch": True} | ({"run_mps": 1.997, "outcome": "out"} if s["id"] == "3" else {"run_mps": 0.5}))
    add("half of the backhands are not in the film and have no result", lambda k, z, w: 0.7 if k == "backhand" else 0.1, ("hint", ("kind", "backhand", None, None)), each=70,
        change=lambda _, s: s | ({"filmed": False, "outcome": None} if s["kind"] == "backhand" and int(s["id"]) % 2 else {"filmed": int(s["id"]) % 7 != 0}))

    def turns(number: int) -> str:
        return "left" if number % 2 else "right"

    def own_side(weak: float, rest: float, hand):
        """Each hand misses more on its backhand side: forehands of the left hand, backhands of the right."""
        def change(number, s):
            if s["kind"] not in ("forehand", "backhand"):
                return s
            held = hand(number)
            chance = weak if (held == "left") == (s["kind"] == "forehand") else rest
            return s | {"way": None, "outcome": "out" if rng.random() < chance else "in"}
        return change

    def left_ways(hand):
        return lambda number, s: s | {"way": s["way"] and s["way"].replace("right", hand(number))}

    def quarter(number: int) -> str:
        return "left" if number % 4 == 3 else "right"

    add("two hands, every other session, each weak on its backhand side", lambda k, z, w: 0.15, ("hint", ("kind", "left", "forehand", None, None)), count=12, each=48, hand=turns,
        change=own_side(0.7, 0.08, turns))
    add("two hands, one session in four with the left", lambda k, z, w: 0.15, ("clear", ("kind", "right", "backhand", None, None)), count=12, each=48, hand=quarter,
        change=own_side(0.7, 0.08, quarter))
    add("two hands, the groups of each hand apart", lambda k, z, w: 0.8 if w == "right-forehand-B" else 0.12, ("clear", ("way", "right", "forehand", None, "right-forehand-B")), count=12, each=48,
        hand=turns, change=left_ways(turns))
    add("only the left hand", lambda k, z, w: 0.6 if (k, z) == ("backhand", "mid") else 0.15, ("clear", ("zone", "left", "backhand", "mid", None)), count=12, each=48,
        hand=lambda _: "left", change=left_ways(lambda _: "left"))
    edges = [-0.004, -0.006, 0.994, 0.995, 1.994, 1.995, None]
    return {"cases": cases, "zones": [{"depth_m": d, "expected": losses.zone(d)} for d in edges]}


def question_cases(rng) -> dict:
    """One season, then the same one with a single thing changed each time. To stay small, every case after the first writes only the
    columns that differ from the session at the same place in the first."""
    ground, drill = ("forehand", "backhand"), "Crosscourt"
    states = {("right", "forehand"): ("split", "A"), ("right", "backhand"): ("split", "B"), ("right", "overhead"): ("one", "A"), ("right", "forehand_volley"): ("few", "A")}

    def session(number: int, each: int = 88) -> dict:
        strokes, t, again = [], rng.uniform(1, 9), False
        for _ in range(each):
            kind = "overhead" if again else str(rng.choice(["forehand", "backhand", "overhead", "forehand_volley", "unknown"], p=[0.46, 0.35, 0.08, 0.07, 0.04]))
            seen, filmed = rng.random() > 0.05, bool(rng.random() > 0.03)
            outcome = str(rng.choice(["in", "net", "out", "unsure"], p=[0.74, 0.12, 0.11, 0.03])) if filmed and rng.random() > 0.03 else None
            jolt, ways = rng.random() > 0.03, {"forehand": "AB", "backhand": "BA"}.get(kind, "AA")
            strokes.append({
                "t": round(t, 3), "kind": kind, "outcome": outcome, "filmed": filmed, "depth_m": round(float(rng.normal(1.1, 0.8)), 2) + 0.0 if seen else None,
                "run_mps": round(float(rng.gamma(2, 0.7)), 2) if seen and rng.random() > 0.04 else None,
                "group": None if kind == "unknown" else "blind" if not jolt else "odd" if rng.random() < 0.04 else ways[int(rng.random() < 0.35)],
                "turn_dps": round(float(900 * np.exp(rng.normal(0, 0.15))), 1) if jolt and kind in ground else None})
            again = kind == "overhead" and outcome in ("net", "out") and not again and rng.random() < 0.7
            t += rng.uniform(7, 14) if again else rng.uniform(1.5, 4.8) if rng.random() < 0.6 else rng.uniform(35, 50) if number % 2 == 0 else rng.uniform(6, 20)
        # Every other session lasts longer than twenty minutes.
        return {"started_at_ms": 1_767_250_000_000 + number * 259_200_000, "hand": "right", "drill": drill if number % 2 == 0 else "Match", "strokes": strokes}

    first, cases = [session(number) for number in range(16)], []
    keys = tuple(first[0]["strokes"][0])

    def add(name, expected, change=lambda s, session: {}, around=lambda number, session: {}, count=16, states=states) -> None:
        sessions = []
        for number, s in enumerate(first[:count]):
            s = s | around(number, s)
            sessions.append(s | {"strokes": [q | change(q, s | {"number": number, "i": i}) for i, q in enumerate(s["strokes"])]})
        season = questions.Season([questions.Session(s["started_at_ms"], s["drill"], [questions.Stroke(id="", hand=s["hand"], **q) for q in s["strokes"]]) for s in sessions], states)
        answer = {"chase": season.chase(), "tired": season.tired(), "places": season.places()}
        chase, tired = answer["chase"], answer["tired"]
        said = (chase["grade"], chase["why"]), (tired["grade"], tired["why"] or tired["measure"], tired["from"])
        assert said == expected, (name, said, chase, {k: v for k, v in tired.items() if k != "bins"})
        columns = [{k: s[k] for k in ("started_at_ms", "hand", "drill")} | {k: [q[k] for q in s["strokes"]] for k in keys} for s in sessions]
        if cases:
            columns = [{k: v for k, v in s.items() if v != old[k]} for s, old in zip(columns, cases[0]["sessions"])]
        cases.append({"name": name, "states": [{"hand": h, "kind": k, "state": s, "usual": u} for (h, k), (s, u) in states.items()], "sessions": columns, "expected": answer})

    def missed(chance):
        """A new result for every ground stroke that has one."""
        return lambda q, s: {"outcome": "net" if rng.random() < chance(q, s) else "in"} if q["kind"] in ground and q["outcome"] else {}

    def other_way(q, _):
        if q["group"] not in ("A", "B") or q["kind"] not in ground or not q["outcome"]:
            return {}
        other = (q["group"] == "A") == (q["kind"] == "backhand")
        return {"run_mps": q["run_mps"] and float(rng.choice([0.5, 1.5, 2.5], p=[0.2, 0.1, 0.7] if other else [0.6, 0.1, 0.3])),
                "outcome": "out" if rng.random() < (0.6 if other else 0.1) else "in"}

    def turn(name):
        return lambda number, s: {name[0]: name[1]} if number % 2 else {}

    both = states | {("left", kind): v for (_, kind), v in states.items()}
    unsure = states | {("right", "backhand"): ("unsure", "B")}
    add("an ordinary season", (("none", None), ("none", "main", None)))
    add("before the first milestone", (("few", "sessions"), ("few", "short", None)), lambda q, s: {"run_mps": 2.5 if s["i"] % 2 else 0.5}, count=2)
    add("nothing seen with too few strokes means too early", (("few", "strokes"), ("none", "miss", None)), count=8)
    add("hardly ever on the run", (("few", "running"), ("none", "main", None)), lambda q, s: {"run_mps": 1.5} if (q["run_mps"] or 0) >= 2 and s["number"] else {})
    add("running is missed much more", (("clear", None), ("none", "miss", None)), missed(lambda q, s: 0.5 if (q["run_mps"] or 0) >= 2 else 0.12))
    add("another swing on the run, and that swing is missed more", (("clear", None), ("none", "miss", None)), other_way)
    add("no film", (("few", "video"), ("none", "miss", None)), lambda q, s: {"run_mps": None, "depth_m": None}, count=10)
    add("no results", (("few", "results"), ("none", "turn", None)), lambda q, s: {"outcome": None}, count=10)
    add("most sessions scored only in part", (("few", "scored"), ("none", "turn", None)), lambda q, s: {"outcome": None} if s["number"] % 4 and q["outcome"] == "in" and s["i"] % 5 else {}, count=7)
    add("both hands", (("clear", None), ("none", "main", None)), missed(lambda q, s: 0.5 if (q["run_mps"] or 0) >= 2 else 0.12), turn(("hand", "left")), states=both)
    add("misses more in the last minutes", (("none", None), ("clear", "miss", 20)), missed(lambda q, s: 0.7 if q["t"] > 1200 else 0.1))
    add("swings softer the longer it lasts, one kind with its ways unsure", (("none", None), ("hint", "turn", 10)),
        lambda q, s: {"turn_dps": q["turn_dps"] and round(q["turn_dps"] * (1 - 0.3 * q["t"] / 1500), 1)}, states=unsure)
    add("gives up the usual swing towards the end", (("none", None), ("clear", "main", 10)),
        lambda q, s: {"group": ("A" if q["kind"] == "backhand" else "B") if rng.random() < q["t"] / 1500 else ("B" if q["kind"] == "backhand" else "A")} if q["kind"] in ground and q["group"] in ("A", "B") else {})
    add("only short sessions", (("few", "strokes"), ("few", "short", None)), lambda q, s: {"t": round(q["t"] * 0.4, 3)}, count=8)
    add("no wrist paths: no groups, no swing", (("none", None), ("none", "miss", None)), lambda q, s: {"group": None, "turn_dps": None}, states={})
    add("feeds: a ball right after every miss", (("few", "strokes"), ("none", "miss", None)), lambda q, s: {"t": float(s["i"] * 3 + s["i"] // 30 * 600)}, count=8)
    add("sessions without a name", (("few", "strokes"), ("few", "drill", None)), around=lambda number, s: {"drill": None} if number % 4 else {}, count=10)
    add("two drills with as many long sessions: the first one", (("none", None), ("none", "turn", None)), around=lambda number, s: {"drill": "Match"} if number % 4 == 2 else {})
    add("long sessions with too few ground strokes", (("few", "strokes"), ("few", "played", None)), lambda q, s: {"kind": "unknown", "group": None, "turn_dps": None} if s["i"] % 4 == 0 else {}, count=8)

    def far_apart(q, s):
        """Nearly all that is known comes from one session: one runs in it, and it lasts eight times as long."""
        runs = s["i"] % 2 if s["number"] == 0 else s["number"] < 3 and 40 <= s["i"] < 45
        return {"run_mps": 2.5 if runs else 0.5, "t": round(q["t"] * 8, 3) if s["number"] == 0 else q["t"]}

    def helped(q, _):
        """The other swing is missed less, and is used on the run."""
        if q["group"] not in ("A", "B") or q["kind"] not in ground or not q["outcome"] or not q["run_mps"]:
            return {}
        usual, other = "AB" if q["kind"] == "forehand" else "BA"
        runs = rng.random() < 0.5
        group = other if rng.random() < (0.75 if runs else 0.1) else usual
        chance = {(0, 0): 0.35, (1, 0): 0.75, (0, 1): 0.05, (1, 1): 0.3}[int(runs), int(group == other)]
        return {"run_mps": 2.5 if runs else 0.5, "group": group, "outcome": "out" if rng.random() < chance else "in"}

    def each_its_own(q, s):
        """From the third session on, one swing for running and the other for standing."""
        if q["kind"] not in ground or s["number"] < 2:
            return {}
        return {"run_mps": 2.5 if s["i"] % 2 else 0.5, "group": "AB"[s["i"] % 2] if q["kind"] == "forehand" else "BA"[s["i"] % 2]}

    add("a range wider than everything", (("none", None), ("none", "miss", None)), far_apart)
    add("another swing helps on the run, the same swing is missed more", (("clear", None), ("none", "miss", None)), helped)
    add("the same swing both ways in two sessions only", (("none", None), ("none", "miss", None)), each_its_own)
    add("backhands scored only in part: no rate from any place", (("few", "strokes"), ("none", "main", None)),
        lambda q, s: {"outcome": None} if q["kind"] == "backhand" and q["outcome"] == "in" and s["number"] > 1 and s["i"] % 5 else {})
    add("every session says exactly the same", (("few", "strokes"), ("none", "miss", None)),
        lambda q, s: first[0]["strokes"][s["i"]] | {"t": round(first[0]["strokes"][s["i"]]["t"] + 7.1 * s["number"], 3)}, count=8)
    return {"cases": cases}


def health_cases(rng) -> dict:
    """Sessions as they are exported, only the keys that count here."""
    nothing = dict.fromkeys(("duration_s", "gap_s", "film_s", "film_paused_s", "energy_kcal", "distance_watch_m", "heart", "track"))

    def beats(*readings):
        return {"t": [float(t) for t, _ in readings], "bpm": [bpm for _, bpm in readings]}

    def way(*places):
        return {"step_s": 0.5, "from_s": 1.5, "x": [p and p[0] for p in places], "y": [p and p[1] for p in places]}

    at = np.cumsum(rng.uniform(4, 6, 24)).round(3)
    pulse = beats(*zip(at.tolist(), np.clip(120 + np.cumsum(rng.normal(0, 11, 24)), 70, 195).round().astype(int).tolist()))
    walk = np.cumsum(rng.normal(0, 0.7, (24, 2)), axis=0).round(2) + 0.0
    whole = nothing | {"duration_s": 312.4, "gap_s": 1.25, "film_s": 330.5, "film_paused_s": 40.0, "energy_kcal": 47, "distance_watch_m": 412,
                       "heart": pulse, "track": way(*[None if 9 <= i < 12 or i == 18 else p for i, p in enumerate(walk.tolist())])}
    old = nothing | {"duration_s": 60.0, "gap_s": 0.0}
    alone = nothing | {"film_s": 900.5, "film_paused_s": 120.25, "track": way([0.0, 0.0], [3.0, 4.0], [3.0, 4.0])}
    # One reading a second, two at each edge of a zone; then a hole, and a last one that lasts no time.
    edges = [(i, bpm) for i, bpm in enumerate((0, 99, 100, 119, 120, 139, 140, 159, 160, 179, 180, 200, 230))] + [(40, 150), (55, 150), (70.001, 150)]
    cases = [
        ("a whole session", 187, [whole]), ("nobody gave a highest heart rate", None, [whole]), ("nothing was measured", 187, [nothing]),
        ("an old recording has only its length", 187, [old]), ("without a Watch", 187, [alone]), ("filmed without a Watch and never paused", 187, [alone | {"film_paused_s": None}]),
        ("the edges of the zones", 200, [nothing | {"heart": beats(*edges)}]), ("one reading lasts no time", 200, [nothing | {"heart": beats((3, 120))}]),
        ("places that are never next to each other", 187, [nothing | {"track": way([1.0, 1.0], None, [2.0, 2.0], None)}]),
        ("a gap longer than the recording", 187, [old | {"gap_s": 61.0}]),
        ("several sessions", 187, [whole, nothing, old, alone, old | {"energy_kcal": 0, "distance_watch_m": 0, "heart": beats((1, 90), (2, 171), (30, 101))}]),
        ("no session", 187, []),
    ]
    people = [(None, None), (185, None), (185, 1980), (None, 1980), (119, 1980), (231, None), (120, None), (230, None), (None, 2026), (None, 1926), (None, 1925), (None, 2027), (None, 0), (None, -5)]
    return {
        "cases": [{"name": name, "hr_max": highest, "sessions": sessions,
                   "expected": {"sessions": [health.session(s, highest) for s in sessions], "total": health.total(sessions, highest)}} for name, highest, sessions in cases],
        "max": [{"own": own, "birth_year": born, "year": 2026, "expected": health.hr_max(own, born, 2026)} for own, born in people],
    }


BUILDERS = {"motion": motion, "peaks": peaks, "window": window_case, "claps": claps, "sync": clocks,
            "homography": homography, "track": tracks, "miss": misses, "trial": trials, "unusual": unusual_cases, "scan": scans,
            "web-export": web_export, "hands": hand_cases, "plays": play_cases, "wrist": wrists, "groups": group_cases, "advice": advice_cases,
            "health": health_cases, "recovery": recovery, "questions": question_cases}


def write_all(directory: Path) -> list[Path]:
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    paths = []
    for i, (name, build) in enumerate(BUILDERS.items()):
        path = directory / f"{name}.json"
        # Each file has its own stream, so changing one leaves the others alone.
        value = build(np.random.default_rng([2026, i]))
        path.write_text(json.dumps(value, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")
        paths.append(path)
    return paths
