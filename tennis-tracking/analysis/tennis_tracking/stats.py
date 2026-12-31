"""BQ1-BQ8. Every result carries its counts, and has no estimate when there is too little data."""

from __future__ import annotations

from collections import Counter, defaultdict

import numpy as np
from scipy.optimize import brentq
from scipy.stats import t as student

from . import config
from .rng import SplitMix64
from .shots import ShotRow
from .track import movement

CLEAR = ("in", "net", "out")


# BQ1 -------------------------------------------------------------------------------------

def counts(rows: list[ShotRow]) -> dict[str, int]:
    found = Counter(r.kind for r in rows)
    return {k: found[k] for k in (*config.STROKE_KINDS, "unknown") if found[k]}


# BQ2 -------------------------------------------------------------------------------------

def position_grid(points: list[tuple[float, float]]) -> dict[tuple[int, int], int]:
    """Strokes per 1 m cell, keyed by the cell's lower corner."""
    return dict(Counter((int(np.floor(x)), int(np.floor(y))) for x, y in points))


def depth_summary(rows: list[ShotRow], kind: str) -> dict:
    """The median is empty below 30 strokes with a position."""
    all_rows = [r for r in rows if r.kind == kind]
    depths = [r.depth_m for r in all_rows if r.depth_m is not None]
    return {"n": len(depths), "without_position": len(all_rows) - len(depths),
            "median_m": float(np.median(depths)) if len(depths) >= config.POSITION_MIN_STROKES else None}


# BQ3 -------------------------------------------------------------------------------------

def swing(rows: list[ShotRow], kind: str) -> dict:
    values = [r.swing_dps for r in rows if r.kind == kind and r.swing_dps is not None]
    out = {"n": len(values), "verdict": "not_enough", "median": None, "q25": None, "q75": None}
    if len(values) >= config.SWING_MIN_STROKES:
        q25, median, q75 = (float(q) for q in np.percentile(values, [25, 50, 75]))
        out |= {"verdict": "ok", "median": median, "q25": q25, "q75": q75}
    return out


# BQ4, BQ5, BQ8 ---------------------------------------------------------------------------

def _zscore(v: np.ndarray) -> np.ndarray:
    sd = v.std()
    return (v - v.mean()) / sd if sd > 0 else np.zeros_like(v)


def _log_likelihood(z: np.ndarray, y: np.ndarray, penalised: np.ndarray) -> float:
    return float(y @ z - np.logaddexp(0, z).sum() - config.MISS_RIDGE / 2 * (penalised**2).sum())


def logistic(x: np.ndarray, y: np.ndarray, fixed: tuple[int, float] | None = None, start: np.ndarray | None = None) -> tuple[np.ndarray, float] | None:
    """Newton with step halving on the likelihood with a tiny ridge on all but the intercept
    (column 0). `fixed` holds one coefficient at a value. Returns beta and the log-likelihood."""
    beta = np.zeros(x.shape[1]) if start is None else start.copy()
    free = np.ones(len(beta), bool)
    if fixed is not None:
        beta[fixed[0]] = fixed[1]
        free[fixed[0]] = False
    ridge = np.where(np.arange(len(beta)) > 0, config.MISS_RIDGE, 0.0)
    xf = x[:, free]
    now = _log_likelihood(x @ beta, y, beta[1:])
    try:
        for _ in range(config.MISS_MAX_ITER):
            p = 1 / (1 + np.exp(-np.clip(x @ beta, -500, 500)))
            hessian = xf.T @ (xf * (p * (1 - p))[:, None]) + np.diag(ridge[free])
            step = np.zeros(len(beta))
            step[free] = np.linalg.solve(hessian, (x.T @ (y - p) - ridge * beta)[free])
            # Near the top the likelihood moves less than its rounding error; allow for that.
            for _ in range(40):
                after = _log_likelihood(x @ (beta + step), y, (beta + step)[1:])
                if after >= now - 1e-12 * (1 + abs(now)):
                    break
                step /= 2
            else:
                break
            beta, now = beta + step, after
            if np.abs(step).max() < config.MISS_TOLERANCE:
                break
    except np.linalg.LinAlgError:
        return None
    return (beta, now) if np.isfinite(beta).all() and np.isfinite(now) else None


