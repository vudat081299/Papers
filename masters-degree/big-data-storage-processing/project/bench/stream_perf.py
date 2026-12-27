#!/usr/bin/env python3
"""Phép đo và phép chịu lỗi ở profile stream: M11, M12 (kèm F8), F4, F5, F6 (kèm F9), F7. Gọi qua run_perf.sh, run_faults.sh."""
import statistics
import urllib.request

from lab import *

FOCUS = 3754290
RM = "http://127.0.0.1:8088/ws/v1/cluster/apps/"
SESSION = f"{LOGS}/session"


def session():
    """Số phiên phải tăng dần trên cùng checkpoint, kể cả khi gọi script nhiều lần."""
    n = int(open(SESSION).read()) + 1 if os.path.exists(SESSION) else 1
    open(SESSION, "w").write(str(n))
    return n


def probe(*a, tag="BENCH", timeout=200):
    j = Job("python3 /app/bench/stream_probe.py " + " ".join(map(str, a)), "probe").wait(timeout)
    r = j.json(tag)
    if j.rc:
        raise RuntimeError(f"probe {a[0]}: {j.lines[-1][1]}")
    return r if tag != "BENCH" else r[0]


def rest(app, sub=""):
    k = "appAttempts" if sub else "app"
    return json.load(urllib.request.urlopen(RM + app + sub, timeout=5))[k]


def running():
    x = re.findall(r"(application_\d+_\d+)\s+(\S+)", cx("yarn application -list 2>/dev/null"))
    return {name: a for a, name in x}


def submit(name, file, *extra):
    a = cx(f"EVENTLOG=1 /app/stream/submit_stream.sh {name} {file} --checkpoint /data/checkpoint/{name.replace('-', '_')} {' '.join(map(str, extra))}").strip().splitlines()[-1]
    for _ in range(120):
        if rest(a)["state"] == "RUNNING":
            return a
        time.sleep(1)
    raise TimeoutError(f"{name} chưa chạy")


def stop(*names):
    for n, a in running().items():
        if not names or n in names:
            cx(f"yarn application -kill {a} >/dev/null 2>&1")
    while any(not names or n in names for n in running()):
        time.sleep(1)


def fresh():
    """Xoá dấu vết phiên cũ, một lần cho mỗi lượt gọi script."""
    profile("stream")
    stop()
    subprocess.run([f"{ROOT}/stream/reset.sh"], check=True, stdout=subprocess.DEVNULL)
    open(SESSION, "w").write("0")


GOLD = None


def gold():
    global GOLD
    GOLD = GOLD or json.loads(cx("hdfs dfs -cat /data/gold/_pointer/current.json"))["run_id"]
    return GOLD


def events_apps():
    profile("stream")
    have, new = running(), False
    if "speed-tracking" in have:
        stop("speed-tracking")
    for n, f in (("speed-events", "speed_events.py"), ("archive-events", "archive_events.py")):
        if n not in have:
            submit(n, f)
            new = True
    if new:  # nháp: một trận phát dồn, đợi luồng đuổi kịp
        r = replay([FOCUS], 1000).wait(300).json_last()
        settle(r["replay_id"], [FOCUS])


class Replay(Job):
    def json_last(self):
        if self.rc not in (0, 1):
            raise RuntimeError(self.lines[-1][1])
        return json.loads([x for _, x in self.lines if x.startswith("{")][-1])


def replay(ids, speed, *extra, kind="events"):
    n = session()
    j = Replay(f"python3 /app/stream/replay.py --session {n} --kind {kind} --speed {speed} {' '.join(map(str, extra))} {' '.join(map(str, ids))}", f"replay_r{n}")
    j.rid = f"r{n}"
    return j


def settle(rid, ids, missing=0, timeout=240):
    """Đợi tổng luồng đủ số so với file gốc. Trả về (số giây đợi, kết quả so)."""
    t0, last, still = time.time(), None, 0

    def done(x):
        t = time.time()
        time.sleep(15)  # đợi batch cuối ghi dòng tiến độ, để số của phiên này không lẫn sang phiên sau
        return t, x
    while True:
        x = probe("totals", gold(), rid, *ids)
        if x["missing"] == missing and x["bq3_same"] == x["bq3_rows"]:
            return done(x)
        still = still + 1 if x == last else 0
        last = x
        if time.time() - t0 > timeout or still > 25:
            return done(x)
        time.sleep(2)


def pct(v, p):
    v = sorted(v)
    return v[min(len(v) - 1, int(p * len(v)))] if v else None


