#!/usr/bin/env python3
"""Phép chịu lỗi ở profile batch và publish; phần luồng ở stream_perf.py, Cassandra ở serve_perf.py. Gọi qua run_faults.sh."""
import csv
import re

from lab import *
from perf import agg, expected_rows, silver_root, spread

GB = 1 << 30
# 1 GiB giả ngẫu nhiên, lần nào cũng y hệt: khỏi tốn đĩa cho bản gốc
GEN = f"openssl enc -aes-128-ctr -K 00000000000000000000000000000007 -iv 00000000000000000000000000000000 -in /dev/zero 2>/dev/null | head -c {GB}"
KILL = "kill -9 $(cat /tmp/hadoop-hadoop-{}.pid)"


def sha(cmd):
    return cx(f"{cmd} | sha256sum").split()[0]


def f1():
    profile("batch")
    t = Test("F1")
    t.begin()
    heal()
    want = sha(GEN)
    rm("/data/tmp/f1")
    t0 = time.time()
    w = Watch(t0)
    put = Job(f"hdfs dfs -mkdir -p /data/tmp; {GEN} | hdfs dfs -put - /data/tmp/f1; exit ${{PIPESTATUS[2]}}", "F1_put")
    time.sleep(5)
    running = put.is_alive()
    cx(KILL.format("datanode"), "worker2")
    t_kill = time.time() - t0
    put.wait(300)
    t.rec("mất worker2", 1, "write_still_running_at_kill", int(running), "0/1")
    t.rec("mất worker2", 1, "write_seconds", put.t1 - put.t0, "giây")
    t.rec("mất worker2", 1, "write_exit_code", put.rc, "mã")
    t1 = time.time()
    got = sha("hdfs dfs -cat /data/tmp/f1 2>/tmp/f1.err")
    size, err = cx("hdfs dfs -stat %b /data/tmp/f1").strip(), cx("grep -vE '^$|WARN util' /tmp/f1.err | cut -c1-300 | head -20", check=False).stdout
    say("   ", size, "byte;", err)
    t.rec("mất worker2", 1, "file_bytes", size, "byte")
    t.rec("mất worker2", 1, "read_seconds", time.time() - t1, "giây")
    t.rec("mất worker2", 1, "sha256_match", int(got == want), "0/1")
    while time.time() - t0 < t_kill + 100:  # đợi NameNode coi node là chết
        time.sleep(1)
    x = nn()
    t.rec("mất worker2", 1, "live_datanodes", x["live"], "node")
    t.rec("mất worker2", 1, "under_replicated_peak", max(v for _, k, v in w.rows if k == "under"), "block")
    t.rec("mất worker2", 1, "missing_blocks", x["missing"], "block")
    dead = next((s for s, k, v in w.rows if k == "live" and v == 2), None)
    t.rec("mất worker2", 1, "detect_dead_seconds", round(dead - t_kill, 1) if dead else "không thấy", "giây")
    cx("hdfs --daemon start datanode", "worker2")
    t_back = time.time() - t0
    heal()
    zero = [s for s, k, v in w.rows if k == "under" and v == 0 and s > t_back]
    t.rec("bật lại", 1, "seconds_to_zero_under_replicated", max(0, zero[-1] - t_back) if zero else 0, "giây")
    got2, rep = sha("hdfs dfs -cat /data/tmp/f1"), cx("hdfs dfs -stat %r /data/tmp/f1").strip()
    under = nn()["under"]
    t.rec("bật lại", 1, "under_replicated", under, "block")
    w.on = False
    series("F1", "mất worker2", 1, w.rows + [(t_kill, "mark", "tắt DataNode worker2"), (put.t1 - t0, "mark", "ghi xong"), (t_back, "mark", "bật lại")])
    rm("/data/tmp/f1")
    t.verdict(running and put.rc == 0 and got == got2 == want and under == 0 and rep == "3", "sha256 khớp, 0 block thiếu")


