"""Synthetic sessions have known answers: the pipeline must find them again."""

import json
import shutil
import subprocess

import numpy as np
import pytest

from tennis_tracking import cli, datasets, eda, figures, fixtures, formats, pipeline, report, stats, synth, track

FIXTURES = cli.FIXTURES


def test_same_seed_same_session(tmp_path):
    settings = synth.Settings(strokes=8)
    a, b = (synth.make_session(tmp_path / k, 5, settings=settings) for k in "ab")
    assert a["session_id"] == b["session_id"]
    for path in sorted((tmp_path / "a").rglob("*.*")):
        assert path.read_bytes() == (tmp_path / "b" / path.relative_to(tmp_path / "a")).read_bytes(), path.name


def test_clock_is_recovered(small):
    for s, truth in small:
        q, clock = s.sync(), truth["clock"]
        assert q["status"] == "ok"
        for t in (truth["strokes"][0]["t_watch"], truth["strokes"][-1]["t_watch"]):
            assert q["a"] * t + q["b"] == pytest.approx(clock["a"] * t + clock["b"], abs=0.03)
        found = [p["t_watch"] for p in q["anchors"]]
        np.testing.assert_allclose(found, np.ravel(truth["claps_watch"]), atol=0.03)


def test_strokes_and_ids_are_recovered(small):
    for s, truth in small:
        by_id = {k["event_id"]: k for k in s.strokes()["strokes"]}
        assert len(by_id) == len(truth["strokes"]) + len(truth["twirls"])
        for want in truth["strokes"]:
            got = by_id[want["event_id"]]
            assert got["t_watch"] == pytest.approx(want["t_watch"], abs=0.08)
            assert got["peak_dps"] == pytest.approx(want["peak_dps"], rel=0.05)
            assert got["kind"] == "unknown"


def test_shot_table_matches_the_truth(small):
    speeds, truths = [], []
    for s, truth in small:
        rows = {r.event_id: r for r in pipeline.load_rows(s)}
        for want in truth["strokes"]:
            r = rows[want["event_id"]]
            assert r.kind == want["kind"]
            assert r.depth_m == pytest.approx(want["depth_m"], abs=0.5)
            speeds.append(r.run_mps)
            truths.append(want["run_mps"])
    assert np.median(np.abs(np.array(speeds) - truths)) < 0.25
    confused = [{track.movement(a), track.movement(b)} == {"standing", "running"} for a, b in zip(speeds, truths)]
    assert not any(confused)


def test_analyse_never_touches_what_a_person_or_the_watch_wrote(small, tmp_path):
    source, _ = small[0]
    s = formats.Session(shutil.copytree(source.path, tmp_path / "s"))
    kept = [p for p in s.path.rglob("*.*") if p.name not in ("strokes.json", "sync.json", "shots.csv")]
    before = {p: p.read_bytes() for p in kept}
    first = s.strokes()
    pipeline.analyse(s)
    assert {p: p.read_bytes() for p in kept} == before
    assert s.strokes() == first
    # Ids survive even when the labels that gave them are gone.
    s.write("labels", [])
    pipeline.analyse(s)
    assert [k["event_id"] for k in s.strokes()["strokes"]] == [k["event_id"] for k in first["strokes"]]


def test_the_phones_clock_match_is_kept_unless_asked(small, tmp_path):
    source, _ = small[0]
    s = formats.Session(shutil.copytree(source.path, tmp_path / "s"))
    mine = s.sync() | {"b": 1.0}
    s.write("sync", mine)
    pipeline.analyse(s)
    assert s.sync()["b"] == 1.0
    pipeline.analyse(s, redo_sync=True)
    assert s.sync()["b"] != 1.0


def _copy(small, tmp_path, k=0):
    source, truth = small[k]
    return formats.Session(shutil.copytree(source.path, tmp_path / f"s{k}")), truth


