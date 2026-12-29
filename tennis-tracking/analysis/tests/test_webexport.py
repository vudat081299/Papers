import json
import re
import shutil

import numpy as np
import pytest

from tennis_tracking import cli, config, fixtures, formats, webexport


@pytest.fixture(scope="module")
def shared():
    return json.loads((cli.FIXTURES / "web-export.json").read_text(encoding="utf-8"))


@pytest.fixture
def one_person(small, tmp_path):
    """Two sessions of one player in a folder of their own."""
    own = [s for s, _ in small if s.info["player_id"] == small[0][0].info["player_id"]]
    for s in own:
        shutil.copytree(s.path, tmp_path / "in" / s.id)
    return tmp_path / "in"


def close(a, b, where=""):
    assert type(a) is type(b) or (isinstance(a, (int, float)) and isinstance(b, (int, float))), where
    if isinstance(a, dict):
        assert a.keys() == b.keys(), where
        for k in a:
            close(a[k], b[k], f"{where}/{k}")
    elif isinstance(a, list):
        assert len(a) == len(b), where
        for i, pair in enumerate(zip(a, b)):
            close(*pair, f"{where}/{i}")
    elif isinstance(a, float):
        assert a == pytest.approx(b, abs=1e-9), where
    else:
        assert a == b, where


def test_the_fixture_input_alone_gives_the_expected_file(shared, tmp_path):
    sessions = [fixtures.web_folder(given, tmp_path) for given in shared["input"]["sessions"]]
    for given, s in zip(shared["input"]["sessions"], sessions):
        if s.film_only:
            continue
        stored = s.manifest()
        assert {k: v for k, v in given["manifest"].items() if k != "chunks"} == {k: v for k, v in stored.items() if k != "chunks"}
    close(webexport.export(sessions, exported_at=shared["expected"]["exported_at"], web_player=shared["input"]["web_player"]), shared["expected"])


def test_the_fixture_is_what_the_code_builds(shared):
    index = list(fixtures.BUILDERS).index("web-export")
    close(json.loads(json.dumps(fixtures.web_export(np.random.default_rng([2026, index])))), shared)


def test_command_writes_one_player(one_person, tmp_path, capsys):
    out = tmp_path / "tennis.json"
    assert cli.main(["export-web", str(one_person), "--out", str(out)]) == 0
    text = out.read_text(encoding="utf-8")
    d = json.loads(text)
    assert (d["kind"], d["schema"], d["source"], d["synthetic"]) == ("tennis-tracking-export", config.WEB_SCHEMA, "python", True)
    assert re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", d["exported_at"])
    # The id of a session may be a name, so it stays here; whose file it is, only a phone can say.
    names = {formats.Session(s).info["player_id"] for s in one_person.iterdir() if s.is_dir()}
    told = json.dumps([s | {"blocks": None} for s in d["sessions"]])  # the made-up trials are named after their player
    assert names and not any(n in told for n in names) and {s["player_id"] for s in d["sessions"]} == {None}
    assert [s["started_at"] for s in d["sessions"]] == sorted(s["started_at"] for s in d["sessions"])
    assert d["answers"]["miss"]["n"] >= 0 and d["answers"]["fatigue"]["drill"] == "synthetic" and len(d["answers"]["trials"]) == 1
    for s in d["sessions"]:
        assert [k["t"] for k in s["strokes"]] == sorted(k["t"] for k in s["strokes"])
        assert all(len(k["curve"]) == 101 for k in s["strokes"]) and s["track"]["step_s"] == 0.5
        peak = max(s["strokes"], key=lambda k: k["swing_dps"])
        assert max(v for v in peak["curve"] if v is not None) == pytest.approx(peak["swing_dps"], rel=0.05)


def test_a_session_that_is_not_analysed_stays_out(one_person, tmp_path, capsys):
    first, second = sorted(one_person.iterdir())
    (first / "strokes.json").unlink()
    out = tmp_path / "x.json"
    assert cli.main(["export-web", str(one_person), "--out", str(out)]) == 0
    assert [s["session_id"] for s in json.loads(out.read_text(encoding="utf-8"))["sessions"]] == [second.name]
    assert "1 sessions are not analysed" in capsys.readouterr().err
    (second / "strokes.json").unlink()
    assert cli.main(["export-web", str(one_person), "--out", str(out)]) == 1


def test_part_of_the_sessions_has_no_answers(one_person, tmp_path, capsys):
    out = tmp_path / "part.json"
    assert cli.main(["export-web", str(sorted(one_person.iterdir())[0]), "--out", str(out)]) == 0
    assert json.loads(out.read_text(encoding="utf-8"))["answers"] is None
    assert "no answers" in capsys.readouterr().out


def test_two_players_need_a_choice(small, tmp_path, capsys):
    folders, out = [str(s.path) for s, _ in small], tmp_path / "x.json"
    assert cli.main(["export-web", *folders, "--out", str(out)]) == 1
    assert "--player" in capsys.readouterr().err and not out.exists()
    assert cli.main(["export-web", *folders, "--player", "nobody", "--out", str(out)]) == 1
    assert cli.main(["export-web", *folders, "--player", "synthetic-2", "--out", str(out)]) == 0
    d = json.loads(out.read_text(encoding="utf-8"))
    assert len(d["sessions"]) == 2 and d["answers"] is not None


def test_truth_file_marks_a_session_with_a_real_drill_name_as_synthetic(one_person):
    folder = sorted(one_person.iterdir())[0]
    info = formats.read_json(folder / "session.json") | {"drill": "Thuận tay"}
    formats.write_json(folder / "session.json", info)
    assert webexport.is_synthetic(formats.Session(folder))
    (folder / "truth.json").unlink()
    assert not webexport.is_synthetic(formats.Session(folder))


def test_fold_mark_and_rounding():
    assert webexport.fold((3.0, 2.0)) == (3.0, 2.0)
    assert webexport.fold((config.COURT_LENGTH + 1, 2.0)) == pytest.approx((-1.0, config.COURT_WIDTH - 2))
    strokes = [("a", 5.0), ("b", 15.0), ("c", 40.0)]
    assert webexport.marked([15.5, 16, 39, 41, 4], strokes) == {"b", "c"}
    assert webexport.marked([50.0], strokes) == {"c"} and webexport.marked([50.1], strokes) == set()
    assert (webexport.rounded(2.5, 0), webexport.rounded(-2.5, 0), webexport.rounded(0.125, 2), webexport.rounded(None, 2)) == (3, -3, 0.13, None)


def test_track_is_empty_in_breaks_and_absent_without_a_grid_point():
    t = np.array([0.7, 1.2, 1.6, 3.1, 3.6])
    found = webexport.path(t, np.c_[t, 2 * t], lambda v: v)
    assert found == {"step_s": 0.5, "from_s": 1.0, "x": [1.0, 1.5, None, None, None, 3.5], "y": [2.0, 3.0, None, None, None, 7.0]}
    assert webexport.path(np.array([0.7, 0.9]), np.zeros((2, 2)), lambda v: v) is None
    assert webexport.path(np.empty(0), np.empty((0, 2)), lambda v: v) is None
