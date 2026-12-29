"""Detection, windows, clock matching and frame sampling."""

import numpy as np
import pytest
from scipy.signal import butter, find_peaks, lfilter

from tennis_tracking import config, detect, scan, formats, frames, hands, sync, window


@pytest.mark.parametrize("seed", range(5))
def test_peaks_equal_scipy_on_a_regular_clock(seed):
    rng = np.random.default_rng(seed)
    x = np.convolve(rng.random(5000), np.ones(9) / 9, "same") * 1000
    x = np.where(rng.random(5000) < 0.3, np.round(x, -1), x)  # makes flat tops
    t = np.arange(5000) / 100
    # scipy measures distance in samples: 80 samples apart is allowed, 79 is not.
    # At equal height scipy takes either peak, depending on the processor: later tops a hair higher make it take the later one, as ours does.
    top = np.cumsum(np.diff(x, prepend=x[0]) != 0)
    expected, _ = find_peaks(x + top * 1e-9, height=400, distance=80)
    np.testing.assert_array_equal(detect.find_peaks(t, x, 400, 0.7999), expected)


def _signal(n=300, rate=100.0):
    t = 10 + np.arange(n) / rate
    values = np.stack([np.sin(t * (k + 1)) for k in range(6)], axis=1)
    return t, values[:, :3], values[:, 3:]


def test_window_interpolates_by_time():
    t, acc, gyro = _signal()
    w = window.make_window(t, acc, gyro, 11.5)
    grid = 11.5 - 1.0 + np.arange(90) / 60
    assert w.shape == (6, 90) and w.dtype == np.float32
    np.testing.assert_allclose(w, [np.sin(grid * (k + 1)) for k in range(6)], atol=1e-3)


def test_window_refuses_missing_data_and_gaps():
    t, acc, gyro = _signal()
    assert window.make_window(t, acc, gyro, 10.95) is None
    assert window.make_window(t, acc, gyro, 12.6) is None
    inside = np.r_[0:150, 156:300]
    assert window.make_window(t[inside], acc[inside], gyro[inside], 11.5) is None
    four = np.r_[0:150, 153:300]  # 40 ms is allowed
    assert window.make_window(t[four], acc[four], gyro[four], 11.5) is not None
    before = np.r_[0:30, 40:300]  # a gap that ends before the window starts
    assert window.make_window(t[before], acc[before], gyro[before], 11.5) is not None


def test_channels_are_specific_force_and_the_left_hand_is_mirrored():
    s = np.zeros(3, dtype=formats.SAMPLE)
    s["acc"], s["gravity"], s["gyro"] = (0.5, 0.25, 0), (0, 0, -1), (1, 2, 3)
    force, gyro = window.channels(s, "right")
    assert force[0].tolist() == [-0.5, -0.25, 1] and gyro[0].tolist() == [1, 2, 3]
    left_force, left_gyro = window.channels(s, "left")
    assert left_force[0].tolist() == [0.5, -0.25, 1] and left_gyro[0].tolist() == [1, -2, -3]
    # A rotation in a mirrored world: cross products follow the mirror.
    np.testing.assert_allclose(np.cross(left_gyro, left_force) * (-1, 1, 1), np.cross(gyro, force))


def test_classification_threshold():
    assert window.classify([0.6, 0.4, 0, 0, 0, 0]) == ("forehand", 0.6)
    assert window.classify([0.59, 0.41, 0, 0, 0, 0]) == ("unknown", 0.59)
    assert window.classify([0, 0, 0, 0, 0, 1.0])[0] == "none"
    assert window.classify([0, 0.16, 0.84, 0, 0, 0])[0] == "unknown" and window.classify([0, 0.15, 0.85, 0, 0, 0])[0] == "forehand_volley"


def test_rhythm_uses_each_peak_once():
    assert sync.rhythm_clusters([0, 0.5, 1.7]) == [[0, 0.5, 1.7]]
    assert sync.rhythm_clusters([0, 1.2, 1.7]) == []
    assert sync.rhythm_clusters([0, 0.5, 1.0, 2.2]) == [[0.5, 1.0, 2.2]]
    assert sync.rhythm_clusters([]) == []


def test_silent_audio_has_no_claps():
    assert sync.audio_claps(np.zeros(8000, np.float32), 8000, 0) == []


def _clusters(starts):
    return [[s, s + 0.5, s + 1.7] for s in starts]


def _moved(clusters, a, b):
    return [[a * x + b for x in c] for c in clusters]


def test_fit_recovers_the_clock():
    w = _clusters([100, 1500, 4000])
    r = sync.fit(w, _moved(w, 1 + 5e-5, 12.0))
    assert r["status"] == "ok"
    assert r["a"] == pytest.approx(1 + 5e-5, abs=1e-10) and r["b"] == pytest.approx(12.0, abs=1e-6)
    assert [p["use"] for p in r["anchors"]] == ["fit"] * 3 + ["check"] * 3 + ["fit"] * 3