def test_without_sound_nothing_is_stored_and_a_failed_match_is_tried_again(small, tmp_path, capsys):
    s, _ = _copy(small, tmp_path)
    (s.path / "audio.wav").rename(tmp_path / "audio.wav")
    (s.path / "sync.json").unlink()
    rows = pipeline.analyse(s)
    assert s.sync() is None and "no readable sound" in capsys.readouterr().err
    assert all(k["t_video"] is None for k in s.strokes()["strokes"])
    assert rows and all(r.depth_m is None and r.run_mps is None and r.minute >= 0 for r in rows)
    text = report.answer_player([s])["sentences"]
    assert "cú không có vị trí" in text["BQ2"] and text["BQ2"].startswith("Chưa rõ") and "Khớp giờ" in text
    s.write("sync", {"a": 1.0, "b": 0.0, "status": "failed", "holdout_error_s": None, "anchors": [], "stroke_offset_s": None})
    (tmp_path / "audio.wav").rename(s.path / "audio.wav")
    pipeline.analyse(s)
    assert s.sync()["status"] == "ok"


def test_a_worse_clock_match_never_replaces_a_better_one(small, tmp_path, capsys):
    s, _ = _copy(small, tmp_path)
    before = s.sync()
    rate, x = pipeline.media.wavfile.read(s.path / "audio.wav")
    pipeline.media.wavfile.write(s.path / "audio.wav", rate, x * 0)
    pipeline.analyse(s, redo_sync=True)
    assert s.sync() == before and "keeping the stored one" in capsys.readouterr().err


def test_a_clock_match_that_failed_later_clears_old_positions(small, tmp_path):
    s, _ = _copy(small, tmp_path)
    assert any(r.depth_m is not None for r in pipeline.load_rows(s))
    s.write("sync", s.sync() | {"status": "failed"})
    assert all(r.t_video is None and r.depth_m is None for r in pipeline.load_rows(s))


def test_analyse_without_a_model_keeps_the_phones_kinds(small, tmp_path):
    s, _ = _copy(small, tmp_path)
    s.write("labels", [])
    found = s.strokes()
    found["strokes"].pop(0)
    for k in found["strokes"]:
        k |= {"kind": "backhand", "confidence": 0.93}
    s.write("strokes", found | {"model_version": "phone-1"})
    pipeline.analyse(s)
    again = s.strokes()
    assert again["model_version"] == "phone-1"
    assert [(k["kind"], k["confidence"]) for k in again["strokes"]] == [("unknown", 0.0)] + [("backhand", 0.93)] * len(found["strokes"])


def test_ids_survive_strokes_found_in_another_way(small, tmp_path):
    s, _ = _copy(small, tmp_path)
    found = s.strokes()
    ids = [k["event_id"] for k in found["strokes"]]
    moved = [k | {"t_watch": k["t_watch"] + 0.6} for k in found["strokes"]]
    for version, kept in (("other", True), (found["model_version"], False)):
        s.write("strokes", found | {"model_version": version, "strokes": moved})
        s.write("labels", [])
        s.write("outcomes", [])
        again = pipeline.find_strokes(s, s.motion(), s.sync(), predict=lambda w: np.full((len(w), 7), 1 / 7), model_version=found["model_version"])
        assert ([k["event_id"] for k in again["strokes"]] == ids) == kept


def test_outcomes_survive_new_ids_and_lost_ones_are_reported(small, tmp_path, capsys):
    s, truth = _copy(small, tmp_path)
    outcomes = [r | {"event_id": f"phone-{i}"} for i, r in enumerate(s.records("outcomes"))]
    s.write("outcomes", outcomes)
    s.write("labels", [])
    (s.path / "strokes.json").unlink()
    rows = pipeline.analyse(s)
    assert sum(r.outcome is not None for r in rows) == len(truth["strokes"])
    assert "outcomes match no stroke" not in capsys.readouterr().err
    s.write("outcomes", [{k: v for k, v in r.items() if k != "t_watch"} | {"event_id": f"gone-{i}"} for i, r in enumerate(outcomes)])
    pipeline.analyse(s)
    n = len(outcomes)
    assert f"{n} of {n} outcomes match no stroke" in capsys.readouterr().err
    answer = report.answer_player([s])
    assert answer["lost_outcomes"] == n and answer["sentences"]["Cảnh báo"].startswith(f"{n} kết quả")


