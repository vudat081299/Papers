"""BQ1-BQ8 as short Vietnamese sentences. Every sentence has its count; too little data reads "chưa rõ"."""

from __future__ import annotations

from collections import Counter, defaultdict

import numpy as np

from . import config, pipeline, stats
from .formats import Session
from .shots import seen_track
from .track import position_at

NAMES = {"forehand": "thuận tay", "backhand": "trái tay", "forehand_volley": "vô-lê thuận", "backhand_volley": "vô-lê trái",
         "overhead": "giao bóng, đập", "unknown": "chưa rõ loại", "none": "không phải cú"}
SYNTHETIC = "DỮ LIỆU DỰNG SẴN: các con số dưới đây không đo từ người chơi thật."


def _num(v: float, digits: int = 0) -> str:
    return f"{v:,.{digits}f}"


def _pct(v: float) -> str:
    return f"{100 * v:.0f}%"


def bq1(rows) -> str:
    found = stats.counts(rows)
    if not found:
        return "Chưa rõ: 0 cú."
    return f"{len(rows)} cú: " + ", ".join(f"{n} {NAMES[k]}" for k, n in found.items()) + "."


def _caveat(sessions: list[Session]) -> str:
    """Goes into every answer that places strokes on the video clock."""
    unchecked = sum((s.sync() or {}).get("status") == "unverified" for s in sessions)
    return f" {unchecked} trên {len(sessions)} buổi chưa kiểm được giờ, nên vị trí có thể lệch." if unchecked else ""


def bq2(rows, spots) -> str:
    s = stats.depth_summary(rows, "forehand")
    missing = f"{s['without_position']} cú không có vị trí"
    if s["median_m"] is None:
        return f"Chưa rõ: mới có {s['n']} cú thuận tay có vị trí, cần {config.POSITION_MIN_STROKES}; {missing}."
    m = s["median_m"]
    place = f"sau vạch cuối hơn {m:.1f} m" if m >= 0 else f"sâu hơn mốc {-m:.1f} m bên trong vạch cuối"
    text = f"Một nửa trong {s['n']} cú thuận tay đánh khi đứng {place}; {missing}."
    (cx, cy), most = max(stats.position_grid(spots).items(), key=lambda kv: (kv[1], kv[0]))
    return text + f" Ô 1 m đông nhất: x {cx}–{cx + 1} m, y {cy}–{cy + 1} m, {most} trên {len(spots)} cú mọi loại."


def bq3(rows, wrong_wrist: int, sessions: int) -> str:
    parts = []
    for kind in config.STROKE_KINDS:
        s = stats.swing(rows, kind)
        if s["verdict"] == "ok":
            parts.append(f"{NAMES[kind]}: trung vị {_num(s['median'])} °/s, một nửa số cú trong {_num(s['q25'])}–{_num(s['q75'])} ({s['n']} cú)")
        elif s["n"]:
            parts.append(f"{NAMES[kind]}: chưa rõ, mới có {s['n']} cú, cần {config.SWING_MIN_STROKES}")
    text = "; ".join(parts) + "." if parts else "chưa rõ: 0 cú có loại và có tốc độ vung."
    if wrong_wrist:
        text += f" {wrong_wrist} trên {sessions} buổi không tính, vì Watch không đeo ở tay cầm vợt."
    return text[0].upper() + text[1:] + " Đây là tốc độ xoay cổ tay, không nói cú hay hay dở."


def _next_look(r: dict) -> str:
    """The answers change only at milestones, so say where the next one is."""
    return f" Lần tính tiếp theo khi có {r['next_look']} cú, hiện có {r['available']}." if r.get("next_look") else ""


def _without_position(r: dict) -> str:
    clear = r.get("n_recorded", 0) - r.get("n_unsure", 0)
    lost = r.get("without_position", 0)
    return f" {lost} trên {clear} cú thuận tay rõ kết quả không dùng được: không thấy người trong hình, hoặc người ở nửa sân xa." if lost else ""


def bq4(r: dict) -> str:
    return _bq4(r) + _without_position(r) + _next_look(r)


