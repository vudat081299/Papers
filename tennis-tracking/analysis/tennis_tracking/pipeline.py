"""The offline pipeline: raw recording in, strokes.json, sync.json and shots.csv out."""

from __future__ import annotations

import sys
import uuid

import numpy as np
import pandas as pd

from . import config, detect, devices, formats, media, plays, scan, shots, sync, window
from .formats import Session

CLOCK_RANK = {"failed": 0, "unverified": 1, "ok": 2}
# `FilmSpans.longestPause` and `longestThinPause` of the app.
FILM_PAUSE_S, FILM_THIN_PAUSE_S = 0.5, 1.6
SHOT_COLUMNS = list(shots.ShotRow.__dataclass_fields__)


def warn(text: str) -> None:
    print(f"WARNING: {text}", file=sys.stderr)


def _event_ids(session: Session, times: np.ndarray, model_version: str | None) -> list[str]:
    """Keep the id of a stroke across runs, so labels and outcomes still point at it.
    Another model, or the other wrist, puts the same stroke at another instant."""
    stored = session.strokes() or {}
    within = config.EVENT_MATCH_SECONDS if stored.get("model_version") == (model_version or "none") else config.EVENT_REMATCH_SECONDS
    known = {s["event_id"]: s["t_watch"] for s in stored.get("strokes", [])}
    for name in ("labels", "outcomes"):
        for e, r in shots.latest(session.records(name)).items():
            if r.get("t_watch") is not None:
                known.setdefault(e, r["t_watch"])
    ids = list(known)
    pairs = shots.nearest_pairs(times, known.values(), within)
    space = uuid.UUID(session.id)
    return [ids[pairs[i]] if i in pairs else str(uuid.uuid5(space, str(round(t * 1000)))) for i, t in enumerate(times)]


def _is_racket_wrist(session: Session) -> bool:
    return session.info["watch_wrist"] == session.info["racket_hand"]


def _watch_strokes(session: Session, motion: np.ndarray) -> np.ndarray:
    """The other wrist shows no peaks of its own; there only the strokes found before can help."""
    if _is_racket_wrist(session):
        return motion["t"][detect.stroke_peaks(motion["t"], detect.gyro_dps(motion["gyro"]))]
    return np.array([s["t_watch"] for s in (session.strokes() or {"strokes": []})["strokes"]])


def hear(session: Session) -> np.ndarray | None:
    """Every short loud sound of the film; None without readable sound or frame times."""
    audio, frames = media.load_audio(session), session.frames()
    return None if audio is None or frames is None or not len(frames) else sync.audio_onsets(*audio, float(frames[0]))


def match_clocks(session: Session, motion: np.ndarray, hits: np.ndarray | None, redo: bool = False) -> dict | None:
    """The stored match is kept unless it failed or `redo`; a worse one never replaces it.
    None: nothing stored and no sound to work with, so there is no result to store."""
    existing = session.sync()
    if existing and existing["status"] != "failed" and not redo:
        return existing
    frames = session.frames()
    if hits is None:
        warn(f"{session.id}: no readable sound or frame times, clocks not matched")
        return existing
    # The shared folder does not say what time of day either clock showed, only that both devices started together.
    found = sync.resolve(sync.watch_claps(motion["t"], motion["acc"]), sync.rhythm_clusters(hits), _watch_strokes(session, motion), hits,
                         expected=float(frames[0]) - float(motion["t"][0]), knows_real_time=False)
    if existing and CLOCK_RANK[found["status"]] < CLOCK_RANK[existing["status"]]:
        warn(f"{session.id}: new clock match is {found['status']}, keeping the stored one ({existing['status']})")
        return existing
    return found


def to_video(clock: dict | None, t: float) -> float | None:
    return clock["a"] * t + clock["b"] if clock and clock["status"] != "failed" else None


