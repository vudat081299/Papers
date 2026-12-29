import copy

import numpy as np
import pytest
from scipy.optimize import minimize
from scipy.special import expit
from scipy.stats import permutation_test
from scipy.stats import t as student

from tennis_tracking import config, shots, stats
from tennis_tracking.fixtures import miss_rows
from tennis_tracking.rng import SplitMix64


def row(**k):
    base = dict(event_id="e", session_id="a", kind="forehand", swing_dps=1000.0, run_mps=0.5, depth_m=0.0, minute=1.0, outcome="in")
    return shots.ShotRow(**(base | k))


def test_splitmix64_reference_values():
    # Published test vector for seed 1234567.
    want = [6457827717110365317, 3203168211198807973, 9817491932198370423, 4593380528125082431, 16408922859458223821]
    one = SplitMix64(1234567)
    assert [one.next() for _ in range(5)] == want
    many = SplitMix64(1234567)
    assert many.take(3).tolist() == want[:3] and many.next() == want[3]


def _penalised(x, y):
    def loss(b):
        z = x @ b
        return np.logaddexp(0, z).sum() - y @ z + config.MISS_RIDGE / 2 * (b[1:] ** 2).sum()

    def slope(b):
        return x.T @ (expit(x @ b) - y) + config.MISS_RIDGE * np.r_[0, b[1:]]

    return loss, slope


def test_logistic_and_interval_equal_direct_optimisation():
    rows = stats._miss_rows(miss_rows(np.random.default_rng(1), 400, sessions=4, run_effect=1.0))
    x, y = stats._design(rows)
    beta, top = stats.logistic(x, y)
    loss, slope = _penalised(x, y)
    direct = minimize(loss, np.zeros(x.shape[1]), jac=slope, method="BFGS", options={"gtol": 1e-9})
    np.testing.assert_allclose(beta, direct.x, atol=1e-5)
    assert top == pytest.approx(-direct.fun)
    session = np.array([r.session_id for r in rows])
    cutoff = stats.likelihood_cutoff(x, y, beta, 1, session)
    interval = stats.profile_interval(x, y, beta, top, 1, session)
    others = np.delete(np.arange(len(beta)), 1)
    for end in ("ci_low", "ci_high"):
        put = lambda b, held=interval[end]: np.insert(b, 1, held)  # noqa: E731
        fit = minimize(lambda b: loss(put(b)), beta[others], jac=lambda b: slope(put(b))[others], method="BFGS", options={"gtol": 1e-9})
        assert 2 * (top + fit.fun) == pytest.approx(cutoff, abs=1e-6)
    assert interval["ci_low"] < beta[1] < interval["ci_high"]


def test_sessions_that_disagree_widen_the_interval():
    """One stroke column and nothing else: the session sums can be written down by hand."""
    share = {"a": (10, 5), "b": (10, 5), "c": (10, 5), "d": (10, 5)}

    def cutoff(misses):
        session = np.repeat(list(misses), 20)
        x = np.stack([np.ones(80), np.tile(np.repeat([1.0, 0.0], 10), 4)], axis=1)
        y = np.concatenate([np.r_[np.arange(10) < run, np.arange(10) < stand] for run, stand in misses.values()]).astype(float)
        beta, _ = stats.logistic(x, y)
        return stats.likelihood_cutoff(x, y, beta, 1, session)

    quantile = student.isf(config.MISS_LOOK_ALPHA / 2, 3) ** 2
    assert cutoff({k: (7, 5) for k in share}) == pytest.approx(quantile)  # less spread than chance is not rewarded
    # Overall 5 in 10 for both: each stroke pulls by y - 0.5; the column minus its mean is +-0.5, so I = 20 / 16, U = run - stand over 2.
    uneven = {"a": (9, 1), "b": (1, 9), "c": (9, 1), "d": (1, 9)}
    assert cutoff(uneven) == pytest.approx(4 * 4.0**2 / (20 / 16) / 3 * quantile, rel=1e-4)