def test_hand_added_strokes_count_in_blocks_and_on_the_court(small, tmp_path):
    s, truth = _copy(small, tmp_path)
    whole = report.answer_player([s])["numbers"]
    found = s.strokes()
    dropped = {k["event_id"] for k in truth["strokes"][::3]}
    s.write("strokes", found | {"strokes": [k for k in found["strokes"] if k["event_id"] not in dropped]})
    part = report.answer_player([s])["numbers"]
    assert whole["BQ7"].keys() == part["BQ7"].keys() and part["BQ7"]
    for k in whole["BQ7"]:
        assert part["BQ7"][k]["strokes"] == whole["BQ7"][k]["strokes"] > 0
    rows = pipeline.load_rows(s)
    assert len(report._spots(s, rows)) == len(rows) == len(truth["strokes"]) + len(truth["twirls"]) - sum(r["kind"] == "none" for r in s.records("labels"))


def test_blocks_without_a_trial_are_not_dropped_silently(small, tmp_path):
    s, _ = _copy(small, tmp_path)
    blocks = [{k: v for k, v in b.items() if k != "trial_id"} for b in s.records("blocks")]
    s.write("blocks", blocks)
    assert f"{len(blocks)} lượt không ghi thuộc thử nghiệm nào" in report.answer_player([s])["sentences"]["BQ7"]


def test_unchecked_clocks_are_named_in_every_answer_that_uses_them(small, tmp_path):
    sessions = [_copy(small, tmp_path, k)[0] for k in (0, 1)]
    assert not any("chưa kiểm được giờ" in t for t in report.answer_player(sessions)["sentences"].values())
    sessions[0].write("sync", sessions[0].sync() | {"status": "unverified"})
    text = report.answer_player(sessions)["sentences"]
    for key in ("BQ2", "BQ4", "BQ5", "BQ7", "BQ8"):
        assert "1 trên 2 buổi chưa kiểm được giờ" in text[key], key


def test_the_other_wrist_adjusts_bq4_but_gives_no_swing_speed(tmp_path):
    truths = synth.make_many(tmp_path, 1, 11, 5, synth.Settings(strokes=70, forehand_share=0.9, audio=False))
    sessions = [formats.Session(t["folder"]) for t in truths]
    for s, t in zip(sessions, truths):
        s.write("sync", {"a": t["clock"]["a"], "b": t["clock"]["b"], "status": "ok", "holdout_error_s": 0.0, "anchors": [], "stroke_offset_s": None})
        pipeline.analyse(s)
    before = report.answer_player(sessions)
    assert before["numbers"]["BQ6"]["swing"]["verdict"] != "not_enough" and before["numbers"]["BQ4"]["n"] >= 240
    for s in sessions:
        s.write("session", s.info | {"watch_wrist": "left"})
    after = report.answer_player([formats.Session(s.path) for s in sessions])
    assert after["numbers"]["BQ4"] == before["numbers"]["BQ4"]
    assert after["numbers"]["BQ3"]["forehand"]["n"] == 0 and after["numbers"]["BQ6"]["swing"]["verdict"] == "not_enough"
    assert "Watch không đeo ở tay cầm vợt" in after["sentences"]["BQ3"]
    assert "°/s" not in after["sentences"]["BQ3"] + after["sentences"]["BQ6"]


def test_the_other_wrist_has_its_own_model(small, tmp_path):
    s, truth = _copy(small, tmp_path, 0)
    s.write("session", s.info | {"watch_wrist": "left"})
    s = formats.Session(s.path)

    def predict(x):  # a stroke is centred when the turn is strongest in the middle
        middle = np.linalg.norm(x[:, 3:, 57:64], axis=1).max(axis=1).clip(0, 12) / 12
        p = np.zeros((len(x), 6))
        p[:, 1], p[:, 5] = middle, 1 - middle
        return p

    def racket_model(x):
        raise AssertionError("the racket model must not be asked")

    pipeline.analyse(s, racket_model, model_version="racket", other=(predict, "other"))
    found = s.strokes()
    assert found["model_version"] == "other" and {k["kind"] for k in found["strokes"]} == {"backhand"}
    at = np.array([k["t_watch"] for k in found["strokes"]])
    assert np.mean([np.abs(at - q["t_watch"]).min() < 0.3 for q in truth["strokes"]]) > 0.9
    pipeline.analyse(s)  # without a model: what was found stays
    assert s.strokes()["strokes"] == found["strokes"]


