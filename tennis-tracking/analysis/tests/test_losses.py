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
