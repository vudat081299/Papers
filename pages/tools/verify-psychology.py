#!/usr/bin/env python3
"""Tính lại các con số in trong pages/data/psychology.json và so hằng số với pages/js/psychology-*.js.
Chạy: python3 pages/tools/verify-psychology.py (thoát 1 nếu có chỗ lệch)."""
import json, math, random, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEXT = (ROOT / "pages/data/psychology.json").read_text(encoding="utf-8")
JS = {p.stem: p.read_text(encoding="utf-8") for p in (ROOT / "pages/js").glob("psychology-*.js")}
bad = []


def check(name, value, lo, hi=None, text=None):
    hi = lo if hi is None else hi
    ok = lo <= value <= hi and (text is None or text in TEXT)
    print(("ok  " if ok else "SAI ") + f"{name}: {value:.4g} (cần {lo:g}–{hi:g})" + (f" · chữ {text!r}" if text else ""))
    if not ok:
        bad.append(name)


def cdf(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))


# lab-conf: r lý thuyết khi tác động thật = 0, c = 0.8
c = 0.8
check("r do biến thứ ba", c * c / math.sqrt(c * c + 0.36), 0.635, 0.645, "0.64")

# lab-power
check("báo động giả khi đo 5 thang", 1 - 0.95 ** 5, 0.225, 0.227, "23%")
rng = random.Random(1)
n, d, reps, tcrit = 20, 0.3, 40000, 2.0244   # t(0.975; 38)
sig = []
for _ in range(reps):
    diff = rng.gauss(d, math.sqrt(2 / n))
    s = math.sqrt(rng.gammavariate(19, 2) / 38)   # chi² 38 bậc tự do
    g = diff / s
    if abs(g * math.sqrt(n / 2)) > tcrit:
        sig.append(g)
check("lực khi d = 0.3, n = 20", len(sig) / reps, 0.14, 0.17, "15%")
check("d phồng lên mấy lần", sum(sig) / len(sig) / d, 2, 3, "2–3 lần")

# lab-herit
check("h² khi môi trường 2.0", 1 / (1 + 4), 0.2, 0.2, "0.20")
check("h² khi môi trường 0.2", 1 / (1 + 0.04), 0.955, 0.965, "0.96")

# lab-sdt, giá trị mặc định
check("bắt đúng", 1 - cdf(1.5 - 1.8), 0.615, 0.625, "62%")
check("báo nhầm", 1 - cdf(1.5), 0.065, 0.069, "7%")

# lab-space
def last(days, exam=60):
    S = 2.2
    for i, day in enumerate(days):
        end = days[i + 1] if i + 1 < len(days) else exam
        R = 0.1 + 0.9 * math.exp(-(end - day) / S)
        S = S * (1 + 3.2 * (1 - R)) + 1.5
    return R

check("dồn một ngày", last([i * 0.15 for i in range(4)]), 0.095, 0.105, "10%")
check("giãn cách 7 ngày", last([i * 7 for i in range(4)]), 0.45, 0.75)
print("   giãn cách 7 ngày, 4 buổi:", round(last([i * 7 for i in range(4)]), 3))

# sàng lọc: 3%, 90%, 85%, đếm trên 1,000 người
tp, fp = round(30 * 0.9), math.floor(970 * 0.15 + 0.5)
check("dương tính", tp + fp, 173, 173, "173")
check("dương tính thì mắc", tp / (tp + fp), 0.155, 0.157, "15.6%")
check("Nam", 45 / 140, 0.32, 0.322, "45/140")
check("r = 0.3 giải thích", 0.3 ** 2, 0.09, 0.0901, "9%")
check("trong ±1 độ lệch chuẩn", 2 * cdf(1) - 1, 0.682, 0.684, "68%")
check("Loftus & Palmer", 16 / 50, 0.32, 0.32, "32%")

for stem, needle in {
    "psychology-confound": "0.6 * d.b[i]", "psychology-spacing": "S * (1 + 3.2 * (1 - keep(end - d, S))) + 1.5",
    "psychology-power": "hack ? 5 : 1", "psychology-schedules": "RATIO = 10, GAP = 30",
}.items():
    if needle not in JS[stem]:
        bad.append(stem); print("SAI  hằng số đổi ở", stem)

data = json.loads(TEXT)
ids = set()
def walk(x):
    if isinstance(x, dict):
        if isinstance(x.get("id"), str):
            if x["id"] in ids: bad.append("id trùng " + x["id"]); print("SAI  id trùng", x["id"])
            ids.add(x["id"])
        for v in x.values(): walk(v)
    elif isinstance(x, list):
        for v in x: walk(v)
walk(data)
sys.exit(1 if bad else 0)