def test_newton_converges_on_hard_data():
    """Sessions with one outcome only, strong effects, few running strokes."""
    rng = np.random.default_rng(1)
    for _ in range(150):
        n, count = int(rng.integers(260, 420)), int(rng.integers(1, 8))
        session, running = rng.integers(count, size=n), rng.random(n) < 0.25
        depth = rng.normal(0.4, 1, n)
        z = rng.normal(-1.5, 2.5, count)[session] + rng.choice([0, 1, -1, 3]) * running + 0.3 * depth
        x = np.stack([np.ones(n), running, depth, rng.normal(size=n), rng.normal(size=n), *(session == s for s in range(1, count))], axis=1).astype(float)
        y = (rng.random(n) < 1 / (1 + np.exp(-z))).astype(float)
        if 0 < y.sum() < n:
            beta, _ = stats.logistic(x, y)
            assert np.abs(_penalised(x, y)[1](beta)).max() < 1e-6


@pytest.mark.parametrize("outcome,verdict,empty", [("net", "more_misses", "ci_high"), ("in", "fewer_misses", "ci_low")])
def test_a_group_that_always_or_never_misses_is_seen(outcome, verdict, empty):
    rng = np.random.default_rng(2)
    rows = [row(event_id=str(i), run_mps=3.0 if i < 40 else 0.3, outcome=outcome if i < 40 else str(rng.choice(["in", "out"], p=[0.6, 0.4])),
                swing_dps=rng.normal(1400, 200), depth_m=rng.normal(0.5, 0.8), minute=rng.uniform(0, 60), session_id="abcd"[i % 4]) for i in range(300)]
    r = stats.miss_analysis(rows)
    assert r["verdict"] == verdict and r[empty] is None
    assert r["running_rate"] == pytest.approx(float(outcome == "net"), abs=0.01)


def test_sessions_with_one_group_only_are_left_out():
    """All standing one day, all running the next: the day may be the reason."""
    rng = np.random.default_rng(0)

    def day(name, n, speed, p):
        return [row(event_id=f"{name}{i}{speed}", session_id=name, run_mps=speed, outcome="out" if rng.random() < p else "in",
                    swing_dps=rng.normal(1400, 200), depth_m=rng.normal(), minute=i / 5) for i in range(n)]

    apart = day("a", 150, 0.3, 0.2) + day("b", 150, 3.0, 0.6)
    r = stats.miss_analysis(apart)
    assert r["verdict"] == "not_enough" and r["n"] == 0 and r["coefficient"] is None
    both = [r for name in "cdef" for r in day(name, 50, 0.3, 0.2) + day(name, 25, 3.0, 0.5)]
    alone, joined = stats.miss_analysis(both), stats.miss_analysis(both + apart)
    assert joined["n_recorded"] == 600 and joined | {"n_recorded": 300} == alone


def test_false_alarms_and_power():
    """One look at four or six sessions; few simulations, so the limits are wide."""
    rng = np.random.default_rng(5)
    none = [stats.miss_analysis(miss_rows(rng, 330, sessions=4))["verdict"] for _ in range(200)]
    assert np.mean([v in ("more_misses", "fewer_misses") for v in none if v != "not_enough"]) <= 0.03
    effect = [stats.miss_analysis(miss_rows(rng, 700, sessions=8, run_effect=1.0))["verdict"] for _ in range(60)]
    assert np.mean([v == "more_misses" for v in effect if v != "not_enough"]) > 0.7


def test_a_habit_that_changes_from_day_to_day_is_no_false_alarm():
    """The effect of running and of time differs between sessions, and is zero on average."""
    rng = np.random.default_rng(11)
    found = []
    for _ in range(150):
        rows = [r for s in range(6) for r in miss_rows(rng, 70, run_effect=rng.normal(0, 0.6), prefix=s)]
        for k, slope in enumerate(rng.normal(0, 0.04, 6)):
            for r in rows[70 * k : 70 * (k + 1)]:
                if r.outcome in stats.CLEAR and rng.random() < abs(np.tanh(slope * (r.minute - 9))):
                    r.outcome = "out" if slope * (r.minute - 9) > 0 else "in"
        found.append([stats.miss_analysis(rows)["verdict"], stats.fatigue(rows)["verdict"]])
    alarms = np.isin(found, ("more_misses", "fewer_misses")).mean(axis=0)
    assert (alarms <= 0.06).all(), alarms


