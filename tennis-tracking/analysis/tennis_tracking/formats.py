"""Files of a session folder (SPEC section 2): .tmot, .tfrm and JSON."""

from __future__ import annotations

import json
import os
import struct
import zlib
from pathlib import Path

import numpy as np

from . import config

MOTION_HEADER = struct.Struct("<4sHHHHIIdI")
FRAMES_HEADER = struct.Struct("<4sHHQ")
SAMPLE = np.dtype([
    ("t", "<f8"), ("seq", "<u4"), ("flags", "<u4"), ("acc", "<f4", 3),
    ("gyro", "<f4", 3), ("gravity", "<f4", 3), ("quat", "<f4", 3),
])
GROUPS = ("acc", "gyro", "gravity", "quat")  # bit i of `absent` set: group i is not in the samples of the file
assert MOTION_HEADER.size == 32 and SAMPLE.itemsize == 64

RECORD_FILES = ("calibration", "labels", "outcomes", "positions", "blocks")


class FormatError(ValueError):
    pass


def layout(absent: int) -> np.dtype:
    """One sample in a file without some of the groups."""
    if absent >> len(GROUPS):
        raise FormatError(f"tmot: unknown groups are absent ({absent:#x})")
    return np.dtype([(name, SAMPLE[name]) for name in SAMPLE.names if name not in GROUPS or not absent >> GROUPS.index(name) & 1])


def absent_groups(names) -> int:
    return sum(1 << GROUPS.index(name) for name in names)


def _body(samples: np.ndarray, absent: int) -> bytes:
    part = np.empty(len(samples), dtype=layout(absent))
    for name in part.dtype.names:
        part[name] = samples[name]
    return part.tobytes()


def encode_motion(samples: np.ndarray, chunk_index: int, closed: bool = True, absent: int = 0) -> bytes:
    body = _body(samples, absent)
    first = float(samples["t"][0]) if len(samples) else 0.0
    count, crc = (len(samples), zlib.crc32(body)) if closed else (0, 0)
    return MOTION_HEADER.pack(b"TMOT", 1, 32, layout(absent).itemsize, absent, chunk_index, count, first, crc) + body


def decode_motion(data: bytes) -> tuple[np.ndarray, int, bool]:
    """Samples, chunk index, and whether the chunk had been closed. A group the file does not have reads as 0: ask `motion_absent`."""
    if len(data) < 32:
        raise FormatError("tmot: shorter than its header")
    magic, version, header, size, absent, index, count, _, crc = MOTION_HEADER.unpack_from(data)
    if magic != b"TMOT" or version != 1 or header != 32 or size != layout(absent).itemsize:
        raise FormatError("tmot: not a version 1 motion file")
    body = data[32:]
    if count == 0 and crc == 0:
        whole = len(body) // size
        return _whole_samples(body[: whole * size], absent), index, len(body) == 0
    if len(body) != count * size:
        raise FormatError(f"tmot: header says {count} samples, file holds {len(body) / size:g}")
    if zlib.crc32(body) != crc:
        raise FormatError("tmot: CRC mismatch")
    return _whole_samples(body, absent), index, True


def _whole_samples(body: bytes, absent: int) -> np.ndarray:
    part = np.frombuffer(body, dtype=layout(absent))
    samples = np.zeros(len(part), dtype=SAMPLE)
    for name in part.dtype.names:
        samples[name] = part[name]
    return samples


def motion_absent(data: bytes) -> int:
    return MOTION_HEADER.unpack_from(data)[4] if len(data) >= 32 else 0


def encode_frames(times) -> bytes:
    t = np.asarray(times, dtype="<f8")
    return FRAMES_HEADER.pack(b"TFRM", 1, 0, len(t)) + t.tobytes()


def decode_frames(data: bytes) -> np.ndarray:
    if len(data) < 16:
        raise FormatError("tfrm: shorter than its header")
    magic, version, _, count = FRAMES_HEADER.unpack_from(data)
    if magic != b"TFRM" or version != 1:
        raise FormatError("tfrm: not a version 1 frame file")
    body = data[16:]
    if count == 0:
        count = len(body) // 8
    elif len(body) != count * 8:
        raise FormatError(f"tfrm: header says {count} frames, file holds {len(body) / 8:g}")
    return np.frombuffer(body, dtype="<f8", count=count).copy()


def write_json(path: Path, value) -> None:
    """Replace the whole file at once, so a crash never leaves half a file."""
    path = Path(path)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=1, allow_nan=False) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def read_json(path: Path, default=None):
    path = Path(path)
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def find_gaps(samples: np.ndarray) -> list[dict]:
    dt = np.diff(samples["t"])
    return [{"after_seq": int(samples["seq"][i]), "seconds": float(dt[i])} for i in np.flatnonzero(dt > config.GAP_SECONDS)]