def batches(since, query="bq3_minute"):
    return sorted((r for r in probe("progress", since, tag="ROW") if r["query"] == query), key=lambda r: r["ts"])


def dirty(t, variant, rep, r, since):
    """F8: tin hỏng, trùng, trễ của một phiên."""
    n = probe("dlq", r["replay_id"])["bad"]
    b = batches(since, "match_totals")
    late, dup = sum(x["late"] for x in b), sum(x["dup"] for x in b)
    for k, v, u in (("bad_sent", r["bad"], "tin"), ("dlq", n, "tin"), ("dup_sent", r["dup"], "tin"), ("dup_dropped", dup, "tin"), ("late_sent", r["late"], "tin"), ("late_dropped", late, "tin")):
        t.rec(variant, rep, k, v, u)
    return n == r["bad"] and dup == r["dup"] and late == 0


def m11():
    fresh()
    ids = sorted(cx("ls /raw/skillcorner/matches").split())
    ids = [i for i in ids if i.isdigit()]
    t, ok = Test("M11"), True
    app = submit("speed-tracking", "speed_tracking.py")
    time.sleep(15)
    replay(ids[:4], 100, "--until", 1200, kind="tracking").wait(300).json_last()  # nháp
    drained(time.time())
    for rep in (1, 2):
        for rate in (2000, 5000, 10000):
            t.begin()
            speed = rate / 200  # 20 trận × 10 khung mỗi giây
            v, t0, until = f"{rate} khung/giây", time.time(), 90 * speed
            j = replay(ids, speed, "--until", until, kind="tracking").wait(600)
            r, t1 = j.json_last(), time.time()
            mem = {}
            for x in subprocess.run(["docker", "stats", "--no-stream", "--format", "{{.Name}} {{.MemUsage}}"], capture_output=True, text=True).stdout.splitlines():
                m = re.match(r"matchlab-(\w+?)\d?-1 ([\d.]+)(\w+)", x)
                mem[m[1]] = mem.get(m[1], 0) + float(m[2]) * {"GiB": 1024, "MiB": 1}.get(m[3], 0)
            t2 = drained(t0, r["sent"])
            b = [x for x in batches(t0, "player_load") if x["input_rows"]]
            live = [x for x in b if x["ts"] <= t1 + 5] or b
            got = sum(x["input_rows"] for x in b)
            ck = [cx(f"python3 /app/stream/check_tracking.py {j.rid} {i} {until}", check=False) for i in ids[:2]]
            good = got == r["sent"] and all(c.returncode == 0 for c in ck) and r["err"] == 0
            ok &= good
            for k, x, u in (("in_per_s", r["msg_per_s"], "khung/giây"), ("in_mb_per_s", r["mb_per_s"], "MB/giây"), ("replay_seconds", r["seconds"], "giây"),
                            ("out_per_s", sum(x["input_rows"] for x in live) / max(1e-9, live[-1]["ts"] - live[0]["ts"] + live[0]["ms"] / 1000), "khung/giây"),
                            ("busy_per_s", got / (sum(x["ms"] for x in b) / 1000), "khung/giây khi đang tính"),
                            ("batch_p50", pct([x["ms"] for x in live], .5) / 1000, "giây"), ("batch_p95", pct([x["ms"] for x in live], .95) / 1000, "giây"),
                            ("max_lag", max(x["lag"] or 0 for x in b), "tin tồn, partition nhiều nhất"), ("drain_seconds", max(0, t2 - t1), "giây"),
                            ("ram_workers", mem.get("worker", 0), "MiB"), ("ram_total", sum(mem.values()), "MiB"), ("frames_in", r["sent"], "khung"), ("frames_processed", got, "khung"), ("correct", int(good), "0/1")):
                t.rec(v, rep, k, x, u)
            series("M11", v, rep, [(x["ts"] - t0, k, y) for x in b for k, y in (("lag", x["lag"]), ("batch_s", x["ms"] / 1000), ("rows", x["input_rows"]))] + [(t1 - t0, "mark", "phát xong")])
    tasks_live("M11", app, "speed-tracking")
    t.verdict(ok, "đủ khung; quãng đường của hai trận khớp phép tính lô")


def tasks_live(code, app, name):
    """Dừng app luồng rồi đọc event log của mọi attempt. App bị kill nên file còn đuôi .inprogress."""
    stop(name)
    time.sleep(3)
    for f in cx(f"hdfs dfs -ls -C /data/spark-logs | grep {app} || true").split():
        f = f.rsplit("/", 1)[1]
        tasks(code, f, "app", f"{name}, attempt {f.split('.')[0].rsplit('_', 1)[1]}")


