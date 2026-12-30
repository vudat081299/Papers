import shutil
import struct
import zlib

import numpy as np
import pytest

from tennis_tracking import formats


def test_header_layout(samples):
    data = formats.encode_motion(samples[:3], 7)
    assert len(data) == 32 + 3 * 64
    assert data[:4] == b"TMOT"
    assert struct.unpack_from("<HHHH", data, 4) == (1, 32, 64, 0)
    assert struct.unpack_from("<II", data, 12) == (7, 3)
    assert struct.unpack_from("<d", data, 20)[0] == samples["t"][0]
    assert struct.unpack_from("<I", data, 28)[0] == zlib.crc32(data[32:])
    assert struct.unpack_from("<d", data, 32)[0] == samples["t"][0]


def test_motion_round_trip(samples):
    decoded, index, closed = formats.decode_motion(formats.encode_motion(samples, 2))
    assert (index, closed) == (2, True)
    assert decoded.tobytes() == samples.tobytes()


def test_absent_groups_leave_the_file(samples):
    absent = formats.absent_groups(["acc", "gravity"])
    data = formats.encode_motion(samples[:4], 1, absent=absent)
    assert struct.unpack_from("<HH", data, 8) == (40, 0b0101) and len(data) == 32 + 4 * 40
    assert formats.motion_absent(data) == absent
    decoded, _, _ = formats.decode_motion(data)
    np.testing.assert_array_equal(decoded["gyro"], samples["gyro"][:4])
    assert not decoded["acc"].any()
    with pytest.raises(formats.FormatError):
        formats.decode_motion(data[:10] + b"\x01\x00" + data[12:])  # one group absent, but samples of two less
    with pytest.raises(formats.FormatError):
        formats.decode_motion(data[:10] + b"\x10\x00" + data[12:])


def test_recovery_keeps_what_the_manifest_alone_knows(tmp_path, samples):
    absent = formats.absent_groups(["quat"])
    heart = [{"t": 101.0, "bpm": 99}]
    formats.write_motion(tmp_path, "s", samples, absent=absent, heart=heart, clock_offset=7.0)
    path = formats.chunk_path(tmp_path, 2)
    last = formats.decode_motion(path.read_bytes())[0]
    path.write_bytes(formats.encode_motion(last, 2, closed=False, absent=absent))
    (tmp_path / "motion" / "vitals.partial.json").write_text('{"heart": [{"t": 101.0, "bpm": 99}, {"t": 106.0, "bpm": 101}], "workout_kcal": 3, "energy_kcal": 3}')
    m = formats.recover_motion(tmp_path, "s")
    assert len(m["heart"]) == 2 and m["clock_offset"] == 7.0 and m["energy_kcal"] == 3 and "workout_kcal" not in m
    assert formats.motion_absent(path.read_bytes()) == absent and m["sample_count"] == len(samples)


def test_open_chunk_drops_the_partial_sample(samples):
    data = formats.encode_motion(samples[:10], 0, closed=False)
    decoded, _, closed = formats.decode_motion(data[:-1])
    assert not closed and len(decoded) == 9


@pytest.mark.parametrize("damage", [
    lambda d: d[:-64], lambda d: d + b"\0" * 64, lambda d: d[:-1] + bytes([d[-1] ^ 1]), lambda d: b"XXXX" + d[4:], lambda d: d[:20],
])
def test_damaged_closed_chunk_is_an_error(samples, damage):
    with pytest.raises(formats.FormatError):
        formats.decode_motion(damage(formats.encode_motion(samples[:10], 0)))


def test_chunks_manifest_and_gaps(tmp_path, samples):
    samples["t"] = 50 + np.arange(1500) * 0.045
    samples["t"][700:] += 1.0
    m = formats.write_motion(tmp_path, "s", samples, 100.0, marks=[60.0])
    assert m["sample_count"] == 1500 and sum(c["count"] for c in m["chunks"]) == 1500
    assert [g["after_seq"] for g in m["gaps"]] == [699] and m["gaps"][0]["seconds"] == pytest.approx(1.045)
    assert formats.read_motion(tmp_path).tobytes() == samples.tobytes()