def chunk_path(directory: Path, index: int) -> Path:
    return Path(directory) / "motion" / f"chunk-{index:05d}.tmot"


EXTRA_KEYS = ("clock_offset", "device", "heart", "energy_kcal", "distance_m")


def _manifest(session_id: str, sample_rate: float, samples: np.ndarray, chunks: list[dict], marks, extra=None) -> dict:
    """`extra`: the keys a manifest may have or not, `EXTRA_KEYS`."""
    n = len(samples)
    return {
        "session_id": session_id, "sample_rate": sample_rate, "sample_count": n,
        "first_t": float(samples["t"][0]) if n else 0.0, "last_t": float(samples["t"][-1]) if n else 0.0,
        "gaps": find_gaps(samples), "marks": [float(m) for m in marks], "chunks": chunks,
    } | {k: v for k, v in (extra or {}).items() if k in EXTRA_KEYS and v is not None}


def _chunk_info(index: int, data: bytes) -> dict:
    count, crc = struct.unpack_from("<I", data, 16)[0], struct.unpack_from("<I", data, 28)[0]
    return {"index": index, "count": count, "crc32": crc, "bytes": len(data)}


def write_motion(directory: Path, session_id: str, samples: np.ndarray, sample_rate: float = config.SAMPLE_RATE, marks=(),
                 absent: int = 0, **extra) -> dict:
    """Split into 60 s chunks and write the manifest last. `extra`: any of `EXTRA_KEYS`."""
    folder = Path(directory) / "motion"
    folder.mkdir(parents=True, exist_ok=True)
    slot = np.floor((samples["t"] - samples["t"][0]) / config.CHUNK_SECONDS).astype(int) if len(samples) else np.empty(0, int)
    chunks = []
    for index, value in enumerate(np.unique(slot)):
        data = encode_motion(samples[slot == value], index, absent=absent)
        chunk_path(directory, index).write_bytes(data)
        chunks.append(_chunk_info(index, data))
    manifest = _manifest(session_id, sample_rate, samples, chunks, marks, extra)
    write_json(folder / "manifest.json", manifest)
    return manifest


def read_motion(directory: Path) -> np.ndarray:
    paths = sorted((Path(directory) / "motion").glob("chunk-*.tmot"))
    if not paths:
        raise FormatError(f"no motion chunks in {directory}")
    parts = []
    for expected, path in enumerate(paths):
        samples, index, _ = decode_motion(path.read_bytes())
        if index != expected:
            raise FormatError(f"{path.name}: expected chunk {expected}, found {index}")
        parts.append(samples)
    joined = np.concatenate(parts)
    if np.any(np.diff(joined["t"]) <= 0):
        raise FormatError("motion: sample times do not increase")
    manifest = read_json(Path(directory) / "motion" / "manifest.json")
    if manifest and manifest["sample_count"] != len(joined):
        raise FormatError(f"motion: manifest says {manifest['sample_count']} samples, chunks hold {len(joined)}")
    return joined


def _set_aside(path: Path, ending: str) -> None:
    """Rename out of the way without ever overwriting an earlier copy."""
    target, k = path.with_name(path.name + ending), 1
    while target.exists():
        target, k = path.with_name(f"{path.name}{ending}{k}"), k + 1
    path.rename(target)


def _increasing(samples: np.ndarray, after: float) -> int:
    """How many samples from the start keep time moving forward; NaN also ends the run."""
    good = np.diff(np.r_[after, samples["t"]]) > 0
    return len(good) if good.all() else int(np.argmin(good))


def _plan_recovery(paths: list[Path], listed: dict[int, dict]) -> list[tuple[Path, np.ndarray | None, bool]]:
    """(file, its good samples or None when a closed chunk is damaged, already fine). Changes nothing."""
    plan, last_t = [], -np.inf
    for path in paths:
        data, index = path.read_bytes(), int(path.name[6:-5])
        try:
            samples, inside, closed = decode_motion(data) if len(data) >= 32 else (np.empty(0, SAMPLE), index, False)
            kept = _increasing(samples, last_t)
            damaged = inside != index or (closed and kept < len(samples))
        except FormatError:
            damaged = True
        if damaged:
            plan.append((path, None, False))
            continue
        samples = samples[:kept]
        if index in listed and len(samples) < listed[index]["count"]:
            raise FormatError(f"{path}: holds {len(samples)} samples, the manifest lists {listed[index]['count']}; copy the chunk again")
        plan.append((path, samples, closed and len(samples) > 0))
        last_t = samples["t"][-1] if len(samples) else last_t
    return plan


