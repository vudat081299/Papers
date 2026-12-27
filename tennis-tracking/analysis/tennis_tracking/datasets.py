"""One labelled-windows file for training: X (n x 6 x 90 float32), y, person, session, synthetic."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

from . import config, detect, shots, window
from .formats import Session

UNITS_TIME = {"s": 1.0, "ms": 1e-3, "us": 1e-6, "ns": 1e-9}
UNITS_ACC = {"g": 1.0, "m/s2": 1 / 9.80665}
UNITS_GYRO = {"rad/s": 1.0, "deg/s": np.pi / 180}


@dataclass
class Windows:
    X: np.ndarray
    y: np.ndarray
    person: np.ndarray
    session: np.ndarray
    synthetic: bool = False

    def __len__(self):
        return len(self.y)

    def take(self, index) -> "Windows":
        return Windows(self.X[index], self.y[index], self.person[index], self.session[index], self.synthetic)

    def save(self, path) -> None:
        np.savez_compressed(path, X=self.X, y=self.y, person=self.person, session=self.session, synthetic=self.synthetic)

    @staticmethod
    def load(path) -> "Windows":
        with np.load(path, allow_pickle=False) as f:
            return Windows(f["X"], f["y"], f["person"], f["session"], bool(f["synthetic"]))


def _collect(items: list[tuple], synthetic: bool) -> Windows:
    if not items:
        raise ValueError("no usable window found")
    x, y, person, session = zip(*items)
    return Windows(np.stack(x), np.array(y, dtype=str), np.array(person, dtype=str), np.array(session, dtype=str), synthetic)


def join(parts: list[Windows]) -> Windows:
    return Windows(*(np.concatenate([getattr(p, k) for p in parts]) for k in ("X", "y", "person", "session")),
                   synthetic=any(p.synthetic for p in parts))


def label_peaks(times: np.ndarray, label_times, label_kinds) -> list:
    """Nearest pairs first, one label per peak, within 0.5 s. A peak left over is None."""
    found = shots.nearest_pairs(times, label_times, config.LABEL_MATCH_SECONDS)
    return [label_kinds[found[i]] if i in found else None for i in range(len(times))]


def labelled(sessions: list[Session], purpose: str) -> list[Session]:
    """Sessions nobody has labelled would teach every real stroke as "none"."""
    kept = [s for s in sessions if s.records("labels")]
    for s in sessions:
        if s not in kept:
            print(f"skipped for {purpose}: {s.id} has no labels")
    return kept


def from_session(s: Session, unlabelled: str = "none") -> list[tuple]:
    motion = s.motion()
    t = motion["t"]
    times = t[detect.stroke_peaks(t, detect.gyro_dps(motion["gyro"]))]
    labels = sorted(shots.latest(s.records("labels")).values(), key=lambda r: r["t_watch"])
    kinds = ["none" if r["deleted"] else r["kind"] for r in labels]
    items = []
    for c, kind in zip(times, label_peaks(times, [r["t_watch"] for r in labels], kinds)):
        kind = kind or (unlabelled if unlabelled != "skip" else None)
        x = window.make_window(t, motion["acc"], motion["gyro"], c) if kind in config.MODEL_CLASSES else None
        if x is not None:
            items.append((x, kind, s.info["player_id"], s.id))
    return items


def from_sessions(sessions: list[Session], unlabelled: str = "none") -> Windows:
    """`unlabelled`: a peak with no label is a non-stroke ("none"), or left out ("skip")
    when the player has only corrected part of the session."""
    items = []
    for s in labelled(sessions, "training"):
        if s.info["watch_wrist"] != s.info["racket_hand"]:
            print(f"skipped {s.id}: the watch is not on the racket hand")
            continue
        items += from_session(s, unlabelled)
    return _collect(items, any(s.synthetic for s in sessions))


# CSV -------------------------------------------------------------------------------------

REQUIRED = {"time": ("column", "unit"), "acc": ("columns", "unit", "gravity_removed"), "gyro": ("columns", "unit"), "label": ("column", "map")}


def load_mapping(path) -> dict:
    m = json.loads(Path(path).read_text(encoding="utf-8"))
    for part, keys in REQUIRED.items():
        for key in keys:
            if key not in m.get(part, {}):
                raise ValueError(f"mapping: missing {part}.{key}")
    if m["acc"]["gravity_removed"] is not True:
        raise ValueError("mapping: acceleration must have gravity removed, as CMDeviceMotion.userAcceleration does")
    for part, units in (("time", UNITS_TIME), ("acc", UNITS_ACC), ("gyro", UNITS_GYRO)):
        if m[part]["unit"] not in units:
            raise ValueError(f"mapping: {part}.unit must be one of {sorted(units)}")
    for part in ("acc", "gyro"):
        if len(m[part]["columns"]) != 3:
            raise ValueError(f"mapping: {part}.columns must list x, y, z")
    wrong = set(m["label"]["map"].values()) - set(config.MODEL_CLASSES) - {"skip"}
    if wrong:
        raise ValueError(f"mapping: unknown kinds {sorted(wrong)}; use {config.MODEL_CLASSES} or skip")
    return m


def _axis(frame: pd.DataFrame, names: list[str], scale: float) -> np.ndarray:
    """A leading minus flips an axis, for watches worn or drawn the other way round."""
    columns = [(-1 if n.startswith("-") else 1) * frame[n.lstrip("-")].to_numpy(float) for n in names]
    return np.stack(columns, axis=1) * scale


def _kinds(frame: pd.DataFrame, m: dict) -> np.ndarray:
    raw = frame[m["label"]["column"]].fillna("").str.strip()
    unknown = sorted(set(raw) - set(m["label"]["map"]) - {""})
    if unknown:
        raise ValueError(f"mapping: label.map has no entry for {unknown}")
    return raw.map(lambda v: m["label"]["map"].get(v, "")).to_numpy(object).astype(str)


GROUPS = ("person", "session", "segment")


def _read(path, m: dict) -> pd.DataFrame:
    """Names are text: read as numbers, player 1 of one file and 1.0 of the next would be two people."""
    names = [m[k] for k in GROUPS if m.get(k)]
    wanted = [n.lstrip("-") for n in (m["time"]["column"], *m["acc"]["columns"], *m["gyro"]["columns"], m["label"]["column"], *names)]
    present = pd.read_csv(path, nrows=0).columns
    absent = sorted(set(wanted) - set(present))
    if absent:
        raise ValueError(f"{path}: no column {absent}; the file has {list(present)}")
    return pd.read_csv(path, dtype={n: str for n in (*names, m["label"]["column"])})


def _segments(frame: pd.DataFrame, m: dict, name: str, path) -> np.ndarray:
    if not m.get(name):
        if name == "person":
            raise ValueError("mapping: person must name a column; without people the evaluation would leak")
        return np.full(len(frame), "all")
    values = frame[m[name]].fillna("").str.strip().str.replace(r"^(\d+)\.0+$", r"\1", regex=True)
    blank = np.flatnonzero(values == "")
    if len(blank):
        raise ValueError(f"{path}: {len(blank)} rows have no {name}, first at line {blank[0] + 2}")
    return values.to_numpy(object).astype(str)


def from_csv(paths: list, mapping: dict) -> tuple[Windows, dict]:
    """Rows are samples. With `segment`, each segment is one stroke centred on its own peak;
    without it the rows are a continuous recording, cut at every detected peak."""
    items, dropped = [], {"too_short_or_gap": 0, "skipped_label": 0, "segment_without_label": 0}
    for path in paths:
        frame = _read(path, mapping)
        people = _segments(frame, mapping, "person", path)
        sessions = np.char.add(f"{Path(path).stem}:", _segments(frame, mapping, "session", path))
        segment = _segments(frame, mapping, "segment", path)
        kinds = _kinds(frame, mapping)
        t = frame[mapping["time"]["column"]].to_numpy(float) * UNITS_TIME[mapping["time"]["unit"]]
        acc = _axis(frame, mapping["acc"]["columns"], UNITS_ACC[mapping["acc"]["unit"]])
        gyro = _axis(frame, mapping["gyro"]["columns"], UNITS_GYRO[mapping["gyro"]["unit"]])
        for (p, s, _), group in pd.DataFrame({"p": people, "s": sessions, "g": segment}).groupby(["p", "s", "g"], sort=True):
            rows = group.index.to_numpy()
            rows = rows[np.argsort(t[rows], kind="stable")]
            rows = rows[np.r_[True, np.diff(t[rows]) > 0]]
            dps = detect.gyro_dps(gyro[rows])
            if mapping.get("segment"):
                centers = [t[rows][int(np.argmax(dps))]]
                found = [next((k for k in kinds[rows] if k), "")]
            else:
                centers = t[rows][detect.stroke_peaks(t[rows], dps)]
                marked = rows[(kinds[rows] != "") & (kinds[rows] != "none")]
                found = [_nearest_kind(c, t[marked], kinds[marked]) for c in centers]
            for c, kind in zip(centers, found):
                if not kind:
                    dropped["segment_without_label"] += 1
                    continue
                if kind == "skip":
                    dropped["skipped_label"] += 1
                    continue
                x = window.make_window(t[rows], acc[rows], gyro[rows], c)
                if x is None:
                    dropped["too_short_or_gap"] += 1
                else:
                    items.append((x, kind, p, s))
    return _collect(items, bool(mapping.get("synthetic", False))), dropped


def _nearest_kind(center: float, times: np.ndarray, kinds: np.ndarray) -> str:
    if not len(times):
        return "none"
    i = int(np.argmin(np.abs(times - center)))
    return str(kinds[i]) if abs(times[i] - center) <= config.LABEL_MATCH_SECONDS else "none"
