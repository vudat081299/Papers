import json
import pickle
import shutil

import numpy as np
import pandas as pd
import pytest

from tennis_tracking import cli, config, datasets, evaluate, formats, recordings, silent_impact


def test_windows_from_sessions(small, tmp_path):
    data = datasets.from_sessions([s for s, _ in small])
    assert data.X.dtype == np.float32 and data.X.shape[1:] == (6, 90) and data.synthetic
    assert len(data) == sum(len(t["strokes"]) + len(t["twirls"]) for _, t in small)
    assert (data.y == "none").sum() == sum(len(t["twirls"]) for _, t in small)
    skipped = datasets.from_sessions([s for s, _ in small], "skip")
    ruled_out = sum(r["kind"] == "none" for s, _ in small for r in s.records("labels"))
    assert 0 < ruled_out and len(skipped) == (data.y != "none").sum() + ruled_out
    data.save(tmp_path / "w.npz")
    again = datasets.Windows.load(tmp_path / "w.npz")
    np.testing.assert_array_equal(again.X, data.X)
    assert (again.person == data.person).all() and again.synthetic


def test_labels_go_to_the_nearest_peak_once():
    assert datasets.label_peaks(np.array([1.0, 1.9, 5.0]), [1.8, 5.6], ["a", "b"]) == [None, "a", None]
    assert datasets.label_peaks(np.array([1.0, 1.9]), [1.4], ["a"]) == ["a", None]


MAPPING = {
    "time": {"column": "ms", "unit": "ms"}, "acc": {"columns": ["ax", "ay", "-az"], "unit": "m/s2", "at_rest": "up"},
    "gyro": {"columns": ["gx", "gy", "gz"], "unit": "deg/s"}, "label": {"column": "what", "map": {"FH": "forehand", "BH": "backhand", "idle": "none", "?": "skip"}},
    "person": "who",
}


def _recording(events):
    """One continuous recording at 120 Hz; events are (time, label)."""
    t = np.arange(0, 20, 1 / 120)
    f = pd.DataFrame({"ms": t * 1000, "ax": 9.80665, "ay": 0.0, "az": 9.80665, "gx": 0.0, "gy": 0.0, "gz": 0.0, "what": "", "who": "p1"})
    for at, label in events:
        f["gx"] += 900 * np.exp(-(((t - at) / 0.08) ** 2))
        f.loc[(np.abs(t - at) < 0.1), "what"] = label
    return f


def _load(tmp_path, frame, mapping):
    frame.to_csv(tmp_path / "x.csv", index=False)
    (tmp_path / "m.json").write_text(json.dumps(mapping))
    return datasets.from_csv([tmp_path / "x.csv"], datasets.load_mapping(tmp_path / "m.json"))


def test_continuous_csv(tmp_path):
    data, dropped = _load(tmp_path, _recording([(3, "FH"), (6, "BH"), (9, "idle"), (12, "?"), (19.8, "FH")]), MAPPING)
    assert data.y.tolist() == ["forehand", "backhand", "none"]
    assert dropped == {"too_short_or_gap": 1, "skipped_label": 1, "segment_without_label": 0}
    assert set(data.person) == {"p1"} and not data.synthetic
    x = data.X[0]
    np.testing.assert_allclose(x[:3, 0], [1, 0, -1], atol=1e-6)
    assert x[3].max() == pytest.approx(np.radians(900), rel=0.01) and abs(int(x[3].argmax()) - 60) <= 1


def test_segmented_csv(tmp_path):
    parts = []
    for i, label in enumerate(["FH", "BH"]):
        part = _recording([(10, label)]).iloc[1000:1400].assign(what=label, clip=i)
        parts.append(part)
    data, _ = _load(tmp_path, pd.concat(parts), MAPPING | {"segment": "clip"})
    assert data.y.tolist() == ["forehand", "backhand"]


