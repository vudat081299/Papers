import json

import numpy as np
import pytest

from tennis_tracking import cli, config, curves, formats, heart, pipeline, plays, synth


def test_shared_answers():
    shared = json.loads((cli.FIXTURES / "plays.json").read_text(encoding="utf-8"))
    for c in shared["plays"]:
        assert plays.find(c["hits"], c["strokes"], [(l["t"], l["sees"]) for l in c["looks"]], c["from"], c["to"]) == c["expected"], c["name"]
    for p in shared["heart"]["probes"]:
        assert heart.at(p["t"], shared["heart"]["readings"]) == p["expected"]
    low, high = curves.usual(shared["usual"]["curves"])
    assert low == pytest.approx(shared["usual"]["low"]) and high == pytest.approx(shared["usual"]["high"])


def test_no_heart_rate_without_readings():
    assert heart.at(5.0, []) is None


def test_analysis_finds_every_played_stroke(small):
    s, truth = small[0]
    found, clock = s.plays(), truth["clock"]
    assert found["config"] == plays.CONFIG and found["plays"]
    for stroke in truth["strokes"]:
        t = clock["a"] * stroke["t_watch"] + clock["b"]
        assert any(p["start_t"] <= t <= p["end_t"] for p in found["plays"])
    frames = s.frames()
    assert frames[0] <= found["plays"][0]["start_t"] and found["plays"][-1]["end_t"] <= frames[-1]


def test_a_session_without_a_watch(tmp_path):
    import shutil

    truth = synth.make_session(tmp_path, 5, settings=synth.Settings(strokes=12, video_fps=10))
    s = formats.Session(truth["folder"])
    shutil.rmtree(s.path / "motion")
    with pytest.raises(formats.FormatError):  # the files of the Watch may still come
        pipeline.analyse(s)
    s.write("film", s.film() | {"without_watch": True})
    assert pipeline.analyse(s) == []
    assert s.strokes() is None and s.sync() is None and s.plays()["plays"]
    out = tmp_path / "x.json"
    assert cli.main(["export-web", str(s.path), "--out", str(out)]) == 0
    d = json.loads(out.read_text(encoding="utf-8"))["sessions"][0]
    assert d["strokes"] == [] and d["measures_swing"] is False and d["plays"][0]["start_s"] >= 0 and d["film_s"] > config.PLAY_BEFORE


def test_made_up_heart_rate_is_plausible(small):
    readings = small[0][0].manifest()["heart"]
    assert all(80 <= r["bpm"] <= 180 for r in readings)
    assert np.all(np.diff([r["t"] for r in readings]) > 0)