def _bq4(r: dict) -> str:
    size = f"{r['n']} cú thuận tay ({r['n_running']} đang chạy, {r['n_standing']} đã đứng lại)"
    if r["verdict"] == "too_many_unsure":
        return f"Chưa rõ: {r['n_unsure']} trên {r['n_recorded']} cú thuận tay ghi “Không rõ”, quá 10%."
    if r["verdict"] == "not_enough":
        return (f"Chưa rõ: mới có {size}, {r['sessions']} buổi có cả hai nhóm; cần {config.MISS_MIN_SESSIONS} buổi, "
                f"mỗi nhóm {config.MISS_MIN_GROUP} cú, có cả cú vào lẫn cú hỏng.")
    deep = {"more_misses": "đi cùng nhiều cú hỏng hơn", "fewer_misses": "đi cùng ít cú hỏng hơn",
            "no_difference_seen": "chưa thấy ảnh hưởng rõ"}[stats.interval_verdict(r["depth"])]
    tail = f"Tính trên {size}. Đứng sâu {deep} (gợi ý, không phải so sánh chính)."
    if r["verdict"] == "no_difference_seen":
        return f"Chưa thấy khác biệt giữa đang chạy và đã đứng lại. {tail}"
    lead = "hỏng nhiều hơn" if r["verdict"] == "more_misses" else "hỏng ít hơn"
    return (f"Khi đang chạy, bạn {lead}: {_pct(r['running_rate'])} khi chạy, {_pct(r['standing_rate'])} khi đứng, ở cùng độ sâu. "
            f"Mới thấy hai điều này đi cùng nhau, chưa biết cái nào gây ra: bóng làm bạn phải chạy thường cũng khó đánh hơn. {tail}")


SAME_DRILL = " Chỉ đúng khi mỗi buổi tập một bài từ đầu tới cuối: đổi bài giữa buổi cũng làm tỷ lệ hỏng đổi."


def bq5(drill: str | None, r: dict, miss: dict) -> str:
    caution = SAME_DRILL if r["verdict"] in ("more_misses", "fewer_misses") else ""
    return _bq5(drill, r, miss) + caution + _next_look(r)


def _bq5(drill: str | None, r: dict, miss: dict) -> str:
    if drill is None:
        return "Chưa rõ: 0 buổi có ghi bài tập."
    size = f"{r['n']} cú thuận tay, {r['sessions']} buổi cùng bài “{drill}”"
    if r["verdict"] == "too_many_unsure":
        return f"Chưa rõ: {miss['n_unsure']} trên {miss['n_recorded']} cú thuận tay ở bài “{drill}” ghi “Không rõ”, quá 10%."
    if r["verdict"] == "not_enough":
        return f"Chưa rõ: mới có {size}; cần {config.MISS_MIN_SESSIONS} buổi có cả cú đang chạy lẫn đã đứng lại."
    return {"more_misses": "Càng về cuối buổi, bạn hỏng nhiều hơn", "fewer_misses": "Càng về cuối buổi, bạn hỏng ít hơn",
            "no_difference_seen": "Chưa thấy tỷ lệ hỏng đổi theo thời gian trong buổi"}[r["verdict"]] + f". Tính trên {size}."


def bq6(name: str, r: dict, shown) -> str:
    """`shown` formats one value; `r` comes from `_against_history`."""
    if r["strokes"] < config.UNUSUAL_MIN_STROKES:
        return f"{name}: chưa rõ, buổi mới nhất mới có {r['strokes']} cú thuận tay dùng được, cần {config.UNUSUAL_MIN_STROKES}."
    if r["verdict"] == "not_enough":
        return f"{name}: chưa rõ, mới có {r['n']} buổi trước cùng bài tập và đủ {config.UNUSUAL_MIN_STROKES} cú, cần {config.UNUSUAL_MIN_HISTORY}; buổi mới nhất có {r['strokes']} cú."
    where = {"usual": "chưa thấy khác thường", "low": "thấp khác thường", "high": "cao khác thường"}[r["verdict"]]
    return (f"{name}: buổi mới nhất {shown(r['value'])} ({r['strokes']} cú thuận tay), {where} so với mốc "
            f"{shown(r['median'])} của {r['n']} buổi trước cùng bài tập ({r['history_strokes']} cú).")


def bq7(name: str, r: dict) -> str:
    size = f"{r['blocks_old']} lượt cũ, {r['blocks_new']} lượt mới, {r['strokes']} cú rõ kết quả"
    if r["done"] < r["planned"] or not r["planned"]:
        plan = r["planned"] or "chưa ghi"
        return f"{name}: chưa rõ, xong {r['done']} lượt, kế hoạch {plan} lượt; chưa xong thì chưa tính."
    if r["verdict"] == "not_enough":
        return f"{name}: chưa rõ, mới có {size}; cần {config.TRIAL_MIN_BLOCKS} lượt mỗi cách."
    if r["verdict"] == "unclear":
        return f"{name}: chưa thấy khác biệt giữa hai cách (p = {r['p']:.4f}; {size})."
    lead = "cách mới vào sân nhiều hơn" if r["verdict"] == "works" else "cách mới chưa tốt hơn lúc này"
    return (f"{name}: {lead}; cách mới {_pct(r['new_rate'])}, cách cũ {_pct(r['old_rate'])} vào sân (p = {r['p']:.4f}; {size}). "
            "Chỉ đếm bóng vào sân, nên đánh nhẹ cho an toàn cũng được điểm cao.")