def drained(since, want=None, timeout=300):
    """Đợi app tracking xử lý hết số khung đã gửi. Trả về giờ của batch cuối."""
    end, last, still = time.time() + timeout, -1, 0
    while time.time() < end:
        b = batches(since, "player_load")
        n = sum(x["input_rows"] for x in b)
        if want is not None and n >= want:
            return b[-1]["ts"]
        still = still + 1 if n == last else 0
        last = n
        if want is None and still >= 4:
            break
        time.sleep(3)
    return time.time()


def same_day(n):
    d = dict(x.strip().split("=", 1) for x in open(f"{ROOT}/infra/.env") if "=" in x)["STATSBOMB_DIR"]
    ids = [m["match_id"] for c in (2, 7, 11, 12) for m in json.load(open(f"{d}/matches/{c}/27.json", encoding="utf-8")) if m["match_date"] == "2016-02-06"]
    return [FOCUS] + sorted(i for i in ids if i != FOCUS)[:n - 1]


def m12():
    events_apps()
    t, f8, ok, ok8 = Test("M12"), Test("F8"), True, True
    for rep in (1, 2):
        for n in (1, 12):
            t.begin()
            ids, t0, v = same_day(n), time.time(), f"{n} trận"
            r = replay(ids, 60).wait(400).json_last()
            t1, x = settle(r["replay_id"], ids)
            b = [y for y in batches(t0) if y["input_rows"]]
            lat = probe("latency", r["replay_id"])
            good = r["err"] == 0 and x["teams_off"] == 0 and x["bq3_same"] == x["bq3_rows"] == 82 * n
            ok &= good
            for k, y, u in (("in_per_s", r["msg_per_s"], "tin/giây"), ("batch_p50", pct([y["ms"] for y in b], .5) / 1000, "giây"), ("batch_p95", pct([y["ms"] for y in b], .95) / 1000, "giây"),
                            ("latency_p50", lat["p50"], "giây"), ("latency_p95", lat["p95"], "giây"), ("latency_n", lat["n"], "đường chuyền"), ("max_lag", max(y["lag"] or 0 for y in b), "tin"),
                            ("max_ack_wait", r["max_ack_wait_s"], "giây"), ("teams_off", x["teams_off"], "đội-trận"), ("bq3_same", x["bq3_same"], f"trên {x['bq3_rows']} phút")):
                t.rec(v, rep, k, y, u)
            series("M12", v, rep, [(y["ts"] - t0, "batch_s", y["ms"] / 1000) for y in b])
            ok8 &= dirty(f8, v, rep, r, t0)
    t.verdict(ok, "0 đội-trận lệch, BQ3 khớp mọi phút")
    f8.verdict(ok8, "DLQ bằng số tin hỏng; tin trùng bị bỏ đúng số; bỏ vì trễ = 0")


def isr_rows(j, t0):
    o, last = [], {}
    for r in j.json("ISR"):
        for k in ("brokers", "min_isr", "short"):
            v = r.get(k, -1)
            if last.get(k) != v:
                o.append((r["ts"] - t0, k, v))
                last[k] = v
    return o


def f4():
    events_apps()
    t, ok = Test("F4"), True
    for rep in (1, 2, 3):
        t.begin()
        w, t0 = Job("python3 /app/bench/stream_probe.py isr 200", f"F4_isr_{rep}"), time.time()
        j = replay([FOCUS], 60)
        time.sleep(12)  # cả quãng tắt nằm trong hiệp một: ở tốc độ 60, giây 47–65 là nghỉ giữa hiệp, không có tin nào
        kill("kafka2")
        k0 = time.time()
        time.sleep(25)
        start("kafka2")
        k1 = time.time()
        r = j.wait(400).json_last()
        t1, x = settle(r["replay_id"], [FOCUS])
        while time.time() < k1 + 60 and not back(w, k1):
            time.sleep(1)
        w.p.kill()
        b = [y for y in batches(t0) if y["input_rows"]]
        i = isr_rows(w, t0)
        good = r["err"] == 0 and x["teams_off"] == 0 and x["bq3_same"] == 82 and back(w, k1) is not None and min(v for s, k, v in i if k == "min_isr" and v >= 0) == 2
        ok &= good
        for k, y, u in (("producer_errors", r["err"], "tin"), ("sent", r["sent"], "tin"), ("max_ack_wait", r["max_ack_wait_s"], "giây"), ("teams_off", x["teams_off"], "đội-trận"), ("bq3_same", x["bq3_same"], "trên 82 phút"),
                        ("batch_max", max(y["ms"] for y in b) / 1000, "giây"), ("batch_p50", pct([y["ms"] for y in b], .5) / 1000, "giây"),
                        ("isr_back_to_3", back(w, k1), "giây sau khi bật lại"), ("correct", int(good), "0/1")):
            t.rec("mất kafka2", rep, k, y, u)
        dirty(t, "mất kafka2", rep, r, t0)
        series("F4", "mất kafka2", rep, [(y["ts"] - t0, "batch_s", y["ms"] / 1000) for y in b] + i + [(k0 - t0, "mark", "tắt kafka2"), (k1 - t0, "mark", "bật lại"), (j.t1 - t0, "mark", "phát xong"), (t1 - t0, "mark", "đủ số")])
    t.verdict(ok, "producer 0 lỗi, 0 lệch, ISR về 3")


