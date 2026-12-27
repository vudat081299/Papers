"""Phần chung của perf.py và faults.py, chạy ở máy chủ: gọi container, ghi CSV đúng cột, đọc event log, chờ HDFS lành."""
import csv
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.environ.get("OUT", f"{ROOT}/results/bench")
LOGS = os.environ.get("LOGS", "/tmp/matchlab-bench")
COLS = ["test", "variant", "rep", "metric", "value", "unit", "started_at"]
HYP = json.load(open(f"{HERE}/hypotheses.json", encoding="utf-8"))
os.makedirs(OUT, exist_ok=True)
os.makedirs(LOGS, exist_ok=True)
UNIT = {"seconds": "giây", "wall_seconds": "giây", "iter_seconds": "giây"}


def now():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def say(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


class Test:
    """Một phép. Mở ra thì viết lại file CSV của nó, dòng đầu là giả thuyết, có trước mọi số đo."""

    def __init__(self, code, keep=False):
        self.code, self.path, self.t = code, f"{OUT}/{code}.csv", now()
        say("=====", code, HYP[code][0])
        if not keep or not os.path.exists(self.path):
            with open(self.path, "w", newline="", encoding="utf-8") as f:
                csv.writer(f, lineterminator="\n").writerow(COLS)
            self.rec("–", 0, "hypothesis", HYP[code][1], "text")

    def rec(self, variant, rep, metric, value, unit=""):
        if isinstance(value, float):
            value = round(value, 3)
        with open(self.path, "a", newline="", encoding="utf-8") as f:
            csv.writer(f, lineterminator="\n").writerow([self.code, variant, rep, metric, value, unit, self.t])
        if metric != "hypothesis":
            say(f"  {self.code} {variant} #{rep} {metric} = {value} {unit}")

    def begin(self):
        self.t = now()
        guard()

    def verdict(self, ok, note=""):
        self.rec("–", 0, "verdict", "ĐẠT" if ok else "TRƯỢT", note)
        return ok


def free_gb():
    return shutil.disk_usage("/").free / 1e9


def guard(need=5.0):
    for _ in range(30):  # HDFS xoá block chậm vài giây sau lệnh rm
        if free_gb() >= need:
            return
        time.sleep(3)
    sys.exit(f"đĩa chỉ còn {free_gb():.1f} GB, dừng")


def compose(*a, check=True, timeout=1800):
    r = subprocess.run([f"{ROOT}/infra/c.sh", *a], capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL)
    if check and r.returncode:
        raise RuntimeError(f"{a}: mã {r.returncode} {(r.stdout + r.stderr)[-600:]}")
    return r


def cx(cmd, svc="client", check=True, timeout=1800, env=()):
    """Chạy một lệnh bash trong container, trả về stdout."""
    e = [x for kv in env for x in ("-e", kv)]
    r = compose("exec", "-T", *e, svc, "bash", "-c", cmd, check=check, timeout=timeout)
    return r.stdout if check else r


def kill(*svc):
    """docker kill: mất điện, không phải tắt êm."""
    subprocess.run(["docker", "kill", *[f"matchlab-{s}-1" for s in svc]], check=True, capture_output=True)


def start(*svc):
    subprocess.run(["docker", "start", *[f"matchlab-{s}-1" for s in svc]], check=True, capture_output=True)


class Job(threading.Thread):
    """Một lệnh chạy nền trong container; lines giữ (giờ, dòng)."""

    def __init__(self, cmd, name, env=(), svc="client"):
        super().__init__(daemon=True)
        e = [x for kv in env for x in ("-e", kv)]
        self.lines, self.name_, self.t0 = [], name, time.time()
        self.p = subprocess.Popen([f"{ROOT}/infra/c.sh", "exec", "-T", *e, svc, "bash", "-c", cmd], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True, errors="replace")
        self.start()

    def run(self):
        with open(f"{LOGS}/{self.name_}.log", "w", encoding="utf-8") as f:
            for x in self.p.stdout:
                self.lines.append((time.time(), x.rstrip("\n")))
                f.write(x)
        self.rc, self.t1 = self.p.wait(), time.time()

    def wait(self, timeout):
        self.join(timeout)
        if self.is_alive():
            self.p.kill()
            raise TimeoutError(f"{self.name_} quá {timeout} giây")
        return self

    def wait_line(self, pat, timeout):
        end = time.time() + timeout
        while time.time() < end:
            for t, x in list(self.lines):
                if re.search(pat, x):
                    return t, x
            if not self.is_alive():
                break
            time.sleep(.2)
        raise TimeoutError(f"{self.name_}: không thấy {pat}")

    def json(self, tag):
        return [json.loads(x[len(tag) + 1:]) for _, x in self.lines if x.startswith(tag + " ")]

    def app(self):
        m = [re.search(r"application_\d+_\d+", x) for _, x in self.lines]
        m = [x.group(0) for x in m if x]
        return m[0] if m else None


def spark(args, name, env=(), timeout=1200):
    """Nộp bench/spark_perf.py, đợi xong, lỗi thì ném lỗi."""
    j = Job(f"/app/jobs/submit.sh {args}", name, env).wait(timeout)
    if j.rc:
        raise RuntimeError(f"{name}: mã {j.rc}\n" + "\n".join(x for _, x in j.lines[-15:]))
    return j


def tasks(test, app, by="group", note=""):
    """Ba số ghi ở mọi phép Spark: task theo máy, Locality, byte shuffle từ xa. Gộp vào spark_tasks.csv."""
    txt = cx(f"python3 /app/bench/parse_eventlog.py --by {by} {app}")
    rows = [r for r in csv.DictReader(txt.splitlines()) if r["stage"] != "nháp" and r["stage"] != ""] if by == "group" else list(csv.DictReader(txt.splitlines()))
    p, cols = f"{OUT}/spark_tasks.csv", ["test", "group", "host", "locality", "tasks", "failed", "run_s", "input_mb", "shuffle_local_mb", "shuffle_remote_mb", "shuffle_write_mb", "spill_disk_mb", "executors_removed", "app_id"]
    new = not os.path.exists(p)
    with open(p, "a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, cols, extrasaction="ignore", lineterminator="\n")
        if new:
            w.writeheader()
        for r in rows:
            w.writerow({**r, "test": test, "group": r["stage"] or note})
    return rows


def drop_tasks(code):
    """Chạy lại một phép thì bỏ các dòng cũ của nó."""
    for name in ("spark_tasks.csv", "series.csv"):
        p = f"{OUT}/{name}"
        if os.path.exists(p):
            rows = list(csv.reader(open(p, encoding="utf-8")))
            with open(p, "w", newline="", encoding="utf-8") as f:
                csv.writer(f, lineterminator="\n").writerows([rows[0]] + [r for r in rows[1:] if r[0] != code])


def series(test, variant, rep, rows):
    """Chuỗi thời gian để vẽ: test, variant, rep, t_s, series, value."""
    p = f"{OUT}/series.csv"
    new = not os.path.exists(p)
    with open(p, "a", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        if new:
            w.writerow(["test", "variant", "rep", "t_s", "series", "value"])
        w.writerows([test, variant, rep, round(t, 1), s, v] for t, s, v in rows)


def nn():
    """Trạng thái NameNode qua JMX, None nếu không trả lời."""
    try:
        d = json.load(urllib.request.urlopen("http://127.0.0.1:9870/jmx?qry=Hadoop:service=NameNode,name=FSNamesystem*", timeout=3))["beans"]
        x = {k: v for b in d for k, v in b.items()}
        return {"live": x["NumLiveDataNodes"], "stale": x["NumStaleDataNodes"], "under": x["LowRedundancyBlocks"], "missing": x["MissingBlocks"], "files": x["FilesTotal"], "blocks": x["BlocksTotal"], "used_gb": x["CapacityUsed"] / 1e9}
    except Exception:
        return None


class Watch(threading.Thread):
    """Ghi trạng thái NameNode mỗi giây; chỉ giữ điểm có thay đổi."""

    def __init__(self, t0):
        super().__init__(daemon=True)
        self.t0, self.rows, self.on = t0, [], True
        self.start()

    def run(self):
        last = {}
        while self.on:
            x = nn()
            for k in ("live", "under", "missing"):
                v = x[k] if x else -1
                if last.get(k) != v:
                    self.rows.append((time.time() - self.t0, k, v))
                    last[k] = v
            time.sleep(1)


def heal(timeout=400):
    """Đợi HDFS hết block thiếu bản sao, đủ ba DataNode. Trả về số giây đã đợi."""
    t, ok = time.time(), 0
    while time.time() - t < timeout:
        x = nn()
        ok = ok + 1 if x and x["live"] == 3 and x["under"] == 0 and x["missing"] == 0 else 0
        if ok >= 4:
            return round(time.time() - t, 1)
        time.sleep(1)
    raise TimeoutError(f"HDFS chưa lành: {nn()}")


def nodes_up(timeout=180):
    t = time.time()
    while time.time() - t < timeout:
        if cx("yarn node -list 2>/dev/null | grep -c RUNNING", check=False).stdout.strip() == "3":
            return
        time.sleep(3)
    raise TimeoutError("chưa đủ ba NodeManager")


def profile(p):
    cur = open(f"{ROOT}/infra/.profile").read().strip()
    n = compose("ps", "--format", "{{.Service}}", check=False).stdout.split()
    if cur != p or len(n) != {"batch": 6, "stream": 13, "publish": 10, "serve": 10}[p]:
        say("bật profile", p)
        t = time.time()
        subprocess.run(["make", "-C", f"{ROOT}/infra", "up", f"P={p}"], check=True, stdout=subprocess.DEVNULL)
        say(f"xong sau {time.time() - t:.0f} giây")


def rm(*paths):
    cx("hdfs dfs -rm -r -f -skipTrash " + " ".join(paths) + " >/dev/null 2>&1; true")


def main(table, order):
    """Chạy các mã được gọi tên, hoặc tất cả theo thứ tự. Một phép hỏng không chặn phép sau."""
    codes, bad = sys.argv[1:] or order, []
    for c in codes:
        t = time.time()
        try:
            table[c]()
        except Exception as e:
            bad.append(c)
            say(f"HỎNG {c}: {type(e).__name__}: {str(e)[-900:]}")
            Test(c, keep=True).rec("–", 0, "error", f"{type(e).__name__}: {str(e).splitlines()[0][:160]}", "text")
        say(f"----- {c} hết {time.time() - t:.0f} giây; đĩa còn {free_gb():.1f} GB")
    say("xong", "hỏng: " + " ".join(bad) if bad else "")
    sys.exit(1 if bad else 0)