@pytest.mark.parametrize("starts,a,status", [
    ([], 1, "failed"), ([10], 1, "unverified"), ([10, 900], 1, "unverified"), ([10, 700], 1 + 3e-4, "failed"),
    ([10, 300, 700], 1 - 3e-4, "failed"), ([10, 900, 2000], 1, "ok"),
])
def test_fit_status(starts, a, status):
    w = _clusters(starts)
    assert sync.fit(w, _moved(w, a, 5))["status"] == status


def test_no_slope_from_claps_close_together():
    """Three clusters in 145 s with a few ms of jitter used to be far off after 90 minutes."""
    rng = np.random.default_rng(0)
    for _ in range(50):
        w = [[q + rng.normal(0, 0.005) for q in c] for c in _clusters([5, 35, 150])]
        v = [[q + 2400 + rng.normal(0, 0.005) for q in c] for c in _clusters([5, 35, 150])]
        r = sync.fit(w, v)
        assert r["status"] == "ok" and r["a"] == 1 and r["b"] == pytest.approx(2400, abs=0.03)
    w = _clusters([0, 599.9])
    assert sync.fit(w, _moved(w, 1 + 1e-4, 0))["a"] == 1
    w = _clusters([0, 600])
    assert sync.fit(w, _moved(w, 1 + 1e-4, 0))["a"] == pytest.approx(1 + 1e-4, abs=1e-9)


def test_clusters_heard_by_one_device_are_dropped():
    w = _clusters([100, 700, 2000, 4000])
    v = _moved([w[0], w[2], w[3]], 1 + 1e-5, 50)
    r = sync.fit(w, v)
    assert r["status"] == "ok" and len(r["anchors"]) == 9
    assert r["b"] == pytest.approx(50, abs=1e-6)
    # Equal counts, but a different one is missing on each side.
    r = sync.fit(_clusters([400, 1900, 3700]), _moved(_clusters([1900, 3700, 5400]), 1, 50))
    assert r["status"] == "unverified" and r["b"] == pytest.approx(50) and len(r["anchors"]) == 6


@pytest.mark.parametrize("drift,status", [(5e-5, "ok"), (-1.9e-4, "ok"), (2.2e-4, "failed"), (6e-4, "failed")])
def test_two_hours_of_drift(drift, status):
    """The offset moves by 0.36 s at 5e-5, more than clap jitter alone would allow."""
    w = _clusters([1000, 4600, 8200])
    r = sync.fit(w, _moved(w, 1 + drift, 37.5))
    assert r["status"] == status
    if abs(drift) < 5e-4:
        assert len(r["anchors"]) == 9 and r["a"] == pytest.approx(1 + drift, abs=1e-9)


def test_drift_allowance_does_not_pair_a_cluster_twice():
    w = _clusters([100, 3700])
    v = _clusters([100, 3699.4, 3701.2])
    pairs = sync.pair_clusters(w, v)
    assert [p[0][0] for p in pairs] == [100, 3700] and pairs[1][1][0] == 3699.4


def test_ambiguous_claps_fail_instead_of_guessing():
    """One cluster against three used to land on the wrong one, minutes away."""
    rng = np.random.default_rng(1)
    failed = 0
    for _ in range(100):
        r = sync.fit([[100, 100.5, 101.7]], [[s + d + rng.normal(0, 0.005) for d in (0, 0.5, 1.7)] for s in (2500, 4300, 6100)])
        failed += r["status"] == "failed"
    assert failed == 100
    r = sync.fit([[100, 100.36, 101.22]], [[2500, 2500.74, 2502.33]])
    assert (r["status"], r["a"], r["b"], r["anchors"]) == ("failed", 1.0, 0.0, [])


def test_align_strokes():
    rng = np.random.default_rng(1)
    w = np.cumsum(rng.uniform(1, 6, 60))
    v = np.sort(np.r_[w[10:55] + 4.62 + rng.normal(0, 0.02, 45), rng.uniform(0, 200, 5)])
    r = sync.align_strokes(w, v, 8)
    assert r["offset"] == pytest.approx(4.62, abs=0.01) and r["matches"] >= 45
    assert sync.align_strokes(w[:19], v, 8) is None


def test_wind_does_not_drown_the_claps():
    """Gusts are loud and low, claps are short and bright."""
    rng, rate = np.random.default_rng(8), 16000
    at = np.arange(12 * rate) / rate
    wind = lfilter(*butter(2, 150, fs=rate), rng.normal(0, 1, len(at)))
    x = 0.02 * wind / wind.std() * np.exp(np.interp(at, np.arange(0, 13, 0.3), rng.normal(0, 0.5, 44)))
    claps = [5.0, 5.55, 6.75]
    for c in claps:
        x += np.where(at >= c, 0.5 * np.exp(-np.clip(at - c, 0, None) / 0.012), 0) * rng.uniform(-1, 1, len(at))
    found = sync.audio_claps(np.clip(x, -1, 1), rate, 0.0)
    assert len(found) == 1 and np.abs(np.subtract(found[0], claps)).max() < 0.02


