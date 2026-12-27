"""The eight EDA questions: numbers, one figure each, and one sentence made from the numbers."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field

import numpy as np
import pandas as pd
from sklearn.metrics import cohen_kappa_score

from . import config, detect, shots, window
from .datasets import Windows, _collect, label_peaks
from .formats import Session
from .report import NAMES

THRESHOLDS = (300, 400, 500, 600, 700, 800)
QUESTIONS = (
    "Có mất mẫu không?", "Cảm biến có bị kịch trần không?", "Mỗi loại có bao nhiêu cú?", "Các loại có khác nhau không?",
    "Người với người khác nhau bao nhiêu?", "Ngưỡng nào hợp lý?", "Nhãn có đáng tin không?", "Lúc không đánh thì giống gì?",
)
MIN_FOR_PROFILE = 5


@dataclass
class Material:
    """What the questions need. `windows` holds strokes at their peak and unlabelled peaks as none."""
    windows: Windows
    intervals: np.ndarray | None = None
    recordings: int = 0
    labelled_dps: dict[str, list[float]] = field(default_factory=dict)
    label_total: int = 0
    label_without_peak: int = 0
    peak_total: int = 0
    peak_without_label: int = 0
    double: list[tuple[str, str]] | None = None


def _double_labels(records: list[dict]) -> list[tuple[str, str]]:
    """Kinds from the first two authors, by name, for events that two people labelled."""
    by_event: dict[str, dict[str, dict]] = defaultdict(dict)
    for r in sorted(records, key=lambda r: r["updated_at"]):
        by_event[r["event_id"]][r["author"]] = r
    pairs = []
    for authors in by_event.values():
        if len(authors) > 1:
            pairs.append(tuple("none" if authors[a]["deleted"] else authors[a]["kind"] for a in sorted(authors)[:2]))
    return pairs


def from_sessions(sessions: list[Session]) -> Material:
    items, intervals, dps_of, pairs = [], [], defaultdict(list), []
    m = Material(windows=None, recordings=len(sessions))
    for s in sessions:
        motion = s.motion()
        t, dps = motion["t"], detect.gyro_dps(motion["gyro"])
        force, gyro = window.channels(motion, s.info["racket_hand"])
        intervals.append(np.diff(t))
        peaks = t[detect.stroke_peaks(t, dps)]
        records = s.records("labels")
        reviewed = list(shots.latest(records).values())
        labels = [r for r in reviewed if not r["deleted"] and r["kind"] in config.STROKE_KINDS]
        ruled_out = [r["t_watch"] for r in reviewed if r["deleted"] or r["kind"] == "none"]
        pairs += _double_labels(records)
        found = label_peaks(peaks, [r["t_watch"] for r in labels], list(range(len(labels))))
        peak_of = {i: p for p, i in zip(peaks, found) if i is not None}
        m.peak_total += len(peaks)
        left = [p for p, i in zip(peaks, found) if i is None]
        m.peak_without_label += len(left) - len(shots.nearest_pairs(left, ruled_out, config.LABEL_MATCH_SECONDS))
        m.label_total += len(labels)
        m.label_without_peak += len(labels) - len(peak_of)
        spots = [(peak_of.get(i, r["t_watch"]), r["kind"]) for i, r in enumerate(labels)]
        spots += [(p, "none") for p in left]
        for at, kind in spots:
            if kind != "none":
                top = detect.swing_dps(t, dps, at)
                if top is not None:
                    dps_of[kind].append(top)
            x = window.make_window(t, force, gyro, at)
            if x is not None:
                items.append((x, kind, s.info["player_id"], s.id))
    m.windows = _collect(items, any(s.synthetic for s in sessions))
    m.intervals, m.labelled_dps, m.double = np.concatenate(intervals), dict(dps_of), pairs
    return m


def from_windows(data: Windows) -> Material:
    top = window_peaks(data.X)
    return Material(data, labelled_dps={k: top[data.y == k].tolist() for k in config.STROKE_KINDS if (data.y == k).any()})


def profiles(x: np.ndarray) -> np.ndarray:
    return np.linalg.norm(x[:, 3:], axis=1) * 180 / np.pi


def window_peaks(x: np.ndarray) -> np.ndarray:
    near = np.abs(window.window_times(0.0)) <= config.SWING_HALF_WINDOW
    return profiles(x)[:, near].max(axis=1)


def _unknown(reason: str) -> dict:
    return {"known": False, "sentence": f"Chưa rõ: {reason}."}


def _strokes(m: Material) -> list[str]:
    return [k for k in config.STROKE_KINDS if (m.windows.y == k).any()]


def gaps(m: Material) -> dict:
    if m.intervals is None:
        return _unknown(f"file {len(m.windows)} đoạn đã cắt sẵn không còn giờ của từng mẫu")
    over = m.intervals[m.intervals > config.GAP_SECONDS]
    n, median = len(m.intervals), float(np.median(m.intervals))
    head = f"{m.recordings} bản ghi, {n:,} khoảng cách giữa hai mẫu: "
    tail = (f"không khoảng nào trên 50 ms, nên không thấy mất mẫu." if not len(over)
            else f"{len(over)} khoảng trên 50 ms, dài nhất {over.max() * 1000:.0f} ms; sửa app trước khi phân tích tiếp.")
    return {"known": True, "intervals": n, "gaps": len(over), "longest_s": float(m.intervals.max()), "rate_hz": 1 / median, "sentence": head + tail}


def ceiling(m: Material) -> dict:
    top = np.abs(m.windows.X[m.windows.y != "none"][:, 3:]).max(axis=(1, 2)) * 180 / np.pi
    if not len(top):
        return _unknown("0 cú có nhãn")
    hit = int((top >= 0.995 * config.GYRO_LIMIT_DPS).sum())
    advice = "không dùng đỉnh để so ai vung mạnh hơn" if hit else "đỉnh dùng được để so trong cùng một người"
    return {"known": True, "strokes": len(top), "at_ceiling": hit, "share": hit / len(top),
            "sentence": f"{hit} trên {len(top)} cú ({100 * hit / len(top):.1f}%) có một trục chạm mức {config.GYRO_LIMIT_DPS:,.0f} °/s: {advice}."}


def balance(m: Material) -> dict:
    n = {k: int((m.windows.y == k).sum()) for k in config.MODEL_CLASSES}
    have = {k: v for k, v in n.items() if v and k != "none"}
    if not have:
        return _unknown("0 cú có nhãn")
    most, least = max(have, key=have.get), min(have, key=have.get)
    missing = [NAMES[k] for k in config.STROKE_KINDS if not n[k]]
    text = f"{sum(have.values())} cú: nhiều nhất là {NAMES[most]} ({have[most]}), ít nhất là {NAMES[least]} ({have[least]}), gấp {have[most] / have[least]:.1f} lần"
    text += f"; chưa có {', '.join(missing)}" if missing else ""
    text += "; khi dạy phải cân lại." if have[most] > 1.5 * have[least] else "."
    return {"known": True, "counts": n, "sentence": text}


def shapes(m: Material) -> dict:
    """Pairwise distance of the median six-channel shapes, in units of each channel's spread."""
    kinds = [k for k in _strokes(m) if (m.windows.y == k).sum() >= MIN_FOR_PROFILE]
    if len(kinds) < 2:
        return _unknown(f"mới có {len(kinds)} loại đủ {MIN_FOR_PROFILE} cú")
    x = m.windows.X
    scale = x[np.isin(m.windows.y, kinds)].std(axis=(0, 2))[:, None]
    middle = {k: np.median(x[m.windows.y == k], axis=0) / scale for k in kinds}
    distance = {f"{a}|{b}": float(np.sqrt(np.mean((middle[a] - middle[b]) ** 2))) for i, a in enumerate(kinds) for b in kinds[i + 1 :]}
    near, far = min(distance, key=distance.get), max(distance, key=distance.get)
    named = lambda pair: " và ".join(NAMES[k] for k in pair.split("|"))  # noqa: E731
    n = int(np.isin(m.windows.y, kinds).sum())
    return {"known": True, "distance": distance, "closest": near, "sentence":
            f"Trong {n} cú, hai loại giống nhau nhất là {named(near)} (khoảng cách {distance[near]:.2f}), khác nhau nhất là {named(far)} ({distance[far]:.2f}): cặp gần nhất là cặp dễ nhầm nhất."}


