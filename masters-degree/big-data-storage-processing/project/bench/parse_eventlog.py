#!/usr/bin/env python3
"""Đọc Spark event log, ra CSV: việc nằm ở máy nào, dữ liệu gần hay xa, shuffle qua mạng bao nhiêu.

    python3 parse_eventlog.py --all                          mọi app trong hdfs:///data/spark-logs
    python3 parse_eventlog.py application_… [application_…]  vài app
    python3 parse_eventlog.py --file <event log cục bộ>
    --by stage | app      một dòng mỗi (app, stage, máy, Locality) hoặc gộp cả app (mặc định)

Chạy trong container client. remote_mb là byte shuffle lấy từ executor ở máy khác; local_mb là lấy tại chỗ.
"""
import argparse
import csv
import json
import subprocess
import sys
from collections import defaultdict

DIR = "/data/spark-logs"
SUM = ["tasks", "failed", "run_s", "input_mb", "shuffle_local_mb", "shuffle_remote_mb", "shuffle_write_mb", "spill_disk_mb"]


def lines(src, local):
    if local:
        with open(src, encoding="utf-8") as f:
            yield from f
        return
    p = subprocess.Popen(["hdfs", "dfs", "-cat", f"{DIR}/{src}"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    yield from p.stdout
    err = p.stderr.read()
    if p.wait():
        sys.exit(f"không đọc được {src}: {err.strip()[-200:]}")


def parse(it, by):
    app, name, rows, lost = "", "", defaultdict(lambda: [0.0] * len(SUM)), 0
    for line in it:
        # so tên sự kiện trước khi parse: phần lớn dòng không cần
        if '"SparkListenerApplicationStart"' in line:
            e = json.loads(line)
            app, name = e["App ID"], e["App Name"]
        elif '"SparkListenerExecutorRemoved"' in line:
            lost += 1
        elif '"SparkListenerTaskEnd"' in line:
            e = json.loads(line)
            i, m = e["Task Info"], e.get("Task Metrics") or {}
            r, w, n = m.get("Shuffle Read Metrics", {}), m.get("Shuffle Write Metrics", {}), m.get("Input Metrics", {})
            v = [1, bool(i["Failed"] or i["Killed"]), m.get("Executor Run Time", 0) / 1e3, n.get("Bytes Read", 0) / 1e6, r.get("Local Bytes Read", 0) / 1e6,
                 r.get("Remote Bytes Read", 0) / 1e6, w.get("Shuffle Bytes Written", 0) / 1e6, m.get("Disk Bytes Spilled", 0) / 1e6]
            k = (e["Stage ID"] if by == "stage" else "", i["Host"], i["Locality"])
            rows[k] = [a + b for a, b in zip(rows[k], v)]
    for (stage, host, loc), v in sorted(rows.items(), key=str):
        yield {"app_id": app, "app_name": name, "stage": stage, "host": host, "locality": loc, **{k: round(x, 2) if k.endswith(("_mb", "_s")) else int(x) for k, x in zip(SUM, v)},
               "executors_removed": lost}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("apps", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--file")
    ap.add_argument("--by", choices=["app", "stage"], default="app")
    a = ap.parse_args()
    src = a.apps
    if a.all:
        out = subprocess.run(["hdfs", "dfs", "-ls", "-C", DIR], capture_output=True, text=True, check=True).stdout.split()
        src = [p.rsplit("/", 1)[1] for p in out if not p.endswith((".inprogress", ".zstd"))]
    w = csv.DictWriter(sys.stdout, ["app_id", "app_name", "stage", "host", "locality"] + SUM + ["executors_removed"], lineterminator="\n")
    w.writeheader()
    for x in [a.file] if a.file else src:
        w.writerows(parse(lines(x, bool(a.file)), a.by))


if __name__ == "__main__":
    main()