def bq8(practice: dict | None, r: dict) -> str:
    if practice is None:
        return f"Chưa rõ: cần kết luận “hỏng nhiều hơn khi chạy” ở BQ4 trước (đang có {r['n']} cú)."
    return (f"Đến sớm hơn, thêm vài bước nhỏ để chỉnh chỗ đứng, giữ thăng bằng cho tới khi đánh xong; không phải đứng yên rồi mới đánh. "
            f"Đây là gợi ý để thử: bạn hỏng nhiều hơn trên {practice['n_running']} cú lúc đang chạy, nhưng chưa biết cách này có giúp không.")


def _right_wrist(session: Session) -> bool:
    return session.info["watch_wrist"] == session.info["racket_hand"]


def _in_rate(rows) -> tuple[float | None, int]:
    clear = [r.outcome for r in rows if r.kind == "forehand" and r.outcome in stats.CLEAR]
    return (sum(o == "in" for o in clear) / len(clear) if clear else None), len(clear)


def _against_history(values: list[tuple[float | None, int]], judge) -> dict:
    """The last session against earlier ones; `judge(value, n, earlier)`.
    Sessions under 30 strokes count on neither side."""
    value, n = values[-1]
    earlier = [(v, k) for v, k in values[:-1] if k >= config.UNUSUAL_MIN_STROKES]
    ready = n >= config.UNUSUAL_MIN_STROKES and len(earlier) >= config.UNUSUAL_MIN_HISTORY
    result = judge(value, n, earlier) if ready else {"verdict": "not_enough", "n": len(earlier), "median": None, "low": None, "high": None}
    return result | {"value": value, "strokes": n, "history_strokes": sum(k for _, k in earlier)}


def _unusual_swing(now: dict, earlier: list[tuple[float, int]]) -> dict:
    noise = stats.swing_noise(now["q25"], now["q75"], now["n"], sum(k for _, k in earlier))
    return stats.unusual(now["median"], noise, [v for v, _ in earlier])


def _spots(session: Session, rows) -> list[tuple[float, float]]:
    t, points = seen_track(session.records("positions"))
    found = [position_at(r.t_video, t, points) for r in rows if r.t_video is not None]
    return [tuple(map(float, p)) for p in found if p is not None]


def _trial_names(trials: dict[str, dict]) -> dict[str, str]:
    """The drill names a trial; several trials of one drill are numbered in time order."""
    drills = Counter(t["drill"] for t in trials.values())
    seen, names = Counter(), {}
    for trial_id, t in trials.items():
        seen[t["drill"]] += 1
        base = t["drill"] or "Thử nghiệm"
        names[trial_id] = f"{base}, thử nghiệm {seen[t['drill']]}" if drills[t["drill"]] > 1 else base
    return names


