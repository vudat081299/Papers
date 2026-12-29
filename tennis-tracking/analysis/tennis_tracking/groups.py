"""Strokes that go the same way (SPEC section 7, "Nhóm cú"): the same steps as pages/js/tennis-dashboard-groups.js.

Two groups are only told apart where the strokes thin out between them. The sessions are read by date and an old group
keeps its letter, so a new session does not rename what the player already knows."""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np

from . import config, wrist


@dataclass
class Group:
    letter: str
    center: np.ndarray
    own: np.ndarray = field(default_factory=lambda: np.empty(0, int))  # which strokes
    usual: float = 0.0  # the median distance of a stroke of the group from its center


def shape(path: wrist.Path) -> np.ndarray:
    """The steps of 0.04 s on the way in and just after. Steps, not places: the error of a place adds up with time."""
    hop = round(config.GROUP_HOP_S / config.WEB_WRIST_STEP_S)
    at = np.arange(wrist.CENTER + round(config.GROUP_FROM_S / config.WEB_WRIST_STEP_S), wrist.CENTER + round(config.GROUP_TO_S / config.WEB_WRIST_STEP_S), hop)
    return ((path.points[at + hop] - path.points[at]) * np.where(at < wrist.CENTER, 1, config.GROUP_AFTER)[:, None]).ravel()


def _axes(x: np.ndarray, count: int = 3) -> list[np.ndarray]:
    """The directions the strokes differ most along, by power iteration from the largest column: the same every time."""
    d = x - x.mean(axis=0)
    c, out = d.T @ d, []
    for _ in range(count):
        v, size = c[int(np.argmax(np.diag(c)))], 0.0
        for _ in range(200):
            w = c @ v
            size = float(np.linalg.norm(w))
            if not size > 1e-12:
                return out
            w /= size
            moved, v = float(((w - v) ** 2).sum()), w
            if moved < 1e-14:
                break
        out.append(v)
        c = c - size * np.outer(v, v)
    return out


def valley(values: np.ndarray, least: int) -> tuple[float, float]:
    """(how thin it is at the thinnest place with `least` strokes on each side, against the lower of the two peaks beside it; where)."""
    s, cells = np.sort(values), 256
    n = len(s)
    wide = (s[int(0.75 * n)] - s[int(0.25 * n)]) / 1.349
    h = 0.9 * min(float(s.std()), wide or math.inf) * n**-0.2
    if not h > 1e-12:
        return 1.0, 0.0
    low = s[0] - 3 * h
    step = (s[-1] + 3 * h - low) / (cells - 1)
    grid, reach = np.arange(cells), math.ceil(5 * h / step)
    middle = np.floor((s - low) / step + 0.5)
    u = (s[:, None] - low - grid * step) / h
    f = (np.exp(-0.5 * u * u) * (np.abs(grid - middle[:, None]) <= reach)).sum(axis=0)
    peak = np.minimum(np.maximum.accumulate(f), np.maximum.accumulate(f[::-1])[::-1])
    left = np.searchsorted(s, low + grid * step)
    open_ = (left >= least) & (n - left >= least)
    open_[[0, -1]] = False
    ratio = np.where(open_, f / peak, 1.0)
    at = int(np.argmin(ratio))
    return (float(ratio[at]), float(low + at * step)) if ratio[at] < 1 else (1.0, 0.0)


def _cut(x: np.ndarray, least: int) -> np.ndarray | None:
    """True on one side of the thinnest place; None when nowhere is thin enough."""
    if len(x) < 2 * least:
        return None
    best, side = config.GROUP_SPLIT, None
    for axis in _axes(x):
        ratio, at = valley(x @ axis, least)
        if ratio < best:
            best, side = ratio, x @ axis > at
    if side is None:
        return None
    for _ in range(10):
        p = x @ (x[side].mean(axis=0) - x[~side].mean(axis=0))
        ratio, at = valley(p, least)
        if ratio >= config.GROUP_SPLIT or np.array_equal(p > at, side):
            break
        side = p > at
    return side


