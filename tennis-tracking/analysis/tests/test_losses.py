"""Where the balls are lost: what the shared fixture cannot show."""

import numpy as np

from tennis_tracking import losses
from tennis_tracking.losses import Stroke


def season(chance, sessions=24, each=100, seed=0):
    rng, out = np.random.default_rng(seed), []
    for _ in range(sessions):
        own = []
        for i in range(each):
            kind, depth = ("backhand" if rng.random() < 0.4 else "forehand"), float(rng.normal(1.1, 0.8))
            own.append(Stroke(str(i), 6.0 * i, kind, "out" if rng.random() < chance(kind, losses.zone(depth)) else "in", depth))
        out.append(own)
    return out


def test_nothing_real_is_hardly_ever_found():
    found = [losses.lost(season(lambda k, z: 0.25, seed=i)).grade for i in range(60)]
    assert found.count("clear") == 0 and found.count("hint") <= 6


def test_the_weak_spot_is_named_and_its_number_is_pulled_down():
    found = [losses.lost(season(lambda k, z: 0.45 if (k, z) == ("backhand", "mid") else 0.22, seed=i)) for i in range(12)]
    assert all(f.found and f.top.kind == "backhand" for f in found)
    assert sum(f.top.zone == "mid" for f in found) >= 8
    assert all(f.r.lo <= f.r.d <= f.r.hi for f in found)


def test_a_kind_scored_only_when_missed_is_left_out():
    session = [Stroke(str(i), i, "forehand", "out" if i % 4 == 0 else None) for i in range(40)] + [Stroke(str(i), i, "backhand", "in") for i in range(40, 50)]
    assert {s.kind for s in losses.known(session)} == {"backhand"}


def test_a_depth_is_rounded_before_it_gets_a_zone():
    assert [losses.zone(d) for d in (None, -0.004, 0.996, 1.994, 2.0)] == [None, "near", "mid", "mid", "far"]


def test_a_milestone_is_not_moved_by_the_sessions_after_it():
    weak = season(lambda k, z: 0.6 if k == "backhand" else 0.1, sessions=6)
    strong = season(lambda k, z: 0.0 if k == "backhand" else 0.9, sessions=3)
    _, seen = losses.recent(weak)
    assert (seen.at, seen.have, seen.next) == (500, 600, 960)
    first, later = losses.lost(weak), losses.lost(weak + strong)
    assert (first.grade, first.r.d) == (later.grade, later.r.d) and later.found


def test_too_few_strokes_are_not_the_same_as_no_difference():
    few, many = (losses.lost(season(lambda k, z: 0.25, sessions=n, seed=3)) for n in (4, 12))
    assert (few.grade, few.why, few.need, few.next()["do"]) == ("few", "strokes", 560, "record")
    assert (many.grade, many.need, many.next()["do"]) == ("none", 0, "keep")


def test_a_speed_is_rounded_before_it_counts_as_running():
    session = [Stroke(str(i), 10.0 * i, "forehand", "net" if i in (3, 8) else "in", run_mps=1.997 if i == 3 else 0.5) for i in range(12)]
    assert losses.review(session, losses.lost([session])) == [("3", "running"), ("8", "miss")]


def test_nearly_all_strokes_have_nothing_to_be_compared_with():
    sessions = [[Stroke(str(i), 6.0 * i, "backhand" if i % 9 == 0 else "forehand", "out" if i % 2 and i % 9 else "in", 0.5) for i in range(90)] for _ in range(6)]
    found = losses.lost(sessions)
    assert (found.grade, found.why, found.top) == ("few", "cells", None)


def test_each_hand_is_a_player_of_its_own():
    """Left-handed sessions have only forehands: those have nothing of the same hand to be compared with."""
    season_ = season(lambda k, z: 0.5 if k == "backhand" else 0.1, sessions=12)
    for session in season_[1::3]:
        for s in session:
            s.hand, s.kind = "left", "forehand"
    found = losses.lost(season_)
    assert found.next() | {"hand": "right", "kind": "backhand"} == found.next()
    assert not any(c.hand == "left" and c.scope == "kind" for c in found.cells)
