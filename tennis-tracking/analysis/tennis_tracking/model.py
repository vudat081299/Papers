"""The 1D CNN of the spec, saving, loading and prediction. Needs the `train` extra."""

from __future__ import annotations

import hashlib

import numpy as np
import torch
from torch import nn

from . import config


class StrokeNet(nn.Module):
    """Input n x 6 x 90 in raw units, output logits. Normalisation lives inside the model."""

    def __init__(self, classes: int, mean=None, std=None):
        super().__init__()
        size = config.WINDOW_CHANNELS
        self.register_buffer("mean", torch.as_tensor(np.zeros(size) if mean is None else mean, dtype=torch.float32).reshape(1, size, 1))
        self.register_buffer("std", torch.as_tensor(np.ones(size) if std is None else std, dtype=torch.float32).reshape(1, size, 1))
        layers = []
        for a, b in ((size, 32), (32, 64), (64, 64)):
            layers += [nn.Conv1d(a, b, 7, padding=3), nn.BatchNorm1d(b), nn.ReLU(), nn.MaxPool1d(2)]
        self.features = nn.Sequential(*layers)
        self.head = nn.Linear(64, classes)

    def forward(self, x):
        return self.head(self.features((x - self.mean) / self.std).mean(dim=2))


class WithSoftmax(nn.Module):
    def __init__(self, net: StrokeNet):
        super().__init__()
        self.net = net

    def forward(self, window):
        return torch.softmax(self.net(window), dim=1)


def parameter_count(net: nn.Module) -> int:
    return sum(p.numel() for p in net.parameters() if p.requires_grad)


def predict(net: StrokeNet, x: np.ndarray) -> np.ndarray:
    net.eval()
    with torch.no_grad():
        return np.concatenate([
            torch.softmax(net(torch.from_numpy(x[i : i + 1024])), dim=1).numpy() for i in range(0, len(x), 1024)
        ]) if len(x) else np.empty((0, net.head.out_features), np.float32)


def version_of(net: StrokeNet, classes) -> str:
    """The same weights always give the same version."""
    digest = hashlib.sha256()
    for value in net.state_dict().values():
        digest.update(value.numpy().tobytes())
    return f"cnn{len(classes)}-{digest.hexdigest()[:8]}"


def save(path, net: StrokeNet, classes, persons, sessions, synthetic: bool, credits=()) -> str:
    version = version_of(net, classes)
    torch.save({"state": net.state_dict(), "classes": list(classes), "version": version, "synthetic": synthetic, "credits": list(credits),
                "persons": sorted(set(map(str, persons))), "sessions": sorted(set(map(str, sessions)))}, path)
    return version


def load(path) -> tuple[StrokeNet, dict]:
    saved = torch.load(path, map_location="cpu", weights_only=True)
    net = StrokeNet(len(saved["classes"]))
    net.load_state_dict(saved.pop("state"))
    return net.eval(), saved