def test_no_answer_calls_an_unseen_difference_normal():
    fit = {"ci_low": -1.0, "ci_high": 1.0}
    r = {"verdict": "no_difference_seen", "n": 300, "n_running": 100, "n_standing": 200, "sessions": 4, "depth": fit}
    b7 = {"done": 26, "planned": 26, "verdict": "unclear", "p": 0.4, "blocks_old": 13, "blocks_new": 13, "strokes": 260}
    b6 = {"verdict": "usual", "value": 0.6, "median": 0.62, "strokes": 40, "n": 5, "history_strokes": 200}
    for text in (report.bq4(r), report.bq5("cross", r, r), report.bq6("Tỷ lệ", b6, report._pct), report.bq7("cross", b7)):
        assert "hưa thấy" in text and "bình thường" not in text


def test_advice_promises_nothing_and_a_lost_trial_is_no_reason_to_stop():
    r = {"verdict": "more_misses", "n": 300, "n_running": 100, "n_standing": 200, "running_rate": 0.4, "standing_rate": 0.2, "depth": {"ci_low": -1.0, "ci_high": 1.0},
         "n_recorded": 360, "n_unsure": 10, "without_position": 50, "available": 310, "next_look": 480}
    text = report.bq4(r)
    assert "chưa biết cái nào gây ra" in text and "50 trên 350" in text and "480 cú, hiện có 310" in text
    advice = report.bq8({"factor": "running", "n_running": 100, "saved": 20.0}, r)
    assert "không phải đứng yên" in advice and "bớt" not in advice and "20" not in advice
    lost = report.bq7("x", {"done": 26, "planned": 26, "verdict": "worse", "p": 0.01, "blocks_old": 13, "blocks_new": 13, "strokes": 260, "new_rate": 0.5, "old_rate": 0.7})
    assert "chưa tốt hơn lúc này" in lost and "Chỉ đếm bóng vào sân" in lost


def test_sessions_are_compared_within_one_drill(tmp_path):
    truths = synth.make_many(tmp_path, 1, 3, 5, synth.Settings(strokes=50, forehand_share=0.9, audio=False))
    sessions = [formats.Session(t["folder"]) for t in truths]
    for s in sessions:
        pipeline.analyse(s)
    history = lambda: report.answer_player([formats.Session(s.path) for s in sessions])["numbers"]["BQ6"]["in_rate"]["n"]
    assert history() == 2
    sessions[0].write("session", sessions[0].info | {"drill": "other"})
    assert history() == 1
    sessions[2].write("session", sessions[2].info | {"drill": None})
    assert history() == 0


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg is not installed")
def test_sound_of_a_video_file(small, tmp_path):
    source, truth = small[0]
    s = formats.Session(shutil.copytree(source.path, tmp_path / "s"))
    done = subprocess.run(["ffmpeg", "-v", "error", "-i", str(s.path / "audio.wav"), "-c:a", "pcm_s16le", str(s.path / "video.mov")])
    assert done.returncode == 0
    (s.path / "audio.wav").unlink()
    pipeline.analyse(s, redo_sync=True)
    assert s.sync()["status"] == "ok"


