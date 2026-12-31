"""Where a player loses the most balls, what to practise next, which strokes to watch again (SPEC section 4, "Lời khuyên").

The same steps as pages/js/tennis-dashboard-advice.js; the app has to say the same from the same strokes."""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass, field

import numpy as np
from scipy.stats import t as student

from . import config
from .numbers import rounded
from .shots import due

GROUND = ("forehand", "backhand", "forehand_volley", "backhand_volley")
ZONES = ("inside", "near", "mid", "far")
CLEAR = ("in", "net", "out")
TRY = {"inside": "early", "near": "back", "mid": "closer", "far": "closer"}


@dataclass
class Stroke:
    id: str
    t: float  # seconds into the session
    kind: str
    outcome: str | None = None
    depth_m: float | None = None
    run_mps: float | None = None
    way: str | None = None  # the id of its group when its kind is told apart, "odd", or nothing
    marked: bool = False
    can_watch: bool = True
    filmed: bool | None = None  # as in `ShotRow`

    @property
    def due(self) -> bool:
        return due(self.outcome, self.filmed)

    @property
    def miss(self) -> int | None:
        return None if self.outcome not in CLEAR else int(self.outcome != "in")

    @property
    def zone(self) -> str | None:
        return zone(self.depth_m)

    @property
    def speed(self) -> float | None:
        """Rounded first, for the same reason: 1.997 m/s is running for both."""
        return None if self.run_mps is None else rounded(self.run_mps, 2)


def zone(depth_m: float | None) -> str | None:
    """Rounded first, as in the export: 0.996 m is one metre for the page and for the app."""
    if depth_m is None:
        return None
    depth = rounded(depth_m, 2)
    return "inside" if depth < 0 else "near" if depth < 1 else "mid" if depth < 2 else "far"


def known(session: list[Stroke]) -> list[Stroke]:
    """Strokes with a clear result, of the kinds that were scored nearly all the way: whoever scores only a few strokes
    picks the misses."""
    every, scored = Counter(s.kind for s in session if s.due), Counter(s.kind for s in session if s.outcome is not None)
    return [s for s in session if s.miss is not None and scored[s.kind] >= config.ADVICE_SCORED * every[s.kind]]


def looked(sessions: list[list[Stroke]]) -> tuple[list[list[Stroke]], int, int]:
    """(the strokes of each session up to the last milestone, how many those are, how many there are by now). Before the
    first milestone: every session, and 0."""
    played = [q for s in sessions if (q := [k for k in known(s) if k.kind in GROUND])]
    at = have = end = 0
    due = config.ADVICE_LOOK
    for number, session in enumerate(played, 1):
        have += len(session)
        if have >= due and number >= config.ASK_HINT_SESSIONS:
            at, end = have, number
            while due <= have:
                due += min(due, config.ADVICE_ENOUGH)
    return played[:end] or played, at, have


# One number a session, then what the sessions say together --------------------------------

@dataclass
class Pooled:
    d: float | None = None
    se: float | None = None
    lo: float | None = None
    hi: float | None = None
    p: float = 1.0
    sessions: int = 0
    same: int = 0  # sessions that point the same way


def slope(x: np.ndarray, y: np.ndarray, by: np.ndarray) -> tuple[float, float]:
    """How much y changes when x goes up by one, without what goes with `by`; and how much this session knows about it."""
    x, y, by = (v - v.mean() for v in (x, y, by))
    if (q := by @ by) > 1e-9:
        x, y = (v - (by @ v) / q * by for v in (x, y))
    xx = float(x @ x)
    return (float(x @ y) / xx, xx) if xx > 1e-9 else (0.0, 0.0)


