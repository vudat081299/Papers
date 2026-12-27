"""Court geometry and player tracking."""

import numpy as np
import pytest

from tennis_tracking import config, court, track
from tennis_tracking.fixtures import camera_points


def test_landmarks():
    assert len(court.POINTS) == 19
    assert court.POINTS["net_center"] == (11.885, 5.485)
    assert court.POINTS["far_base_right_doubles"] == (23.77, 10.97)
    assert "near_base_center" not in court.POINTS and "near_service_left_doubles" not in court.POINTS


def test_depth():
    np.testing.assert_allclose(court.depth([-1.0, 2.0, 24.77, 11.885]), [1.0, -2.0, 1.0, -11.885])


def test_homography_recovers_a_known_camera():
    names = list(court.POINTS)
    target = np.array([court.POINTS[n] for n in names])
    for chosen in (range(19), [1, 2, 12, 17]):
        h = court.fit_homography(camera_points([names[i] for i in chosen]), target[list(chosen)])
        assert h[2, 2] == 1
        np.testing.assert_allclose(court.apply(h, camera_points(names)), target, atol=1e-6)


def test_homography_refuses_bad_points():
    image = camera_points(["near_base_left_doubles", "near_base_left_singles", "near_base_right_singles", "near_base_right_doubles"])
    line = [court.POINTS[f"near_base_{k}"] for k in ("left_doubles", "left_singles", "right_singles", "right_doubles")]
    assert court.fit_homography(image, line) is None
    assert court.fit_homography(image[:3], line[:3]) is None
    assert court.fit_homography(np.ones((4, 2)), line) is None


def _brute_force(t, z):
    """Smoothed positions by solving the whole Gaussian model at once (one axis)."""
    n = len(t)
    precision, right = np.zeros((2 * n, 2 * n)), np.zeros(2 * n)
    prior = np.diag([1 / config.TRACK_NOISE_M**2, 1 / config.TRACK_INITIAL_SPEED**2])
    precision[:2, :2] += prior
    right[:2] += prior @ [z[0], 0]
    for k in range(1, n):
        f, q = track._step(t[k] - t[k - 1])
        w = np.linalg.inv(q + np.eye(2) * 1e-12)
        j = np.hstack([-f, np.eye(2)])
        precision[2 * k - 2 : 2 * k + 2, 2 * k - 2 : 2 * k + 2] += j.T @ w @ j
        precision[2 * k, 2 * k] += 1 / config.TRACK_NOISE_M**2
        right[2 * k] += z[k] / config.TRACK_NOISE_M**2
    return np.linalg.solve(precision, right)[::2]


def test_smoother_is_the_exact_gaussian_answer():
    rng = np.random.default_rng(0)
    t = np.cumsum(rng.uniform(0.05, 0.5, 12))
    z = rng.normal(size=(12, 2))
    s = track.smooth(t, z)
    np.testing.assert_allclose(s[:, 0], _brute_force(t, z[:, 0]), atol=1e-4)
    np.testing.assert_allclose(s[:, 1], _brute_force(t, z[:, 1]), atol=1e-4)


def test_smoothing_reduces_error_and_speed_is_right():
    rng = np.random.default_rng(2)
    t = np.arange(0, 20, 0.1)
    truth = np.c_[3 * np.sin(t / 2), 2.5 * np.cos(t / 3)]
    noisy = truth + rng.normal(0, 0.15, truth.shape)
    s = track.smooth(t, noisy)
    assert np.linalg.norm(s - truth, axis=1).mean() < 0.6 * np.linalg.norm(noisy - truth, axis=1).mean()
    straight = np.c_[2.4 * t, 0 * t]
    assert track.run_speed(10.03, t, straight) == pytest.approx(2.4)
    assert track.run_speed(0.4, t, straight) is None and track.run_speed(25, t, straight) is None


def test_a_break_over_one_second_is_not_bridged():
    t = np.r_[np.arange(0, 2, 0.1), np.arange(4, 6, 0.1)]
    p = np.c_[t, t * 0]
    assert track.position_at(3.0, t, p) is None
    np.testing.assert_allclose(track.smooth(t, p)[20], [4, 0], atol=0.05)


def test_movement_limits():
    assert [track.movement(v) for v in (0.99, 1.0, 1.99, 2.0)] == ["standing", "between", "between", "running"]


def test_tracker_returns_the_measured_point_and_waits_for_reset():
    k = track.PlayerTracker()
    assert k.is_lost and k.update(0.0, [(0, 0)]) is None and k.is_lost
    k.reset((0.0, 5.0), 0.0)
    rng = np.random.default_rng(0)
    for i in range(1, 21):
        t = i * 0.1
        mine = (2 * t + rng.normal(0, 0.1), 5.0 + rng.normal(0, 0.1))
        assert k.update(t, [(2 * t + 4, 5.0), mine]) == mine
    assert k.update(2.1, [(9.0, 5.0)]) is None and not k.is_lost  # outside 0.6 + 3.6 x 0.1 m
    assert k.update(2.5, []) is None and not k.is_lost
    assert k.update(3.1, [(4.2, 5.0)]) is None and k.is_lost
    assert k.update(3.2, [(1.0, 1.0)]) is None and k.is_lost  # the only person may be the opponent
    k.reset((1.0, 1.0), 3.3)
    assert k.update(3.4, [(1.1, 1.0)]) == (1.1, 1.0)
