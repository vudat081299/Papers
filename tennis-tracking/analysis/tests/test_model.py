import json
import sys

import numpy as np
import pytest

torch = pytest.importorskip("torch")

from tennis_tracking import cli, config, datasets, evaluate, model, recordings, train  # noqa: E402


@pytest.fixture(scope="module")
def data(small):
    return datasets.from_sessions([s for s, _ in small])


@pytest.fixture(scope="module")
def trained(small, data, tmp_path_factory):
    out = tmp_path_factory.mktemp("run")
    return out, train.run(data, out, epochs=60, personalise=True, recordings=[recordings.from_session(s) for s, _ in small])


def test_parameter_count_and_shapes():
    assert model.parameter_count(model.StrokeNet(5)) == 45_157
    assert model.parameter_count(model.StrokeNet(6)) == 45_222
    net = model.StrokeNet(6).eval()
    x, sizes = torch.zeros(2, 6, 90), []
    for layer in net.features:
        x = layer(x)
        if isinstance(layer, torch.nn.MaxPool1d):
            sizes.append(tuple(x.shape[1:]))
    assert sizes == [(32, 45), (64, 22), (64, 11)]


def test_normalisation_is_inside_the_model():
    rng = np.random.default_rng(0)
    x = rng.normal(5, 3, (40, 6, 90)).astype(np.float32)
    net = train.train_cnn(x, np.arange(40) % 2, 2, epochs=1)
    # The same scale on the three axes: anything else would depend on how the sensor is turned.
    assert net.mean.abs().max() == 0
    np.testing.assert_allclose(net.std.numpy().ravel(), np.repeat([np.sqrt((x[:, :3] ** 2).mean()), np.sqrt((x[:, 3:] ** 2).mean())], 3), rtol=1e-5)


def test_folds_never_split_a_person():
    groups = np.repeat([f"p{i}" for i in range(23)], 7)
    parts = train.folds(groups)
    assert len(parts) == 10
    assert all(not set(groups[a]) & set(groups[b]) for a, b in parts)
    assert sorted(np.concatenate([b for _, b in parts])) == list(range(len(groups)))
    with pytest.raises(ValueError):
        train.folds(np.array(["one"] * 5))


def test_class_weights_and_augmentation():
    w = train.class_weights(np.array([0, 0, 0, 1]), 3)
    assert w[1] == pytest.approx(3 * w[0]) and w[2] == 0
    x = torch.arange(90.0).expand(50, 6, 90)
    y = train.augment(x, torch.Generator().manual_seed(0))
    assert y.shape == x.shape
    length = y[:, :3].norm(dim=1)  # a turn changes the channels, never the length
    ratio = length[:, 89] / (89 * 3**0.5)
    assert ratio.min() > 0.9 * (89 - 3 - train.MAX_HOLD) / 89 and ratio.max() <= 1.1001
    torch.testing.assert_close(length, y[:, 3:].norm(dim=1))


def test_turning_keeps_force_and_gyro_together():
    same = torch.eye(3).repeat(200, 2, 1)
    r = train.turn(same, torch.Generator().manual_seed(0))
    torch.testing.assert_close(r[:, :3], r[:, 3:])
    torch.testing.assert_close(torch.det(r[:, :3]), torch.ones(200))  # never a mirror: that would swap the hands
    torch.testing.assert_close(r[:, :3] @ r[:, :3].transpose(1, 2), torch.eye(3).expand(200, 3, 3))
    assert r[:, :3].mean(0).abs().max() < 0.15


def test_training_is_repeatable(data):
    y = np.array([config.MODEL_CLASSES.index(k) for k in data.y])
    a, b = (train.train_cnn(data.X[:80], y[:80], 6, 2, seed=4) for _ in range(2))
    assert model.version_of(a, config.MODEL_CLASSES) == model.version_of(b, config.MODEL_CLASSES)


def test_metrics_file(trained, small, data):
    out, m = trained
    assert json.loads((out / "metrics.json").read_text()) == m
    assert m["synthetic"] and m["parameters"] == 45_222
    e = m["evaluation"]
    assert e["split"] == "leave-one-person-out" and e["groups"] == 2
    for name in ("cnn", "cnn_turned", "extra_trees"):
        s = e[name]
        assert np.sum(s["confusion"]) == s["n"] == len(data) and set(s["per_person"]) == {"synthetic-1", "synthetic-2"}
        assert s["mean_f1"] > 0.7  # synthetic kinds are easy to tell apart by design
    assert e["end_to_end"]["labels"] == sum(len(t["strokes"]) for _, t in small)
    assert e["end_to_end"]["sessions"] == 4
    assert set(m["personalisation"]) == {"other_people_only", "plus_own_sessions"}


