#!/usr/bin/env python3
"""Phép đo phân mảnh và hiệu năng ở profile batch; M11–M13 và S3 ở stream_perf.py, serve_perf.py. Gọi qua run_perf.sh."""
import csv
import os
import re
import subprocess
import tempfile

from lab import *

KEYS, TOTAL = 10555, 2973962


def put_all(t, rows, keys, unit=UNIT):
    for r in rows:
        for k in keys:
            if k in r:
                t.rec(r["variant"], r["rep"], k, r[k], unit.get(k, ""))


def silver_root(root):
    """Gốc tạm có sẵn bảng matches, để job Silver chạy nguyên bản mà không đụng /data/silver."""
    rm(root)
    cx(f"hdfs dfs -mkdir -p {root}/silver && hdfs dfs -cp /data/silver/matches {root}/silver/")


def expected_rows(parts):
    m = cx("hdfs dfs -cat /data/bronze/events/_manifest.jsonl")
    x = [json.loads(l) for l in m.splitlines()]
    x = [r for r in x if r["part"] < parts]
    return sum(r["rows"] for r in x), sum(r["bytes"] for r in x) / 1e6


def m1():
    profile("batch")
    t = Test("M1")
    root, ok, h = "/data/tmp/m1", True, {}
    for rep in (0, 1, 2, 3):
        for parts in ((8,) if rep == 0 else (8, 16, 32)):
            t.begin()
            silver_root(root)
            j = spark(f"/app/bench/spark_perf.py silver --parts {parts} --rep {rep}", f"M1_{parts}_{rep}", [f"DATA_ROOT={root}"])
            rm(root)
            if rep == 0:
                continue
            m, b = [x for x in j.json("METRIC") if x["step"] == "silver_events"][0], j.json("BENCH")[0]
            rows, mb = expected_rows(parts)
            good = b["rows"] == rows and b["duplicates"] == 0 and h.setdefault(parts, b["hash"]) == b["hash"]
            ok &= good
            begin = float(next(x for _, x in j.lines if x.startswith("BEGIN ")).split()[1])
            v = f"{parts * 100 // 32}%"
            t.rec(v, rep, "seconds", m["seconds"], "giây")
            t.rec(v, rep, "startup_seconds", begin - j.t0, "giây")
            t.rec(v, rep, "raw_mb_per_s", mb / m["seconds"], "MB/giây")
            t.rec(v, rep, "rows", b["rows"], "dòng")
            t.rec(v, rep, "correct", int(good), "0/1")
            tasks("M1", j.app(), "app", f"M1|{v}|{rep}")
    t.verdict(ok)


def count_ok(r, full=True):
    return not full or (r["keys"], r["total"]) == (KEYS, TOTAL)


def m2():
    profile("batch")
    t, h = Test("M2"), set()
    for n in (1, 2, 3):
        t.begin()
        j = spark(f"/app/bench/spark_perf.py count --tag M2 --sources {n}_executor=#16", f"M2_{n}", [f"EXECUTORS={n}"])
        put_all(t, j.json("BENCH"), ("seconds", "total"))
        h |= {(r["keys"], r["total"], r["hash"]) for r in j.json("BENCH")}
        tasks("M2", j.app())
    t.verdict(len(h) == 1, "mọi lần cùng kết quả")


def m3():
    profile("batch")
    t = Test("M3")
    t.begin()
    j = spark("/app/bench/spark_perf.py count --tag M3 --sources json=#32,parquet=/data/silver/events", "M3")
    put_all(t, j.json("BENCH"), ("seconds", "total"))
    for r in agg(tasks("M3", j.app())).items():
        _, v, rep = r[0].split("|")
        t.rec(v, rep, "input_mb", r[1]["input_mb"], "MB")
    t.verdict(all(count_ok(r) for r in j.json("BENCH")) and len({r["hash"] for r in j.json("BENCH")}) == 1, "10.555 khoá, tổng 2.973.962, cùng dấu băm")


def agg(rows):
    """Gộp các dòng của spark_tasks theo nhóm."""
    o = {}
    for r in rows:
        x = o.setdefault(r["stage"], dict.fromkeys(("tasks", "input_mb", "shuffle_local_mb", "shuffle_remote_mb", "run_s"), 0.0))
        for k in x:
            x[k] += float(r[k])
    return o


def spread(t, path, variant):
    """Block và byte mỗi DataNode giữ; trả về {block: {máy}}"""
    where, n = {}, {}
    for r in csv.DictReader(cx(f"python3 /app/bench/blocks.py {path}").splitlines()):
        where.setdefault(r["block"], set()).add(r["host"])
        x = n.setdefault(r["host"], [0, 0])
        x[0], x[1] = x[0] + 1, x[1] + int(r["bytes"])
    for h, (k, b) in sorted(n.items()):
        t.rec(variant, 1, f"blocks_{h}", k, "block")
        t.rec(variant, 1, f"mb_{h}", b / 1e6, "MB")
    t.rec(variant, 1, "blocks_total", len(where), "block")
    t.rec(variant, 1, "nodes_per_block", sum(map(len, where.values())) / len(where), "node")
    return where