def test_a_gap_makes_the_window_unknown(tmp_path):
    settings = synth.Settings(strokes=6)
    whole = synth.make_session(tmp_path / "a", 9, settings=settings)
    second = whole["strokes"][2]["t_watch"] - formats.Session(whole["folder"]).manifest()["first_t"]
    settings.gap_at = second + 0.2
    cut = formats.Session(synth.make_session(tmp_path / "b", 9, settings=settings)["folder"])
    assert len(cut.manifest()["gaps"]) == 1
    motion = cut.motion()
    assert (motion["flags"] & 1).sum() == 1

    def certain(x):
        return np.tile([1.0, 0, 0, 0, 0, 0], (len(x), 1))

    pipeline.analyse(cut, certain)
    kinds = {k["event_id"]: k["kind"] for k in cut.strokes()["strokes"]}
    assert kinds[whole["strokes"][2]["event_id"]] == "unknown"
    assert kinds[whole["strokes"][3]["event_id"]] == "forehand"


def test_report_sentences_have_counts_and_admit_ignorance(small):
    for answer in report.answer_all([s for s, _ in small]).values():
        assert answer["synthetic"]
        assert set(answer["sentences"]) == set(report.QUESTIONS)
        for key, text in answer["sentences"].items():
            assert any(c.isdigit() for c in text), key
        for key in ("BQ4", "BQ5", "BQ6", "BQ7", "BQ8"):
            assert "chưa rõ" in answer["sentences"][key].lower()
            assert "%" not in answer["sentences"][key]
        assert "DỰNG SẴN" in report.render("x", answer)


def test_effects_are_recovered_with_enough_data(tmp_path):
    settings = synth.Settings(strokes=130, run_effect=1.6, trial_effect=-1.5, audio=False)
    truths = synth.make_many(tmp_path, 1, 8, 2, settings)
    sessions = [formats.Session(t["folder"]) for t in truths]
    for s, t in zip(sessions, truths):
        s.write("sync", {"a": t["clock"]["a"], "b": t["clock"]["b"], "status": "ok", "holdout_error_s": 0.0, "anchors": [], "stroke_offset_s": None})
        pipeline.analyse(s)
    n = report.answer_player(sessions)["numbers"]
    assert n["BQ4"]["verdict"] == "more_misses" and n["BQ4"]["ci_low"] < 1.6 < n["BQ4"]["ci_high"]
    assert n["BQ7"]["synthetic-1-trial"]["verdict"] == "works"
    assert n["BQ8"]["saved"] > 0


# EDA -------------------------------------------------------------------------------------

def test_eda_answers_every_question(small, tmp_path):
    answers = figures.write_report(eda.from_sessions([s for s, _ in small]), tmp_path)
    assert [a["question"] for a in answers] == list(eda.QUESTIONS)
    assert all(a["known"] and any(c.isdigit() for c in a["sentence"]) for a in answers)
    assert len(list(tmp_path.glob("*.png"))) == 8
    text = (tmp_path / "report.md").read_text(encoding="utf-8")
    assert text.count("data:image/png;base64,") == 8 and "DỰNG SẴN" in text
    numbers = json.loads((tmp_path / "numbers.json").read_text(encoding="utf-8"))
    strokes = sum(len(t["strokes"]) for _, t in small)
    counts = numbers["answers"][2]["counts"]
    assert sum(v for k, v in counts.items() if k != "none") == strokes
    assert counts["none"] == sum(len(t["twirls"]) for _, t in small)
    ruled_out = sum(r["kind"] == "none" for s, _ in small for r in s.records("labels"))
    assert numbers["answers"][6]["peaks_without_label"] == counts["none"] - ruled_out


def test_eda_finds_a_gap(tmp_path):
    t = synth.make_session(tmp_path, 1, settings=synth.Settings(strokes=8, gap_at=20.0))
    answer = eda.gaps(eda.from_sessions([formats.Session(t["folder"])]))
    assert answer["gaps"] == 1 and "sửa app" in answer["sentence"]


def test_eda_on_a_windows_file_says_what_it_cannot_know(small, tmp_path):
    data = datasets.from_sessions([s for s, _ in small])
    answers = figures.write_report(eda.from_windows(data), tmp_path)
    unknown = {a["id"] for a in answers if not a["known"]}
    assert unknown == {"gaps", "trust"}
    assert all(a["sentence"].startswith("Chưa rõ") for a in answers if not a["known"])


