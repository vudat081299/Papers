"""Training and honest evaluation: people are never split between the two sides."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import torch
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.model_selection import GroupKFold
from torch import nn

from . import config, evaluate, model
from .datasets import Windows, labelled
from .formats import Session

EPOCHS = 15
BATCH = 64
LEARNING_RATE = 2e-3
MAX_SHIFT = 3  # samples, 50 ms
SCALE = 0.10
MAX_FOLDS = 10


def class_weights(y: np.ndarray, classes: int) -> np.ndarray:
    """Inverse frequency, mean 1 over the samples; a class that never occurs gets 0."""
    n = np.bincount(y, minlength=classes)
    return np.divide(len(y), np.count_nonzero(n) * n, out=np.zeros(classes), where=n > 0)


def augment(x: torch.Tensor, rng: torch.Generator) -> torch.Tensor:
    """Shift by up to 50 ms, repeating the edge sample, and scale by up to 10%."""
    n, _, size = x.shape
    shift = torch.randint(-MAX_SHIFT, MAX_SHIFT + 1, (n, 1), generator=rng)
    index = (torch.arange(size)[None] + shift).clamp(0, size - 1)
    scale = 1 + SCALE * (2 * torch.rand(n, 1, 1, generator=rng) - 1)
    return torch.gather(x, 2, index[:, None].expand_as(x)) * scale


def train_cnn(x: np.ndarray, y: np.ndarray, classes: int, epochs: int = EPOCHS, seed: int = 0) -> model.StrokeNet:
    """y holds class indices. The mean and deviation come from these training windows only."""
    torch.manual_seed(seed)
    rng = torch.Generator().manual_seed(seed)
    std = np.maximum(x.std(axis=(0, 2)), 1e-6)
    net = model.StrokeNet(classes, x.mean(axis=(0, 2)), std)
    loss_of = nn.CrossEntropyLoss(weight=torch.tensor(class_weights(y, classes), dtype=torch.float32))
    steps = epochs * max(1, int(np.ceil(len(y) / BATCH)))
    optimiser = torch.optim.AdamW(net.parameters(), lr=LEARNING_RATE, weight_decay=1e-4)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimiser, LEARNING_RATE * 2, total_steps=steps + 1)
    tx, ty = torch.from_numpy(x), torch.from_numpy(y)
    net.train()
    for _ in range(epochs):
        for batch in torch.randperm(len(y), generator=rng).split(BATCH):
            if len(batch) < 2:  # batch norm needs two
                continue
            optimiser.zero_grad()
            loss_of(net(augment(tx[batch], rng)), ty[batch]).backward()
            optimiser.step()
            schedule.step()
    return net.eval()


def simple_statistics(x: np.ndarray) -> np.ndarray:
    """Baseline features: mean, deviation, extremes per channel and per vector length."""
    norms = np.stack([np.linalg.norm(x[:, :3], axis=1), np.linalg.norm(x[:, 3:], axis=1)], axis=1)
    full = np.concatenate([x, norms], axis=1)
    return np.concatenate([full.mean(2), full.std(2), full.min(2), full.max(2)], axis=1)


def folds(groups: np.ndarray) -> list[tuple[np.ndarray, np.ndarray]]:
    """Leave one group out; with more than ten groups, ten folds of whole groups."""
    count = len(np.unique(groups))
    if count < 2:
        raise ValueError("need at least two groups to evaluate")
    return list(GroupKFold(min(count, MAX_FOLDS)).split(groups, groups=groups))


def _indices(y: np.ndarray, classes) -> np.ndarray:
    lookup = {c: i for i, c in enumerate(classes)}
    return np.array([lookup[v] for v in y], dtype=np.int64)


def cross_validate(data: Windows, classes, epochs: int, seed: int, by: str = "person", sessions: list[Session] = ()) -> dict:
    """Every window is scored by models that never saw its group. `sessions` adds the
    end-to-end score, each recording judged by the fold that held its group out."""
    groups = getattr(data, by)
    y = _indices(data.y, classes)
    names = np.array(classes)
    cnn, trees, confidence = np.empty(len(y), int), np.empty(len(y), int), np.empty(len(y))
    of = lambda s: s.info["player_id"] if by == "person" else s.id  # noqa: E731
    known = set(groups)
    for s in sessions:
        if of(s) not in known:
            print(f"skipped for end-to-end scoring: {s.id}, its {by} is not in the training data")
    sessions = labelled([s for s in sessions if of(s) in known], "end-to-end scoring")
    continuous = []
    for train, test in folds(groups):
        net = train_cnn(data.X[train], y[train], len(classes), epochs, seed)
        p = model.predict(net, data.X[test])
        cnn[test], confidence[test] = p.argmax(1), p.max(1)
        forest = ExtraTreesClassifier(200, class_weight="balanced", random_state=seed, n_jobs=-1)
        trees[test] = forest.fit(simple_statistics(data.X[train]), y[train]).predict(simple_statistics(data.X[test]))
        held = set(groups[test])
        for s in sessions:
            if of(s) in held:
                continuous.append(evaluate.end_to_end(s, lambda w, net=net: model.predict(net, w), classes))
    out = {
        "split": f"leave-one-{by}-out" if len(np.unique(groups)) <= MAX_FOLDS else f"{MAX_FOLDS} folds grouped by {by}",
        "groups": len(np.unique(groups)),
        "cnn": evaluate.window_scores(data.y, names[cnn], data.person, classes, confidence),
        "extra_trees": evaluate.window_scores(data.y, names[trees], data.person, classes),
    }
    if continuous:
        out["end_to_end"] = evaluate.total(continuous)
    return out


def personalisation(data: Windows, classes, epochs: int, seed: int) -> dict | None:
    """For each session of a player with several: other people only, against other people
    plus that player's other sessions. Both are scored on the same held-out session."""
    y = _indices(data.y, classes)
    names = np.array(classes)
    tests, generic, personal = [], [], []
    for person in np.unique(data.person):
        mine = data.person == person
        own = np.unique(data.session[mine])
        if len(own) < 2 or mine.all():
            continue
        others = train_cnn(data.X[~mine], y[~mine], len(classes), epochs, seed)
        for session in own:
            held = mine & (data.session == session)
            net = train_cnn(data.X[~held], y[~held], len(classes), epochs, seed)
            tests.append(np.flatnonzero(held))
            generic.append(model.predict(others, data.X[held]).argmax(1))
            personal.append(model.predict(net, data.X[held]).argmax(1))
    if not tests:
        return None
    at = np.concatenate(tests)
    return {name: evaluate.window_scores(data.y[at], names[np.concatenate(p)], data.person[at], classes)
            for name, p in (("other_people_only", generic), ("plus_own_sessions", personal))}