def test_window_scores_by_hand():
    y, p = ["forehand", "forehand", "backhand", "none"], ["forehand", "backhand", "backhand", "none"]
    s = evaluate.window_scores(y, p, ["a", "a", "b", "b"], config.MODEL_CLASSES)
    assert s["f1"] == {"forehand": pytest.approx(2 / 3), "backhand": pytest.approx(2 / 3), "none": 1.0}
    assert s["mean_f1"] == pytest.approx(7 / 9)
    assert s["confusion"][0][:2] == [1, 1]


def test_end_to_end_counts(small):
    s, truth = small[0]
    all_forehand = lambda x: np.tile([1.0, 0, 0, 0, 0, 0], (len(x), 1))  # noqa: E731
    r = evaluate.end_to_end(recordings.from_session(s), all_forehand, config.MODEL_CLASSES)
    n, twirls = len(truth["strokes"]), len(truth["twirls"])
    forehands = sum(k["kind"] == "forehand" for k in truth["strokes"])
    assert (r["labels"], r["reported"], r["matched"], r["named_right"], r["named_wrong"]) == (n, n + twirls, n, forehands, n - forehands)
    assert evaluate.total([r])["end_to_end_f1"] == pytest.approx(2 * forehands / (2 * n + twirls))
    none = evaluate.total([evaluate.end_to_end(recordings.from_session(s), lambda x: np.tile([0, 0, 0, 0, 0, 1.0], (len(x), 1)), config.MODEL_CLASSES)])
    assert none["detection_recall"] == 0 and none["detection_precision"] is None


def test_recordings_of_unknown_people_are_named(small, data, capsys):
    others = data.take(np.arange(len(data)))
    others.person = np.char.add("x", others.person)
    r = train.cross_validate(others, config.MODEL_CLASSES, 1, 0, recordings=[recordings.from_session(small[0][0])])
    assert "end_to_end" not in r and "not in the training data" in capsys.readouterr().out


def test_five_classes_drop_non_strokes(data, tmp_path):
    m = train.run(data, tmp_path, config.STROKE_KINDS, epochs=1)
    assert m["parameters"] == 45_157 and m["windows"] == (data.y != "none").sum()


def test_one_person_is_scored_by_session_and_one_session_not_at_all(data, tmp_path):
    one = data.take(data.person == "synthetic-1")
    assert train.run(one, tmp_path, epochs=1)["evaluation"]["split"] == "leave-one-session-out"
    single = one.take(one.session == one.session[0])
    assert train.run(single, tmp_path, epochs=1)["evaluation"] is None


def test_analyse_with_a_model(trained, small, tmp_path, capsys):
    import shutil

    out, m = trained
    source, _ = small[0]
    folder = shutil.copytree(source.path, tmp_path / "s")
    assert cli.main(["analyse", str(folder), "--model", str(out / "model.pt")]) == 0
    strokes = json.loads((folder / "strokes.json").read_text())
    assert strokes["model_version"] == m["model_version"]
    assert any(k["kind"] in config.STROKE_KINDS for k in strokes["strokes"])
    assert cli.main(["evaluate", "--model", str(out / "model.pt"), str(folder)]) == 0
    assert "warning" in capsys.readouterr().out


def test_core_ml_export(trained, tmp_path):
    pytest.importorskip("coremltools")
    import coremltools as ct

    from tennis_tracking import export

    net, info = model.load(trained[0] / "model.pt")
    r = export.export(net, info, tmp_path / "StrokeKind.mlpackage")
    assert r["trace_difference"] <= 1e-6 and r["windows"] == 300
    spec = ct.utils.load_spec(str(tmp_path / "StrokeKind.mlpackage"))
    (i,), (o,) = spec.description.input, spec.description.output
    assert i.name == "window" and list(i.type.multiArrayType.shape) == [1, 6, 90]
    assert o.name == "probabilities"
    assert spec.specificationVersion == ct.target.iOS17
    meta = spec.description.metadata.userDefined
    assert meta["classes"] == ",".join(config.MODEL_CLASSES) and meta["model_version"] == info["version"]
    assert meta["trained_on_synthetic_data"] == "true"
    if sys.platform == "darwin":
        assert r["coreml_difference"] <= export.PARITY_TOLERANCE
    else:
        assert r["coreml_difference"] is None


@pytest.mark.skipif(sys.platform != "darwin", reason="Core ML runs only on macOS")
def test_core_ml_matches_pytorch(trained, tmp_path):
    from tennis_tracking import export

    net, info = model.load(trained[0] / "model.pt")
    export.export(net, info, tmp_path / "m.mlpackage")
    assert export.coreml_parity(net, tmp_path / "m.mlpackage", export.example_windows()) <= export.PARITY_TOLERANCE