def people(m: Material) -> dict:
    w, kinds = m.windows, _strokes(m)
    if not kinds:
        return _unknown("0 cú có nhãn")
    kind = max(kinds, key=lambda k: (w.y == k).sum())
    top = window_peaks(w.X)
    middle = {str(p): {"n": int(((w.person == p) & (w.y == kind)).sum()), "median_dps": float(np.median(top[(w.person == p) & (w.y == kind)]))}
              for p in np.unique(w.person[w.y == kind])}
    values = [v["median_dps"] for v in middle.values()]
    total = sum(v["n"] for v in middle.values())
    if len(middle) < 2:
        return _unknown(f"mới có {len(middle)} người, {total} cú {NAMES[kind]}") | {"kind": kind, "people": middle}
    return {"known": True, "kind": kind, "people": middle, "sentence":
            f"Cùng là {NAMES[kind]}, đỉnh trung vị của {len(middle)} người đi từ {min(values):,.0f} tới {max(values):,.0f} °/s ({total} cú): phải chia dữ liệu theo người."}


def thresholds(m: Material) -> dict:
    data = {k: np.array(v) for k, v in m.labelled_dps.items() if v}
    if not data:
        return _unknown("0 cú có nhãn")
    kept = {k: {str(h): float((v >= h).mean()) for h in THRESHOLDS} for k, v in data.items()}
    now = str(int(config.STROKE_THRESHOLD_DPS))
    weak = min(kept, key=lambda k: kept[k][now])
    n = sum(map(len, data.values()))
    # Cut windows were already chosen by a peak, so they cannot show what a threshold loses.
    note = "" if m.intervals is not None else " (các đoạn cắt sẵn có thể đã bỏ cú yếu từ trước)"
    share = sum(int((v >= config.STROKE_THRESHOLD_DPS).sum()) for v in data.values()) / n
    worst = f"; thấp nhất là {NAMES[weak]}, {100 * kept[weak][now]:.1f}% ({len(data[weak])} cú)" if share < 1 else ""
    return {"known": True, "kept": kept, "strokes": n, "sentence": f"Ngưỡng {now} °/s giữ {100 * share:.1f}% trong {n} cú{worst}{note}."}


