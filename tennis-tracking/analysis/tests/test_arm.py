import base64
import json

import numpy as np
import pytest

from tennis_tracking import arm, cli, config, fixtures, formats, webexport, window


@pytest.fixture(scope="module")
def shared():
    return json.loads((cli.FIXTURES / "arm.json").read_text(encoding="utf-8"))


def apart(a, b):
    """Degrees between two paths of packed angles, for the forearm and for the back of the hand."""
    def vectors(text):
        az, el, roll = np.radians(arm.unpack(text)).T
        hand = np.stack([-np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)], axis=1)
        rest = np.stack([np.sin(az) * np.sin(el), -np.cos(az) * np.sin(el), np.cos(el)], axis=1)
        return hand, np.cos(roll)[:, None] * rest + np.sin(roll)[:, None] * np.cross(hand, rest)

    return [np.degrees(np.arccos(np.clip((p * q).sum(axis=1), -1, 1))).max() for p, q in zip(vectors(a), vectors(b))]


def swing(seed=1, **how):
    s = fixtures._swing(np.random.default_rng(seed), **{"sweep": 150, "heading": 40} | how)
    force = window.channels(s, "right")[0]
    return s["t"], force, s["gyro"], arm.hand_side(force)


def test_the_fixture_is_what_the_code_builds(shared):
    index = list(fixtures.BUILDERS).index("arm")
    assert json.loads(json.dumps(fixtures.arms(np.random.default_rng([2026, index])))) == shared


def test_a_known_swing_comes_back():
    t, force, gyro, _ = swing(heading=0)
    degrees = arm.unpack(arm.make(t, force, gyro, 51.3, 1))
    assert degrees.shape == (51, 3) and len(arm.make(t, force, gyro, 51.3, 1)) == 204
    # The hand goes left, so left is ahead: halfway between the two instants of the aim the forearm points right.
    halfway = np.mean([1 / (1 + np.exp(-config.ARM_AIM_FROM_S / 0.06)), 1 / (1 + np.exp(-config.ARM_AIM_TO_S / 0.06))])
    assert degrees[30] == pytest.approx([-90 + 150 * (0.5 - halfway), 2.5, 60 - 70 / (1 + np.exp(0.6))], abs=2)
    assert np.ptp(degrees[:, 1]) == pytest.approx(45, abs=4)


@pytest.mark.parametrize("other", [{"heading": -130}, {"other_way": True}])
def test_neither_the_compass_nor_the_way_the_watch_is_worn_matters(other):
    t, force, gyro, _ = swing()
    t2, force2, gyro2, _ = swing(**other)
    side = -1 if "other_way" in other else 1
    assert max(apart(arm.make(t, force, gyro, 51.3, 1), arm.make(t2, force2, gyro2, 51.3, side))) < 5


def test_a_mirrored_player_makes_the_mirrored_path():
    t, force, gyro, _ = swing()
    left = [arm.angles(*arm.path(t, *channels, 51.3, 1)) for channels in ((force, gyro), (force * (1, -1, 1), gyro * (-1, 1, -1)))]
    assert left[1] == pytest.approx(left[0] * (-1, 1, -1), abs=1e-6)


def test_nothing_is_guessed():
    t, force, gyro, _ = swing()
    assert arm.make(t, force, gyro, 51.3, 0) is None
    assert arm.make(t, force, gyro, 50.9, 1) is None and arm.make(t, force, gyro, 51.7, 1) is None  # a second is not there
    assert arm.make(t, force * 0.3, gyro, 51.3, 1) is None


def test_one_turn_is_one_byte():
    assert arm.unpack(arm.pack([[180, 90, -180]])).tolist() == [[-180, 90, -180]]
    assert base64.b64decode(arm.pack([[0.7, -0.7, 0.71]])) == b"\x00\x00\x01"


def test_export_has_the_arm_only_when_it_can_be_known(tmp_path):
    from tennis_tracking import synth

    folder = synth.make_session(tmp_path, 9, settings=synth.Settings(strokes=8, video_fps=10))["folder"]
    s = formats.Session(folder)
    motion = np.sort(s.motion(), order="t")
    from tennis_tracking import pipeline
    pipeline.analyse(s)
    d = webexport.export([formats.Session(folder)])["sessions"][0]
    assert (d["arm_from_s"], d["arm_step_s"]) == (config.WEB_ARM_FROM_S, config.WEB_ARM_STEP_S)
    assert {k["arm"] for k in d["strokes"]} == {None}  # the made-up Watch lies flat, so no side is the hand
    hanging = motion.copy()
    hanging["gravity"] = (0.8, 0, -0.6)
    formats.write_motion(folder, s.id, hanging, config.SAMPLE_RATE, device=s.manifest()["device"])
    d = webexport.export([formats.Session(folder)])["sessions"][0]
    assert any(k["arm"] and len(k["arm"]) == 204 for k in d["strokes"])
