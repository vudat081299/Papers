import base64
import json

import numpy as np
import pytest

from tennis_tracking import cli, config, curves, fixtures, groups, window, wrist

CENTER = 51.3
SIDE = 1


def swing(seed=0, **how):
    s = fixtures._swing(np.random.default_rng(seed), **{"sweep": 150, **how})
    return s["t"].copy(), window.channels(s, "right")[0], s["gyro"].astype(float)


def truth(sweep=150, heading=0):
    """Where the made-up wrist is, in the axes of the path, seen by someone who moves along with it on average over the window."""
    def place(u):
        ramp = 1 / (1 + np.exp(-u / 0.06))
        azimuth, elevation = np.radians(heading + sweep * (ramp - 0.5)), np.radians(-20 + 45 * ramp)
        ahead = np.radians(heading) + np.sign(sweep) * np.pi / 2
        reach = 0.55 * np.stack([np.cos(azimuth) * np.cos(elevation), np.sin(azimuth) * np.cos(elevation), np.sin(elevation)], axis=1)
        return reach + (0.25 * np.tanh(u / 0.15))[:, None] * abs(sweep) / 150 * np.array([np.cos(ahead), np.sin(ahead), 0])

    snap = 0.02
    wide = config.WRIST_WINDOW_S
    drift = (place(np.array([snap + wide])) - place(np.array([snap - wide]))) / (2 * wide)
    points = place(wrist.GRID + snap) - place(np.array([snap])) - wrist.GRID[:, None] * drift
    x, y = points[wrist.CENTER, :2] - points[wrist.CENTER - wrist.AIM, :2]
    ahead = np.array([x, y]) / np.hypot(x, y)
    return np.stack([points[:, 0] * ahead[1] - points[:, 1] * ahead[0], points[:, :2] @ ahead, points[:, 2]], axis=1)


@pytest.mark.parametrize("sweep, heading", [(150, 0), (150, 90), (-140, 200)])
def test_the_path_is_the_one_the_wrist_took(sweep, heading):
    t, force, gyro = swing(sweep=sweep, heading=heading)
    at = wrist.snap(t, force, CENTER)
    assert at == pytest.approx(CENTER + 0.02, abs=0.011)
    off = np.linalg.norm(wrist.path(t, force, gyro, at).points - truth(sweep, heading), axis=1)
    near = np.abs(wrist.GRID) < 0.21
    assert off[near].max() < 0.08 and off.max() < 0.25


def test_the_way_the_player_faces_does_not_matter():
    paths = []
    for heading in (0, 130):
        t, force, gyro = swing(heading=heading)
        paths.append(wrist.path(t, force, gyro, CENTER + 0.02).points)
    assert np.abs(paths[0] - paths[1]).max() < 0.02


def test_a_left_handed_swing_is_the_mirror_of_a_right_handed_one():
    right, left = (wrist.path(*swing(sweep=s), CENTER + 0.02).points for s in (150, -150))
    assert np.abs(right * (-1, 1, 1) - left).max() < 0.05
    assert right[wrist.CENTER - 10, 0] < -0.02 < 0.02 < left[wrist.CENTER - 10, 0]  # the forehand comes round from the outside


def test_turning_the_watch_on_the_wrist_changes_nothing_but_its_side():
    one, other = (wrist.make(*swing(sweep=150, heading=0, other_way=w), CENTER, side) for w, side in ((False, 1), (True, -1)))
    a, b = (wrist.unpack(m["wrist"]).points for m in (one, other))
    assert np.abs(a - b).max() < 0.03 and one["snap_s"] == pytest.approx(other["snap_s"], abs=0.002)
    assert one["height_deg"] == pytest.approx(other["height_deg"], abs=2) and one["roll_deg"] == pytest.approx(other["roll_deg"], abs=2)


def test_how_the_forearm_is_held():
    t, force, gyro = swing()
    height, _ = wrist.path(t, force, gyro, CENTER + 0.02, 1).hold
    assert height == pytest.approx(-20 + 45 / (1 + np.exp(-0.005 / 0.06)), abs=4)
    right, left = (wrist.make(t, force, gyro, CENTER, 1, hand)["roll_deg"] for hand in ("right", "left"))
    assert right == -left != 0