def test_rates_only_with_a_conclusion():
    r = stats.miss_analysis(miss_rows(np.random.default_rng(7), 400, sessions=4))
    assert r["verdict"] == "no_difference_seen" and r["coefficient"] is not None
    assert r["running_rate"] is None and r["standing_rate"] is None and r["saved"] is None


def _many(n_run, n_stand, outcome_every=4, **k):
    out = []
    for i in range(n_run + n_stand):
        out.append(row(event_id=str(i), run_mps=3.0 if i < n_run else 0.2, outcome="net" if i % outcome_every == 0 else "in",
                       swing_dps=1000 + 37 * (i % 11), depth_m=(i % 7) / 5, minute=i % 13, session_id="abcd"[i % 4], **k))
    return out


def test_sample_size_limits_are_inclusive():
    assert stats.miss_analysis(_many(30, 210))["verdict"] != "not_enough"
    for rows in (_many(30, 209), _many(29, 300), _many(300, 29)):
        r = stats.miss_analysis(rows)
        assert r["verdict"] == "not_enough" and r["coefficient"] is None and r["running_rate"] is None


def test_unsure_share():
    rows = _many(100, 170)
    limit = rows + [row(event_id=f"u{i}", outcome="unsure") for i in range(30)]
    assert stats.miss_analysis(limit)["verdict"] != "too_many_unsure"  # exactly 10%
    assert stats.miss_analysis(limit + [row(outcome="unsure")])["verdict"] == "too_many_unsure"
    others = rows + [row(kind="backhand", outcome="unsure")] * 100
    assert stats.miss_analysis(others)["verdict"] != "too_many_unsure"


def test_rows_left_out_of_the_comparison():
    rows = _many(100, 170)
    extra = [row(run_mps=1.5), row(run_mps=None), row(depth_m=None), row(outcome=None), row(kind="backhand"), row(kind="unknown"), row(swing_dps=None)]
    assert stats.miss_analysis(rows + extra)["n"] == 270


def test_saved_is_counted_on_the_running_strokes():
    rows = miss_rows(np.random.default_rng(3), 420, sessions=4, run_effect=2.5)
    r = stats.miss_analysis(rows)
    x, y = stats._design(stats._miss_rows(rows))
    beta, _ = stats.logistic(x, y)
    running = x[x[:, 1] == 1]
    standing = running.copy()
    standing[:, 1] = 0
    want = (1 / (1 + np.exp(-running @ beta)) - 1 / (1 + np.exp(-standing @ beta))).sum()
    assert stats.next_practice(r)["saved"] == pytest.approx(want)
    assert abs(want - r["n_running"] * (r["running_rate"] - r["standing_rate"])) > 0.01
    assert stats.next_practice(stats.miss_analysis(rows[:50])) is None


def test_fatigue_reason_and_sessions():
    rng = np.random.default_rng(4)
    assert stats.fatigue(miss_rows(rng, 420, sessions=4))["coefficient"] is not None
    assert stats.fatigue(miss_rows(rng, 420, sessions=3))["verdict"] == "not_enough"
    assert stats.fatigue(miss_rows(rng, 420, sessions=4, unsure=0.3))["verdict"] == "too_many_unsure"
    assert stats.fatigue(miss_rows(rng, 420, sessions=3, unsure=0.3))["verdict"] == "not_enough"


def test_fatigue_drill_is_the_one_with_most_usable_sessions():
    rng = np.random.default_rng(4)
    many = [row(kind="forehand_volley", session_id=s) for s in "xyzw" for _ in range(500)]
    choose = stats.fatigue_drill
    assert choose({"volley": many, "cross": miss_rows(rng, 200, sessions=3), "": miss_rows(rng, 900, sessions=5)}) == "cross"
    assert choose({"a": miss_rows(rng, 100), "b": miss_rows(rng, 200)}) == "b"
    assert choose({"": [row()]}) is None and choose({}) is None


def _blocks(old, new):
    return [{"arm": a, "in": v, "total": 10} for a, values in (("old", old), ("new", new)) for v in values]


def test_permutation_p_value_agrees_with_scipy():
    rng = np.random.default_rng(4)
    old, new = rng.binomial(10, 0.6, 14), rng.binomial(10, 0.75, 15)
    ours = stats.trial_analysis(_blocks(old, new), 11)
    theirs = permutation_test((new / 10, old / 10), lambda a, b, axis: a.mean(axis) - b.mean(axis), n_resamples=20000, vectorized=True, rng=0)
    assert ours["diff"] == pytest.approx(new.mean() / 10 - old.mean() / 10)
    assert ours["p"] == pytest.approx(theirs.pvalue, abs=0.02)


