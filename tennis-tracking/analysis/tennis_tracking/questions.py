"""Does running cost balls, does it get worse towards the end, and from where are the balls missed (SPEC section 4, "Hai câu hỏi so sánh").

The same steps as pages/js/tennis-dashboard-ask.js and `SeasonQuestions` in Swift, from the same strokes."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field

import numpy as np
from scipy.stats import t as student

from . import config, losses
from .losses import GROUND, HANDS, ZONES, Look, Pooled, grade, known, look, pool, slope

KINDS = ("forehand", "backhand")
SIGNS = {"miss": 1, "turn": -1, "main": -1}  # which way is worse


@dataclass
class Stroke(losses.Stroke):
    """`t`, `depth_m` and `run_mps` rounded as in the export."""

    group: str | None = None  # the letter of its group, "odd", "blind", or nothing
    turn_dps: float | None = None

    @property
    def own(self) -> tuple[str, str]:
        return self.hand, self.kind

    @property
    def letter(self) -> str | None:
        return None if self.group in ("odd", "blind") else self.group

    @property
    def runs(self) -> int | None:
        """Neither running nor standing in between."""
        if self.run_mps is None or config.STANDING_BELOW <= self.run_mps < config.RUNNING_FROM:
            return None
        return int(self.run_mps >= config.RUNNING_FROM)


@dataclass
class Session:
    start_ms: int
    drill: str | None
    strokes: list[Stroke]  # by time, of every kind
    role: dict[int, str] = field(default_factory=dict)
    known: list[Stroke] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.role, self.known = _roles(self.strokes), known(self.strokes)

    def rows(self, strokes: list[Stroke], key) -> list[str]:
        """Strokes are compared only inside one of these: the same kind, at the same place in the rally."""
        return ["/".join((*key(s), self.role[id(s)])) for s in strokes]


def _roles(strokes: list[Stroke]) -> dict[int, str]:
    gap = config.ASK_RALLY_GAP_S
    missed = [b.t - a.t <= gap for a, b in zip(strokes, strokes[1:]) if a.miss == 1]
    fed = len(missed) >= config.ASK_FED_MISSES and sum(missed) > len(missed) / 2
    out, last = {}, None
    for s in strokes:
        if last is not None and s.t - last.t <= gap and (fed or last.miss != 1):
            out[id(s)] = "later"
        else:
            again = (last is not None and s.kind == last.kind == "overhead" and last.miss == 1 and out[id(last)] == "first"
                     and s.t - last.t <= config.ASK_SERVE_GAP_S)
            out[id(s)] = "second" if again else "first"
        last = s
    return out


class Season:
    """`sessions`: by start. `groups`: the state and the letter of the largest group of each (hand, kind)."""

    def __init__(self, sessions: list[Session], groups: dict[tuple[str, str], tuple[str, str]]):
        self.sessions, self.groups = sessions, groups

    def _state(self, own) -> str:
        return self.groups.get(own, ("none", ""))[0]

    def _split(self, s: Stroke) -> bool:
        return s.letter is not None and self._state(s.own) == "split"

    def _usual(self, s: Stroke) -> bool:
        return s.letter == self.groups[s.own][1]

    @staticmethod
    def _stratum(s: Stroke) -> tuple[str, ...]:
        return *s.own, s.group or ""

    def _mixed(self, kinds) -> str | None:
        """Why the ways of hitting cannot be told apart, when they cannot."""
        states = {self._state(k) for k in kinds}
        return next((s for s in ("none", "few", "unsure") if s in states), None)

    def _why(self, why: str) -> str:
        played = [s for s in self.sessions if s.strokes]
        if why in ("results", "sessions", "running"):
            clear = [(sum(q.miss is not None for q in s.strokes), len(s.known)) for s in played]
            partly, whole = sum(n > used for n, used in clear), sum(n == used > 0 for n, used in clear)
            return "scored" if partly >= config.ASK_HINT_SESSIONS and partly >= whole else why
        return "drill" if why == "short" and 2 * sum(bool(s.drill) for s in played) < len(played) else why

    def _look(self, seen: Look) -> dict:
        return {"at": seen.at, "have": seen.have, "next": seen.next, "until": self.sessions[seen.sessions - 1].start_ms if seen.at else None}

    # Running ------------------------------------------------------------------------------

    def chase(self) -> dict:
        seen = look([sum(s.kind in GROUND for s in x.known) for x in self.sessions], config.ASK_HINT_SESSIONS)
        sessions = self.sessions[:seen.sessions]
        out = {"look": self._look(seen), "need": max(0, config.ADVICE_ENOUGH - seen.have), "mixed": None, "parts": None, "shift": None,
               "stand": None, "run": None, "kinds": None} | _numbers(Pooled())
        every = [[s for s in x.strokes if s.kind in KINDS and s.runs is not None] for x in sessions]
        if not any(every):
            return out | {"grade": "few", "why": self._why("video")}

        def fit(x: Session, strokes, key, y) -> tuple[float, float, int]:
            by = [[s.t for s in strokes], [np.nan if s.depth_m is None else s.depth_m for s in strokes]]
            return slope([s.runs for s in strokes], [y(s) for s in strokes], by, x.rows(strokes, key)) if strokes else (0.0, 0.0, 0)

        scored = [[s for s in x.known if s.kind in KINDS and s.runs is not None] for x in sessions]
        fits = [(fit(x, q, lambda s: s.own, lambda s: s.miss), fit(x, q, self._stratum, lambda s: s.miss)) for x, q in zip(sessions, scored)]
        whole, alike = (list(f) for f in zip(*[f for f in fits if f[0][1] > 0] or [((0.0, 0.0, 0),) * 2]))
        moved = [s for q in every for s in q if self._split(s)]
        kinds = [k for k, n in Counter(s.own for q in every for s in q).items() if n >= config.ADVICE_MIN_STROKES]
        sides = [[s for q in scored for s in q if s.runs == side] for side in (0, 1)]

        def other(kind, side) -> float | None:
            own = [not self._usual(s) for s in moved if s.own == kind and s.runs == side]
            return sum(own) / len(own) if own else None

        if min(sum(s.runs == side for s in moved) for side in (0, 1)) >= config.ADVICE_MIN_STROKES:
            r = pool([fit(x, [s for s in q if self._split(s)], lambda s: s.own, lambda s: not self._usual(s)) for x, q in zip(sessions, every)])
            out["shift"] = {"grade": grade(r)} | _numbers(r)
        out |= {"stand": _count(sides[0]), "run": _count(sides[1]),
                "kinds": [{"hand": k[0], "kind": k[1], **{name: _count(s for s in q if s.own == k) for name, q in zip(("stand", "run"), sides)},
                           "other": [other(k, 0), other(k, 1)]} for k in kinds]}
        if min(map(len, sides)) < config.ADVICE_MIN_STROKES:
            return out | {"grade": "few", "why": self._why("running" if any(x.known for x in sessions) else "results"), "n": sum(map(len, sides))}
        mixed, r = self._mixed(kinds), pool(whole)
        if mixed is None and sum(weight > 0 for _, weight, _ in alike) >= config.ASK_HINT_SESSIONS:
            out["parts"] = _parts(whole, alike)
        found, why = grade(r), None
        if found == "few":
            why = self._why("sessions")
        elif not seen.at or found == "none" and seen.have < config.ADVICE_ENOUGH:
            found, why = "few", "strokes"
        return out | _numbers(r) | {"grade": found, "why": why, "mixed": mixed}

    # Towards the end ----------------------------------------------------------------------

    def _long(self, sessions: list[Session]) -> list[Session]:
        """The long sessions of the drill that has the most of them."""
        by = {}
        for s in sessions:
            if s.drill and s.strokes and s.strokes[-1].t - s.strokes[0].t >= config.TIRED_SPAN_S:
                by.setdefault(s.drill, []).append(s)
        return max(by.values(), key=len, default=[])

    def _sign(self, name: str, x: Session) -> tuple[list[Stroke], list[float], list[str]]:
        own = [s for s in (x.known if name == "miss" else x.strokes) if s.kind in KINDS]
        if name == "miss":
            return own, [s.miss for s in own], x.rows(own, lambda s: s.own)
        if name == "turn":
            own = [s for s in own if s.letter is not None and self._state(s.own) != "few" and (s.turn_dps or 0) > 0]
            return own, [float(np.log(s.turn_dps)) for s in own], x.rows(own, self._stratum)
        own = [s for s in own if self._split(s)]
        return own, [int(self._usual(s)) for s in own], x.rows(own, lambda s: s.own)

    def tired(self) -> dict:
        out = {"look": None, "need": 0, "mixed": None, "drill": None, "measure": None, "worse": None, "from": None, "tests": 0, "measures": None, "bins": None} | _numbers(Pooled())
        mine, sessions, seen = self._long(self.sessions), self.sessions, None
        if mine:
            seen = look([sum(s.kind in KINDS for s in x.strokes) if x in mine else 0 for x in self.sessions], config.TIRED_SESSIONS)
            sessions = self.sessions[:seen.sessions]
            out |= {"look": self._look(seen), "need": max(0, config.ADVICE_LOOK - seen.have)}
        long = self._long(sessions)
        out |= {"drill": long[0].drill if long else None, "sessions": len(long)}
        if len(long) < config.TIRED_SESSIONS:
            return out | {"grade": "few", "why": self._why("short")}

        rows = {name: [self._sign(name, x) for x in long] for name in SIGNS}
        rows = {name: each for name, each in rows.items() if sum(len(q[0]) for q in each) >= config.TIRED_MIN_STROKES}
        out |= {"tests": len(rows)}
        if not rows:
            return out | {"grade": "few", "why": self._why("sessions" if any(x.known for x in sessions) or self.groups else "results"), "sessions": 0}
        signs = {}
        for name, each in rows.items():
            r = signs[name] = pool([slope([s.t / config.TIRED_BIN_S for s in q], y, [], g) if q else (0.0, 0.0, 0) for q, y, g in each], 0.05 / len(SIGNS))
            r.p = min(1.0, r.p * len(rows)) if _worse(r, name) else 1.0
        name = min(signs, key=lambda m: signs[m].p)
        r, bins = signs[name], [self._bin(b, long, rows) for b in range(_bins(long))]
        mixed = None if name == "miss" else self._mixed([k for k, n in Counter(s.own for x in long for s in x.strokes if s.kind in KINDS).items() if n >= config.ADVICE_MIN_STROKES])
        found, why = grade(r), None
        start = _start(bins, name) if found in ("clear", "hint") else None
        if found == "few":
            why = self._why("sessions")
        elif not seen.at:
            found, why = "few", "played"
        elif mixed and found == "clear":
            found = "hint"
        return out | _numbers(r) | {"grade": found, "why": why, "mixed": mixed, "measure": name, "worse": _worse(r, name), "from": start, "bins": bins,
                                    "measures": [{"id": m, "n": sum(len(q[0]) for q in rows[m])} | _range(s) for m, s in signs.items()]}

    @staticmethod
    def _bin(b: int, long: list[Session], rows: dict) -> dict:
        """Ten minutes of every session, against the first ten of the same session."""
        def here(s: Stroke) -> bool:
            return s.kind in KINDS and s.t // config.TIRED_BIN_S == b

        change = dict.fromkeys(SIGNS)
        for name, each in rows.items():
            parts = []
            for strokes, y, g in each:
                keep = [i for i, s in enumerate(strokes) if s.t // config.TIRED_BIN_S in (0, b)]
                parts.append(slope([float(strokes[i].t >= config.TIRED_BIN_S) for i in keep], [y[i] for i in keep], [], [g[i] for i in keep]) if keep else (0.0, 0.0, 0))
            r = pool(parts) if b else Pooled(0.0, lo=0.0, hi=0.0, sessions=len(long))
            change[name] = _range(r) if r.sessions >= config.ASK_HINT_SESSIONS else None
        return {"from": b * int(config.TIRED_BIN_S) // 60, "n": sum(here(s) for x in long for s in x.strokes), "miss": _count(s for x in long for s in x.known if here(s)), "change": change}

    # Places -------------------------------------------------------------------------------

    def places(self) -> list[dict]:
        """From where the balls are missed, in the sessions that the advice looks at. Every hand that has played, both kinds."""
        recent = losses.recent([x.strokes for x in self.sessions])[0]
        hands = [h for h in HANDS if any(s[0].hand == h for s in recent)] or [HANDS[0]]
        return [self._place((hand, kind), recent) for hand in hands for kind in KINDS]

    def _place(self, own: tuple[str, str], recent: list[list[Stroke]]) -> dict:
        played = [q for x in recent if (q := [s for s in x if s.own == own and s.depth_m is not None])]
        strokes, every = [s for q in played for s in q], [(x, [s for s in x.strokes if s.own == own]) for x in self.sessions]
        whole = sum(any(s.own == own for s in x.known) for x, _ in every)
        partly = sum(any(s.miss is not None for s in q) for _, q in every) - whole
        if len(played) < config.ASK_HINT_SESSIONS <= partly and partly >= whole:
            why = "scored"  # the few sessions that count may be those with many misses
        elif len(strokes) >= config.ADVICE_MIN_STROKES:
            why = None
        else:
            why = "results" if any(s.depth_m is not None for _, q in every for s in q) or not any(s.own == own for x in recent for s in x) else "video"
        zones = [{"zone": z} | _count(s for s in strokes if s.zone == z) for z in ZONES]
        return {"hand": own[0], "kind": own[1], "why": why,
                "zones": [z | {"rate": z["k"] / z["n"] if why is None and z["n"] >= config.ADVICE_MIN_STROKES else None} for z in zones]}


def _parts(whole: list, alike: list) -> dict:
    """What running costs when the swing stays the same, and what the other swing costs on top: two looks, so each at half the level."""
    def mean(parts, skip=None) -> float:
        kept = [p for i, p in enumerate(parts) if i != skip]
        weight = sum(w for _, w, _ in kept)
        return sum(d * w for d, w, _ in kept) / weight if weight else 0.0

    n = len(whole)
    left = np.array([mean(whole, i) - mean(alike, i) for i in range(n)])
    d, se = mean(whole) - mean(alike), float(np.sqrt((n - 1) / n * ((left - left.mean()) ** 2).sum()))
    reach = float(student.isf(0.0125, n - 1)) * se
    style = Pooled(d, se, d - reach, d + reach, min(1.0, 4 * float(student.sf(abs(d) / se, n - 1))) if se > losses.NOISE else 1.0, n)
    same = pool(alike, 0.025)
    same.p = min(1.0, 2 * same.p)
    return {"style": {"grade": grade(style), "sessions": n} | _range(style), "same": {"grade": grade(same)} | _numbers(same)}


def _bins(long: list[Session]) -> int:
    return min(config.TIRED_MAX_BINS, int(np.ceil(max(s.strokes[-1].t for s in long) / config.TIRED_BIN_S)))


def _start(bins: list[dict], name: str) -> int | None:
    """From which minute on it is worse for good."""
    start = None
    for b in reversed(bins[1:]):
        if (c := b["change"][name]) is None:
            continue
        if c["d"] * SIGNS[name] <= 0:
            break
        if c["p"] < config.ASK_HINT:
            start = b["from"]
    return start


def _worse(r: Pooled, name: str) -> bool:
    return r.d is not None and r.d * SIGNS[name] > 0


def _count(strokes) -> dict:
    misses = [s.miss for s in strokes]
    return {"n": len(misses), "k": sum(m == 1 for m in misses)}


def _range(r: Pooled) -> dict:
    """A share cannot change by more than 1: a range that reaches beyond says nothing, so there is none."""
    told = r.lo is not None and r.lo >= -1 and r.hi <= 1
    return {"d": r.d, "lo": r.lo if told else None, "hi": r.hi if told else None, "p": r.p}


def _numbers(r: Pooled) -> dict:
    return _range(r) | {"n": r.n, "sessions": r.sessions, "same": r.same}