def test_where_the_watch_points():
    """With no arm to ask: the same Watch turned half round on the wrist has its face where it was and its top edge at the other side."""
    one, other = (wrist.make(*swing(sweep=150, heading=0, other_way=w), CENTER, 0) for w in (False, True))
    assert one["height_deg"] is None and np.linalg.norm(one["face"]) == pytest.approx(1, abs=0.02)
    assert np.dot(one["face"], one["top"]) == pytest.approx(0, abs=0.02)
    assert one["face"] == pytest.approx(other["face"], abs=0.05) and one["top"] == pytest.approx([-v for v in other["top"]], abs=0.05)
    held = wrist.make(*swing(sweep=150, heading=0), CENTER, 1)
    crown = np.cross(held["top"], held["face"])
    assert crown[2] == pytest.approx(np.sin(np.radians(held["height_deg"])), abs=0.03)


def test_no_jolt_no_claim():
    t, force, gyro = swing(jolt=0.5)
    assert wrist.snap(t, force, CENTER) is None
    made = wrist.make(t, force, gyro, CENTER, 1)
    assert made["wrist"] is not None and [made[k] for k in ("snap_s", "height_deg", "roll_deg", "face", "top")] == [None] * 5


def test_a_gap_or_the_end_of_the_recording_gives_nothing():
    assert wrist.make(*swing(hole=(0.5, 0.58)), CENTER, 1) == wrist.NOTHING
    t, force, gyro = swing()
    assert wrist.make(t[:180], force[:180], gyro[:180], CENTER, 1) == wrist.NOTHING


def test_packing_does_not_add_up_errors():
    rng = np.random.default_rng(3)
    points = np.cumsum(rng.normal(0, 0.03, (wrist.COUNT, 3)), axis=0)
    points -= points[wrist.CENTER]
    text = wrist.pack(wrist.Path(points, np.linspace(0, 60, wrist.COUNT)))
    back = wrist.unpack(text)
    assert len(text) == 272 and len(base64.b64decode(text)) == 4 * wrist.COUNT
    assert np.abs(back.points - points).max() <= config.WEB_WRIST_UNIT_M and back.pull.max() == pytest.approx(255 * config.WEB_WRIST_UNIT_G)


def test_turning_into_the_ball():
    at = np.arange(-50, 51) * config.WEB_CURVE_STEP_S
    curve = [float(1000 + 1000 * t) for t in at]
    assert curves.turn_in(curve, 0.0, "forehand") == pytest.approx(950)
    assert curves.turn_in(curve, 0.0, "overhead") == pytest.approx(980)
    assert curves.turn_in(curve, None, "forehand") is None and curves.turn_in(curve, 0.0, "forehand_volley") is None
    curve[47] = None
    assert curves.turn_in(curve, 0.0, "forehand") is None


def test_the_hand_hangs():
    assert [wrist.hand_side(np.array([[x, 0, 0]])) for x in (-0.6, 0.6, 0.1)] == [1, -1, 0]


def test_groups_keep_their_letters_and_say_when_they_do_not_know():
    rng = np.random.default_rng(1)
    rows, ends = fixtures._ways(rng, [(40, 15), (30, 20), (10, 60)])
    x = np.array([groups.shape(wrist.unpack(r)) for r in rows])
    first, _ = groups.learn(x[: ends[0]], ends[:1])
    state, found = groups.learn(x, ends)
    assert (first, state, len(found)) == ("split", "split", 2)
    old = groups.letters(x[: ends[0]], groups.learn(x[: ends[0]], ends[:1])[1])
    new = groups.letters(x, found)[: ends[0]]
    assert np.mean([a == b for a, b in zip(old, new) if a and b]) > 0.95
    assert groups.learn(x[:20], [20])[0] == "few"
    far = found[0].center + 100 * found[0].usual
    assert groups.letters(far[None], found) == [None]


def test_the_shared_answers_say_what_they_promise():
    d = json.loads((cli.FIXTURES / "wrist.json").read_text(encoding="utf-8"))
    by = {c["name"]: c["expected"] for c in d["cases"]}
    assert by["samples missing"] == wrist.NOTHING and by["no ball: the fastest turn stands in"]["snap_s"] is None