def test_trial_shuffle_is_the_plain_algorithm(monkeypatch):
    monkeypatch.setattr(config, "TRIAL_PERMUTATIONS", 50)
    rng = np.random.default_rng(8)
    blocks = _blocks(rng.integers(3, 9, 13), rng.integers(4, 10, 13))
    rates, labels = [b["in"] / 10 for b in blocks], [b["arm"] == "new" for b in blocks]

    def diff():
        return np.mean([r for r, l in zip(rates, labels) if l]) - np.mean([r for r, l in zip(rates, labels) if not l])

    actual, hits, generator = abs(diff()), 0, SplitMix64(77)
    for _ in range(50):
        for i in range(25, 0, -1):
            j = generator.next() % (i + 1)
            labels[i], labels[j] = labels[j], labels[i]
        hits += abs(diff()) >= actual - 1e-12
    assert stats.trial_analysis(blocks, 77)["p"] == (hits + 1) / 51


def test_trial_verdicts():
    good, bad = [8, 9, 9, 8, 10, 9, 8, 9, 9, 8, 9, 10, 9], [4, 5, 6, 5, 4, 5, 5, 6, 4, 5, 6, 5, 4]
    assert stats.trial_analysis(_blocks(bad, good), 1)["verdict"] == "works"
    assert stats.trial_analysis(_blocks(good, bad), 1)["verdict"] == "worse"
    assert stats.trial_analysis(_blocks(good, good), 1)["verdict"] == "unclear"
    short = stats.trial_analysis(_blocks(bad, good[:12]), 1)
    assert short["verdict"] == "not_enough" and short["diff"] is None and short["p"] is None
    empty = _blocks(bad, good[:12]) + [{"arm": "new", "in": 0, "total": 0}]
    assert stats.trial_analysis(empty, 1)["verdict"] == "not_enough"


def test_trial_false_alarms(monkeypatch):
    monkeypatch.setattr(config, "TRIAL_PERMUTATIONS", 400)
    rng = np.random.default_rng(6)
    found = [stats.trial_analysis(_blocks(rng.binomial(10, 0.6, 13), rng.binomial(10, 0.6, 13)), k)["verdict"] for k in range(300)]
    assert np.mean([v != "unclear" for v in found]) <= 0.09


def test_trial_plan_is_balanced_and_repeatable():
    plan = stats.trial_plan(13, 5)
    assert plan.count("old") == plan.count("new") == 13
    assert plan == stats.trial_plan(13, 5) != stats.trial_plan(13, 6)


def test_answers_change_only_at_milestones():
    """Looking after every session, one player in five would see an effect that is not there."""
    rng = np.random.default_rng(11)
    rows = miss_rows(rng, 2400, sessions=20)
    ids = list(dict.fromkeys(r.session_id for r in rows))
    seen = []
    for k in range(1, 21):
        r = stats.miss_analysis([x for x in rows if x.session_id in ids[:k]])
        seen.append((r["n"], r["coefficient"], r["next_look"]))
    looks = {(n, c) for n, c, _ in seen if c is not None}
    assert len(looks) == 3 and {g for _, c, g in seen if c is not None} == {480, 960, 1920}
    assert all(240 * 2**i <= n < 240 * 2**i + 120 for i, (n, _) in enumerate(sorted(looks)))
    first = next(r for r in seen if r[1] is not None)
    assert seen[0] == (len([1 for x in stats._miss_rows(rows) if x.session_id == ids[0]]), None, 240) and first[0] >= 240
    lost = [row(run_mps=None, depth_m=None), row(outcome="unsure", run_mps=None), row(outcome=None, run_mps=None)]
    assert stats.miss_analysis(lost)["without_position"] == 1