def f2():
    """So với M1 50% (cùng job, không tắt máy)."""
    profile("batch")
    t = Test("F2")
    rows, _ = expected_rows(16)
    ok, root = True, "/data/tmp/f2"
    for rep in (1, 2, 3):
        t.begin()
        heal()
        nodes_up()
        silver_root(root)
        j = Job("/app/jobs/submit.sh /app/bench/spark_perf.py silver --parts 16 --rep %d" % rep, f"F2_{rep}", [f"DATA_ROOT={root}"])
        begin = float(j.wait_line("^BEGIN ", 120)[1].split()[1])
        app = j.app()
        ips = {cx("hostname -i", s).split()[0]: s for s in ("worker1", "worker2", "worker3")}  # client mode: YARN báo AM bằng IP
        am = re.search(r"AM Host : (\S+)", cx(f"yarn application -status {app} 2>/dev/null"))
        time.sleep(max(0, begin + 35 - time.time()))
        w = Watch(begin)
        kill("worker2")
        j.wait(900)
        t.rec("mất worker2", rep, "am_host", ips.get(am[1], am[1]) if am else "?", "máy")
        t.rec("mất worker2", rep, "exit_code", j.rc, "mã")
        m = [x for x in j.json("METRIC") if x["step"] == "silver_events"]
        good = False
        if m:
            b = j.json("BENCH")[0]
            good = b["rows"] == rows and b["duplicates"] == 0
            t.rec("mất worker2", rep, "seconds", m[0]["seconds"], "giây")
            t.rec("mất worker2", rep, "rows", b["rows"], "dòng")
            t.rec("mất worker2", rep, "duplicates", b["duplicates"], "dòng")
            t.rec("mất worker2", rep, "hash", b["hash"], "dấu băm")
        t.rec("mất worker2", rep, "correct", int(good), "0/1")
        ok &= good
        start("worker2")
        t.rec("mất worker2", rep, "heal_seconds", heal(), "giây sau khi bật lại")
        nodes_up()
        w.on = False
        for h, x in host(tasks("F2", app, "app", f"F2|mất worker2|{rep}")).items():
            t.rec("mất worker2", rep, f"tasks_{h}", x[0], "task")
            t.rec("mất worker2", rep, f"failed_{h}", x[1], "task")
        tl = timeline(app)
        t.rec("mất worker2", rep, "tasks_redone", sum(int(r["redone"]) for r in tl), "task chạy lại dù đã từng xong")
        series("F2", "mất worker2", rep, [(int(r["t_s"]), f"done_{r['host']}", r["done"]) for r in tl] + [(35, "mark", "tắt worker2")] + [r for r in w.rows if r[1] != "live" or r[2] != 3])
        rm(root)
    f2base()
    t.verdict(ok, "đủ dòng theo manifest, không trùng event_id")


def host(rows):
    o = {}
    for r in rows:
        x = o.setdefault(r["host"], [0, 0])
        x[0], x[1] = x[0] + int(r["tasks"]), x[1] + int(r["failed"])
    return o


def timeline(app, step=5):
    return list(csv.DictReader(cx(f"python3 /app/bench/parse_eventlog.py --timeline {step} {app}").splitlines()))


def f2base():
    """Tiến độ task của M1 50% lần 1, để vẽ cạnh F2."""
    apps = [r["app_id"] for r in csv.DictReader(open(f"{OUT}/spark_tasks.csv", encoding="utf-8")) if r["group"] == "M1|50%|1"]
    series("F2", "không mất máy", 1, [(int(r["t_s"]), f"done_{r['host']}", r["done"]) for r in timeline(apps[0])])


