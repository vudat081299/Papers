"""`motion/jolts.tjlt` (SPEC section 2): the force on the wrist, 800 times a second, around every swing."""

from __future__ import annotations

import struct
import zlib
from dataclasses import dataclass

import numpy as np

from .formats import FormatError

HEADER = struct.Struct("<4sHH")
JOLT = struct.Struct("<ddII")
SAMPLE = np.dtype([("dt", "<u2"), ("force", "<i2", 3)])
TIME_UNIT_S, FORCE_UNIT_G = 2e-5, 1 / 512


@dataclass
class Jolt:
    center: float  # the fastest turn of the wrist, session time
    t: np.ndarray
    force: np.ndarray  # n x 3, g, gravity and movement together: minus the `f` of SPEC section 4


def decode(data: bytes) -> list[Jolt]:
    """Everything up to the first swing that is cut off or damaged."""
    if len(data) < HEADER.size or HEADER.unpack_from(data) != (b"TJLT", 1, HEADER.size):
        raise FormatError("not a .tjlt file of version 1")
    out, start = [], HEADER.size
    while start + JOLT.size <= len(data):
        center, first, count, crc = JOLT.unpack_from(data, start)
        body = data[start + JOLT.size : start + JOLT.size + count * SAMPLE.itemsize]
        if not count or len(body) < count * SAMPLE.itemsize or zlib.crc32(body) != crc:
            break
        samples = np.frombuffer(body, SAMPLE)
        out.append(Jolt(center, first + samples["dt"] * TIME_UNIT_S, samples["force"] * FORCE_UNIT_G))
        start += JOLT.size + len(body)
    return out