def likelihood_cutoff(x: np.ndarray, y: np.ndarray, beta: np.ndarray, i: int, session: np.ndarray) -> float:
    """How far twice the log-likelihood may drop inside the interval of coefficient i. A habit that differs from day to day
    makes every stroke of a session wrong in the same way, so the sessions, not the strokes, say how sure the answer is:
    Student's t over sessions, times how much more they differ than chance alone explains."""
    p = 1 / (1 + np.exp(-np.clip(x @ beta, -500, 500)))
    weight = p * (1 - p)
    ridge = np.diag(np.where(np.arange(len(beta)) > 0, config.MISS_RIDGE, 0.0))
    row = np.linalg.solve(x.T @ (x * weight[:, None]) + ridge, np.eye(len(beta))[i])
    own = x @ row / row[i]  # the part of column i that no other column explains
    _, at = np.unique(session, return_inverse=True)
    pull, information = np.bincount(at, own * (y - p)), np.bincount(at, weight * own**2)
    known = information > 0
    freedom = known.sum() - 1
    if freedom < 1:
        return np.inf
    excess = (pull[known] ** 2 / information[known]).sum() / freedom
    return float(max(1.0, excess) * student.isf(config.MISS_LOOK_ALPHA / 2, freedom) ** 2)


def profile_interval(x: np.ndarray, y: np.ndarray, beta: np.ndarray, top: float, i: int, session: np.ndarray) -> dict:
    """Profile-likelihood interval at the level of one look; an end is None when it is not inside [-10, 10]."""
    cutoff = likelihood_cutoff(x, y, beta, i, session)

    def excess(value: float) -> float:
        fitted = logistic(x, y, (i, value), beta)
        return np.inf if fitted is None else 2 * (top - fitted[1]) - cutoff

    limit, best = config.MISS_BETA_LIMIT, float(beta[i])
    inside = min(max(best, -limit), limit)

    def end(outer: float) -> float | None:
        if excess(outer) <= 0 or excess(inside) >= 0:
            return None
        lo, hi = sorted((outer, inside))
        return float(brentq(lambda v: min(excess(v), 1e6), lo, hi, xtol=1e-11, rtol=1e-14))

    return {"coefficient": best, "ci_low": end(-limit), "ci_high": end(limit)}


def _usable(r: ShotRow) -> bool:
    return (r.kind == "forehand" and r.depth_m is not None and r.swing_dps is not None and r.run_mps is not None
            and movement(r.run_mps) != "between")