def test_recovery_after_a_crash(tmp_path, samples):
    formats.write_motion(tmp_path, "s", samples)
    paths = sorted((tmp_path / "motion").glob("*.tmot"))
    assert len(paths) == 3
    last, _, _ = formats.decode_motion(paths[-1].read_bytes())
    paths[-1].write_bytes(formats.encode_motion(last, 2, closed=False)[:-10])
    (tmp_path / "motion" / "chunk-00003.tmot").write_bytes(b"TMOT")
    opened = paths[-1].read_bytes()
    (tmp_path / "motion" / "manifest.json").unlink()
    m = formats.recover_motion(tmp_path, "s")
    assert m["sample_count"] == 1499 and len(m["chunks"]) == 3
    assert m["chunks"][-1]["crc32"] == zlib.crc32(paths[-1].read_bytes()[32:])
    assert len(formats.read_motion(tmp_path)) == 1499
    assert (tmp_path / "motion" / "chunk-00002.tmot.bak").read_bytes() == opened
    before = sorted(p.name for p in (tmp_path / "motion").iterdir())
    assert formats.recover_motion(tmp_path, "s") == m
    assert sorted(p.name for p in (tmp_path / "motion").iterdir()) == before


def _snapshot(folder):
    return {p.name: p.read_bytes() for p in (folder / "motion").iterdir()}


@pytest.mark.parametrize("index", [1, 2])
def test_recover_refuses_when_a_chunk_has_not_arrived(tmp_path, samples, index):
    formats.write_motion(tmp_path, "s", samples)
    formats.chunk_path(tmp_path, index).unlink()
    before = _snapshot(tmp_path)
    with pytest.raises(formats.FormatError, match=rf"\[{index}\] are missing"):
        formats.recover_motion(tmp_path, "s")
    assert _snapshot(tmp_path) == before
    (tmp_path / "motion" / "manifest.json").unlink()
    if index == 1:  # without a manifest a hole in the numbers still shows
        with pytest.raises(formats.FormatError, match="missing"):
            formats.recover_motion(tmp_path, "s")


def test_recover_refuses_fewer_samples_than_the_manifest_lists(tmp_path, samples):
    formats.write_motion(tmp_path, "s", samples)
    path = formats.chunk_path(tmp_path, 2)
    path.write_bytes(formats.encode_motion(formats.decode_motion(path.read_bytes())[0][:50], 2))
    before = _snapshot(tmp_path)
    with pytest.raises(formats.FormatError, match="the manifest lists"):
        formats.recover_motion(tmp_path, "s")
    assert _snapshot(tmp_path) == before


def test_recover_cuts_a_zero_filled_tail(tmp_path, samples):
    formats.write_motion(tmp_path, "s", samples)
    path = formats.chunk_path(tmp_path, 2)
    last = formats.decode_motion(path.read_bytes())[0]
    path.write_bytes(formats.encode_motion(last, 2, closed=False) + bytes(64 * 50))
    (tmp_path / "motion" / "manifest.json").unlink()
    m = formats.recover_motion(tmp_path, "s")
    assert m["sample_count"] == 1500 and m["last_t"] == samples["t"][-1]
    assert formats.read_motion(tmp_path).tobytes() == samples.tobytes()


def test_recover_sets_a_damaged_chunk_aside_and_shows_the_hole(tmp_path, samples):
    samples["t"] = 100 + np.arange(1500) * 0.045  # no gaps of its own
    samples["t"][1000:] += 60
    formats.write_motion(tmp_path, "s", samples)
    count = len(list((tmp_path / "motion").glob("*.tmot")))
    assert count >= 3
    parts = [formats.decode_motion(formats.chunk_path(tmp_path, i).read_bytes())[0] for i in range(count)]
    path = formats.chunk_path(tmp_path, 1)
    data = bytearray(path.read_bytes())
    data[500] ^= 1
    path.write_bytes(data)
    m = formats.recover_motion(tmp_path, "s")
    assert (tmp_path / "motion" / "chunk-00001.tmot.corrupt").read_bytes() == data
    assert [c["index"] for c in m["chunks"]] == list(range(count - 1))
    assert any(g["after_seq"] == parts[0]["seq"][-1] for g in m["gaps"])
    assert (tmp_path / "motion" / "manifest.json.bak").exists()
    assert len(formats.read_motion(tmp_path)) == 1500 - len(parts[1]) == m["sample_count"]