def back(w, since):
    """Giây từ lúc bật lại tới khi ISR đủ 3. Mất đa số controller thì metadata đứng ở số cũ (vẫn báo ISR 3): phải tính sau lần báo thiếu cuối cùng."""
    r = [x for x in w.json("ISR") if x["ts"] > since]
    low = [i for i, x in enumerate(r) if x.get("min_isr") != 3 or x.get("brokers") != 3]
    r = r[low[-1] + 1:] if low else []
    return round(r[0]["ts"] - since, 1) if r else None


def f5():
    events_apps()
    t = Test("F5")
    t.begin()
    w, t0 = Job("python3 /app/bench/stream_probe.py isr 260", "F5_isr"), time.time()
    j = replay([FOCUS], 60)
    time.sleep(12)
    kill("kafka2", "kafka3")
    k0 = time.time()
    time.sleep(20)
    start("kafka2", "kafka3")
    k1 = time.time()
    r = j.wait(500).json_last()
    t1, x = settle(r["replay_id"], [FOCUS], timeout=400)
    b = [y for y in batches(t0) if y["input_rows"]]
    alive = "speed-events" in running()
    w.p.kill()
    for k, y, u in (("producer_errors", r["err"], "tin"), ("max_ack_wait", r["max_ack_wait_s"], "giây, tin chờ xác nhận lâu nhất"), ("teams_off", x["teams_off"], "đội-trận"), ("bq3_same", x["bq3_same"], "trên 82 phút"),
                    ("missing_events", x["missing"], "sự kiện"), ("batch_max", max(y["ms"] for y in b) / 1000, "giây"), ("isr_back_to_3", back(w, k1), "giây sau khi bật lại"), ("speed_app_alive", int(alive), "0/1"),
                    ("speed_app_attempts", len(rest(running()["speed-events"], "/appattempts")["appAttempt"]) if alive else 0, "lần")):
        t.rec("mất kafka2, kafka3", 1, k, y, u)
    series("F5", "mất kafka2, kafka3", 1, [(y["ts"] - t0, "batch_s", y["ms"] / 1000) for y in b] + isr_rows(w, t0) + [(k0 - t0, "mark", "tắt hai broker"), (k1 - t0, "mark", "bật lại"), (j.t1 - t0, "mark", "phát xong"), (t1 - t0, "mark", "đủ số")])
    t.verdict(r["max_ack_wait_s"] >= 15 and x["teams_off"] == 0, "producer phải chờ; sau đó 0 lệch")


def archived(rid, want, timeout=200):
    end = time.time() + timeout
    while True:
        a = probe("archive", rid, FOCUS)
        if a["event_ids"] >= want or time.time() > end:
            return a
        time.sleep(5)


