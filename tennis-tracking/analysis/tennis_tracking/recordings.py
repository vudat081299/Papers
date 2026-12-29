"""One continuous labelled recording, ready for the model, whatever it came from."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import config, detect, devices, shots, window
from .formats import Session

OTHER = "other"  # a real stroke that has no kind of its own here


@dataclass
class Recording:
    id: str
    person: str
    t: np.ndarray
    force: np.ndarray  # specific force, g, as a right-handed player
    gyro: np.ndarray  # rad/s, likewise
    label_times: list[float]
    label_kinds: list[str]  # a stroke kind, "none" or OTHER

    def peaks(self) -> np.ndarray:
        return self.t[detect.stroke_peaks(self.t, detect.gyro_dps(self.gyro))]

    def window(self, center: float) -> np.ndarray | None:
        return window.make_window(self.t, self.force, self.gyro, center)


def from_session(s: Session) -> Recording:
    motion = s.motion()
    labels = sorted(shots.latest(s.records("labels")).values(), key=lambda r: r["t_watch"])
    return Recording(s.id, s.info["player_id"], motion["t"], *window.channels(motion, s.info["racket_hand"]),
                     [r["t_watch"] for r in labels], ["none" if r["deleted"] else r["kind"] for r in labels])


def usable(sessions: list[Session], purpose: str) -> list[Session]:
    """Without labels every real stroke would be taught as "none"; the other wrist moves differently."""
    kept = []
    for s in sessions:
        if not s.records("labels"):
            print(f"skipped for {purpose}: {s.id} has no labels")
        elif s.info["watch_wrist"] != s.info["racket_hand"]:
            print(f"skipped for {purpose}: {s.id}, the watch is not on the racket hand")
        elif not devices.can_name_kinds(s):
            print(f"skipped for {purpose}: {s.id}, its device has other axes or measures too little")
        else:
            kept.append(s)
    return kept


def label_peaks(times: np.ndarray, label_times, label_kinds) -> list:
    """Nearest pairs first, one label per peak, within 0.5 s. A peak left over is None."""
    found = shots.nearest_pairs(times, label_times, config.LABEL_MATCH_SECONDS)
    return [label_kinds[found[i]] if i in found else None for i in range(len(times))]