def s1():
    profile("batch")
    t = Test("S1")
    t.begin()
    rm("/data/tmp/silver_rf1")
    cx("hdfs dfs -D dfs.replication=1 -cp /data/silver/events /data/tmp/silver_rf1")
    spread(t, "/data/silver/events", "rf3")
    one = spread(t, "/data/tmp/silver_rf1", "rf1")
    j = spark("/app/bench/spark_perf.py count --tag S1 --sources rf3=/data/silver/events,rf1=/data/tmp/silver_rf1", "S1")
    rm("/data/tmp/silver_rf1")
    b = j.json("BENCH")
    put_all(t, b, ("seconds",))
    for r in tasks("S1", j.app()):
        _, v, rep = r["stage"].split("|")
        if float(r["input_mb"]) > 0:
            t.rec(v, rep, f"read_tasks_{r['host']}_{r['locality']}", r["tasks"], "task")
    t.verdict(all(count_ok(r) for r in b) and all(len(x) == 1 for x in one.values()), "cùng kết quả; RF 1 mỗi block một node")


def m4():
    profile("batch")
    t = Test("M4")
    t.begin()
    rm("/data/tmp/m4")
    a = nn()
    j = Job("python3 -B /app/bench/small_files.py", "M4_load").wait(900)
    if j.rc:
        raise RuntimeError(j.lines[-1][1])
    for r in j.json("BENCH"):
        t.rec(r["variant"], 1, "load_seconds", r["load_seconds"], "giây")
        t.rec(r["variant"], 1, "files", r["files"], "file")
        t.rec(r["variant"], 1, "mb", r["mb"], "MB")
        n = len({x["block"] for x in csv.DictReader(cx(f"python3 /app/bench/blocks.py /data/tmp/m4/{r['variant']}").splitlines())})
        t.rec(r["variant"], 1, "namenode_objects", r["files"] + n, "file + block")
    rm("/data/tmp/m4/raw40_tung_lenh")
    j = spark("/app/bench/spark_perf.py small --tag M4 --sources raw400=/data/tmp/m4/raw400,gz400=/data/tmp/m4/gz400,gz4=/data/tmp/m4/gz4", "M4_read")
    b = j.json("BENCH")
    put_all(t, b, ("seconds", "partitions", "total"))
    tasks("M4", j.app())
    rm("/data/tmp/m4/raw400")
    total = {r["total"] for r in b}
    for v in ("gz4", "gz400"):
        t.begin()
        x = Job(f"MAPS=0 /app/jobs/mapreduce.sh /data/tmp/m4/{v} /data/tmp/m4/out_{v} && hdfs dfs -cat /data/tmp/m4/out_{v}/part-* | awk '{{s+=$2}} END{{print \"TOTAL\", s}}'", f"M4_mr_{v}").wait(1500)
        m = x.json("METRIC")[0]
        t.rec(v, 1, "mapreduce_seconds", m["seconds"], "giây")
        t.rec(v, 1, "mapreduce_maps", m["files_in"], "map")
        total.add(int(next(l for _, l in x.lines if l.startswith("TOTAL ")).split()[1]))
    rm("/data/tmp/m4")
    t.verdict(len(total) == 1, f"mọi cách cùng tổng {total}")


def m6():
    profile("batch")
    t = Test("M6")
    t.begin()
    j = spark("/app/bench/spark_perf.py join", "M6", timeout=2400)
    b = j.json("BENCH")
    for r in b:
        if "pairs" in r:
            t.rec(r["variant"], 1, "pairs", r["pairs"], "cặp phải xét")
    put_all(t, [r for r in b if r["rep"]], ("seconds", "passes", "pressed_low", "free_low"))
    for g, x in agg(tasks("M6", j.app())).items():
        if g.startswith("M6|"):
            _, v, rep = g.split("|")
            t.rec(v, rep, "shuffle_remote_mb", x["shuffle_remote_mb"], "MB")
            t.rec(v, rep, "shuffle_local_mb", x["shuffle_local_mb"], "MB")
    on, plan = False, []
    for _, x in j.lines:
        on = x.startswith("PLAN BEGIN") or on and not x.startswith("PLAN END")
        if on:
            plan.append(x)
    with open(f"{OUT}/plan_m6.txt", "w", encoding="utf-8") as f:
        f.write("\n".join(plan) + "\n")
    r = [x for x in b if x["rep"]]
    t.verdict(len({x["hash"] for x in r}) == 1 and all((x["passes"], x["pressed_low"], x["free_low"]) == (2423227, 45335, 113490) for x in r), "cùng dấu băm; 45.335 và 113.490")