# Fixtures --------------------------------------------------------------------------------

def test_committed_fixtures_are_current(tmp_path):
    names = [p.name for p in fixtures.write_all(tmp_path)]
    assert names == [f"{k}.json" for k in ("motion", "peaks", "window", "claps", "sync", "homography", "track", "miss", "trial", "unusual", "scan", "web-export", "hands", "plays", "wrist", "groups", "advice", "health", "recovery", "questions")]
    for name in names:
        fresh, stored = (json.loads((folder / name).read_text(encoding="utf-8")) for folder in (tmp_path, FIXTURES))
        _same(fresh, stored, name)
    assert sum((FIXTURES / n).stat().st_size for n in names) < 3_100_000


def _same(a, b, where):
    """Another CPU or numpy may change the last digits, nothing more."""
    if isinstance(a, dict):
        assert a.keys() == b.keys(), where
        for k in a:
            _same(a[k], b[k], f"{where}.{k}")
    elif isinstance(a, list):
        assert len(a) == len(b), where
        for i, (x, y) in enumerate(zip(a, b)):
            _same(x, y, where)
    elif isinstance(a, float):
        assert a == pytest.approx(b, abs=1e-7, rel=1e-9), where
    else:
        assert a == b, where


def test_fixtures_reach_every_verdict():
    read = lambda n: json.loads((FIXTURES / f"{n}.json").read_text(encoding="utf-8"))  # noqa: E731
    assert {c["expected"]["verdict"] for c in read("miss")["cases"]} == {"too_many_unsure", "not_enough", "more_misses", "fewer_misses", "no_difference_seen"}
    assert {c["expected"]["verdict"] for c in read("trial")["cases"]} == {"works", "worse", "unclear", "not_enough"}
    assert {c["expected"]["status"] for c in read("sync")["cases"]} == {"ok", "unverified", "failed"}
    rows = read("miss")["cases"][0]["rows"]
    assert stats.miss_analysis([report.pipeline.shots.ShotRow(**r) for r in rows])["n"] == read("miss")["cases"][0]["expected"]["n"]


def test_keys_left_out_by_the_phone_read_as_empty(small, tmp_path):
    """Swift may omit a nil value instead of writing null."""
    source, _ = small[0]
    s = formats.Session(shutil.copytree(source.path, tmp_path / "s"))
    drop = lambda records: [{k: v for k, v in r.items() if v is not None} for r in records]  # noqa: E731
    strokes = s.strokes()
    for k in strokes["strokes"][:5]:
        k["t_video"] = None
    (s.path / "sync.json").unlink()  # so that the stored video times are used
    before = strokes | {"strokes": drop(strokes["strokes"])}
    s.write("strokes", before)
    for name in ("positions", "blocks"):
        s.write(name, drop(s.records(name)))
    answer = report.answer_player([s])
    assert answer["numbers"]["BQ2"]["without_position"] >= 1


def test_a_stroke_is_filmed_between_two_pictures_that_follow_closely(small, tmp_path):
    """The same numbers as `PlaysTests.testSpansOfAFilm` of the app."""
    shutil.copy(small[0][0].path / "session.json", tmp_path)
    (tmp_path / "frames.tfrm").write_bytes(formats.encode_frames([0, 0.1, 0.2, 5, 5.1, 6.1, 9]))
    formats.write_json(tmp_path / "sync.json", {"a": 1.0, "b": 0.0, "status": "ok"})
    at = (-0.1, 0, 0.15, 0.2, 3, 5.05, 5.6, 9, 9.1)
    assert [pipeline.film_spans(formats.Session(tmp_path))(t) for t in at] == [False, True, True, True, False, True, False, True, False]
    formats.write_json(tmp_path / "film.json", {"keeps": "thinned"})
    assert pipeline.film_spans(formats.Session(tmp_path))(5.6)
    formats.write_json(tmp_path / "sync.json", {"a": 1.0, "b": 0.0, "status": "failed"})
    assert not pipeline.film_spans(formats.Session(tmp_path))(5.05)