def s2():
    profile("batch")
    t = Test("S2")
    t.begin()
    heal()
    want, p = sha(GEN), "/data/tmp/s2"
    rm(p)
    cx(f"{GEN} | hdfs dfs -D dfs.replication=1 -put - {p}; exit ${{PIPESTATUS[2]}}")  # openssl luôn chết vì SIGPIPE nên không dùng pipefail
    where = spread(t, p, "rf1")
    rows = list(csv.DictReader(cx(f"python3 /app/bench/blocks.py {p}").splitlines()))
    for i, r in enumerate(rows):
        t.rec("rf1", 1, f"block_{i}_host", r["host"], "máy")
    lost = [r["block"] for r in rows if r["host"] == "worker2"]
    cx(KILL.format("datanode"), "worker2")
    r = cx(f"timeout 120 hdfs dfs -cat {p} 2>/tmp/e | wc -c; grep -oE 'BlockMissingException|Could not obtain block: [^ ]+' /tmp/e | sort -u | head -3", check=False)
    out = r.stdout.split("\n")
    t.rec("mất worker2", 1, "bytes_read", int(out[0]), f"byte trên {GB}")
    t.rec("mất worker2", 1, "read_error", " ".join(out[1:]).strip()[:120], "text")
    end = time.time() + 120
    while time.time() < end and nn()["missing"] == 0:
        time.sleep(1)
    miss = nn()["missing"]
    t.rec("mất worker2", 1, "missing_blocks", miss, "block")
    t.rec("mất worker2", 1, "blocks_on_worker2", len(lost), "block")
    cx("hdfs --daemon start datanode", "worker2")
    heal()
    got = sha(f"hdfs dfs -cat {p}")
    t.rec("bật lại", 1, "sha256_match", int(got == want), "0/1")
    rm(p)
    t.verdict(len(where) == 8 and int(out[0]) < GB and miss == len(lost) and got == want, "mất đúng số block của node; bật lại thì khớp")


def f3():
    """Hai cách: mặc định (reduce kéo dữ liệu ngay khi map đầu tiên xong) và reduce chỉ bắt đầu khi mọi map đã xong."""
    profile("batch")
    t = Test("F3")
    ok = [f3_one(t, v, o) for v, o in (("reduce kéo sớm (mặc định)", ""), ("reduce đợi hết map", "MR_OPTS='-D mapreduce.job.reduce.slowstart.completedmaps=1.0' "))]
    t.verdict(all(ok), "10.555 khoá, tổng 2.973.962 ở cả hai cách")


def f3_one(t, name, opts):
    t.begin()
    heal()
    nodes_up()
    j = Job(opts + "/app/jobs/mapreduce.sh", "F3")
    t0, k = time.time(), None
    while j.is_alive() and k is None:
        x = cx("grep -oE 'map [0-9]+% reduce [0-9]+%' /tmp/mr.log | tail -1", check=False).stdout
        m = re.search(r"map (\d+)%", x)
        if m and int(m[1]) >= 50 and time.time() - t0 > 10:
            k = int(m[1])
            am = cx("yarn application -list 2>/dev/null | grep -oE 'application_[0-9_]+' | head -1").strip()
            am_host = re.search(r"AM Host : (\S+)", cx(f"yarn application -status {am} 2>/dev/null"))
            cx(KILL.format("nodemanager"), "worker2")
            t_kill = time.time() - t0
        time.sleep(1)
    j.wait(900)
    txt = cx("cat /tmp/mr.log")
    t.rec(name, 1, "fetch_failures", len(re.findall("Too many fetch failures|Shuffle Error", txt)), "lần")
    g = lambda n: int((re.search(n + r"=(\d+)", txt) or [0, 0])[1])
    t.rec(name, 1, "map_percent_at_kill", k, "%")
    t.rec(name, 1, "am_host", am_host[1] if am_host else "?", "máy")
    t.rec(name, 1, "kill_at_seconds", t_kill, "giây")
    t.rec(name, 1, "seconds", j.json("METRIC")[0]["seconds"] if j.json("METRIC") else "lỗi", "giây")
    for a, b in (("Launched map tasks", "maps_launched"), ("Killed map tasks", "maps_killed"), ("Failed map tasks", "maps_failed"), ("Launched reduce tasks", "reduces_launched")):
        t.rec(name, 1, b, g(a), "task")
    t.rec(name, 1, "maps_rerun", g("Launched map tasks") - 32, "map chạy thêm ngoài 32")
    mr = cx("hdfs dfs -cat /data/tmp/mr_out/part-*").split()
    n, s = len(mr) // 2, sum(map(int, mr[1::2]))
    t.rec(name, 1, "keys", n, "khoá")
    t.rec(name, 1, "total", s, "đường chuyền")
    prog = re.findall(r"(\d\d:\d\d:\d\d) INFO mapreduce.Job:\s+map (\d+)% reduce (\d+)%", txt)
    if prog:
        sec = lambda h: sum(int(a) * b for a, b in zip(h.split(":"), (3600, 60, 1)))
        z = sec(prog[0][0])
        series("F3", name, 1, [(sec(a) - z, "map_percent", b) for a, b, _ in prog] + [(sec(a) - z, "reduce_percent", c) for a, _, c in prog])
    kill("worker2")  # dọn cả các tiến trình map mồ côi
    start("worker2")
    heal()
    nodes_up()
    return j.rc == 0 and (n, s) == (10555, 2973962)


