import json

import numpy as np
import pytest

from tennis_tracking import cli, fixtures, health

EMPTY = dict.fromkeys(("duration_s", "gap_s", "film_s", "film_paused_s", "energy_kcal", "distance_watch_m", "heart", "track"))


@pytest.fixture(scope="module")
def shared():
    return json.loads((cli.FIXTURES / "health.json").read_text(encoding="utf-8"))


def test_the_fixture_is_what_the_code_builds(shared):
    index = list(fixtures.BUILDERS).index("health")
    assert json.loads(json.dumps(fixtures.health_cases(np.random.default_rng([2026, index])))) == shared


def test_zones_begin_at_whole_tenths():
    assert [health.zone(bpm, 200) for bpm in (0, 99, 100, 119, 120, 139, 140, 159, 160, 179, 180, 200, 230)] == [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5]
    assert health.zone(93, 187) == 0 and health.zone(94, 187) == 1


def test_a_reading_lasts_until_the_next_but_not_through_a_hole():
    s = EMPTY | {"heart": {"t": [0, 10, 25, 100], "bpm": [90, 130, 150, 199]}}
    assert health.session(s, 200)["zones_s"] == [10, 0, 15, 15, 0, 0]
    assert health.session(s)["zones_s"] is None and health.session(s)["bpm_max"] == 199


def test_nothing_measured_is_not_zero():
    assert set(health.session(EMPTY, 190).values()) == {None}
    found = health.total([EMPTY, EMPTY], 190)
    assert set(found.pop("n").values()) == {0} and set(found.values()) == {None}


def test_a_mean_counts_every_reading_once():
    one, many = (EMPTY | {"heart": {"t": list(range(len(bpm))), "bpm": bpm}} for bpm in ([100], [160, 160, 160]))
    found = health.total([one, many, EMPTY])
    assert found["bpm_mean"] == 145 and found["n"]["bpm_mean"] == 2 and found["n"]["played_s"] == 0


def test_the_fixture_has_the_cases_of_the_spec(shared):
    sessions = [s for case in shared["cases"] for s in case["sessions"]]
    assert any(s == EMPTY for s in sessions)
    assert any(s["duration_s"] is None and s["film_s"] for s in sessions)
    assert any(s["track"] and None in s["track"]["x"] for s in sessions)