def test_unusual_day():
    history = [0.60, 0.65, 0.70, 0.62, 0.68] * 2
    assert stats.unusual(0.3, 0.01, history[:9])["verdict"] == "not_enough"
    r = stats.unusual(0.66, 0.01, history)
    assert r["verdict"] == "usual" and r["high"] == pytest.approx(0.65 + 3 * 1.4826 * 0.03)
    assert stats.unusual(0.66, 0.2, history)["high"] == pytest.approx(0.65 + 0.4)
    assert stats.unusual(0.3, 0.01, history)["verdict"] == "low" and stats.unusual(0.9, 0.01, history)["verdict"] == "high"
    assert stats.unusual(0.72, stats.rate_noise([0.7] * 10, 50, 500), [0.7] * 10)["verdict"] == "usual"  # no spread at all


@pytest.mark.parametrize("n,sessions,rate", [(30, 10, 0.65), (60, 10, 0.65), (60, 20, 0.65), (60, 15, 0.85)])
def test_unusual_false_alarms(n, sessions, rate):
    rng = np.random.default_rng(0)
    flagged = 0
    for _ in range(2000):
        earlier = [(k / n, n) for k in rng.binomial(n, rate, sessions)]
        flagged += stats.unusual_rate(rng.binomial(n, rate) / n, n, earlier)["verdict"] != "usual"
    assert flagged / 2000 < 0.06


def test_a_strong_player_can_have_a_good_day():
    earlier = [(v, 60) for v in (0.70, 0.75, 0.80, 0.85, 0.90)] * 2
    good = stats.unusual_rate(0.99, 100, earlier)
    assert good["verdict"] == "high" and good["high"] < 1
    plain = stats.unusual(0.99, stats.rate_noise([v for v, _ in earlier], 100, 600), [v for v, _ in earlier])
    assert plain["high"] > 1  # why shares are judged on the logit scale


def _trial_session(arms, trial="t", planned=None, outcome=lambda i, k: "in"):
    blocks, rows = [], []
    for i, arm in enumerate(arms):
        blocks.append({"block_id": f"b{i}", "trial_id": trial, "start_t": 100.0 * i, "end_t": 100.0 * i + 50, "drill": "cross", "arm": arm,
                       "planned_strokes": 5, "planned_blocks": planned or len(arms)})
        rows += [row(event_id=f"{i}-{k}", t_video=100.0 * i + k, outcome=outcome(i, k)) for k in range(5)]
    return blocks, rows


def test_trials_are_kept_apart_and_span_sessions():
    a, b = _trial_session(["old", "new"], "t1", 4), _trial_session(["new", "old"], "t2", 2)
    c = _trial_session(["new", "old"], "t1", 4)
    found = stats.trials([a, b, c])
    assert {k: (len(t["blocks"]), t["planned"]) for k, t in found.items()} == {"t1": (4, 4), "t2": (2, 2)}
    assert [x["arm"] for x in found["t1"]["blocks"]] == ["old", "new", "new", "old"]


def test_blocks_stay_in_the_order_they_were_played():
    """The shuffle starts from this order, so the p-value depends on it."""
    blocks, rows = _trial_session(["old", "new", "new"], outcome=lambda i, k: "in" if k <= i else "out")
    replay = blocks[0] | {"start_t": 300.0, "end_t": 350.0}
    rows += [row(event_id=f"r{k}", t_video=300.0 + k, outcome="in") for k in range(5)]
    assert [b["in"] for b in stats.trials([(blocks + [replay], rows)])["t"]["blocks"]] == [2, 3, 5]
    swapped = [blocks[2], blocks[0], blocks[1]]  # file order decides, not the clock
    assert [b["in"] for b in stats.trials([(swapped, rows)])["t"]["blocks"]] == [3, 1, 2]


def test_a_block_counts_when_every_stroke_has_an_outcome():
    def outcome(i, k):
        return "unsure" if i == 1 else [None, None, "net", "in"][i] if k == 0 else "in"

    blocks, rows = _trial_session(["old", "new", "old", "new"], outcome=outcome)
    t = stats.trials([(blocks, rows)])["t"]
    assert t["unfinished"] == 2 and t["blocks"] == [{"arm": "old", "in": 4, "total": 5}, {"arm": "new", "in": 5, "total": 5}]
    moved = blocks + [blocks[3] | {"start_t": 9000.0, "end_t": 9100.0}]  # started again, nothing played yet
    assert len(stats.trials([(moved, rows)])["t"]["blocks"]) == 1


