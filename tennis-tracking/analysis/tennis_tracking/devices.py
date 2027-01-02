"""The device block of SPEC section 2, and what can be worked out from what a device measures."""

from __future__ import annotations

from . import config
from .formats import Session

UNITS = {"acceleration": "g", "rotation": "°/s", "gravity": "g", "attitude": "quaternion", "heart_rate": "bpm", "energy": "kcal", "distance": "m",
         "video": "px", "audio": "Hz"}
KINDS = ("watch", "phone", "racket_sensor", "other")
PLACEMENTS = ("right_wrist", "left_wrist", "racket_handle", "tripod", "other")


def channel(name: str, rate_hz: float | None = None, limit: float | None = None) -> dict:
    return {"name": name, "unit": UNITS[name], "rate_hz": rate_hz, "limit": limit}


def block(id: str, kind: str, placement: str, channels: list[dict], *, maker=None, model=None, os=None, axes=None, note=None) -> dict:
    return {"id": id, "kind": kind, "maker": maker, "model": model, "os": os, "placement": placement, "axes": axes, "note": note, "channels": channels}


def worn(device: dict, wrist: str) -> dict:
    """The manifest knows only the wrist that was set when the recording began; `watch_wrist` of the session can be corrected later."""
    return device | {"placement": f"{wrist}_wrist"} if device["placement"] in ("right_wrist", "left_wrist") else device


def measures(session: Session, name: str) -> bool:
    """Recordings from before the block come from an Apple Watch, which measures every kind of motion."""
    device = (session.manifest() or {}).get("device")
    return device is None or any(c["name"] == name for c in device["channels"])


def can_name_kinds(session: Session) -> bool:
    """The model has only seen the axes of Core Motion; on others a forehand may look like a backhand."""
    manifest = session.manifest() or {}
    device = manifest.get("device")
    if device is None:
        return True
    rate = next((c.get("rate_hz") for c in device["channels"] if c["name"] == "rotation"), None) or manifest["sample_rate"]
    return (device.get("axes") == "core_motion" and rate >= config.KIND_MIN_RATE
            and all(measures(session, n) for n in ("rotation", "acceleration", "gravity")))