def pool(parts: list[tuple[float, float]], level: float = 0.05) -> Pooled:
    """Each session is one sample: how much they disagree says how sure the mean is."""
    d, w = np.array([p for p in parts if p[1] > 0], float).reshape(-1, 2).T
    if not len(d):
        return Pooled()
    mean = float(w @ d / w.sum())
    out = Pooled(d=mean, sessions=len(d), same=int((d * mean > 0).sum()))
    if len(d) > 1:
        out.se = float(np.sqrt((w**2 * (d - mean) ** 2).sum() * len(d) / (len(d) - 1)) / w.sum())
        freedom = float(w.sum() ** 2 / (w**2).sum() - 1)
        reach = float(student.isf(level / 2, freedom)) * out.se
        out.lo, out.hi = mean - reach, mean + reach
        out.p = float(2 * student.sf(abs(mean) / out.se, freedom)) if out.se > 0 else 1.0
    return out


def grade(r: Pooled) -> str:
    if r.sessions < config.ASK_HINT_SESSIONS:
        return "few"
    if r.p < config.ASK_CLEAR and r.sessions >= config.ASK_CLEAR_SESSIONS:
        return "clear"
    return "hint" if r.p < config.ASK_HINT else "none"


# Where the balls go -----------------------------------------------------------------------

@dataclass
class Cell:
    """The whole of a kind, a kind from one place, or a kind played one way."""

    scope: str
    kind: str
    zone: str | None
    way: str | None
    n: int
    k: int
    mine: set = field(repr=False, default_factory=set)
    r: Pooled = field(repr=False, default_factory=Pooled)
    d: float = 0.0  # pulled towards 0
    score: float = 0.0  # balls lost on top of what the other strokes lose


@dataclass
class Lost:
    grade: str
    why: str | None
    n: int
    k: int
    r: Pooled = field(default_factory=Pooled)
    top: Cell | None = None
    need: int = 0  # about how many more strokes with a clear result, when it is too early to know
    cells: list[Cell] = field(default_factory=list)

    @property
    def found(self) -> bool:
        return self.grade in ("clear", "hint")

    def next(self) -> dict:
        """One thing to try. Whether it helps, only a trial can tell."""
        if not self.found:
            return {"do": "record" if self.grade == "few" else "keep", "need": self.need, "try": None, "kind": None, "zone": None, "way": None}
        c = self.top
        tries = {"zone": TRY.get(c.zone), "way": "other_way", "kind": "margin"}[c.scope]
        return {"do": "cell", "need": 0, "try": tries, "kind": c.kind, "zone": c.zone, "way": c.way}


def _cells(strokes: list[Stroke], zones: bool) -> list[Cell]:
    cells = []

    def add(scope, kind, zone, way, own, count) -> None:
        most = config.ADVICE_PART * min(len(strokes), len(strokes) if scope == "kind" else count)
        if config.ADVICE_MIN_STROKES <= len(own) <= most:
            cells.append(Cell(scope, kind, zone, way, len(own), sum(s.miss for s in own), {id(s) for s in own}))

    for kind in GROUND:
        own = [s for s in strokes if s.kind == kind]
        add("kind", kind, None, None, own, len(own))
        if zones:
            for z in ZONES:
                add("zone", kind, z, None, [s for s in own if s.zone == z], len(own))
        for way in sorted({s.way for s in own if s.way not in (None, "odd")}):
            add("way", kind, None, way, [s for s in own if s.way == way], len(own))
    return cells


def lost(sessions: list[list[Stroke]]) -> Lost:
    """`sessions`: oldest first, the strokes of each by time."""
    played, at, have = looked(sessions)
    found = _compared(played[-config.ADVICE_SESSIONS:])
    if found.grade != "few" and (not at or found.grade == "none" and have < config.ADVICE_ENOUGH):
        found.grade, found.why = "few", "strokes"
    found.need = max(0, config.ADVICE_ENOUGH - have) if found.grade == "few" else 0
    return found


