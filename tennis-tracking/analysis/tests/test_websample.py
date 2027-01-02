import json

import numpy as np
import pytest

from tennis_tracking import cli, config, season, season_court, season_swing, websample, wrist
from tennis_tracking.season_court import Feet

CODES = (1, 3, 4, 6, 7, 9)  # one of each kind, and one that nothing names


def recording(person: int, swings: int) -> np.ndarray:
    """One row of the detection file: an arm that hangs and swings up and back again, as physics has it, and meets a ball."""
    n = (swings * 4 + 4) * 120
    t, speed, codes = np.arange(n) / 120, np.zeros(n), np.zeros(n)
    for i in range(swings):
        speed += (-1) ** i * 520 * np.exp(-0.5 * ((t - 4 * i - 4) / 0.08) ** 2)
        first = (4 * i + 3) * 120
        codes[first : first + 180] = CODES[i % len(CODES)]
    angle, rate = np.radians(np.cumsum(speed) / 120), np.radians(speed)
    zero, ball = np.zeros(n), np.zeros(n)
    ball[[(4 * i + 4) * 120 for i in range(swings)]] = 60
    reach = 0.6
    rows = np.stack([-9.80665 * np.cos(angle) - reach * rate**2, 9.80665 * np.sin(angle) + reach * np.gradient(rate, 1 / 120) + ball, zero, zero, zero, speed, codes], axis=1)
    return np.concatenate([[[n, person, 0, 0, 0, 0, 0]], rows])


@pytest.fixture(scope="module")
def written(tmp_path_factory):
    folder = tmp_path_factory.mktemp("samples")
    np.save(folder / "sessions.npy", np.stack([recording(17, 12), recording(17, 12), recording(3, 12)]))
    for out in ("a", "b"):
        assert cli.main(["web-samples", "--silent-impact", str(folder / "sessions.npy"), "--out", str(folder / out)]) == 0
    return folder


@pytest.fixture(scope="module")
def files(written):
    return [json.loads((written / "a" / name).read_text(encoding="utf-8")) for name in websample.NAMES]


def test_the_same_seed_gives_the_same_files(written):
    for name in websample.NAMES:
        assert (written / "a" / name).read_bytes() == (written / "b" / name).read_bytes()


def test_measured_swings_hold_only_what_was_measured(files):
    d = files[1]
    assert (d["synthetic"], d["answers"], len(d["sessions"])) == (False, None, 2)
    for s in d["sessions"]:
        assert [k["kind"] for k in s["strokes"][:6]] == ["forehand", "forehand_volley", "backhand", "backhand_volley", "overhead", "unknown"]
        assert [k["t"] for k in s["strokes"]] == pytest.approx([4 * i + 4 for i in range(12)], abs=0.02)
        assert all(s[k] is None for k in ("track", "heart", "plays", "energy_kcal", "distance_watch_m", "film_s", "film_paused_s", "sync_status"))
        for k in s["strokes"]:
            assert all(k[name] is None for name in ("outcome", "x", "y", "run_mps", "depth_m", "bpm", "confidence"))
            assert len(k["wrist"]) == 272 and abs(k["snap_s"]) < 0.02 and k["curve"][50] == pytest.approx(k["swing_dps"], rel=0.05)


def test_both_files_have_the_keys_of_an_export(files):
    given = json.loads((cli.FIXTURES / "web-export.json").read_text(encoding="utf-8"))["expected"]
    for d in files:
        assert d.keys() == given.keys()
        for s in d["sessions"]:
            assert s.keys() == given["sessions"][0].keys()
            assert all(k.keys() == given["sessions"][0]["strokes"][0].keys() for k in s["strokes"])


def test_the_season_follows_its_plan(files):
    d = files[0]
    assert d["synthetic"] and len(d["sessions"]) == 32
    assert [s["started_at"] for s in d["sessions"]] == sorted(s["started_at"] for s in d["sessions"])
    assert d["sessions"][-1]["started_at"] < d["exported_at"] and d["sessions"][-1]["started_at"].startswith("2026-12")
    drills = [s["drill"] for s in d["sessions"]]
    assert [drills.count(k) for k in (season.CROSS, season.MATCH, season.SERVE, season.FED, None)] == [17, 8, 3, 2, 2]
    assert sorted(t["verdict"] for t in d["answers"]["trials"])[0] == "not_enough"
    assert sum(t["blocks_done"] for t in d["answers"]["trials"]) == sum(len(s["blocks"]) for s in d["sessions"]) > 0
    for s in d["sessions"]:
        gaps = np.diff([k["t"] for k in s["strokes"]])
        missed = [k["outcome"] in ("net", "out") for k in s["strokes"][:-1]]
        if s["drill"] == season.FED:
            assert np.median(gaps) == pytest.approx(3.5, abs=0.1)
        elif len(gaps):
            assert gaps[missed].min() >= 7.99 and gaps.min() >= 1.99


def test_legs_have_limits():
    feet = Feet((0, 0))
    assert np.linalg.norm(feet.go(1, 2, (9, 0))) < 2
    assert feet.go(3, 6, (3, 0)) == pytest.approx([3, 0])
    t = np.arange(0, 7, 0.01)
    speed = np.linalg.norm(np.diff(feet.at(t), axis=0), axis=1) / 0.01
    assert speed.max() <= season_court.RUN_MPS and feet.at(4.5)[0, 0] < 3
    feet.change_ends(6)
    assert feet.at(6.5)[0] == pytest.approx([config.COURT_LENGTH - 3, config.COURT_WIDTH])


def test_a_made_up_swing_keeps_the_ball_where_it_was_and_comes_in_lower():
    rng = np.random.default_rng(0)
    points = 5 * wrist.GRID[None, :, None] * np.array([0.2, 1, 0.5]) + rng.normal(0, 0.01, (6, wrist.COUNT, 3))
    points -= points[:, wrist.CENTER : wrist.CENTER + 1]
    way = season_swing.Way(1000, points, np.ones((6, wrist.COUNT)), np.ones((6, 101)), np.zeros(6), np.zeros((6, 2)), np.tile(np.eye(3)[[2, 1]], (6, 1, 1)))
    usual, low = (np.mean([wrist.unpack(season_swing.swing(np.random.default_rng(i), way, 0, 1000, np.zeros(3), 0, drop)["wrist"]).points for i in range(40)], axis=0) for drop in (0, 0.1))
    assert np.all(usual[wrist.CENTER] == 0) and np.all(low[wrist.CENTER] == 0)
    gap = (low - usual)[:, 2]
    assert wrist.GRID[gap.argmin()] == pytest.approx(-0.14, abs=0.03) and gap.min() == pytest.approx(-0.07, abs=0.02)
    assert np.abs(gap[wrist.CENTER :]).max() < 0.01


def test_a_file_without_the_player_is_refused(tmp_path):
    with pytest.raises(ValueError, match="silent-17"):
        websample.write_all(np.stack([recording(3, 6)]), tmp_path)
    assert not list(tmp_path.iterdir())