def recover_motion(directory: Path, session_id: str, sample_rate: float = config.SAMPLE_RATE) -> dict:
    """After a crash: close open chunks and rebuild the manifest, as the Watch does.

    A damaged closed chunk becomes `.corrupt`, later chunks are renumbered and the hole shows in
    `gaps`. Every other file that is replaced stays as `.bak`. Refuses, before touching anything,
    when chunks are missing: they may still be on their way from the Watch.
    """
    folder = Path(directory) / "motion"
    manifest_path = folder / "manifest.json"
    old = read_json(manifest_path)
    listed = {c["index"]: c for c in (old or {}).get("chunks", [])}
    paths = sorted(folder.glob("chunk-*.tmot"))
    indices = [int(p.name[6:-5]) for p in paths]
    missing = sorted((set(listed) | set(range(max(indices, default=-1) + 1))) - set(indices))
    if missing or not paths:
        raise FormatError(f"{directory}: chunks {missing or 'all'} are missing; copy them again, recover cannot replace them")
    plan = _plan_recovery(paths, listed)
    if not any(samples is not None and len(samples) for _, samples, _ in plan):
        raise FormatError(f"{directory}: no readable samples")
    parts, chunks = [], []
    for path, samples, fine in plan:
        if samples is None:
            _set_aside(path, ".corrupt")
            continue
        if not len(samples):
            _set_aside(path, ".bak")
            continue
        index = len(chunks)
        target = chunk_path(directory, index)
        if fine and target == path:
            data = path.read_bytes()
        else:
            data = encode_motion(samples, index, absent=motion_absent(path.read_bytes()))
            _set_aside(path, ".bak")
            temporary = target.with_name(target.name + ".tmp")
            temporary.write_bytes(data)
            os.replace(temporary, target)
        parts.append(samples)
        chunks.append(_chunk_info(index, data))
    marks = read_json(folder / "marks.partial.json", (old or {}).get("marks", []))
    manifest = _manifest(session_id, sample_rate, np.concatenate(parts), chunks, marks, (old or {}) | (read_json(folder / "vitals.partial.json") or {}))
    if manifest != old:
        if old is not None:
            _set_aside(manifest_path, ".bak")
        write_json(manifest_path, manifest)
    return manifest


class Session:
    """Read access to one folder. Missing optional files read as empty."""

    def __init__(self, directory):
        self.path = Path(directory)
        self.info = read_json(self.path / "session.json")
        if self.info is None:
            raise FormatError(f"{self.path}: no session.json")
        if self.info.get("schema") != config.SCHEMA:
            raise FormatError(f"{self.path}: unknown schema {self.info.get('schema')}")
        self.id = self.info["session_id"]

    @property
    def synthetic(self) -> bool:
        return self.info.get("drill") == "synthetic"

    def motion(self) -> np.ndarray:
        return read_motion(self.path)

    def manifest(self) -> dict | None:
        return read_json(self.path / "motion" / "manifest.json")

    def absent(self) -> int:
        """Groups that some chunk of the motion does not have."""
        found = 0
        for path in (self.path / "motion").glob("chunk-*.tmot"):
            with path.open("rb") as file:
                found |= motion_absent(file.read(MOTION_HEADER.size))
        return found

    def film(self) -> dict | None:
        return read_json(self.path / "film.json")

    def plays(self) -> dict | None:
        return read_json(self.path / "plays.json")

    @property
    def film_only(self) -> bool:
        """Filmed without a Watch, by choice; a Watch whose files are not here yet is another matter."""
        return self.manifest() is None and bool((self.film() or {}).get("without_watch"))

    def frames(self) -> np.ndarray | None:
        path = self.path / "frames.tfrm"
        return decode_frames(path.read_bytes()) if path.exists() else None

    def records(self, name: str) -> list[dict]:
        if name not in RECORD_FILES:
            raise KeyError(name)
        return read_json(self.path / f"{name}.json", [])

    def sync(self) -> dict | None:
        return read_json(self.path / "sync.json")

    def strokes(self) -> dict | None:
        return read_json(self.path / "strokes.json")

    def write(self, name: str, value) -> None:
        write_json(self.path / f"{name}.json", value)


def find_sessions(paths) -> list[Session]:
    """Each path is a session folder or a folder of session folders."""
    folders = []
    for path in map(Path, paths):
        folders += [path] if (path / "session.json").exists() else [p.parent for p in sorted(path.glob("*/session.json"))]
    found: dict[str, Session] = {}
    for session in map(Session, {f.resolve(): f for f in folders}.values()):
        if session.id in found:
            raise FormatError(f"two folders hold session {session.id}: {found[session.id].path} and {session.path}; keep one")
        found[session.id] = session
    if not found:
        raise FormatError("no session folder found")
    return list(found.values())