def _finished(rows: list[ShotRow]) -> list[str]:
    """Sessions in which most usable forehands have a result, in the order the results were entered. A session half
    recorded would change the answer with every tap, and it holds the strokes that are easiest to remember."""
    usable, times = defaultdict(list), defaultdict(list)
    for r in filter(_usable, rows):
        if r.due:
            usable[r.session_id].append(r.outcome is not None)
        if r.outcome is not None:
            times[r.session_id].append(r.recorded_at or 0.0)
    done = [s for s, known in usable.items() if any(known) and sum(known) >= config.MISS_MIN_RECORDED * len(known)]
    return sorted(done, key=lambda s: sorted(times[s])[(len(times[s]) - 1) // 2])


def _miss_rows(rows: list[ShotRow]) -> list[ShotRow]:
    """Usable forehands with a clear result, without sessions that have only one of the two groups: there
    "because of running" cannot be told from "because of that day"."""
    used = [r for r in rows if _usable(r) and r.outcome in CLEAR]
    groups = defaultdict(set)
    for r in used:
        groups[r.session_id].add(movement(r.run_mps))
    return [r for r in used if len(groups[r.session_id]) == 2]


def _last_look(used: list[ShotRow], order: list[str]) -> tuple[list[ShotRow] | None, int]:
    """Rows of the sessions up to the last milestone reached (240, 480, 960... strokes), and the next one.
    Looking again after every session would find something by chance for one player in five."""
    taken, look, goal, running = [], None, config.MISS_MIN_TOTAL, 0
    here = {r.session_id for r in used}
    for count, session in enumerate((s for s in order if s in here), 1):
        part = [r for r in used if r.session_id == session]
        taken += part
        running += sum(movement(r.run_mps) == "running" for r in part)
        if len(taken) >= goal and min(running, len(taken) - running) >= config.MISS_MIN_GROUP and count >= config.MISS_MIN_SESSIONS:
            look = list(taken)
            while goal <= len(taken):
                goal *= 2
    return look, goal


def _design(used: list[ShotRow]) -> tuple[np.ndarray, np.ndarray]:
    sessions = sorted({r.session_id for r in used})
    columns = [
        np.ones(len(used)),
        np.array([movement(r.run_mps) == "running" for r in used], float),
        np.array([r.depth_m for r in used], float),
        _zscore(np.array([r.swing_dps for r in used], float)),
        _zscore(np.array([r.minute for r in used], float)),
        *(np.array([r.session_id == s for r in used], float) for s in sessions[1:]),
    ]
    return np.stack(columns, axis=1), np.array([r.outcome != "in" for r in used], float)


def interval_verdict(interval: dict) -> str:
    if interval["ci_low"] is not None and interval["ci_low"] > 0:
        return "more_misses"
    if interval["ci_high"] is not None and interval["ci_high"] < 0:
        return "fewer_misses"
    return "no_difference_seen"


def miss_analysis(rows: list[ShotRow]) -> dict:
    """BQ4 (and the parts of BQ5 and BQ8 that come from the same fit)."""
    recorded = [r for r in rows if r.kind == "forehand" and r.outcome is not None]
    unsure = sum(r.outcome == "unsure" for r in recorded)
    known, order = _miss_rows(rows), _finished(rows)
    used = [r for r in known if r.session_id in order]
    available = len(used)
    look, goal = _last_look(used, order)
    used = look or used
    running = sum(movement(r.run_mps) == "running" for r in used)
    misses = sum(r.outcome != "in" for r in used)
    n = len(used)
    report = {
        "verdict": "not_enough", "n": n, "n_running": running, "n_standing": n - running, "n_miss": misses,
        "n_unsure": unsure, "n_recorded": len(recorded), "sessions": len({r.session_id for r in used}),
        "coefficient": None, "ci_low": None, "ci_high": None, "running_rate": None, "standing_rate": None,
        "saved": None, "depth": None, "minute": None, "available": available, "next_look": goal if goal > available else None,
        "unfinished": len(known) - available,
        "without_position": sum(r.outcome in CLEAR and (r.run_mps is None or r.depth_m is None) for r in recorded),
    }
    if recorded and unsure > config.MISS_MAX_UNSURE * len(recorded):
        return report | {"verdict": "too_many_unsure"}
    if look is None or misses in (0, n):
        return report
    x, y = _design(used)
    fitted = logistic(x, y)
    if fitted is None:
        return report
    session = np.array([r.session_id for r in used])
    main, depth, minute = (profile_interval(x, y, *fitted, i, session) for i in (1, 2, 4))
    report |= main | {"verdict": interval_verdict(main), "depth": depth, "minute": minute}
    if report["verdict"] == "no_difference_seen":
        return report
    p = {}
    for value in (1.0, 0.0):
        x_as = x.copy()
        x_as[:, 1] = value
        p[value] = 1 / (1 + np.exp(-(x_as @ fitted[0])))
    report |= {"running_rate": float(p[1.0].mean()), "standing_rate": float(p[0.0].mean())}
    if report["verdict"] == "more_misses":
        report["saved"] = float((p[1.0] - p[0.0])[x[:, 1] == 1].sum())
    return report


def fatigue(rows: list[ShotRow]) -> dict:
    """BQ5: the time coefficient of the BQ4 fit. Pass rows of one drill only."""
    report = miss_analysis(rows)
    out = {"verdict": "not_enough", "n": report["n"], "sessions": report["sessions"], "coefficient": None, "ci_low": None, "ci_high": None,
           "available": report["available"], "next_look": report["next_look"], "unfinished": report["unfinished"]}
    if report["sessions"] < config.MISS_MIN_SESSIONS:
        return out
    if report["minute"] is None:
        return out | {"verdict": report["verdict"]}
    return out | report["minute"] | {"verdict": interval_verdict(report["minute"])}


def fatigue_drill(rows_by_drill: dict[str, list[ShotRow]]) -> str | None:
    """The named drill with the most usable sessions, then the most forehands."""
    named = {d: rows for d, rows in rows_by_drill.items() if d}

    def rank(drill):
        rows = named[drill]
        return len({r.session_id for r in _miss_rows(rows)} & set(_finished(rows))), sum(r.kind == "forehand" for r in rows)

    return max(sorted(named), key=rank, default=None)


def next_practice(report: dict) -> dict | None:
    """BQ8: only after BQ4 found more misses on the run."""
    if report["verdict"] != "more_misses":
        return None
    return {"factor": "running", "n_running": report["n_running"], "saved": report["saved"]}


# BQ6 -------------------------------------------------------------------------------------

def rate_noise(history: list[float], n: int, n_history: int) -> float:
    """Chance spread of an in-rate: this session's n strokes against N earlier ones."""
    p = float(np.clip(np.median(history), 0.01, 0.99))
    return float(np.sqrt(p * (1 - p) * (1 / n + 1 / n_history)))


def swing_noise(q25: float, q75: float, n: int, n_history: int) -> float:
    """Chance spread of a median swing speed, from this session's middle half."""
    return float(1.2533 * (q75 - q25) / 1.349 * np.sqrt(1 / n + 1 / n_history))


def unusual(value: float, noise: float, history: list[float]) -> dict:
    """`history` holds earlier sessions of 30 strokes or more; so must the current one."""
    out = {"verdict": "not_enough", "n": len(history), "low": None, "high": None, "median": None}
    if len(history) < config.UNUSUAL_MIN_HISTORY:
        return out
    h = np.asarray(history, float)
    median = float(np.median(h))
    mad = float(np.median(np.abs(h - median)))
    band = max(config.UNUSUAL_MADS * config.MAD_SCALE * mad, config.UNUSUAL_NOISE * noise)
    verdict = "low" if value - median < -band else "high" if value - median > band else "usual"
    return out | {"verdict": verdict, "median": median, "low": median - band, "high": median + band}


def unusual_rate(value: float, n: int, earlier: list[tuple[float, int]]) -> dict:
    """`unusual` for an in-rate, on the logit scale: on plain shares the upper end passes 100% for most players.
    `earlier` holds (in-rate, strokes) of earlier sessions; the limits come back as shares of `n` strokes."""
    if len(earlier) < config.UNUSUAL_MIN_HISTORY:
        return unusual(value, 0.0, [v for v, _ in earlier])
    rates = [v for v, _ in earlier]
    middle = float(np.clip(np.median(rates), 0.01, 0.99))
    noise = rate_noise(rates, n, sum(k for _, k in earlier)) / (middle * (1 - middle))
    band = unusual(_logit(value, n), noise, [_logit(v, k) for v, k in earlier])
    low, high = (float(np.clip(((n + 1) / (1 + np.exp(-x)) - 0.5) / n, 0, 1)) for x in (band["low"], band["high"]))
    verdict = "low" if value < low else "high" if value > high else "usual"
    return band | {"verdict": verdict, "median": float(np.median(rates)), "low": low, "high": high}


def _logit(rate: float, n: int) -> float:
    """Half a ball on each side keeps 0% and 100% finite."""
    return float(np.log((rate * n + 0.5) / ((1 - rate) * n + 0.5)))


# BQ7 -------------------------------------------------------------------------------------

def trial_analysis(blocks: list[dict], seed: int) -> dict:
    """Permutation test on per-block in rates. Labels stay shuffled from one round to the next."""
    used = [b for b in blocks if b.get("arm") in ("old", "new") and b["total"] > 0]
    n_new = sum(b["arm"] == "new" for b in used)
    out = {"verdict": "not_enough", "diff": None, "p": None, "blocks_old": len(used) - n_new, "blocks_new": n_new,
           "strokes": sum(b["total"] for b in used), "old_rate": None, "new_rate": None}
    if min(n_new, len(used) - n_new) < config.TRIAL_MIN_BLOCKS:
        return out
    rates = np.array([b["in"] / b["total"] for b in used])
    labels = [b["arm"] == "new" for b in used]
    n, rounds = len(used), config.TRIAL_PERMUTATIONS
    sizes = np.arange(n, 1, -1, dtype=np.uint64)
    picks = (SplitMix64(seed).take(rounds * (n - 1)).reshape(rounds, n - 1) % sizes).astype(int).tolist()
    shuffled = []
    current = list(labels)
    for row in picks:
        for i, j in zip(range(n - 1, 0, -1), row):
            current[i], current[j] = current[j], current[i]
        shuffled.append(current.copy())
    mask = np.array(shuffled)

    def difference(m):
        new = (m * rates).sum(axis=-1)
        return new / n_new - (rates.sum() - new) / (n - n_new)

    actual = float(difference(np.array(labels)))
    hits = int((np.abs(difference(mask)) >= abs(actual) - 1e-12).sum())
    p = (hits + 1) / (rounds + 1)
    verdict = "unclear" if p >= config.TRIAL_ALPHA else "works" if actual > 0 else "worse"
    now = np.array(labels)
    return out | {"verdict": verdict, "diff": actual, "p": p,
                  "old_rate": float(rates[~now].mean()), "new_rate": float(rates[now].mean())}


def trial_plan(blocks_per_arm: int, seed: int) -> list[str]:
    order = ["old"] * blocks_per_arm + ["new"] * blocks_per_arm
    SplitMix64(seed).shuffle(order)
    return order


def trials(sessions: list[tuple[list[dict], list[ShotRow]]]) -> dict[str, dict]:
    """Trials by id, over sessions in time order given as (blocks.json, shot table).

    Blocks keep the order of play, which the permutation test depends on: a replayed block sits
    where its last record is. A block is done when every stroke in it has an outcome
    and at least one of them is clear.
    """
    found: dict[str, dict] = {}
    for records, rows in sessions:
        last = {b["block_id"]: i for i, b in enumerate(records)}
        for i, b in enumerate(records):
            if last[b["block_id"]] != i:
                continue
            if b.get("arm") not in ("old", "new") or not b.get("trial_id"):
                continue
            trial = found.setdefault(b["trial_id"], {"drill": b.get("drill") or "", "planned": 0, "blocks": [], "unfinished": 0})
            trial["planned"] = max(trial["planned"], b.get("planned_blocks") or 0)
            inside = [r.outcome for r in rows if r.t_video is not None and b["start_t"] <= r.t_video <= b["end_t"]]
            clear = [o for o in inside if o in CLEAR]
            if clear and None not in inside:
                trial["blocks"].append({"arm": b["arm"], "in": sum(o == "in" for o in clear), "total": len(clear)})
            else:
                trial["unfinished"] += 1
    return found


def trial_result(trial: dict, seed: int) -> dict:
    """No numbers before the whole plan is played: stopping at a good moment finds effects that are not there."""
    done = len(trial["blocks"])
    ready = trial["planned"] > 0 and done >= trial["planned"]
    report = trial_analysis(trial["blocks"] if ready else [], seed)
    arms = [b["arm"] for b in trial["blocks"]]
    return report | {"drill": trial["drill"], "planned": trial["planned"], "done": done, "blocks_old": arms.count("old"),
                     "blocks_new": arms.count("new"), "strokes": sum(b["total"] for b in trial["blocks"])}