def test_two_folders_with_one_session_are_refused(small, tmp_path):
    source, _ = small[0]
    a, b = tmp_path / source.id, tmp_path / "backup"
    shutil.copytree(source.path, a)
    shutil.copytree(source.path, b)
    with pytest.raises(formats.FormatError) as error:
        formats.find_sessions([tmp_path])
    assert str(a) in str(error.value) and str(b) in str(error.value)
    assert len(formats.find_sessions([a, a])) == 1


def test_missing_chunk_is_an_error(tmp_path, samples):
    formats.write_motion(tmp_path, "s", samples)
    formats.chunk_path(tmp_path, 1).unlink()
    with pytest.raises(formats.FormatError, match="expected chunk 1"):
        formats.read_motion(tmp_path)


def test_frame_times():
    t = np.arange(5) / 60 + 1e5
    data = formats.encode_frames(t)
    assert len(data) == 16 + 40
    np.testing.assert_array_equal(formats.decode_frames(data), t)
    unfinished = data[:8] + b"\0" * 8 + data[16:-3]
    np.testing.assert_array_equal(formats.decode_frames(unfinished), t[:4])
    with pytest.raises(formats.FormatError):
        formats.decode_frames(data[:-8])


def test_json_is_replaced_whole_and_rejects_nan(tmp_path):
    path = tmp_path / "a.json"
    formats.write_json(path, {"x": 1})
    with pytest.raises(ValueError):
        formats.write_json(path, {"x": float("nan")})
    assert formats.read_json(path) == {"x": 1}


def test_session_files_have_the_spec_keys(small):
    s, _ = small[0]
    assert s.synthetic
    assert set(s.info) == {"schema", "session_id", "player_id", "racket_hand", "watch_wrist", "started_at", "watch_model", "phone_model", "drill"}
    assert set(s.manifest()) == {"session_id", "sample_rate", "sample_count", "first_t", "last_t", "gaps", "marks", "chunks", "device", "heart", "energy_kcal", "distance_m"}
    assert set(s.manifest()["device"]) == {"id", "kind", "maker", "model", "os", "placement", "axes", "note", "channels"}
    assert all(set(c) == {"name", "unit", "rate_hz", "limit"} for c in s.manifest()["device"]["channels"])
    assert set(s.film()) == {"device", "keeps", "from_t", "to_t"}
    assert set(s.plays()) == {"config", "hits", "plays"} and set(s.plays()["plays"][0]) == {"start_t", "end_t", "hits", "strokes", "sure"}
    assert set(s.sync()) == {"a", "b", "status", "holdout_error_s", "anchors", "stroke_offset_s"}
    assert set(s.strokes()["strokes"][0]) == {"event_id", "t_watch", "t_video", "peak_dps", "kind", "confidence"}
    assert set(s.records("labels")[0]) == {"event_id", "t_watch", "kind", "deleted", "author", "updated_at"}
    assert set(s.records("outcomes")[0]) == {"event_id", "t_watch", "outcome", "updated_at"}
    assert set(s.records("positions")[0]) == {"t_video", "x", "y", "seen"}
    assert set(s.records("blocks")[0]) == {"block_id", "trial_id", "start_t", "end_t", "drill", "arm", "planned_strokes", "planned_blocks"}
    assert set(s.records("calibration")[0]) == {"valid_from", "image_width", "image_height", "points", "homography", "rms_m"}
    assert s.records("calibration")[0]["rms_m"] < 0.2
