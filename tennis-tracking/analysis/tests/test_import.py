import json

import numpy as np
import pandas as pd
import pytest

from tennis_tracking import cli, detect, devices, formats, pipeline, webexport

G = 9.80665


@pytest.fixture
def files(tmp_path):
    """Ten seconds at 100/s with two swings, in m/s2 and rad/s, without gravity and attitude."""
    t = np.arange(1000) / 100
    swing = sum(np.exp(-(((t - c) / 0.05) ** 2)) for c in (3.0, 7.0)) * 20
    table = pd.DataFrame({"t": t + 50, "note": "x", "rotation_x": swing, "rotation_y": 0.0, "rotation_z": 0.1,
                          "acceleration_x": G, "acceleration_y": 0.0, "acceleration_z": -2 * G, "heart_rate": np.where(np.arange(1000) % 400 == 0, 120.4, np.nan),
                          "distance": np.where(np.arange(1000) % 500 == 0, np.arange(1000) / 40, np.nan)})
    device = {"kind": "racket_sensor", "placement": "racket_handle", "model": "synthetic", "channels": [
        {"name": "rotation", "unit": "rad/s", "rate_hz": 100, "limit": 20}, {"name": "acceleration", "unit": "m/s2", "limit": 156.9064}, {"name": "heart_rate"},
        {"name": "distance"}]}

    def write(change=lambda t, d: None):
        change(table, device)
        table.to_csv(tmp_path / "a.csv", index=False)
        (tmp_path / "device.json").write_text(json.dumps(device), encoding="utf-8")
        return ["import-recording", str(tmp_path / "a.csv"), "--device", str(tmp_path / "device.json"), "--out", str(tmp_path / "out"),
                "--player", "p", "--racket-hand", "left", "--started-at", "2026-01-31T08:00:00+07:00"]
    return write, tmp_path / "out"


def test_a_sensor_of_the_handle(files, capsys):
    write, out = files
    assert cli.main(write(lambda t, d: t.__setitem__("rotation_y", t["rotation_y"].where((t.index < 500) | (t.index > 519))))) == 0
    assert "not named" in capsys.readouterr().out
    s, = formats.find_sessions([out])
    assert s.info["watch_wrist"] == "left" and s.info["started_at"] == "2026-01-31T01:00:00Z"
    m = s.manifest()
    assert (m["sample_count"], m["sample_rate"], len(m["gaps"])) == (980, 100.0, 1)
    assert s.absent() == formats.absent_groups(["gravity", "quat"])
    assert m["device"]["axes"] == "unknown" and m["device"]["id"]
    limits = {c["name"]: c["limit"] for c in m["device"]["channels"]}
    assert limits["acceleration"] == pytest.approx(16) and limits["rotation"] == pytest.approx(20 * 180 / np.pi)
    assert [r["bpm"] for r in m["heart"]] == [120, 120, 120]
    assert m["distance_m"] == 12.5 and "energy_kcal" not in m
    x = s.motion()
    np.testing.assert_allclose(x["acc"][0], [1, 0, -2], atol=1e-6)
    assert x["gyro"].max() == pytest.approx(20) and (x["flags"] & 2).any()

    def never(windows):
        raise AssertionError("the axes are unknown, so no model may be asked")

    pipeline.analyse(s, never, model_version="m")
    found = s.strokes()
    assert [k["kind"] for k in found["strokes"]] == ["unknown"] * 2 and found["model_version"] == "none"
    assert found["strokes"][0]["peak_dps"] == pytest.approx(detect.gyro_dps(x["gyro"]).max(), rel=0.01)
    web = webexport.export([s])["sessions"][0]
    assert web["measures_swing"] and web["heart"]["bpm"] == [120, 120, 120] and web["devices"][0]["kind"] == "racket_sensor" and "id" not in web["devices"][0]


def test_without_rotation_there_are_no_strokes_and_no_zeros(files, capsys):
    write, out = files

    def change(t, d):
        for a in "xyz":
            del t[f"rotation_{a}"]
        d["channels"] = d["channels"][1:]

    assert cli.main(write(change)) == 0
    assert "no rotation" in capsys.readouterr().out
    s, = formats.find_sessions([out])
    s.write("labels", [{"event_id": "e", "t_watch": 53.0, "kind": "forehand", "deleted": False, "author": "player", "updated_at": 1.0}])
    pipeline.analyse(s)
    web = webexport.export([s])["sessions"][0]
    assert not devices.measures(s, "rotation") and not web["measures_swing"]
    assert len(web["strokes"]) == 1 and web["strokes"][0]["swing_dps"] is None and web["strokes"][0]["curve"] is None


@pytest.mark.parametrize("change, text", [
    (lambda t, d: d["channels"].append({"name": "gravity"}), "gravity_x, gravity_y, gravity_z are missing"),
    (lambda t, d: d["channels"].pop(1), "acceleration_x"),
    (lambda t, d: d["channels"][0].update(unit="rpm"), "unit 'rpm'"),
    (lambda t, d: d.update(placement="tripod"), "placement"),
    (lambda t, d: d.update(axes="mine"), "axes"),
    (lambda t, d: t.__setitem__("t", 5.0), "increase"),
])
def test_a_mismatch_stops_the_command(files, capsys, change, text):
    write, out = files
    assert cli.main(write(change)) == 1
    assert text in capsys.readouterr().err and not out.exists()
