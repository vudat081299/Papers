"""One PNG per EDA question, and the self-contained Markdown report."""

from __future__ import annotations

import base64
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402

from . import config, eda, window  # noqa: E402
from .report import NAMES, SYNTHETIC  # noqa: E402

INK, MUTED, GRID = "#191919", "#666666", "#e4e4e4"
BLUE, ORANGE = "#257de0", "#f47230"
STYLE = {
    "figure.facecolor": "white", "axes.facecolor": "white", "axes.edgecolor": GRID, "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.8,
    "axes.axisbelow": True, "axes.spines.top": False, "axes.spines.right": False, "axes.labelcolor": MUTED, "xtick.color": MUTED, "ytick.color": MUTED,
    "text.color": INK, "font.size": 9.5, "axes.titlesize": 10.5, "axes.titlelocation": "left", "legend.frameon": False, "lines.linewidth": 2,
    "font.family": "DejaVu Sans", "savefig.dpi": 110,
}


def _reference(ax, x, text):
    """A dashed vertical line named at its top."""
    ax.axvline(x, color=MUTED, linewidth=1.5, linestyle=(0, (6, 4)))
    low, high = ax.get_xlim()
    right = x > (low + high) / 2
    ax.annotate(text, (x, 1), xycoords=("data", "axes fraction"), xytext=(-4 if right else 4, 2), textcoords="offset points",
                ha="right" if right else "left", color=MUTED, fontsize=8.5)


def _bars(ax, names, values, colours, note=None):
    y = np.arange(len(names))
    ax.barh(y, values, height=0.5, color=colours)
    for i, v in enumerate(values):
        ax.annotate(note(v) if note else f"{v:,}", (v, i), xytext=(5, 0), textcoords="offset points", va="center", fontsize=9)
    ax.set_yticks(y, names)
    ax.invert_yaxis()
    ax.grid(axis="y", visible=False)
    ax.margins(x=0.12)


def gaps(m, a):
    fig, ax = plt.subplots(figsize=(7, 3))
    ms = m.intervals * 1000
    ax.hist(ms, bins=np.linspace(0, max(60, ms.max() * 1.05), 80), color=BLUE)
    ax.set_yscale("log")
    ax.set_ylim(bottom=0.7)  # a single gap must stay visible
    _reference(ax, config.GAP_SECONDS * 1000, "khoảng trống: 50 ms")
    ax.set(xlabel="Khoảng cách giữa hai mẫu liền nhau (ms)", ylabel="Số lần (thang log)")
    return fig


def ceiling(m, a):
    top = np.abs(m.windows.X[m.windows.y != "none"][:, 3:]).max(axis=(1, 2)) * 180 / np.pi
    fig, ax = plt.subplots(figsize=(7, 3))
    ax.hist(top, bins=40, color=BLUE, rwidth=0.9)
    _reference(ax, config.GYRO_LIMIT_DPS, "trần: 2,000 °/s")
    ax.set(xlabel="Đỉnh của trục xoay nhanh nhất trong mỗi cú (°/s)", ylabel="Số cú")
    return fig


def balance(m, a):
    fig, ax = plt.subplots(figsize=(7, 3))
    _bars(ax, [NAMES[k] for k in a["counts"]], list(a["counts"].values()), BLUE)
    ax.set_xlabel("Số đoạn")
    return fig


def shapes(m, a):
    kinds = [k for k in config.STROKE_KINDS if (m.windows.y == k).any()]
    fig, axes = plt.subplots(1, len(kinds), figsize=(2.2 * len(kinds) + 0.6, 2.8), sharey=True, squeeze=False)
    t = window.window_times(0.0)
    for ax, k in zip(axes[0], kinds):
        low, mid, high = np.percentile(eda.profiles(m.windows.X[m.windows.y == k]), [25, 50, 75], axis=0)
        ax.fill_between(t, low, high, color=BLUE, alpha=0.18, linewidth=0)
        ax.plot(t, mid, color=BLUE)
        ax.set_title(f"{NAMES[k]} ({(m.windows.y == k).sum()})", fontsize=9)
        ax.set_xticks([-0.5, 0, 0.5])
    axes[0][0].set_ylabel("Tốc độ xoay (°/s)")
    fig.supxlabel("Giây quanh đỉnh; đường: trung vị, vùng: một nửa số cú ở giữa", fontsize=9, color=MUTED)
    return fig