def _apart(a: np.ndarray, b: np.ndarray) -> float:
    return valley(np.concatenate([a, b]) @ (a.mean(axis=0) - b.mean(axis=0)), min(config.GROUP_LEAST, len(a), len(b)))[0]


def _nearest(x: np.ndarray, groups: list[Group]) -> tuple[np.ndarray, np.ndarray]:
    far = np.stack([((x - g.center) ** 2).sum(axis=1) for g in groups], axis=1)
    return far.argmin(axis=1), np.sqrt(far.min(axis=1))


def _share(x: np.ndarray, groups: list[Group]) -> list[Group]:
    k, _ = _nearest(x, groups)
    for i, g in enumerate(groups):
        g.own = np.flatnonzero(k == i)
        if len(g.own):
            g.center = x[g.own].mean(axis=0)
    return [g for g in groups if len(g.own)]


def _least(n: int) -> int:
    return max(config.GROUP_SMALL, math.ceil(config.GROUP_SHARE * n))


def _look(x: np.ndarray, groups: list[Group], letters) -> list[Group]:
    groups = _share(x, groups or [Group(next(letters), x.mean(axis=0))])
    for i in range(len(groups) - 1, 0, -1):
        for j in range(i):
            thin = len(groups[i].own) < config.GROUP_LEAST
            if thin or _apart(x[groups[i].own], x[groups[j].own]) > config.GROUP_KEEP:
                to = groups[int(_nearest(groups[i].center[None], groups[:i])[0][0]) if thin else j]
                to.own = np.concatenate([to.own, groups[i].own])
                to.center = x[to.own].mean(axis=0)
                del groups[i]
                break
    again = True
    while again and len(groups) < config.GROUP_MOST:
        again = False
        for g in groups:
            side = _cut(x[g.own], _least(len(x)))
            if side is not None:
                big = side if 2 * side.sum() >= len(side) else ~side
                new = Group(next(letters), x[g.own[~big]].mean(axis=0), g.own[~big])
                g.own = g.own[big]
                g.center = x[g.own].mean(axis=0)
                groups.append(new)
                again = True
                break
    for _ in range(3):
        groups = _share(x, groups)
    return groups


def learn(x: np.ndarray, ends: list[int]) -> tuple[str, list[Group]]:
    """`x`: a shape a row, by date; `ends`: how many strokes there are up to the end of each session."""
    letters = (chr(65 + i % 26) for i in range(10**6))
    groups, seen = [], 0
    for end in ends:
        if end >= config.GROUP_MIN and end >= seen * config.GROUP_AGAIN:
            groups, seen = _look(x[:end], groups, letters), end
    if not groups:
        groups = [Group(next(letters), x.mean(axis=0))]
    k, away = _nearest(x, groups)
    for i, g in enumerate(groups):
        g.own = np.flatnonzero(k == i)
        g.usual = float(np.median(away[g.own])) if len(g.own) else 0.0
    groups = [g for g in groups if len(g.own)]
    if len(groups) > 1:
        clear = all(_apart(x[a.own], x[b.own]) < config.GROUP_SPLIT for i, a in enumerate(groups) for b in groups[:i])
        return "split" if clear else "unsure", groups
    if len(x) < config.GROUP_ENOUGH:
        return "few", groups
    thin = min((valley(x @ axis, _least(len(x)))[0] for axis in _axes(x)), default=1.0)
    return "unsure" if thin < config.GROUP_HINT else "one", groups


def letters(x: np.ndarray, groups: list[Group]) -> list[str | None]:
    """The group of every stroke; None for a stroke like no group."""
    k, away = _nearest(x, groups)
    return [groups[i].letter if d <= config.GROUP_ODD * groups[i].usual else None for i, d in zip(k, away)]