def answer_player(sessions: list[Session], seed: int = 1) -> dict:
    """Numbers and sentences for one player; sessions are taken in time order."""
    sessions = sorted(sessions, key=lambda s: s.info["started_at"])
    tables = [pipeline.load_rows(s) for s in sessions]
    rows = [r for part in tables for r in part]
    spots = [p for s, part in zip(sessions, tables) for p in _spots(s, part)]
    placed = [s for s, part in zip(sessions, tables) if any(r.depth_m is not None for r in part)]
    miss = stats.miss_analysis(rows)

    by_drill, drill_of = defaultdict(list), {}
    for s, part in zip(sessions, tables):
        drill_of[s.id] = (s.info.get("drill") or "").strip()
        by_drill[drill_of[s.id]] += part
    drill = stats.fatigue_drill(by_drill)
    drill_rows = by_drill[drill] if drill else []
    tired = stats.fatigue(drill_rows)

    # Another drill changes the numbers by itself; a session without a name has nothing to compare with.
    own = drill_of[sessions[-1].id]
    alike = [i for i, s in enumerate(sessions[:-1]) if own and drill_of[s.id] == own] + [len(sessions) - 1]
    rates = _against_history([_in_rate(tables[i]) for i in alike], stats.unusual_rate)
    # On the other wrist the speed still adjusts BQ4 within its session, but it is not a swing speed to show.
    measured = [part if _right_wrist(s) else [] for s, part in zip(sessions, tables)]
    swing_rows = [r for part in measured for r in part]
    swings = [stats.swing(measured[i], "forehand") for i in alike]
    speeds = _against_history([(w["median"], w["n"]) for w in swings], lambda _value, _n, earlier: _unusual_swing(swings[-1], earlier))

    trials = stats.trials([(s.records("blocks"), part) for s, part in zip(sessions, tables)])
    names = _trial_names(trials)
    results = {k: stats.trial_result(t, seed) for k, t in trials.items()}
    in_trial = [s for s in sessions if any(b.get("trial_id") in trials for b in s.records("blocks"))]
    unnamed = sum(b.get("arm") in ("old", "new") and not b.get("trial_id") for s in sessions for b in s.records("blocks"))
    practice = stats.next_practice(miss)
    unknown_place = _caveat(placed)
    sentences = {
        "BQ1": bq1(rows), "BQ2": bq2(rows, spots) + unknown_place,
        "BQ3": bq3(swing_rows, sum(not _right_wrist(s) for s in sessions), len(sessions)),
        "BQ4": bq4(miss) + unknown_place,
        "BQ5": bq5(drill, tired, stats.miss_analysis(drill_rows)) + _caveat([s for s in placed if drill and drill_of[s.id] == drill]),
        "BQ6": bq6("Tỷ lệ vào sân", rates, _pct) + " " + bq6("Tốc độ vung", speeds, lambda v: f"{_num(v)} °/s"),
        "BQ7": (" ".join(bq7(names[k], r) for k, r in results.items()) or "Chưa rõ: 0 lượt thử.")
        + (f" {unnamed} lượt không ghi thuộc thử nghiệm nào nên không tính." if unnamed else "") + _caveat(in_trial),
        "BQ8": bq8(practice, miss) + unknown_place,
    }
    failed = [s for s in sessions if (s.sync() or {"status": "failed"})["status"] == "failed"]
    if failed:
        sentences["Khớp giờ"] = f"{len(failed)} trên {len(sessions)} buổi không khớp được giờ: các cú ở đó không có vị trí."
    lost = sum(map(pipeline.lost_outcomes, sessions))
    if lost:
        sentences["Cảnh báo"] = f"{lost} kết quả đã ghi không khớp với cú nào nên không được tính."
    return {
        "synthetic": any(s.synthetic for s in sessions), "sessions": len(sessions), "shots": len(rows), "lost_outcomes": lost,
        "numbers": {"BQ1": stats.counts(rows), "BQ2": stats.depth_summary(rows, "forehand"),
                    "BQ3": {k: stats.swing(swing_rows, k) for k in config.STROKE_KINDS}, "BQ4": miss, "BQ5": tired | {"drill": drill},
                    "BQ6": {"in_rate": rates, "swing": speeds}, "BQ7": results, "BQ8": practice},
        "sentences": sentences,
    }


QUESTIONS = {
    "BQ1": "Tôi đánh bao nhiêu cú mỗi loại?", "BQ2": "Tôi hay đứng ở đâu khi đánh?", "BQ3": "Tôi vung có đều tay không?",
    "BQ4": "Tôi hỏng cú thuận tay trong tình huống nào?", "BQ5": "Cuối buổi tôi có hỏng nhiều hơn không?",
    "BQ6": "Buổi này có khác thường không?", "BQ7": "Đổi cách đánh có đỡ hỏng không?", "BQ8": "Tuần tới nên tập gì?",
}


def render(player: str, answer: dict) -> str:
    lines = [f"# {player}: {answer['sessions']} buổi, {answer['shots']} cú", ""]
    if answer["synthetic"]:
        lines += [f"> {SYNTHETIC}", ""]
    for key, sentence in answer["sentences"].items():
        title = f"{key} · {QUESTIONS[key]}" if key in QUESTIONS else key
        lines += [f"**{title}** {sentence}", ""]
    return "\n".join(lines)


def answer_all(sessions: list[Session], seed: int = 1) -> dict[str, dict]:
    """One answer per player; players are never compared with each other."""
    by_player = defaultdict(list)
    for s in sessions:
        by_player[s.info["player_id"]].append(s)
    return {p: answer_player(group, seed) for p, group in sorted(by_player.items())}