@pytest.mark.parametrize("change,message", [
    ({"person": None}, "person"), ({"acc": MAPPING["acc"] | {"at_rest": "removed"}}, "at_rest"),
    ({"gyro": MAPPING["gyro"] | {"unit": "rpm"}}, "gyro.unit"), ({"label": {"column": "what", "map": {"FH": "smash"}}}, "smash"),
    ({"label": {"column": "what", "map": {"FH": "forehand"}}}, "no entry"), ({"time": {"column": "ms"}}, "time.unit"),
])
def test_bad_mappings_are_refused(tmp_path, change, message):
    with pytest.raises(ValueError, match=message):
        _load(tmp_path, _recording([(3, "FH"), (6, "BH")]), MAPPING | change)


def test_the_example_mapping_is_valid():
    path = cli.Path(cli.__file__).resolve().parents[1] / "examples" / "mapping.example.json"
    assert datasets.load_mapping(path)["person"]


def test_cli_reports_errors_plainly(tmp_path, capsys):
    assert cli.main(["analyse", str(tmp_path)]) == 1
    assert "no session folder" in capsys.readouterr().err
    with pytest.raises(formats.FormatError):
        formats.find_sessions([tmp_path])


def test_people_keep_their_name_across_files(tmp_path):
    """Player 1 read as 1 in one file and 1.0 in the next would sit on both sides of a split."""
    clip = _recording([(3, "FH")])
    for name, who in (("a", "1"), ("b", "1.0"), ("c", " 1 "), ("d", "007")):
        clip.assign(who=who).to_csv(tmp_path / f"{name}.csv", index=False)
    (tmp_path / "m.json").write_text(json.dumps(MAPPING))
    data, _ = datasets.from_csv(sorted(tmp_path.glob("*.csv")), datasets.load_mapping(tmp_path / "m.json"))
    assert data.person.tolist() == ["1", "1", "1", "007"]


@pytest.mark.parametrize("part", ["person", "session", "segment"])
def test_blank_names_are_refused(tmp_path, part):
    frame = _recording([(3, "FH")]).assign(group="g")
    frame.loc[5, "group"] = " "
    with pytest.raises(ValueError, match=f"1 rows have no {part}, first at line 7"):
        _load(tmp_path, frame, MAPPING | {part: "group"})


@pytest.mark.parametrize("change", [{"segment": "segment_id"}, {"session": "day"}, {"person": "player"},
                                    {"acc": MAPPING["acc"] | {"columns": ["ax", "ay", "-aZ"]}}])
def test_a_misspelt_column_is_an_error(tmp_path, change):
    with pytest.raises(ValueError, match="no column"):
        _load(tmp_path, _recording([(3, "FH")]), MAPPING | change)


def test_a_segment_without_a_label_is_not_a_non_stroke(tmp_path):
    parts = [_recording([(10, "FH")]).iloc[1000:1400].assign(what=label, clip=i) for i, label in enumerate(["FH", ""])]
    data, dropped = _load(tmp_path, pd.concat(parts), MAPPING | {"segment": "clip"})
    assert data.y.tolist() == ["forehand"] and dropped["segment_without_label"] == 1


def test_sessions_without_labels_are_skipped_aloud(small, tmp_path, capsys):
    folders = [shutil.copytree(s.path, tmp_path / s.id) for s, _ in small[:2]]
    (folders[0] / "labels.json").unlink()
    sessions = formats.find_sessions([tmp_path])
    data = datasets.from_sessions(sessions)
    assert set(data.session) == {folders[1].name}
    assert f"{folders[0].name} has no labels" in capsys.readouterr().out
    kept = recordings.usable(sessions, "scoring")
    assert [k.id for k in kept] == [folders[1].name] and "no labels" in capsys.readouterr().out


def test_the_other_wrist_is_left_out(small, tmp_path, capsys):
    folder = shutil.copytree(small[0][0].path, tmp_path / "s")
    info = json.loads((folder / "session.json").read_text())
    (folder / "session.json").write_text(json.dumps(info | {"watch_wrist": "left" if info["racket_hand"] == "right" else "right"}))
    assert recordings.usable(formats.find_sessions([folder]), "training") == []
    assert "not on the racket hand" in capsys.readouterr().out


