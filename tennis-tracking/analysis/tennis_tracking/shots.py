"""One row per stroke: the table every question is answered from."""

from __future__ import annotations

from dataclasses import asdict, dataclass

import numpy as np

from . import config, court, track


@dataclass
class ShotRow:
    event_id: str
    session_id: str
    kind: str
    swing_dps: float | None
    run_mps: float | None
    depth_m: float | None
    minute: float
    outcome: str | None
    recorded_at: float | None = None  # when the outcome was entered, unix seconds
    filmed: bool | None = None  # in the film, also when the film was deleted since; None: nobody knows
    t_video: float | None = None  # not part of the shared table; places the stroke in blocks and on court

    @property
    def due(self) -> bool:
        return due(self.outcome, self.filmed)

    def to_dict(self) -> dict:
        return asdict(self)


def due(outcome: str | None, filmed: bool | None) -> bool:
    """It has a result, or could have been given one: nobody can score what was not filmed. Shares of scored strokes are taken of these."""
    return outcome is not None or filmed is not False


def latest(records: list[dict]) -> dict[str, dict]:
    """The newest record of each event; the player may change their mind."""
    out: dict[str, dict] = {}
    for r in records:
        old, at = out.get(r["event_id"]), _updated(r)
        if old is None or at >= _updated(old):
            out[r["event_id"]] = r
    return out


def _updated(record: dict) -> float:
    value = record.get("updated_at") or 0.0
    if not isinstance(value, (int, float)):
        raise ValueError(f"event {record['event_id']}: updated_at must be unix seconds, found {value!r}")
    return value


def nearest_pairs(first, second, within: float) -> dict[int, int]:
    """Closest pairs first, each index used once; exactly `within` apart is too far."""
    pairs = sorted((abs(a - b), i, j) for i, a in enumerate(first) for j, b in enumerate(second) if abs(a - b) < within)
    found: dict[int, int] = {}
    used = set()
    for _, i, j in pairs:
        if i not in found and j not in used:
            found[i] = j
            used.add(j)
    return found


def attach_outcomes(events: list[dict], outcomes: list[dict]) -> tuple[dict[str, dict], int]:
    """Outcome record of each event, by id, then by time for ids that no longer exist.
    Also how many outcomes belong to no event."""
    newest = latest(outcomes)
    known = {e["event_id"] for e in events}
    found = {e: r for e, r in newest.items() if e in known}
    lost = [r for e, r in newest.items() if e not in known]
    timed = [r for r in lost if r.get("t_watch") is not None]
    free = [e for e in events if e["event_id"] not in found]
    pairs = nearest_pairs([e["t_watch"] for e in free], [r["t_watch"] for r in timed], config.EVENT_MATCH_SECONDS)
    found |= {free[i]["event_id"]: timed[j] for i, j in pairs.items()}
    return found, len(lost) - len(pairs)


def seen_track(positions: list[dict]) -> tuple[np.ndarray, np.ndarray]:
    seen = sorted((p for p in positions if p["seen"]), key=lambda p: p["t_video"])
    t = np.array([p["t_video"] for p in seen], float)
    points = np.array([(p["x"], p["y"]) for p in seen], float).reshape(-1, 2)
    return t, track.smooth(t, points)


def build(session: dict, strokes: list[dict], labels: list[dict], outcomes: list[dict],
          positions: list[dict], start_t: float, locate=None, in_film=None) -> list[ShotRow]:
    """`start_t` is on the watch clock, so minutes exist even when the clocks are not matched.

    A label without a detected stroke still counts as a shot; `locate(t_watch)` gives its
    (t_video, swing_dps), otherwise both stay empty.
    `in_film(t_video)`: is that moment in the film.
    """
    label_of = latest(labels)
    known = {s["event_id"] for s in strokes}
    added = []
    for e, r in label_of.items():
        if e not in known:
            t_video, peak = locate(r["t_watch"]) if locate else (None, None)
            added.append({"event_id": e, "t_watch": r["t_watch"], "t_video": t_video, "peak_dps": peak, "kind": "unknown"})
    events = sorted(strokes + added, key=lambda s: s["t_watch"])
    outcome_of, _ = attach_outcomes(events, outcomes)
    t, points = seen_track(positions)
    rows = []
    for s in events:
        result = outcome_of.get(s["event_id"]) or {}
        label = label_of.get(s["event_id"])
        kind = label["kind"] if label else s["kind"]
        if kind == "none" or (label and label.get("deleted")):
            continue
        at = s.get("t_video")
        here = track.position_at(at, t, points) if at is not None else None
        far = here is not None and court.is_far(here[0])
        rows.append(ShotRow(
            event_id=s["event_id"], session_id=session["session_id"], kind=kind, swing_dps=s.get("peak_dps"),
            run_mps=track.run_speed(at, t, points) if at is not None and not far else None,
            depth_m=float(court.depth(here[0])) if here is not None else None,
            minute=(s["t_watch"] - start_t) / 60.0, outcome=result.get("outcome"),
            recorded_at=result.get("updated_at"), t_video=at,
            filmed=in_film and at is not None and in_film(at),
        ))
    return rows
