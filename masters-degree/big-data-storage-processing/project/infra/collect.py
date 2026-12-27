#!/usr/bin/env python3
"""Gom dòng METRIC, COUNT và dòng luật D… trong log một bước vào results/pipeline/*.csv. Ghi thêm, không ghi đè."""
import argparse
import csv
import json
import os
import re

ap = argparse.ArgumentParser()
ap.add_argument("log")
ap.add_argument("out")
ap.add_argument("--label", required=True)
ap.add_argument("--run-id", required=True)
ap.add_argument("--started", required=True)
ap.add_argument("--wall", required=True)
a = ap.parse_args()
STEP = ["label", "run_id", "step", "started_at", "seconds", "wall_seconds", "files_in", "files_out", "rows_in", "rows_out", "rejected", "raw_mb", "out_mb", "note"]
steps, counts, rules, checks, plan, on = [], [], [], [], [], False
for line in open(a.log, encoding="utf-8"):
    if line.startswith("METRIC "):
        m = json.loads(line[7:])
        known = {k: m.pop(k) for k in list(m) if k in STEP}
        note = "; ".join(f"{k}={v}" for k, v in m.items() if v not in ("", "{}"))
        steps.append({"label": a.label, "run_id": a.run_id, "started_at": a.started, "wall_seconds": a.wall, **known, "note": note})
    elif line.startswith("CHECK "):
        checks.append(json.loads(line[6:]))
    elif line.startswith("PLAN "):
        on = line.startswith("PLAN BEGIN")
    elif on:
        plan.append(line)
    elif line.startswith("COUNT "):
        counts.append(json.loads(line[6:]))
    elif m := re.match(r"(D\d+)\s+(ĐẠT|TRƯỢT|BỎ QUA)\s+(chặn|báo)\s+(.*?) \| có (.*) \| mong đợi (.*)$", line.strip()):
        rules.append({"label": a.label, "run_id": a.run_id, **dict(zip(("rule", "status", "severity", "check", "observed", "expected"), m.groups()))})


def append(name, rows, cols):
    p = f"{a.out}/{name}"
    new = not os.path.exists(p)
    with open(p, "a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, cols, restval="")
        if new:
            w.writeheader()
        w.writerows(rows)


if steps:
    append("steps.csv", steps, STEP)
if rules:
    append("dq_rules.csv", rules, ["label", "run_id", "rule", "severity", "status", "check", "observed", "expected"])
if counts:
    # đối chiếu với số đếm của EDA (DuckDB, đọc thẳng JSON gốc)
    ref = {r["code"]: r for r in csv.DictReader(open(f"{os.path.dirname(os.path.abspath(__file__))}/../results/eda/quality.csv", encoding="utf-8"))}
    rows = [{"label": a.label, "code": c["code"], "check": ref[c["code"]]["check"], "eda_bad": ref[c["code"]]["n_bad"], "spark_bad": c["bad"],
             "eda_total": ref[c["code"]]["n_total"], "spark_total": c["total"], "diff_bad": c["bad"] - int(ref[c["code"]]["n_bad"]),
             "diff_total": c["total"] - int(ref[c["code"]]["n_total"])} for c in counts]
    append("compare_eda.csv", rows, list(rows[0]))
    off = [r["code"] for r in rows if r["diff_bad"] or r["diff_total"]]
    print(f"đối chiếu EDA: {len(rows) - len(off)}/{len(rows)} mã khớp" + (f", lệch: {' '.join(off)}" if off else ""))
if checks:  # mỗi run_id giữ lần so mới nhất
    p = f"{a.out}/gold_check.csv"
    old = [r for r in csv.DictReader(open(p, encoding="utf-8")) if r["run_id"] != a.run_id] if os.path.exists(p) else []
    with open(p, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, list(checks[0]))
        w.writeheader()
        w.writerows(old + checks)
if plan:  # chỉ giữ cây toán tử của kế hoạch cuối cùng, bỏ phần chi tiết từng toán tử
    text = "".join(plan)
    tree = text.split("== Initial Plan ==")[0].rstrip("+- ").rstrip()
    open(f"{a.out}/plan_bq2.txt", "w", encoding="utf-8").write(tree + "\n")