def test_claps_are_checked_against_the_strokes():
    rng = np.random.default_rng(3)
    strokes = 1000 + np.cumsum(rng.uniform(1.5, 7, 80))
    hits = strokes + 500 + rng.normal(0, 0.02, 80)
    claps = _clusters([990, 1200])
    wrong = sync.resolve(claps, _moved(claps, 1, 620), strokes, hits, 501, False)
    assert wrong["b"] == pytest.approx(500, abs=0.02) and wrong["status"] == "unverified" and not wrong["anchors"]
    right = sync.resolve(claps, _moved(claps, 1, 500), strokes, hits, 501, False)
    assert right["b"] == pytest.approx(500, abs=0.02) and len(right["anchors"]) == 6
    far = sync.resolve(claps, _moved(claps, 1, 620), [], [], 501, True)
    assert far["status"] == "failed"


def test_frame_plan():
    plan = frames.plan(10.0, [3.0, 3.2, 9.9])
    times = [t for t, _ in plan]
    assert times == sorted(set(times)) and times[-1] < 10.0
    assert sum(level == 1 for _, level in plan) == len([t for t in np.arange(0, 10, 0.5) if not (2.5 <= t <= 3.7 or t >= 9.4)])
    near = [t for t, level in plan if level == 2 and t < 5]
    assert near[0] == pytest.approx(2.5) and near[-1] == pytest.approx(3.7)
    np.testing.assert_allclose(np.diff(near), 1 / 30)
    assert frames.recovery(5.0, 5.45) == [(pytest.approx(5 + k / 10), 3) for k in (1, 2, 3, 4)]
    assert len(frames.recovery(5.0, 60)) == 10


def test_config_kinds_match_the_model_order():
    assert config.MODEL_CLASSES == ("forehand", "backhand", "forehand_volley", "backhand_volley", "overhead", "none")


def test_scan_finds_strokes_on_the_other_wrist():
    """`predict` here answers from the window alone: a stroke is centred when the turn peaks at the middle."""
    t = np.arange(0, 40, 0.01)
    hits = [10.0, 14.0, 30.0]
    gyro = np.zeros((len(t), 3))
    gyro[:, 0] = sum(20 * np.exp(-(((t - h) / 0.1) ** 2)) for h in hits)

    def predict(x):
        middle = np.abs(x[:, 3, 50:71]).max(axis=1) / 20
        p = np.zeros((len(x), 6))
        p[:, 1], p[:, 5] = middle, 1 - middle
        return p

    found = scan.scan(t, np.zeros((len(t), 3)), gyro, predict)
    assert [k for _, k, _ in found] == ["backhand"] * 3
    assert np.abs(np.array([x for x, _, _ in found]) - hits).max() <= 0.2
    assert scan.scan(t[:50], np.zeros((50, 3)), np.zeros((50, 3)), predict) == []
    keep = (t < 12) | (t > 18)  # a gap: no window there, no stroke there
    assert len(scan.scan(t[keep], np.zeros((keep.sum(), 3)), gyro[keep], predict)) == 2


def test_mirrored_windows_are_those_of_the_other_hand():
    rng = np.random.default_rng(0)
    force, gyro = rng.normal(size=(200, 3)), rng.normal(size=(200, 3))
    t = np.arange(200) / 100
    ours, theirs = (window.make_window(t, *pair, 1.2) for pair in ((force, gyro), window.mirror(force, gyro)))
    np.testing.assert_allclose(window.mirrored(ours[None])[0], theirs, atol=1e-6)


def _swings(count: int) -> dict:
    """Turns about z only: positive for this player, so negative once mirrored."""
    t = np.arange(0, 3 * count + 3, 0.01)
    gyro = np.zeros((len(t), 3))
    gyro[:, 2] = sum(12 * np.exp(-(((t - 3 * (k + 1)) / 0.1) ** 2)) for k in range(count))
    return {"t": t, "acc": np.zeros((len(t), 3)), "gravity": np.tile([0, 0, -1.0], (len(t), 1)), "gyro": gyro}


def _likes_right_handers(x):
    sure = np.where(x[:, 5].max(axis=1) > 6, 0.98, 0.7)
    return np.stack([sure, *np.zeros((4, len(x))), 1 - sure], axis=1)


def test_a_wrong_hand_is_noticed():
    motion = _swings(24)
    check = lambda racket, wrist, m=motion: hands.check(m, {"racket_hand": racket, "watch_wrist": wrist}, _likes_right_handers)  # noqa: E731
    assert check("right", "right") == "fine"
    assert check("left", "left") == "racket_hand_swapped"
    assert check("left", "right") == "too_few"  # which arm it was needs more peaks
    assert check("left", "right", _swings(101)) == "on_racket_hand"
    assert check("left", "left", _swings(8)) == "too_few"
    assert hands.check({k: v[:50] for k, v in motion.items()}, {"racket_hand": "right", "watch_wrist": "right"}, _likes_right_handers) == "too_few"
