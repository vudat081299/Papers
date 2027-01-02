"""Running, the last minutes, the places of the misses: what the shared fixture cannot show."""

import numpy as np

from tennis_tracking import losses
from tennis_tracking.questions import Season, Session, Stroke, _range

SPLIT = {("right", "forehand"): ("split", "A")}


def session(number, strokes, drill="Rally"):
    return Session(number * 86_400_000, drill, strokes)


def season(chance, sessions=20, each=60, seed=0):
    rng, out = np.random.default_rng(seed), []
    for number in range(sessions):
        own = []
        for i in range(each):
            s = Stroke(str(i), 25.0 * i, "forehand", depth_m=round(float(rng.normal(1, 0.8)), 2), run_mps=float(rng.choice([0.5, 2.5])), group=str(rng.choice(["A", "B"])),
                       turn_dps=float(900 * np.exp(rng.normal(0, 0.15))))
            s.outcome = "out" if rng.random() < chance(s) else "in"
            own.append(s)
        out.append(session(number, own))
    return Season(out, SPLIT)


def test_nothing_real_is_hardly_ever_found():
    found = [season(lambda s: 0.25, seed=i) for i in range(40)]
    for grades in ([f.chase()["grade"] for f in found], [f.tired()["grade"] for f in found]):
        assert grades.count("clear") == 0 and grades.count("hint") <= 5


def test_what_running_costs_is_measured():
    found = [season(lambda s: 0.4 if s.runs else 0.2, seed=i).chase() for i in range(12)]
    assert all(f["grade"] in ("clear", "hint") for f in found) and 0.17 < np.mean([f["d"] for f in found]) < 0.23
    assert np.mean([f["lo"] <= 0.2 <= f["hi"] for f in found]) >= 0.75


def test_a_second_serve_and_a_ball_in_a_rally_have_roles_of_their_own():
    strokes = [Stroke("", t, kind, outcome) for t, kind, outcome in
               [(0, "overhead", "net"), (9, "overhead", "net"), (18, "overhead", "in"), (21, "forehand", "in"), (24, "forehand", "out"), (27, "forehand", "in"), (90, "overhead", "net"), (151, "overhead", "in")]]
    assert list(session(0, strokes).role.values()) == ["first", "second", "first", "later", "later", "first", "first", "first"]


def test_fed_balls_go_on_after_a_miss():
    strokes = [Stroke("", 3.0 * i, "forehand", "out" if i % 2 else "in") for i in range(22)]
    assert set(list(session(0, strokes).role.values())[1:]) == {"later"}


def test_two_kinds_are_compared_only_with_themselves():
    """Every stroke on the run is a backhand, and backhands are missed more: running says nothing."""
    x = np.array([0, 0, 0, 1, 1, 1])
    assert losses.slope(x, [0, 0, 1, 1, 1, 0], [], ["f"] * 3 + ["b"] * 3) == (0.0, 0.0, 0)


def test_what_is_missing_counts_as_the_mean():
    d, weight, n = losses.slope([0, 1, 0, 1], [0, 1, 0, 1], [[0, 0, 5, np.nan]])
    assert n == 4 and np.isfinite(d) and weight > 0


def test_a_range_beyond_everything_is_not_told():
    told = losses.Pooled(d=0.1, lo=-0.2, hi=0.4)
    assert _range(told) | {"p": 1} == {"d": 0.1, "lo": -0.2, "hi": 0.4, "p": 1}
    for lo, hi in ((-1.01, 0.5), (0.0, 1.01), (-1e30, 1e30), (float("nan"), float("nan"))):
        assert (r := _range(losses.Pooled(d=0.1, lo=lo, hi=hi)))["lo"] is r["hi"] is None and r["d"] == 0.1


def test_sessions_that_all_say_the_same_measure_nothing():
    assert losses.pool([(0.1 + i * 1e-17, 2.0 + i, 4) for i in range(8)]).p == 1
    assert losses.pool([(0.1 + i * 1e-3, 2.0, 4) for i in range(8)]).p < 1e-6


def test_the_split_needs_the_same_swing_both_ways_in_three_sessions():
    """In every session from `own` on, one swing is only used on the run and the other only standing."""
    def split(own):
        found = season(lambda s: 0.4 if s.runs else 0.2)
        for number, x in enumerate(found.sessions):
            for s in x.strokes:
                s.group = ("B" if s.runs else "A") if number >= own else s.group
        return found.chase()["parts"]
    assert split(2) is None and split(0) is None and split(3) is not None


def test_no_rate_from_any_place_when_most_sessions_are_half_scored():
    def scored(number, whole):
        return session(number, [Stroke(str(i), 9.0 * i, "forehand", ("out" if i % 2 else "in") if whole or i < 9 else None, depth_m=0.5) for i in range(60)])

    def why(*whole):
        place = Season([scored(i, w) for i, w in enumerate(whole)], SPLIT).places()[0]
        return place["why"], place["zones"][1]["n"], place["zones"][1]["rate"]
    assert why(1, 1, 0, 0, 0) == ("scored", 120, None)
    assert why(1, 1, 0, 0) == (None, 120, 0.5)
    assert why(1, 1, 1, 0, 0, 0, 0) == (None, 180, 0.5)