def find_strokes(session: Session, motion: np.ndarray, clock: dict | None, predict=None, classes=config.MODEL_CLASSES, model_version=None, other=None) -> dict:
    """`predict` maps n x 6 x 90 windows to probabilities. `other` = (predict, version) of the model for the
    wrist without the racket, which also finds the strokes itself. Without a model for the wrist of
    this session a stroke that was already there keeps its kind, and a new one is unknown."""
    t, dps = motion["t"], detect.gyro_dps(motion["gyro"])
    worn = _is_racket_wrist(session)
    if not worn:
        predict, model_version = other or (None, None)
    if not devices.can_name_kinds(session):
        predict = model_version = None
    force, gyro = window.channels(motion, session.info["racket_hand"])
    scanned = None if worn or predict is None else scan.scan(t, force, gyro, predict)
    if scanned is not None:
        times = np.array([s[0] for s in scanned])
    elif not worn and session.strokes():  # the app may have found them with its own model
        times = np.array([s["t_watch"] for s in session.strokes()["strokes"]])
    else:
        times = t[detect.stroke_peaks(t, dps)]
    ids = _event_ids(session, times, model_version)
    kinds = [("unknown", 0.0)] * len(times)
    if predict is None:
        stored = session.strokes() or {}
        before = {s["event_id"]: (s["kind"], s["confidence"]) for s in stored.get("strokes", [])}
        kinds = [before.get(e, k) for e, k in zip(ids, kinds)]
        model_version = stored.get("model_version")
    elif scanned is not None:
        kinds = [s[1:] for s in scanned]
    else:
        windows = [window.make_window(t, force, gyro, c) for c in times]
        ready = [i for i, w in enumerate(windows) if w is not None]
        if ready:
            for i, p in zip(ready, predict(np.stack([windows[i] for i in ready]))):
                kinds[i] = window.classify(p, classes)
    strokes = [
        {"event_id": e, "t_watch": float(c), "t_video": to_video(clock, float(c)), "peak_dps": detect.swing_dps(t, dps, c), "kind": k, "confidence": q}
        for e, c, (k, q) in zip(ids, times, kinds)
    ]
    used = {"threshold_dps": config.STROKE_THRESHOLD_DPS, "min_distance_s": config.STROKE_MIN_DISTANCE, "min_confidence": config.MIN_CONFIDENCE,
            "min_confidence_volley": config.MIN_CONFIDENCE_VOLLEY, "scan_threshold": config.SCAN_THRESHOLD}
    return {"model_version": model_version or "none", "config": used, "strokes": strokes}


def film_spans(session: Session):
    """`FilmSpans` of the app: is a moment of the video clock between two pictures that follow each other closely enough?"""
    frames, clock = session.frames(), session.sync()
    if frames is None or not len(frames) or clock is None or clock["status"] == "failed":
        return lambda t: False
    pause = FILM_THIN_PAUSE_S if (session.film() or {}).get("keeps") == "thinned" else FILM_PAUSE_S

    def holds(t: float) -> bool:
        i = int(np.searchsorted(frames, t))
        return i < len(frames) and bool(frames[i] == t or i > 0 and frames[i] - frames[i - 1] <= pause)

    return holds


def load_rows(session: Session) -> list[shots.ShotRow]:
    """Rows from the current strokes, labels and outcomes; run `analyse` first."""
    found = session.strokes()
    if found is None and session.film_only:
        return []
    if found is None:
        raise formats.FormatError(f"{session.path}: no strokes.json, run analyse first")
    clock, labels, outcomes = session.sync(), session.records("labels"), session.records("outcomes")
    strokes = found["strokes"]
    if clock:  # the stored video times may come from an older clock match
        strokes = [s | {"t_video": to_video(clock, s["t_watch"])} for s in strokes]
    manifest = session.manifest()
    motion = None
    if manifest is None or {r["event_id"] for r in labels} - {s["event_id"] for s in strokes}:
        motion = session.motion()
    start = manifest["first_t"] if manifest else float(motion["t"][0])
    dps = detect.gyro_dps(motion["gyro"]) if motion is not None and devices.measures(session, "rotation") else None

    def locate(at):
        return to_video(clock, at), None if dps is None else detect.swing_dps(motion["t"], dps, at)

    return shots.build(session.info, strokes, labels, outcomes, session.records("positions"), start, locate, film_spans(session))


def lost_outcomes(session: Session) -> int:
    """Outcomes the player recorded that belong to no stroke and no label any more."""
    labels = [r for r in shots.latest(session.records("labels")).values()]
    strokes = (session.strokes() or {}).get("strokes", [])
    known = {s["event_id"] for s in strokes}
    events = strokes + [r for r in labels if r["event_id"] not in known]
    return shots.attach_outcomes(events, session.records("outcomes"))[1]


def find_plays(session: Session, hits: np.ndarray, strokes: list[dict]) -> dict:
    """`positions.json` says only where the wearer was, so whether anybody was in the picture is not known here."""
    frames = session.frames()
    played = [s["t_video"] for s in strokes if s["t_video"] is not None]
    return {"config": plays.CONFIG, "hits": hits.tolist(), "plays": plays.find(hits, played, [], float(frames[0]), float(frames[-1]))}


def analyse(session: Session, predict=None, classes=config.MODEL_CLASSES, model_version=None, redo_sync=False, other=None) -> list[shots.ShotRow]:
    hits, strokes = hear(session), []
    if not session.film_only:
        motion = session.motion()
        clock = match_clocks(session, motion, hits, redo_sync)
        if clock is not None:
            session.write("sync", clock)
        found = find_strokes(session, motion, clock, predict, classes, model_version, other)
        session.write("strokes", found)
        strokes = found["strokes"]
    if hits is not None:
        session.write("plays", find_plays(session, hits, strokes))
    elif session.film_only:
        warn(f"{session.id}: no readable sound or frame times, plays not found")
    rows = load_rows(session)
    lost = lost_outcomes(session)
    if lost:
        warn(f"{session.id}: {lost} of {len(shots.latest(session.records('outcomes')))} outcomes match no stroke and are not counted")
    pd.DataFrame([r.to_dict() for r in rows], columns=SHOT_COLUMNS).to_csv(session.path / "shots.csv", index=False)
    return rows