def trust(m: Material) -> dict:
    if m.double is None:
        return _unknown(f"file {len(m.windows)} đoạn đã cắt sẵn chỉ có một nhãn cho mỗi cú")
    out = {"known": True, "peaks": m.peak_total, "peaks_without_label": m.peak_without_label,
           "labels": m.label_total, "labels_without_peak": m.label_without_peak, "double_labelled": len(m.double)}
    alarms = f"{m.peak_without_label} trên {m.peak_total} đỉnh không có nhãn trong 0.5 giây: xem lại trước khi nói model sai"
    if not m.double:
        return out | {"agree": None, "kappa": None, "sentence": f"Chưa rõ hai người có gán giống nhau không: 0 cú được gán hai lần; {alarms}."}
    a, b = zip(*m.double)
    agree = sum(p == q for p, q in m.double)
    kappa = float(cohen_kappa_score(a, b)) if len(set(a) | set(b)) > 1 else None
    extra = f", kappa {kappa:.2f}" if kappa is not None else ""
    return out | {"agree": agree, "kappa": kappa, "sentence": f"Hai người gán giống nhau {agree} trên {len(m.double)} cú{extra}; {alarms}."}


def idle(m: Material) -> dict:
    top, none = window_peaks(m.windows.X), m.windows.y == "none"
    if not none.any() or none.all():
        return _unknown(f"có {int(none.sum())} đỉnh không phải cú và {int((~none).sum())} cú")
    low = float(np.percentile(top[~none], 5))
    overlap = int((top[none] >= low).sum())
    return {"known": True, "none": int(none.sum()), "strokes": int((~none).sum()), "none_median_dps": float(np.median(top[none])),
            "stroke_p5_dps": low, "none_above_stroke_p5": overlap, "sentence":
            f"{int(none.sum())} đỉnh vượt ngưỡng mà không phải cú, trung vị {np.median(top[none]):,.0f} °/s; {overlap} đỉnh trong đó mạnh ngang hoặc hơn 5% cú yếu nhất ({low:,.0f} °/s, {int((~none).sum())} cú): "
            + ("riêng ngưỡng không tách được, phải dạy model bằng cả lúc không đánh." if overlap else "ở dữ liệu này ngưỡng cao hơn đã tách được.")}


ANALYSES = (gaps, ceiling, balance, shapes, people, thresholds, trust, idle)


def answer(m: Material) -> list[dict]:
    return [{"question": q, "id": f.__name__} | f(m) for q, f in zip(QUESTIONS, ANALYSES)]


def numbers_table(answers: list[dict]) -> pd.DataFrame:
    """Long form: question, name, value."""
    rows = []

    def walk(prefix, value, key):
        if isinstance(value, dict):
            for k, v in value.items():
                walk(f"{prefix}.{k}" if prefix else k, v, key)
        elif value is not None:
            rows.append((key, prefix, value))

    for a in answers:
        walk("", {k: v for k, v in a.items() if k not in ("question", "id", "sentence")}, a["id"])
    return pd.DataFrame(rows, columns=["question", "name", "value"])