def f6():
    events_apps()
    t, f9 = Test("F6"), Test("F9")
    t.begin()
    t0 = time.time()
    j = replay([FOCUS], 60, "--raw-ts")
    marks = []
    for name, file in (("archive-events", "archive_events.py"), ("speed-events", "speed_events.py")):
        time.sleep(max(0, t0 + (15 if not marks else 0) - time.time()))
        stop(name)
        marks.append((time.time() - t0, "mark", f"tắt {name}"))
        time.sleep(30)
        submit(name, file)
        marks.append((time.time() - t0, "mark", f"bật {name}"))
    r = j.wait(400).json_last()
    n_true = 3483
    t1, x = settle(r["replay_id"], [FOCUS], missing=1)
    a = archived(r["replay_id"], n_true)
    b = [y for y in batches(t0) if y["input_rows"]]
    off = [y for y in b if marks[0][0] <= y["ts"] - t0 <= marks[1][0]]
    late = sum(y["late"] for y in batches(t0, "match_totals"))
    for k, y, u in (("producer_errors", r["err"], "tin"), ("sent", r["sent"], "tin"), ("unique_sent", r["unique"], "sự kiện"), ("archive_rows_readable", a["rows"], "tin"), ("archive_event_ids", a["event_ids"], "sự kiện"), ("archive_duplicate_offsets", a["rows"] - a["offsets"], "tin"),
                    ("speed_batch_p50_archive_off", statistics.median(y["ms"] for y in off) / 1000 if off else "không có", "giây"), ("speed_batch_p50_all", statistics.median(y["ms"] for y in b) / 1000, "giây"),
                    ("speed_batch_max", max(y["ms"] for y in b) / 1000, "giây"), ("bq3_same", x["bq3_same"], "trên 82 phút")):
        t.rec("tắt lần lượt hai app", 1, k, y, u)
    for k, y, u in (("missing_events", x["missing"], "sự kiện"), ("late_dropped", late, "tin"), ("bq3_same", x["bq3_same"], "trên 82 phút"), ("teams_off", x["teams_off"], "đội-trận")):
        f9.rec("--raw-ts", 1, k, y, u)
    series("F6", "tắt lần lượt hai app", 1, [(y["ts"] - t0, "batch_s", y["ms"] / 1000) for y in b] + [(y["ts"] - t0, "rows", y["input_rows"]) for y in b] + marks + [(j.t1 - t0, "mark", "phát xong"), (t1 - t0, "mark", "đủ số")])
    t.verdict(r["err"] == 0 and a["event_ids"] == r["unique"] and a["rows"] == a["offsets"] and x["bq3_same"] == 82, "BQ3 khớp; stream_events đủ event_id, không lặp offset")
    f9.verdict(x["missing"] == 1 and late >= 1 and x["bq3_same"] == 82, "thiếu đúng 1 dòng Q01, BQ3 vẫn khớp")


def f7():
    t, ok = Test("F7"), True
    for rep in (1, 2):
        events_apps()
        heal()
        nodes_up()
        t.begin()
        app = running()["speed-events"]
        n0 = len(rest(app, "/appattempts")["appAttempt"])
        host = rest(app)["amHostHttpAddress"].split(":")[0]
        t0 = time.time()
        j = replay([FOCUS], 60)
        time.sleep(30)
        kill(host)
        k0, t2, host2 = time.time(), None, None
        while time.time() - k0 < 300:
            x = rest(app)
            at = rest(app, "/appattempts")["appAttempt"]
            if len(at) > n0 and x["state"] == "RUNNING" and x.get("amHostHttpAddress", host).split(":")[0] != host:
                t2, host2 = time.time(), x["amHostHttpAddress"].split(":")[0]
                break
            time.sleep(1)
        r = j.wait(400).json_last()
        t1, x = settle(r["replay_id"], [FOCUS], timeout=400)
        good = t2 is not None and r["err"] == 0 and x["teams_off"] == 0 and x["bq3_same"] == 82
        ok &= good
        b = [y for y in batches(t0) if y["input_rows"]]
        first = next((y["ts"] for y in b if t2 and y["ts"] > t2), None)
        for k, y, u in (("driver_host", host, "máy"), ("new_driver_host", host2, "máy"), ("seconds_to_attempt_2", t2 - k0 if t2 else None, "giây"), ("seconds_to_first_batch", first - k0 if first else None, "giây"),
                        ("seconds_to_correct", t1 - k0, "giây"), ("replay_end_after_kill", j.t1 - k0, "giây"), ("producer_errors", r["err"], "tin"), ("teams_off", x["teams_off"], "đội-trận"), ("bq3_same", x["bq3_same"], "trên 82 phút"), ("correct", int(good), "0/1")):
            t.rec("mất máy có driver", rep, k, y, u)
        series("F7", "mất máy có driver", rep, [(y["ts"] - t0, k, v) for y in b for k, v in (("batch_s", y["ms"] / 1000), ("rows", y["input_rows"]), ("lag", y["lag"]))]
               + [(k0 - t0, "mark", f"tắt {host}"), (t2 - t0 if t2 else 0, "mark", "attempt 2"), (j.t1 - t0, "mark", "phát xong"), (t1 - t0, "mark", "đủ số")])
        start(host)
        heal()
        nodes_up()
    for name, a in running().items():
        tasks_live("F7", a, name)
    t.verdict(ok, "driver mới ở máy khác, 0 lệch")


TABLE = {"M11": m11, "M12": m12, "F4": f4, "F5": f5, "F6": f6, "F7": f7}
if __name__ == "__main__":
    for c in sys.argv[1:] or TABLE:
        drop_tasks(c)
    main(TABLE, list(TABLE))