def test_no_early_look_at_a_trial():
    arms = stats.trial_plan(20, 1)
    blocks, rows = _trial_session(arms, outcome=lambda i, k: "in" if arms[i] == "new" or k == 0 else "out")
    part = stats.trial_result(stats.trials([(blocks[:39], rows)])["t"], 1)
    assert part["verdict"] == "not_enough" and part["done"] == 39 and part["planned"] == 40
    assert part["diff"] is None and part["p"] is None and part["new_rate"] is None
    assert stats.trial_result(stats.trials([(blocks, rows)])["t"], 1)["verdict"] == "works"


def test_swing_counts_and_grid():
    rows = [row(swing_dps=v) for v in range(1, 31)] + [row(kind="backhand")] * 3 + [row(kind="unknown")]
    assert stats.swing(rows, "forehand") == {"n": 30, "verdict": "ok", "median": 15.5, "q25": 8.25, "q75": 22.75}
    assert stats.swing(rows, "backhand")["median"] is None
    assert stats.counts(rows) == {"forehand": 30, "backhand": 3, "unknown": 1}
    assert stats.position_grid([(-0.5, 3.2), (-0.1, 3.9), (1.0, 0.0)]) == {(-1, 3): 2, (1, 0): 1}


def test_shot_table_rules():
    session = {"session_id": "s"}
    strokes = [{"event_id": k, "t_watch": 60.0 * i, "t_video": None, "peak_dps": 900.0, "kind": kind, "confidence": 0.9}
               for i, (k, kind) in enumerate([("a", "forehand"), ("b", "none"), ("c", "backhand"), ("d", "forehand"), ("e", "none")], 1)]
    labels = [
        {"event_id": "a", "t_watch": 60, "kind": "backhand", "deleted": False, "author": "x", "updated_at": 2.0},
        {"event_id": "a", "t_watch": 60, "kind": "overhead", "deleted": False, "author": "x", "updated_at": 1.0},
        {"event_id": "c", "t_watch": 180, "kind": "backhand", "deleted": True, "author": "x", "updated_at": 1.0},
        {"event_id": "e", "t_watch": 300, "kind": "forehand", "deleted": False, "author": "x", "updated_at": 1.0},
        {"event_id": "new", "t_watch": 90, "kind": "overhead", "deleted": False, "author": "x", "updated_at": 1.0},
    ]
    before = copy.deepcopy(labels)
    rows = shots.build(session, strokes, labels, [{"event_id": "a", "outcome": "net", "updated_at": 1.0}], [], 0.0)
    assert [(r.event_id, r.kind) for r in rows] == [("a", "backhand"), ("new", "overhead"), ("d", "forehand"), ("e", "forehand")]
    assert rows[0].outcome == "net" and rows[0].minute == 1.0 and rows[0].depth_m is None and rows[1].swing_dps is None
    assert labels == before


def test_outcomes_find_their_stroke_again_by_time():
    strokes = [{"event_id": f"new{i}", "t_watch": 10.0 * i, "t_video": None, "peak_dps": 900.0, "kind": "forehand", "confidence": 0.9} for i in (1, 2, 3)]
    outcomes = [{"event_id": "old1", "t_watch": 10.2, "outcome": "net", "updated_at": 1.0}, {"event_id": "old2", "t_watch": 20.25, "outcome": "out", "updated_at": 1.0},
                {"event_id": "new3", "outcome": "in", "updated_at": 1.0}, {"event_id": "older", "t_watch": 30.0, "outcome": "out", "updated_at": 1.0}]
    assert [r.outcome for r in shots.build({"session_id": "s"}, strokes, [], outcomes, [], 0.0)] == ["net", None, "in"]  # exactly 0.25 s is too far
    assert shots.attach_outcomes(strokes, outcomes)[1] == 2


def test_text_dates_are_refused():
    with pytest.raises(ValueError, match="unix seconds"):
        shots.latest([{"event_id": "a", "updated_at": "2026-01-01T00:00:00Z"}])


def test_median_depth_needs_thirty_positions():
    assert stats.depth_summary([row(depth_m=1.0)] * 29, "forehand") == {"n": 29, "without_position": 0, "median_m": None}
    assert stats.depth_summary([row(depth_m=1.0)] * 30, "forehand")["median_m"] == 1.0