def f11():
    profile("batch")
    t = Test("F11")
    t.begin()
    a = nn()
    fs = lambda: re.search(r"Status: (\w+)[\s\S]*?Total files:\s+(\d+)", cx("hdfs fsck /data 2>/dev/null", check=False).stdout)
    before = fs()
    t0 = time.time()
    kill("namenode")
    r = cx("timeout 60 hdfs dfs -ls /data", check=False)
    t.rec("mất NameNode", 1, "ls_exit_code", r.returncode, "mã")
    t.rec("mất NameNode", 1, "ls_error", next((x for x in (r.stdout + r.stderr).splitlines() if x.startswith("-")), "")[:120], "text")
    time.sleep(max(0, 20 - (time.time() - t0)))
    start("namenode")
    t1 = time.time()
    while "OFF" not in cx("timeout 20 hdfs dfsadmin -safemode get 2>/dev/null", check=False).stdout and time.time() - t1 < 300:
        time.sleep(1)
    t.rec("bật lại", 1, "seconds_to_safemode_off", time.time() - t1, "giây")
    heal()
    after = fs()
    t.rec("bật lại", 1, "fsck", after[1], "text")
    t.rec("bật lại", 1, "files_before", before[2], "file")
    t.rec("bật lại", 1, "files_after", after[2], "file")
    t.verdict(r.returncode != 0 and after[1] == "HEALTHY" and before[2] == after[2], "HEALTHY, số file không đổi")


def f13():
    """Chạy lại bước nạp three-sixty vào gốc tạm: 425 tốt, 1 cách ly."""
    profile("batch")
    t = Test("F13")
    t.begin()
    root = "/data/tmp/f13"
    rm(root)
    j = Job("python3 -B /app/jobs/bronze.py --kinds three_sixty", "F13", [f"DATA_ROOT={root}"]).wait(600)
    m = [json.loads(x) for x in cx(f"hdfs dfs -cat {root}/bronze/three_sixty/_manifest.jsonl").splitlines()]
    bad = [x for x in m if "error" in x]
    held = cx(f"hdfs dfs -ls -C {root}/quarantine/three_sixty").split()
    same = cx(f"hdfs dfs -cat {held[0]} | sha256sum").split()[0] == bad[0]["sha256"]
    for k, v, u in (("exit_code", j.rc, "mã"), ("good_files", len(m) - len(bad), "file"), ("quarantined_files", len(held), "file"), ("reason", bad[0]["error"][:100], "text"),
                    ("sha256_match", int(same), "0/1"), ("seconds", j.json("METRIC")[0]["seconds"], "giây")):
        t.rec("file hỏng", 1, k, v, u)
    rm(root)
    t.verdict(j.rc == 0 and len(m) - len(bad) == 425 and len(held) == 1 and same, "425 tốt, 1 cách ly nguyên byte")


GOLD_T = ["bq2_match", "bq2_zone", "bq3_minute_batch", "bq3_normal", "bq5_player_form", "bq5_player_zone", "bq_evidence", "evidence_match", "player_grid", "player_grid_ref", "pre_match_answer"]


