"""Core ML export. Conversion works on Linux; running the result needs macOS."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import torch

from . import config, model

PARITY_WINDOWS = 300
PARITY_TOLERANCE = 1e-3


class ParityError(RuntimeError):
    pass


def example_windows(count: int = PARITY_WINDOWS, seed: int = 0) -> np.ndarray:
    """Random windows of realistic size, for comparing two copies of one model only."""
    rng = np.random.default_rng(seed)
    x = rng.normal(size=(count, config.WINDOW_CHANNELS, config.WINDOW_SAMPLES)) * np.array([1, 1, 1, 8, 8, 8])[None, :, None]
    return x.astype(np.float32)


def trace(net: model.StrokeNet) -> torch.jit.ScriptModule:
    return torch.jit.trace(model.WithSoftmax(net).eval(), torch.zeros(1, config.WINDOW_CHANNELS, config.WINDOW_SAMPLES))


def largest_difference(first, second, x: np.ndarray) -> float:
    return max(float(np.abs(first(w[None]) - second(w[None])).max()) for w in x)


def export(net: model.StrokeNet, info: dict, path) -> dict:
    """Write the .mlpackage and return what was checked."""
    import coremltools as ct

    path = Path(path)
    if path.suffix != ".mlpackage":
        raise ValueError("the output must end in .mlpackage")
    traced, x = trace(net), example_windows()

    def original(w):
        return model.predict(net, w)

    def run_traced(w):
        with torch.no_grad():
            return traced(torch.from_numpy(w)).numpy()

    trace_error = largest_difference(original, run_traced, x)
    if trace_error > 1e-6:
        raise ParityError(f"the traced model differs from the original by {trace_error:g}")
    package = ct.convert(
        traced, convert_to="mlprogram", minimum_deployment_target=ct.target.iOS17, compute_precision=ct.precision.FLOAT32,
        inputs=[ct.TensorType(name="window", shape=(1, config.WINDOW_CHANNELS, config.WINDOW_SAMPLES), dtype=np.float32)],
        outputs=[ct.TensorType(name="probabilities", dtype=np.float32)],
    )
    package.short_description = "Tennis stroke kind from 1.5 s of wrist motion"
    package.version = info["version"]
    package.license = "; ".join(info.get("credits", []))  # shown in the app
    package.input_description["window"] = (
        "Specific force x y z (g), that is -(gravity + userAcceleration), then gyro x y z (rad/s); "
        "90 samples at 60 Hz, peak at sample 60; a left racket hand mirrored to a right one"
    )
    package.output_description["probabilities"] = "Softmax, in the order of the `classes` metadata"
    package.user_defined_metadata.update({
        "classes": ",".join(info["classes"]), "model_version": info["version"], "min_confidence": str(config.MIN_CONFIDENCE),
        "trained_on": "; ".join(info.get("credits", [])), "trained_on_synthetic_data": str(info["synthetic"]).lower(),
    })
    package.save(str(path))
    checked = {"path": str(path), "model_version": info["version"], "trace_difference": trace_error, "coreml_difference": None, "windows": len(x)}
    if sys.platform == "darwin":
        checked["coreml_difference"] = coreml_parity(net, path, x)
    return checked


def coreml_parity(net: model.StrokeNet, path, x: np.ndarray) -> float:
    """macOS only: 300 windows through Core ML and PyTorch."""
    import coremltools as ct

    package = ct.models.MLModel(str(path))
    error = largest_difference(lambda w: model.predict(net, w), lambda w: package.predict({"window": w})["probabilities"], x)
    if error > PARITY_TOLERANCE:
        raise ParityError(f"Core ML differs from PyTorch by {error:g}")
    return error


def _told_apart(net: model.StrokeNet) -> np.ndarray:
    """One made-up window per class that the network is fairly, not fully, sure of: noise pushed towards the class."""
    x = torch.from_numpy(example_windows(net.head.out_features, seed=1)) / 4
    x.requires_grad_(True)
    target = torch.arange(len(x))
    optimiser = torch.optim.Adam([x], lr=0.05)
    for _ in range(500):
        p = torch.softmax(net.eval()(x), dim=1)[target, target]
        if bool((p > 0.7).all()):
            break
        optimiser.zero_grad()
        (-torch.log(p) * (p < 0.7)).sum().backward()
        optimiser.step()
    return x.detach().numpy()


def reference(models: dict[str, tuple[model.StrokeNet, dict]], path) -> None:
    """What the shipped models must answer, for the test inside the app: name of the package -> its probabilities."""
    x = np.concatenate([_told_apart(net) for net, _ in models.values()])
    x = np.round(x, 3).astype(np.float32)
    answers = {name: {"version": info["version"], "probabilities": np.round(model.predict(net, x).astype(float), 6).tolist()} for name, (net, info) in models.items()}
    value = {"windows": [[round(float(v), 3) for v in w.ravel()] for w in x], "models": answers}
    Path(path).write_text(json.dumps(value, separators=(",", ":")) + "\n", encoding="utf-8")