def test_csv_sign_and_left_hand(tmp_path):
    frame = _recording([(3, "FH")])
    up, _ = _load(tmp_path, frame, MAPPING)
    down, _ = _load(tmp_path, frame, MAPPING | {"acc": MAPPING["acc"] | {"at_rest": "down"}})
    np.testing.assert_allclose(down.X[0, :3], -up.X[0, :3])
    left, _ = _load(tmp_path, frame, MAPPING | {"left_handed": ["p1"]})
    np.testing.assert_allclose(left.X[0], up.X[0] * np.array([-1, 1, 1, 1, -1, -1])[:, None])
    with pytest.raises(ValueError, match="left_handed names nobody"):
        _load(tmp_path, frame, MAPPING | {"left_handed": ["P1"]})


def _silent(tmp_path):
    """Arrays shaped like the published ones, with made-up motion."""
    t = np.arange(180) / 120
    swing = np.zeros((180, 6))
    swing[:, 2], swing[:, 3] = 9.80665, 900 * np.exp(-(((t - 1.0) / 0.08) ** 2))
    cut = np.zeros((3, 181, 6), np.float32)
    cut[:, 1:] = swing
    cut[:, 0, :2] = [[1, 3], [5, 3], [2, 4]]
    cut[2, 1:, 3] = 0  # no swing
    whole = np.zeros((1, 1201, 7), np.float32)
    whole[0, 0, :2] = 1200, 4
    whole[0, 1:, 2] = 9.80665
    for start, code in ((120, 8), (500, 2), (900, 0)):
        whole[0, 1 + start : 181 + start, :6], whole[0, 1 + start : 181 + start, 6] = swing, code
    for name, a in (("cls", cut), ("det", whole)):
        (tmp_path / f"{name}.pkl").write_bytes(pickle.dumps(a))
    return tmp_path / "cls.pkl", tmp_path / "det.pkl"


def test_silent_impact(tmp_path):
    cut, whole = map(silent_impact.read_array, _silent(tmp_path))
    data, dropped = silent_impact.clips(cut)
    assert data.y.tolist() == ["backhand", "overhead"] and dropped == {"no_swing": 1, "too_short": 0}
    assert set(data.person) == {"silent-03"} and data.credits == (silent_impact.CREDIT,)
    np.testing.assert_allclose(data.X[0, 2], 1, rtol=1e-5)
    assert data.X[0, 3].argmax() == 60 and data.X[0, 3].max() == pytest.approx(np.radians(900), rel=1e-3)
    (r,) = silent_impact.sessions(whole)
    assert r.person == "silent-04" and r.label_kinds == ["overhead", "other"]
    assert datasets.from_recordings([r]).y.tolist() == ["overhead", "none"], "a stroke of unsure kind teaches nothing"
    assert silent_impact.sessions(whole, guess=True)[0].label_kinds == ["overhead", "forehand"]
    e = evaluate.end_to_end(r, lambda x: np.tile([0, 0, 0, 0, 1.0, 0], (len(x), 1)), config.MODEL_CLASSES)
    assert (e["labels"], e["reported"], e["named_right"], e["other_labels"], e["other_reported"], e["peaks"]) == (1, 2, 1, 1, 1, 3)
    assert e["kinds"]["overhead"] == {"labels": 1, "named": 2, "right": 1, "named_other": 1}
    k = evaluate.total([e])["kinds"]["overhead"]
    assert (k["recall"], k["precision"], k["precision_worst"]) == (1, 1 / 2, pytest.approx(1 / 3))


def test_silent_impact_from_the_command_line(tmp_path, capsys):
    cut, whole = _silent(tmp_path)
    assert cli.main(["dataset", "--silent-impact", str(cut), str(whole), "--out", str(tmp_path / "w.npz")]) == 0
    assert "5 windows, 2 people" in capsys.readouterr().out
    assert datasets.Windows.load(tmp_path / "w.npz").credits == (silent_impact.CREDIT,)


def test_a_pickle_that_runs_code_is_refused(tmp_path):
    (tmp_path / "bad.pkl").write_bytes(pickle.dumps(print))
    with pytest.raises(pickle.UnpicklingError, match="refused"):
        silent_impact.read_array(tmp_path / "bad.pkl")
