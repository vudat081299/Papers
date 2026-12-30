"""One CSV of another sensor and its device block -> a session folder, so that every later step runs unchanged.

Columns: `t` (s), then `<channel>_x`, `_y`, `_z` of acceleration, rotation and gravity, `attitude_x` … `attitude_w`,
and `heart_rate`, `energy`, filled only where a number came. Whatever the device does not measure has no column.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from . import config, devices, formats

GRAVITY = 9.80665
MOTION = {"acceleration": "acc", "rotation": "gyro", "gravity": "gravity", "attitude": "quat"}
AXES = {"attitude": "xyzw"}
SPARSE = ("heart_rate", "energy", "distance")
SCALE = {  # unit of the file -> factor to the unit of the spec
    "acceleration": {"g": 1.0, "m/s2": 1 / GRAVITY, "m/s²": 1 / GRAVITY}, "gravity": {"g": 1.0, "m/s2": 1 / GRAVITY, "m/s²": 1 / GRAVITY},
    "rotation": {"°/s": 1.0, "deg/s": 1.0, "rad/s": 180 / np.pi}, "attitude": {"quaternion": 1.0}, "heart_rate": {"bpm": 1.0}, "energy": {"kcal": 1.0},
    "distance": {"m": 1.0},
}


def _columns(name: str) -> list[str]:
    return [name] if name in SPARSE else [f"{name}_{axis}" for axis in AXES.get(name, "xyz")]


def read_device(path) -> tuple[dict, dict[str, float]]:
    """The device block in the units of the spec, and for each channel the factor that turns the numbers of the CSV into them."""
    given = formats.read_json(path)
    if not isinstance(given, dict):
        raise ValueError(f"{path}: no device block there")
    if given.get("kind") not in devices.KINDS or given.get("placement") not in devices.PLACEMENTS:
        raise ValueError(f"{path}: kind must be one of {devices.KINDS}, placement one of {devices.PLACEMENTS}")
    if given.get("axes", "unknown") not in ("core_motion", "unknown"):
        raise ValueError(f"{path}: axes must be core_motion or unknown")
    channels, scale = [], {}
    for c in given.get("channels", []):
        name = c.get("name")
        if name not in SCALE:
            raise ValueError(f"{path}: channel {name!r} cannot be imported; known: {', '.join(SCALE)}")
        unit = c.get("unit", devices.UNITS[name])
        if unit not in SCALE[name]:
            raise ValueError(f"{path}: unit {unit!r} of {name} is not one of {', '.join(SCALE[name])}")
        if name in scale:
            raise ValueError(f"{path}: channel {name} is listed twice")
        scale[name] = SCALE[name][unit]
        limit = c.get("limit")
        channels.append(devices.channel(name, c.get("rate_hz"), None if limit is None else limit * scale[name]))
    if not any(name in MOTION for name in scale):
        raise ValueError(f"{path}: no motion channel; one of {', '.join(MOTION)} is needed")
    texts = {k: given.get(k) for k in ("maker", "model", "os", "note")}
    block = devices.block(given.get("id") or str(uuid.uuid4()), given["kind"], given["placement"], channels, axes=given.get("axes", "unknown"), **texts)
    return block, scale


def read_samples(path, scale: dict[str, float]) -> tuple[np.ndarray, pd.DataFrame]:
    """The motion samples and the whole table. A row without a full set of motion numbers is left out and shows as a gap."""
    table = pd.read_csv(path)
    wanted = {"t"} | {c for name in scale for c in _columns(name)}
    if missing := sorted(wanted - set(table.columns)):
        raise ValueError(f"{path}: columns {', '.join(missing)} are missing; a channel the device does not measure does not belong in the device file")
    known = {c for name in SCALE for c in _columns(name)}
    if extra := sorted(known & set(table.columns) - wanted):
        raise ValueError(f"{path}: columns {', '.join(extra)} belong to channels the device file does not list")
    motion = [name for name in MOTION if name in scale]
    table = table[sorted(wanted, key=list(table.columns).index)].apply(pd.to_numeric).replace([np.inf, -np.inf], np.nan)
    if table["t"].isna().any() or (np.diff(table["t"]) <= 0).any():
        raise ValueError(f"{path}: t must be there in every row and increase")
    rows = table.dropna(subset=[c for name in motion for c in _columns(name)])
    if rows.empty:
        raise ValueError(f"{path}: no row holds a whole sample")
    samples = np.zeros(len(rows), dtype=formats.SAMPLE)
    samples["t"], samples["seq"] = rows["t"], np.arange(len(rows))
    for name in motion:
        values = rows[_columns(name)].to_numpy(float) * scale[name]
        if name == "attitude":
            values /= np.linalg.norm(values, axis=1, keepdims=True)
            values = values[:, :3] * np.where(values[:, 3:] < 0, -1, 1)
        if name == "rotation":
            values *= np.pi / 180
        samples[MOTION[name]] = values
    samples["flags"][1:][np.diff(samples["t"]) > config.GAP_SECONDS] |= config.FLAG_GAP
    return samples, table


def run(csv, device_file, out, *, player: str, racket_hand: str, started_at: str | None = None, drill: str | None = None) -> Path:
    """Write a new session folder under `out` and return it."""
    device, scale = read_device(device_file)
    wrist = {"right_wrist": "right", "left_wrist": "left", "racket_handle": racket_hand}.get(device["placement"])
    if wrist is None:
        raise ValueError("placement must be right_wrist, left_wrist or racket_handle: anywhere else says nothing about a stroke")
    when = datetime.now(timezone.utc) if started_at is None else datetime.fromisoformat(started_at)
    if when.tzinfo is None:
        raise ValueError("--started-at needs a time zone, for example 2026-01-31T08:00:00+07:00")
    samples, table = read_samples(csv, scale)
    limit = next((c["limit"] for c in device["channels"] if c["name"] == "rotation"), None)
    if limit:
        samples["flags"][np.abs(samples["gyro"]).max(axis=1) >= 0.99 * limit * np.pi / 180] |= config.FLAG_SATURATED
    heart = None
    if "heart_rate" in scale:
        heart = [{"t": float(r["t"]), "bpm": int(round(r["heart_rate"]))} for _, r in table[["t", "heart_rate"]].dropna().iterrows()]
    counted = {name: float(table[name].dropna().iloc[-1]) for name in ("energy", "distance") if name in scale and table[name].notna().any()}

    session_id = str(uuid.uuid4())
    folder = Path(out) / session_id
    folder.mkdir(parents=True)
    rate = round(1 / float(np.median(np.diff(samples["t"]))), 3) if len(samples) > 1 else config.SAMPLE_RATE
    formats.write_motion(folder, session_id, samples, rate, absent=formats.absent_groups(g for name, g in MOTION.items() if name not in scale),
                         device=device, heart=heart, energy_kcal=counted.get("energy"), distance_m=counted.get("distance"))
    formats.write_json(folder / "session.json", {
        "schema": config.SCHEMA, "session_id": session_id, "player_id": player, "racket_hand": racket_hand, "watch_wrist": wrist,
        "started_at": when.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "watch_model": device["model"], "phone_model": None, "drill": drill})
    return folder
