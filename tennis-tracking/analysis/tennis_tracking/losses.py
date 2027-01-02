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
HANDS = ("right", "left")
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
    hand: str = "right"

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


@dataclass
class Look:
    """How far an answer has been worked out. It moves only at milestones, so that one more session does not change it."""

    sessions: int  # that it covers: up to the last milestone, or every one before the first
    at: int  # how many strokes those have; 0 before the first milestone
    have: int  # how many there are by now
    next: int


def look(counts: list[int], least: int) -> Look:
    """`counts`: the strokes of each session that count, the oldest first. `least`: sessions before the first milestone."""
    out = Look(len(counts), 0, 0, config.ADVICE_LOOK)
    seen = 0
    for number, count in enumerate(counts, 1):
        out.have += count
        seen += count > 0
        if out.have >= out.next and seen >= least:
            out.sessions, out.at = number, out.have
            while out.next <= out.have:
                out.next += min(out.next, config.ADVICE_ENOUGH)
    return out


def grounds(session: list[Stroke]) -> list[Stroke]:
    return [s for s in known(session) if s.kind in GROUND]


def recent(sessions: list[list[Stroke]]) -> tuple[list[list[Stroke]], Look]:
    """The strokes that the advice looks at, session by session. The places of the misses use the same ones."""
    played = [q for s in sessions if (q := grounds(s))]
    seen = look([len(q) for q in played], config.ASK_HINT_SESSIONS)
    return played[:seen.sessions][-config.ADVICE_SESSIONS:], seen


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
    n: int = 0  # strokes that had something to be compared with


def slope(x, y, by, groups=None) -> tuple[float, float, int]:
    """How much y changes when x goes up by one, inside each group and without what goes with the columns of `by`; how much this
    session knows about it; and the strokes of the groups where x changes at all. What is missing in `by` counts as the mean."""
    columns = np.array([*by, x, y], float)
    group = np.zeros(columns.shape[1], int) if groups is None else np.unique(np.array(groups, str), return_inverse=True)[1]
    for c in columns:
        here = ~np.isnan(c)
        c -= (np.bincount(group, np.where(here, c, 0.0)) / np.maximum(np.bincount(group, here), 1))[group]
        c[~here] = 0.0
    moving = np.bincount(group, np.abs(columns[-2]) > 1e-9) > 0
    for i, c in enumerate(columns[:-2], 1):
        if (q := c @ c) > 1e-9:
            columns[i:] -= np.outer(columns[i:] @ c / q, c)
    x, y = columns[-2:]
    xx = float(x @ x)
    return (float(x @ y) / xx, xx, int(moving[group].sum())) if xx > 1e-9 else (0.0, 0.0, 0)


NOISE = 1e-9  # sessions that all say the same differ by rounding only, which is no measure of anything


def pool(parts: list[tuple[float, float, int]], level: float = 0.05) -> Pooled:
    """Each session is one sample: how much they disagree says how sure the mean is."""
    d, w, n = np.array([p for p in parts if p[1] > 0], float).reshape(-1, 3).T
    if not len(d):
        return Pooled()
    mean = float(w @ d / w.sum())
    out = Pooled(d=mean, sessions=len(d), same=int((d * mean > 0).sum()), n=int(n.sum()))
    if len(d) > 1:
        out.se = float(np.sqrt((w**2 * (d - mean) ** 2).sum() * len(d) / (len(d) - 1)) / w.sum())
        freedom = float(w.sum() ** 2 / (w**2).sum() - 1)
        reach = float(student.isf(level / 2, freedom)) * out.se
        out.lo, out.hi = mean - reach, mean + reach
        out.p = float(2 * student.sf(abs(mean) / out.se, freedom)) if out.se > NOISE else 1.0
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
    """The whole of a kind, a kind from one place, or a kind played one way. The two hands never share a cell."""

    scope: str
    hand: str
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
            return {"do": "record" if self.grade == "few" else "keep", "need": self.need, "try": None, "hand": None, "kind": None, "zone": None, "way": None}
        c = self.top
        tries = {"zone": TRY.get(c.zone), "way": "other_way", "kind": "margin"}[c.scope]
        return {"do": "cell", "need": 0, "try": tries, "hand": c.hand, "kind": c.kind, "zone": c.zone, "way": c.way}


def _cells(strokes: list[Stroke], zones: bool) -> list[Cell]:
    cells = []
    for hand in HANDS:
        mine = [s for s in strokes if s.hand == hand]
        for kind in GROUND:
            whole = [s for s in mine if s.kind == kind]
            parts = [("kind", None, None, whole)]
            if zones:
                parts += [("zone", z, None, [s for s in whole if s.zone == z]) for z in ZONES]
            parts += [("way", None, way, [s for s in whole if s.way == way]) for way in sorted({s.way for s in whole if s.way not in (None, "odd")})]
            for scope, place, way, own in parts:
                # The whole of a kind is compared with the other kinds of the same hand.
                most = config.ADVICE_PART * (len(mine) if scope == "kind" else len(whole))
                if config.ADVICE_MIN_STROKES <= len(own) <= most:
                    cells.append(Cell(scope, hand, kind, place, way, len(own), sum(s.miss for s in own), {id(s) for s in own}))
    return cells


def lost(sessions: list[list[Stroke]]) -> Lost:
    """`sessions`: oldest first, the strokes of each by time."""
    played, seen = recent(sessions)
    found = _compared(played)
    if found.grade != "few" and (not seen.at or found.grade == "none" and seen.have < config.ADVICE_ENOUGH):
        found.grade, found.why = "few", "strokes"
    found.need = max(0, config.ADVICE_ENOUGH - seen.have) if found.grade == "few" else 0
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
        c.r = pool([slope([id(s) in c.mine for s in q], [s.miss for s in q], [[s.t for s in q]]) for q in played if q], 0.05 / len(cells))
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
        return c.scope != "kind" or all(c.score > config.ADVICE_WHOLE * q.score for q in passed if q.scope != "kind" and (q.hand, q.kind) == (c.hand, c.kind))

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
        return top is not None and (s.hand, s.kind) == (top.hand, top.kind) and top.zone in (None, s.zone) and top.way in (None, s.way)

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