def m9():
    profile("batch")
    t, ok = Test("M9"), True
    for rep in (1, 2, 3):
        t.begin()
        x = Job("/app/jobs/mapreduce.sh", f"M9_mr_{rep}").wait(600)
        m, txt = x.json("METRIC")[0], "\n".join(l for _, l in x.lines)
        g = lambda k: int(re.search(k + r"=(\d+)", txt)[1])
        t.rec("mapreduce", rep, "wall_seconds", m["seconds"], "giây")
        for k, name in (("Launched map tasks", "maps"), ("Data-local map tasks", "data_local_maps")):
            t.rec("mapreduce", rep, name, g(k), "map")
        t.rec("mapreduce", rep, "disk_written_mb", g("FILE: Number of bytes written") / 1e6, "MB")
        t.rec("mapreduce", rep, "shuffle_mb", g("Reduce shuffle bytes") / 1e6, "MB")
        mr = cx("hdfs dfs -cat /data/tmp/mr_out/part-*").split()
        ok &= m["rows_out"] == KEYS and sum(map(int, mr[1::2])) == TOTAL
        t.begin()
        j = spark(f"/app/bench/spark_perf.py rdd --tag M9 --rep {rep}", f"M9_rdd_{rep}")
        b = j.json("BENCH")[0]
        ok &= count_ok(b)
        t.rec("spark_rdd", rep, "wall_seconds", j.t1 - j.t0, "giây")
        t.rec("spark_rdd", rep, "seconds", b["seconds"], "giây")
        a = agg(tasks("M9", j.app())).get(f"M9|rdd|{rep}")
        t.rec("spark_rdd", rep, "shuffle_mb", a["shuffle_local_mb"] + a["shuffle_remote_mb"], "MB")
    t.verdict(ok, "10.555 khoá, tổng 2.973.962 ở mọi lần")


def m10():
    """Cần DUCKDB_PY: python có gói duckdb. JSON gốc lấy từ STATSBOMB_DIR trong infra/.env."""
    profile("batch")
    t = Test("M10")
    t.begin()
    py = os.environ["DUCKDB_PY"]
    raw = dict(x.strip().split("=", 1) for x in open(f"{ROOT}/infra/.env") if "=" in x)["STATSBOMB_DIR"]
    with tempfile.TemporaryDirectory() as d:
        cx("rm -rf /tmp/pq && hdfs dfs -get /data/silver/events /tmp/pq && hdfs dfs -test -e /data/tmp/mr_out/_SUCCESS && hdfs dfs -cat /data/tmp/mr_out/part-* > /tmp/mr.tsv")
        for a, b in (("/tmp/pq", "pq"), ("/tmp/mr.tsv", "mr.tsv")):
            subprocess.run(["docker", "cp", f"matchlab-client-1:{a}", f"{d}/{b}"], check=True, capture_output=True)
        cx("rm -rf /tmp/pq /tmp/mr.tsv")
        r = subprocess.run([py, "-I", f"{HERE}/duck.py", f"{raw}/events", f"{d}/pq", f"{d}/mr.tsv"], capture_output=True, text=True, timeout=900)
    if r.returncode:
        raise RuntimeError(r.stderr[-500:])
    b = [json.loads(x[6:]) for x in r.stdout.splitlines()]
    put_all(t, [x for x in b if x["rep"]], ("seconds", "total"))
    t.verdict(all(x["same_as_mapreduce"] for x in b), "từng khoá bằng kết quả MapReduce")


def m14():
    profile("batch")
    t = Test("M14")
    t.begin()
    j = spark("/app/bench/spark_perf.py kmeans", "M14", timeout=2400)
    b = j.json("BENCH")
    for r in b:
        if "iteration" in r:
            t.rec(r["variant"], r["rep"], f"iter_{r['iteration']:02d}_seconds", r["iter_seconds"], "giây")
        else:
            t.rec(r["variant"], r["rep"], "seconds", r["seconds"], "giây")
            t.rec(r["variant"], r["rep"], "sse", r["sse"], "tổng bình phương sai lệch")
    mb = {}
    for x in tasks("M14", j.app()):  # Bytes Read gồm cả đọc từ cache: task đọc cache là PROCESS_LOCAL, đọc HDFS là NODE_LOCAL hoặc xa hơn
        _, v, rep, _ = x["stage"].split("|")
        k = v, rep, "input_ram_mb" if x["locality"] == "PROCESS_LOCAL" else "input_hdfs_mb"
        mb[k] = mb.get(k, 0) + float(x["input_mb"])
    for (v, rep, k), x in sorted(mb.items()):
        t.rec(v, rep, k, x, "MB")
    e = [r for r in b if "sse" in r]
    same = lambda p: max(r["sse"] for r in e if r["variant"].startswith(p)) / min(r["sse"] for r in e if r["variant"].startswith(p)) - 1 < 1e-9
    t.rec("–", 0, "points", e[0]["points"], "điểm")
    t.verdict(same("tay") and same("mllib"), "có và không cache cho cùng tổng sai lệch")


TABLE = {"M1": m1, "M3": m3, "S1": s1, "M2": m2, "M4": m4, "M6": m6, "M9": m9, "M10": m10, "M14": m14}

if __name__ == "__main__":
    for c in sys.argv[1:] or TABLE:
        drop_tasks(c)
    main(TABLE, list(TABLE))