def _compared(played: list[list[Stroke]]) -> Lost:
    strokes = [s for q in played for s in q]
    zones = sum(s.zone is not None for s in strokes) >= len(strokes) / 2
    if zones:
        played = [[s for s in q if s.zone is not None] for q in played]
        strokes = [s for q in played for s in q]
    n, k = len(strokes), sum(s.miss for s in strokes)
    if n < 2 * config.ADVICE_MIN_STROKES or not k:
        return Lost("few", "results", n, k)
    cells = _cells(strokes, zones)
    if len(cells) < 2:
        return Lost("few", "cells", n, k, cells=cells)
    real = 0.0
    for c in cells:
        c.r = pool([slope(np.array([id(s) in c.mine for s in q], float), np.array([s.miss for s in q], float), np.array([s.t for s in q], float))
                    for q in played if q], 0.05 / len(cells))
        c.r.p = min(1.0, c.r.p * len(cells)) if c.r.d is not None and c.r.d > 0 else 1.0
        if c.r.se is not None:
            real += (c.r.d**2 - c.r.se**2) / len(cells)
    # The cell that is named is the one that stands out, so its number is pulled towards 0 by how much cells really differ.
    real = max(real, 1e-6)
    for c in cells:
        c.d = 0.0 if c.r.se is None else c.r.d * real / (real + c.r.se**2)
        c.score = c.n * c.d
    passed = [c for c in cells if c.r.p < config.ASK_HINT] or cells

    def fair(c: Cell) -> bool:
        return c.scope != "kind" or all(c.score > config.ADVICE_WHOLE * q.score for q in passed if q.scope != "kind" and q.kind == c.kind)

    top = max(filter(fair, passed), key=lambda c: c.score)
    if top.r.lo is not None:
        top.d = top.r.d = max(top.r.lo, top.d)
    return Lost(grade(top.r), "sessions" if top.r.sessions < config.ASK_HINT_SESSIONS else None, n, k, top.r, top, cells=cells)


# Which strokes to watch, what the session was --------------------------------------------

def review(session: list[Stroke], where: Lost) -> list[tuple[str, str]]:
    """(id, reason) of up to three strokes: each reason gives one, in this order, then round again."""
    seen = [s for s in session if s.can_watch][::-1]
    unscored = all(s.miss is None for s in session)
    bad = [s for s in seen if s.miss == 1]
    top = where.top if where.found else None

    def there(s: Stroke) -> bool:
        return top is not None and s.kind == top.kind and top.zone in (None, s.zone) and top.way in (None, s.way)

    queues = {
        "marked": sorted((s for s in seen if s.marked), key=lambda s: s.miss != 1),
        "lost": list(filter(there, bad)),
        "pair": [],
        "odd": [s for s in (seen if unscored else bad) if s.way == "odd" and s.kind in ("forehand", "backhand")],
        "running": sorted((s for s in bad if s.speed is not None and s.speed >= config.RUNNING_FROM), key=lambda s: (-s.speed, -s.t)),
        "miss": bad,
    }
    out, used, more = [], set(), True
    while more and len(out) < config.ADVICE_REVIEW:
        more = False
        for reason in queues:
            s = next((s for s in queues[reason] if s.id not in used), None)
            if s is None or len(out) >= config.ADVICE_REVIEW or (reason == "miss" and more):
                continue
            used.add(s.id)
            out.append((s.id, reason))
            more = True
            if reason == "lost":  # one that went in from the same place, the nearest in time: two strokes side by side show what differs
                paired = any(r == "pair" for _, r in out)
                queues["pair"] = [] if paired else sorted((k for k in seen if k.miss == 0 and there(k)), key=lambda k: (abs(k.t - s.t), k.t))[:1]
    return out


def rates(session: list[Stroke]) -> list[dict]:
    """How many went in, a kind at a time and never together; the kind with the most results leads."""
    by = defaultdict(list)
    for s in session:
        by[s.kind].append(s)
    out = []
    for kind in config.STROKE_KINDS:
        own = by[kind]
        clear = [s for s in own if s.miss is not None]
        if clear:
            enough = len(clear) >= config.ADVICE_MIN_STROKES and sum(s.outcome is not None for s in own) >= config.ADVICE_SCORED * sum(s.due for s in own)
            landed = sum(not s.miss for s in clear)
            out.append({"kind": kind, "n": len(own), "known": len(clear), "in": landed, "rate": landed / len(clear) if enough else None})
    return sorted(out, key=lambda r: -r["known"])