def f10():
    """Tính lại trọn Gold hai lần vào cùng một run_id nháp, so dấu băm với nhau và với bản đang công bố. Không đổi con trỏ. Rồi test-gate."""
    profile("publish")
    t = Test("F10")
    ptr = lambda: json.loads(cx("hdfs dfs -cat /data/gold/_pointer/current.json"))
    old, rid = ptr(), "00000000T000000Z-f10"
    hashes = {}

    def prints(run, app):
        j = Job(f"/app/jobs/submit.sh /app/bench/gold_hash.py {run}", app).wait(300)
        if j.rc:
            raise RuntimeError(j.lines[-1][1])
        return {r["table"]: (r["rows"], r["hash"]) for r in j.json("BENCH")}
    try:
        hashes["published"] = prints(old["run_id"], "F10_pub")
        for rep in (1, 2):
            t.begin()
            t0 = time.time()
            r = subprocess.run([f"{ROOT}/infra/run_batch.sh", "bq1", "bq2", "bq3", "bq4", "bq5", "evidence", "dq_gold"], capture_output=True, text=True,
                               env={**os.environ, "RUN_ID": rid, "AS_OF": "2016-02-07", "OUT": f"{LOGS}/f10", "LOGS": f"{LOGS}/f10", "LABEL": f"f10_{rep}"})
            if r.returncode:
                raise RuntimeError(r.stdout[-600:] + r.stderr[-300:])
            t.rec("tính lại", rep, "seconds", time.time() - t0, "giây, cả khởi động")
            hashes[rep] = prints(rid, f"F10_{rep}")
        same = {x: sum(hashes[a][x] == hashes[b][x] for a, b in ((1, 2), (1, "published"))) for x in GOLD_T}
        for x in GOLD_T:
            t.rec(x, 1, "rows", hashes[1][x][0], "dòng")
            t.rec(x, 1, "same_run1_run2", int(hashes[1][x] == hashes[2][x]), "0/1")
            t.rec(x, 1, "same_as_published", int(hashes[1][x] == hashes["published"][x]), "0/1")
        t.rec("tính lại", 1, "pointer_unchanged", int(ptr() == old), "0/1")
    finally:
        rm(f"'/data/gold/*/run_id={rid}'")
    t.begin()
    g = Job("/app/jobs/tests/run_bad_gold.sh", "F10_gate").wait(900)
    n = sum(x.startswith("ĐẠT ") for _, x in g.lines)
    t.rec("D10, D11 trượt", 1, "gate_checks_passed", n, "trên 3")
    t.rec("D10, D11 trượt", 1, "pointer_unchanged", int(ptr() == old), "0/1")
    # D4 trượt: chép kết quả kiểm Silver của bản đang công bố, đổi D4 thành TRƯỢT, rồi gọi publish.py
    d = Job("/app/jobs/submit.sh /app/bench/gold_hash.py --break-d4 " + old["run_id"], "F10_d4").wait(300)
    p = Job(f"/app/jobs/submit.sh /app/jobs/publish.py --run-id 00000000T000000Z-d4 --tables bq2_zone", "F10_d4_publish").wait(300)
    refuse = next((x for _, x in p.lines if x.startswith("TỪ CHỐI")), "")
    rm("'/data/gold/*/run_id=00000000T000000Z-d4'")
    t.rec("D4 trượt", 1, "publish_exit_code", p.rc, "mã")
    t.rec("D4 trượt", 1, "message", refuse[:140], "text")
    t.rec("D4 trượt", 1, "pointer_unchanged", int(ptr() == old), "0/1")
    t.verdict(all(v == 2 for v in same.values()) and n == 3 and d.rc == 0 and p.rc == 2 and "D4" in refuse and ptr() == old, "mọi bảng cùng dấu băm; con trỏ đứng yên")


TABLE = {"F2": f2, "S2": s2, "F1": f1, "F3": f3, "F11": f11, "F13": f13, "F10": f10}
if __name__ == "__main__":
    for c in sys.argv[1:] or TABLE:
        drop_tasks(c)
    main(TABLE, list(TABLE))