def run(data: Windows, out: Path, classes=config.MODEL_CLASSES, epochs: int = EPOCHS, seed: int = 0,
        personalise: bool = False, sessions: list[Session] = ()) -> dict:
    """Evaluate, then train the kept model on everything. Writes model.pt and metrics.json."""
    data = data.take(np.isin(data.y, classes))
    if len(classes) == len(config.STROKE_KINDS):
        if sessions:
            print("end-to-end scoring skipped: it needs the none class")
        sessions = ()  # without the "none" class every racket twirl would be a false stroke
    by = "person" if len(np.unique(data.person)) > 1 else "session"
    metrics = {"synthetic": data.synthetic, "windows": len(data), "epochs": epochs, "seed": seed, "evaluation": None}
    if len(np.unique(getattr(data, by))) > 1:
        metrics["evaluation"] = cross_validate(data, classes, epochs, seed, by, sessions)
    if personalise:
        metrics["personalisation"] = personalisation(data, classes, epochs, seed)
    net = train_cnn(data.X, _indices(data.y, classes), len(classes), epochs, seed)
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    metrics["parameters"] = model.parameter_count(net)
    metrics["model_version"] = model.save(out / "model.pt", net, classes, data.person, data.session, data.synthetic)
    (out / "metrics.json").write_text(json.dumps(metrics, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return metrics
