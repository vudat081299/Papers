"""Deterministic synthetic sessions with known ground truth. Nothing here is a measurement.

Every session says so: session.json has drill = "synthetic", and truth.json holds the answers.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
from scipy.io import wavfile

from . import config, court, devices, formats
from .fixtures import camera_points
from .stats import trial_plan

DRILL = "synthetic"
AUDIO_RATE = 8000
CEILING = config.GYRO_LIMIT_DPS * np.pi / 180  # rad/s per axis
CLAP = (0.0, 0.5, 1.7)
RAD = np.pi / 180

# kind: (peak dps, pulse width s, gyro direction, acceleration direction x g)
TEMPLATES = {
    "forehand": (1500, 0.085, (0.35, 0.45, 0.82), (2.5, 1.2, 0.4)),
    "backhand": (1500, 0.090, (-0.30, -0.50, -0.81), (-1.0, 2.6, 0.6)),
    "forehand_volley": (900, 0.075, (0.75, 0.55, 0.36), (1.8, -0.8, 1.2)),
    "backhand_volley": (1100, 0.070, (-0.80, 0.30, -0.52), (-1.6, -1.0, 1.4)),
    "overhead": (1750, 0.075, (0.25, -0.93, 0.28), (0.8, 0.6, -3.4)),
}


@dataclass
class Settings:
    strokes: int = 120
    forehand_share: float = 0.6
    clock_a: float = 1 + 3e-5
    clock_b: float = 7421.3
    run_effect: float = 1.0
    depth_effect: float = 0.3
    base_miss: float = -1.1
    trial_effect: float | None = None  # logit change of the miss chance with the new way
    unsure: float = 0.04
    claps: int = 3
    audio: bool = True
    video_fps: int = 60
    gap_at: float | None = None  # seconds after the start; drops 0.4 s of samples


def _player(player: str) -> dict:
    """A stable swing style per player: amplitude, tempo and a small tilt of the watch."""
    rng = np.random.default_rng([sum(ord(c) * 31**i for i, c in enumerate(player)) % 2**32, 5])
    axis = rng.normal(size=3)
    axis /= np.linalg.norm(axis)
    angle = rng.normal(0, 0.18)
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    tilt = np.eye(3) + np.sin(angle) * k + (1 - np.cos(angle)) * k @ k
    return {"scale": rng.uniform(0.8, 1.2), "tempo": rng.uniform(0.9, 1.12), "tilt": tilt}


def _add(target, t, center, width, vector, span=4.0):
    lo, hi = np.searchsorted(t, [center - span * width, center + span * width])
    target[lo:hi] += np.exp(-(((t[lo:hi] - center) / width) ** 2))[:, None] * vector


def _timeline(rng, settings) -> tuple[np.ndarray, np.ndarray, list[float], float]:
    """Stroke times, twirl times, clap starts, total length; all from the session start."""
    now, strokes, twirls, claps = 4.0, [], [], []
    clap_after = {round(settings.strokes * k / max(settings.claps - 1, 1)) for k in range(settings.claps)}
    for i in range(settings.strokes + 1):
        if i in clap_after:
            claps.append(now)
            now += 6.0
        if i == settings.strokes:
            break
        strokes.append(now)
        gap = rng.uniform(2.8, 5.0)
        if rng.random() < 0.2:
            gap += 3.0
            twirls.append(now + gap / 2)
        now += gap
    return np.array(strokes), np.array(twirls), claps, now + 3.0


def _motion(rng, settings, style, t0, times, kinds, twirls, claps, length):
    n = int(length * config.SAMPLE_RATE)
    t = t0 + np.arange(n) / config.SAMPLE_RATE + rng.normal(0, 2e-4, n)
    phase = 2 * np.pi * 1.8 * (t - t0)
    walk = (0.5 + 0.5 * np.sin((t - t0) / 7))[:, None]
    gyro = rng.normal(0, 8 * RAD, (n, 3)) + walk * np.c_[np.sin(phase), np.cos(phase), np.sin(phase / 2)] * 45 * RAD
    acc = rng.normal(0, 0.03, (n, 3)) + walk * np.c_[np.sin(2 * phase), np.cos(phase), np.sin(2 * phase + 1)] * 0.18
    peaks = []
    for s, kind in zip(times, kinds):
        dps, width, spin, push = TEMPLATES[kind]
        dps *= style["scale"] * rng.lognormal(0, 0.10)
        width *= style["tempo"] * rng.lognormal(0, 0.06)
        spin = style["tilt"] @ (np.array(spin) / np.linalg.norm(spin) + rng.normal(0, 0.07, 3))
        push = style["tilt"] @ np.array(push) * rng.lognormal(0, 0.12)
        _add(gyro, t, t0 + s, width, spin * dps * RAD)
        _add(gyro, t, t0 + s - 0.42 * style["tempo"], width * 1.8, -spin * dps * 0.18 * RAD)
        _add(acc, t, t0 + s - 0.02, width, push)
        _add(acc, t, t0 + s + 0.01, 0.012, push * 0.6)
        peaks.append(dps * np.linalg.norm(spin))
    for s in twirls:
        _add(gyro, t, t0 + s, rng.uniform(0.12, 0.22), np.array([1.0, 0.15, 0.1]) * rng.uniform(420, 950) * RAD)
    for s in claps:
        for d in CLAP:
            _add(acc, t, t0 + s + d, 0.018, np.array([0.5, 0.3, 0.9]) * rng.uniform(4.0, 5.5))
    samples = np.zeros(n, dtype=formats.SAMPLE)
    saturated = np.abs(gyro).max(axis=1) >= CEILING
    samples["t"], samples["seq"] = t, np.arange(n)
    samples["acc"], samples["gyro"] = acc, np.clip(gyro, -CEILING, CEILING)
    samples["gravity"], samples["quat"] = (0, 0, -1), rng.uniform(-0.3, 0.3, (n, 3))
    samples["flags"] = np.where(saturated, config.FLAG_SATURATED, 0)
    if settings.gap_at is not None:
        keep = (t < t0 + settings.gap_at) | (t > t0 + settings.gap_at + 0.4)
        samples = samples[keep]
        samples["flags"][np.flatnonzero(np.diff(samples["t"]) > config.GAP_SECONDS) + 1] |= config.FLAG_GAP
    return samples, np.array(peaks)


def _audio(rng, times, claps, start, length):
    """Noise floor, loud claps and quieter ball hits. All times are on the video clock."""
    x = rng.normal(0, 0.003, int(length * AUDIO_RATE))
    decay = np.exp(-np.arange(int(0.08 * AUDIO_RATE)) / (0.012 * AUDIO_RATE))
    hits = [(c + d, 0.8) for c in claps for d in CLAP] + [(s, rng.uniform(0.15, 0.4)) for s in times]
    for at, height in hits:
        i = int((at - start) * AUDIO_RATE)
        if 0 <= i and i + len(decay) < len(x):
            x[i : i + len(decay)] += height * decay * rng.uniform(-1, 1, len(decay))
    return (np.clip(x, -1, 1) * 32767).astype(np.int16)


def _movement(rng, times, running, length):
    """Way points before and after each stroke; returns stroke positions and a 10 Hz path."""
    speed = np.where(running, rng.uniform(2.6, 3.6, len(times)), rng.uniform(0.0, 0.4, len(times)))
    x = -(0.5 + 0.9 * running + rng.normal(0, 0.6, len(times)))
    y = rng.uniform(2.5, 8.5, len(times))
    direction = np.where(y > 5.485, 1.0, -1.0)
    at_t, at_y = [0.0], [5.485]
    at_x = [-0.5]
    for s, v, px, py, d in zip(times, speed, x, y, direction):
        at_t += [s - 1.1, s + 0.4]
        at_x += [px, px]
        at_y += [py - d * v * 1.1, py + d * v * 0.4]
    t = np.arange(0, length, 0.1)
    return speed, np.c_[x, y], t, np.c_[np.interp(t, at_t, at_x), np.interp(t, at_t, at_y)]


def _heart(rng, times, length, t0) -> list[dict]:
    """A reading every five seconds or so: up while the ball is in play, slowly down in the breaks."""
    t, bpm, out = 2.0, 95.0, []
    while t < length:
        busy = float(np.sum((times > t - 20) & (times <= t))) / 5
        bpm += (100 + 55 * min(busy, 1) - bpm) * 0.12 + rng.normal(0, 1.2)
        out.append({"t": round(t0 + t, 3), "bpm": int(round(bpm))})
        t += rng.uniform(4.5, 5.5)
    return out


def _devices(session_id: str, settings: Settings) -> tuple[dict, dict]:
    """The Watch and the camera of a made-up session; the ids only look like the ones of real devices."""
    rate = config.SAMPLE_RATE
    watch = [devices.channel("acceleration", rate), devices.channel("rotation", rate, config.GYRO_LIMIT_DPS), devices.channel("gravity", rate),
             devices.channel("attitude", rate), devices.channel("heart_rate"), devices.channel("energy"), devices.channel("distance")]
    film = [devices.channel("video", settings.video_fps, 1080)] + ([devices.channel("audio", AUDIO_RATE)] if settings.audio else [])
    ids = [str(uuid.uuid5(uuid.UUID(session_id), name)) for name in ("watch", "phone")]
    return (devices.block(ids[0], "watch", "right_wrist", watch, model="synthetic", axes="core_motion"),
            devices.block(ids[1], "phone", "tripod", film, model="synthetic"))


def _moment(minutes: float) -> datetime:
    return datetime(2026, 1, 1, 8, tzinfo=timezone.utc) + timedelta(minutes=minutes)


def _stamp(minutes: float) -> float:
    return _moment(minutes).timestamp()


def make_session(root, seed: int, player: str = "synthetic-1", day: int = 0, settings: Settings | None = None, trial_sessions: int = 1) -> dict:
    """Write one complete folder under `root` and return its truth. A trial runs over `trial_sessions` sessions."""
    settings = settings or Settings()
    rng = np.random.default_rng([seed, day, sum(player.encode())])
    session_id = str(uuid.UUID(bytes=rng.bytes(16), version=4))
    folder = Path(root) / session_id
    folder.mkdir(parents=True, exist_ok=True)
    times, twirls, claps, length = _timeline(rng, settings)
    n = len(times)
    others = [k for k in TEMPLATES if k != "forehand"]
    kinds = np.where(rng.random(n) < settings.forehand_share, "forehand", rng.choice(others, n))
    running = rng.random(n) < 0.35
    t0 = 5000.0 + 100 * day
    a, b = settings.clock_a, settings.clock_b
    to_video = lambda rel: a * (t0 + np.asarray(rel)) + b  # noqa: E731

    samples, peaks = _motion(rng, settings, _player(player), t0, times, kinds, twirls, claps, length)
    watch, camera = _devices(session_id, settings)
    # A stream of its own, so that the rest of a session stays the same.
    heart = _heart(np.random.default_rng([seed, day, 7]), times, length, t0)
    formats.write_motion(folder, session_id, samples, marks=[t0 + times[n // 2]], device=watch, heart=heart, energy_kcal=round(0.11 * length, 1),
                         distance_m=round(1.3 * length, 1))
    video_start = 1.5
    frames = to_video(video_start) + np.arange(int((length - video_start) * settings.video_fps)) / settings.video_fps
    (folder / "frames.tfrm").write_bytes(formats.encode_frames(frames))
    if settings.audio:
        wavfile.write(folder / "audio.wav", AUDIO_RATE, _audio(rng, to_video(times), to_video(claps), frames[0], length - video_start))

    speed, spots, path_t, path = _movement(rng, times, running, length)
    noisy = path + rng.normal(0, config.TRACK_NOISE_M * 0.7, path.shape)
    seen = (rng.random(len(path_t)) > 0.03) & (path_t > video_start)
    positions = [
        {"t_video": float(to_video(q)), "x": round(float(p[0]), 4) if ok else None, "y": round(float(p[1]), 4) if ok else None, "seen": bool(ok)}
        for q, p, ok in zip(path_t, noisy, seen)
    ]

    size = config.TRIAL_BLOCK_STROKES
    whole = n // size
    arms = trial_plan(whole // 2, seed + day) if settings.trial_effect is not None else [None] * whole
    arms += [None] * (whole - len(arms))
    blocks = [
        {"block_id": f"{session_id[:8]}-b{i}", "trial_id": f"{player}-trial" if arm else None,
         "start_t": float(to_video(times[i * size] - 0.6)),
         "end_t": float(to_video(times[(i + 1) * size - 1] + 0.6)), "drill": DRILL, "arm": arm, "planned_strokes": size,
         "planned_blocks": 2 * (whole // 2) * trial_sessions if arm else None}
        for i, arm in enumerate(arms)
    ]
    new_way = np.array([i // size < whole and arms[i // size] == "new" for i in range(n)])
    depth = court.depth(spots[:, 0])
    logit = settings.base_miss + settings.run_effect * running + settings.depth_effect * depth
    logit = logit + (settings.trial_effect or 0.0) * new_way
    missed = rng.random(n) < 1 / (1 + np.exp(-logit))
    outcome = np.where(missed, rng.choice(["net", "out"], n), "in")
    outcome = np.where(rng.random(n) < settings.unsure, "unsure", outcome)

    ids = [f"{session_id[:8]}-{i:04d}" for i in range(n)]
    base = day * 1440.0
    labels = [{"event_id": e, "t_watch": float(t0 + s), "kind": str(k), "deleted": False, "author": "annotator-1", "updated_at": _stamp(base + 60)}
              for e, s, k in zip(ids, times, kinds)]
    # A second annotator labels one stroke in five and disagrees now and then.
    for i in np.flatnonzero(rng.random(n) < 0.2):
        kind = rng.choice(list(TEMPLATES)) if rng.random() < 0.05 else kinds[i]
        labels.append(labels[i] | {"kind": str(kind), "author": "annotator-2", "updated_at": _stamp(base + 30)})
    # The player rules out twirls inside trial blocks, or the block would stay unfinished; half of the rest stay unlabelled.
    spans = [(times[i * size] - 0.6, times[(i + 1) * size - 1] + 0.6) for i in range(whole) if arms[i]]
    for i, s in enumerate(twirls):
        if any(lo <= s <= hi for lo, hi in spans) or rng.random() < 0.5:
            labels.append({"event_id": f"{session_id[:8]}-t{i:03d}", "t_watch": float(t0 + s), "kind": "none", "deleted": False,
                           "author": "annotator-1", "updated_at": _stamp(base + 60)})
    outcomes = [{"event_id": e, "t_watch": float(t0 + s), "outcome": str(o), "updated_at": _stamp(base + 60)} for e, s, o in zip(ids, times, outcome)]

    info = {"schema": config.SCHEMA, "session_id": session_id, "player_id": player, "racket_hand": "right", "watch_wrist": "right",
            "started_at": _moment(base).strftime("%Y-%m-%dT%H:%M:%SZ"), "watch_model": "synthetic", "phone_model": "synthetic", "drill": DRILL}
    names = [k for k in court.POINTS if k not in ("net_center", "near_base_center", "far_base_center")]
    taps = camera_points(names) + rng.normal(0, 1.0, (len(names), 2))
    points = [{"name": k, "px": round(float(p), 2), "py": round(float(q), 2)} for k, (p, q) in zip(names, taps)]
    film = {"device": camera, "keeps": "all", "from_t": float(frames[0]), "to_t": float(frames[-1])}
    truth = {
        "synthetic": True, "session_id": session_id, "seed": seed, "clock": {"a": a, "b": b},
        "claps_watch": [[t0 + c + d for d in CLAP] for c in claps], "twirls": (t0 + twirls).tolist(),
        "strokes": [
            {"event_id": e, "t_watch": float(t0 + s), "kind": str(k), "peak_dps": float(p), "run_mps": float(v),
             "depth_m": float(d), "missed": bool(m)}
            for e, s, k, p, v, d, m in zip(ids, times, kinds, peaks, speed, depth, missed)
        ],
        # For tools/demo-video: where the player really is, on the video clock.
        "video_fps": settings.video_fps, "frame_count": len(frames), "frames_start": float(frames[0]),
        "path": [[float(to_video(q)), round(float(p[0]), 3), round(float(p[1]), 3)] for q, p in zip(path_t, path)],
        "effects": {"run": settings.run_effect, "depth": settings.depth_effect, "trial": settings.trial_effect},
    }
    for name, value in (("session", info), ("film", film), ("calibration", [court.calibration(points, 1920, 1080, float(frames[0]))]),
                        ("labels", labels), ("outcomes", outcomes), ("positions", positions), ("blocks", blocks), ("truth", truth)):
        formats.write_json(folder / f"{name}.json", value)
    return truth | {"folder": str(folder)}


def make_many(root, players: int, sessions: int, seed: int, settings: Settings | None = None) -> list[dict]:
    out = []
    for p in range(players):
        for day in range(sessions):
            out.append(make_session(root, seed, f"synthetic-{p + 1}", day, settings, sessions))
    return out