def people(m, a):
    names = sorted(a["people"], key=lambda p: a["people"][p]["median_dps"])
    top = eda.window_peaks(m.windows.X)
    fig, ax = plt.subplots(figsize=(7, 1.4 + 0.35 * len(names)))
    for i, p in enumerate(names):
        q = np.percentile(top[(m.windows.person == p) & (m.windows.y == a["kind"])], [25, 50, 75])
        ax.plot(q[[0, 2]], [i, i], color=BLUE, alpha=0.35, linewidth=5, solid_capstyle="round")
        ax.plot(q[1], i, "o", color=BLUE, markersize=9, markeredgecolor="white", markeredgewidth=2)
    ax.set_yticks(range(len(names)), [f"{p} ({a['people'][p]['n']})" for p in names])
    ax.set_ylim(-0.6, len(names) - 0.4)
    ax.set_xlabel(f"Đỉnh tốc độ xoay, {NAMES[a['kind']]} (°/s); chấm: trung vị, vạch: một nửa số cú ở giữa")
    return fig


def thresholds(m, a):
    fig, axes = plt.subplots(1, len(a["kept"]), figsize=(2.2 * len(a["kept"]) + 0.6, 2.8), sharey=True, squeeze=False)
    for ax, (k, row) in zip(axes[0], a["kept"].items()):
        ax.axvline(config.STROKE_THRESHOLD_DPS, color=MUTED, linewidth=1.5, linestyle=(0, (6, 4)))
        ax.plot(eda.THRESHOLDS, [100 * v for v in row.values()], "-o", color=BLUE, markersize=7, markeredgecolor="white")
        ax.set_title(f"{NAMES[k]} ({len(m.labelled_dps[k])})", fontsize=9)
        ax.set_xticks([400, 600, 800])
    axes[0][0].set_ylabel("Tỷ lệ cú còn giữ (%)")
    axes[0][0].set_ylim(min(90, 100 * min(min(r.values()) for r in a["kept"].values()) - 5), 102)
    fig.supxlabel("Ngưỡng (°/s); vạch đứt: ngưỡng đang dùng, 400 °/s", fontsize=9, color=MUTED)
    return fig


def trust(m, a):
    names = ["đỉnh có nhãn", "đỉnh không có nhãn", "nhãn không có đỉnh"]
    values = [a["peaks"] - a["peaks_without_label"], a["peaks_without_label"], a["labels_without_peak"]]
    if a["double_labelled"]:
        names += ["gán hai lần, giống nhau", "gán hai lần, khác nhau"]
        values += [a["agree"], a["double_labelled"] - a["agree"]]
    fig, ax = plt.subplots(figsize=(7, 2.8))
    _bars(ax, names, values, BLUE)
    ax.set_xlabel("Số lượng")
    return fig


def idle(m, a):
    top, none = eda.window_peaks(m.windows.X), m.windows.y == "none"
    bins = np.linspace(top.min(), top.max(), 40)
    fig, axes = plt.subplots(2, 1, figsize=(7, 3.6), sharex=True)
    for ax, values, colour, name in ((axes[0], top[~none], BLUE, "cú"), (axes[1], top[none], ORANGE, "không phải cú")):
        ax.hist(values, bins=bins, color=colour, rwidth=0.9)
        ax.set_title(f"{name} ({len(values)})", fontsize=9.5)
        ax.set_ylabel("Số đỉnh")
    axes[1].set_xlabel("Đỉnh tốc độ xoay (°/s)")
    return fig


DRAW = {f.__name__: f for f in (gaps, ceiling, balance, shapes, people, thresholds, trust, idle)}


def write_report(m: eda.Material, out: Path) -> list[dict]:
    """PNG figures, numbers.json, numbers.csv and report.md with its images inside."""
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    answers = eda.answer(m)
    synthetic = m.windows.synthetic
    source = f"{m.recordings} phiên" if m.recordings else "một file đoạn đã cắt sẵn"
    lines = ["# EDA dữ liệu cảm biến", "", f"Nguồn: {source}, {len(m.windows)} đoạn, {len(np.unique(m.windows.person))} người.", ""]
    if synthetic:
        lines += [f"> {SYNTHETIC}", ""]
    with plt.rc_context(STYLE):
        for i, a in enumerate(answers, 1):
            lines += [f"## {i}. {a['question']}", "", a["sentence"], ""]
            if not a["known"]:
                continue
            fig = DRAW[a["id"]](m, a)
            if synthetic:
                fig.text(0.995, 0.995, "dữ liệu dựng sẵn", ha="right", va="top", fontsize=8, color=MUTED)
            fig.tight_layout(rect=(0, 0, 1, 0.95 if synthetic else 1))
            path = out / f"{i}-{a['id']}.png"
            fig.savefig(path)
            plt.close(fig)
            lines += [f"![{a['question']}](data:image/png;base64,{base64.b64encode(path.read_bytes()).decode()})", ""]
    (out / "report.md").write_text("\n".join(lines), encoding="utf-8")
    (out / "numbers.json").write_text(json.dumps({"synthetic": synthetic, "answers": answers}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    eda.numbers_table(answers).to_csv(out / "numbers.csv", index=False)
    return answers
