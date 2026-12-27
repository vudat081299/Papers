import numpy as np
import pytest

from tennis_tracking import formats, pipeline, synth


@pytest.fixture(scope="session")
def small(tmp_path_factory):
    """Two synthetic players with two short sessions each, analysed without a model."""
    root = tmp_path_factory.mktemp("sessions")
    truths = synth.make_many(root, players=2, sessions=2, seed=3, settings=synth.Settings(strokes=40, trial_effect=-1.0))
    sessions = {t["session_id"]: formats.Session(t["folder"]) for t in truths}
    for s in sessions.values():
        pipeline.analyse(s)
    return [(sessions[t["session_id"]], t) for t in truths]


@pytest.fixture
def samples():
    s = np.zeros(1500, dtype=formats.SAMPLE)
    s["t"] = 100 + np.arange(1500) * 0.1  # slow, so 150 s make three chunks
    s["seq"] = np.arange(1500)
    s["gyro"] = np.random.default_rng(0).normal(size=(1500, 3))
    return s
