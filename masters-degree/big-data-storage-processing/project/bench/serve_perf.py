#!/usr/bin/env python3
"""Phép đo và phép chịu lỗi ở profile serve: M13, S3, F12. Gọi qua run_perf.sh, run_faults.sh."""
from lab import *


def probe(*a, keys=None):
    # khoá đưa qua stdin
    pre = f"echo '{' '.join(keys)}' | " if keys else ""
    return Job(f"set -o pipefail; {pre}python3 /app/bench/serve_probe.py {' '.join(a)}", "serve_probe").wait(400).json("BENCH")


def m13():
    profile("serve")
    t = Test("M13")
    t.begin()
    r = probe("latency")
    for x in r:
        for k in ("p50", "p95", "max", "rows", "n"):
            t.rec(x["variant"], 1, k, x[k], {"rows": "dòng", "n": "lần"}.get(k, "ms"))
    t.verdict(len(r) == 6, "sáu câu đều trả lời")


def un():
    return sum(x.startswith("UN") for x in cx("nodetool status 2>/dev/null", "cassandra1").splitlines())


def wait_un(n, timeout=240):
    t = time.time()
    while time.time() - t < timeout:
        if un() == n:
            return round(time.time() - t, 1)
        time.sleep(3)
    raise TimeoutError(f"chưa đủ {n} node UN")


def owners(space, keys):
    """Khoá nào ở node nào, hỏi nodetool getendpoints."""
    txt = cx("for k in " + " ".join(f"'{k}'" for k in keys) + f"; do echo \"$k $(nodetool getendpoints {space} evidence_match \"$k\" | xargs)\"; done", "cassandra1")
    ip = {cx("hostname -i", s).split()[0]: s for s in ("cassandra1", "cassandra2", "cassandra3")}
    return {l.split()[0].rsplit(":", 1)[1]: [ip[i] for i in l.split()[1:]] for l in txt.splitlines()}


def s3_f12():
    """Hai phép dùng chung một lần tắt node."""
    profile("serve")
    s, f = Test("S3"), Test("F12")
    s.begin()
    subprocess.run([f"{ROOT}/infra/c.sh", "exec", "-T", "cassandra1", "cqlsh"], stdin=open(f"{ROOT}/infra/cassandra/demo_rf1.cql"), check=True)
    try:
        d = probe("load")[0]
        keys = d["keys"]
        s.rec("rf1", 1, "rows_loaded", d["rows"], "dòng")
        own = {"rf1": owners("demo_rf1", keys), "rf3": owners("football", keys)}
        for v, o in own.items():
            for h in ("cassandra1", "cassandra2", "cassandra3"):
                s.rec(v, 1, f"keys_{h}", sum(h in x for x in o.values()), f"khoá trên {len(keys)}")
            s.rec(v, 1, "nodes_per_key", sum(map(len, o.values())) / len(o), "node")
        f.begin()
        full = {v: probe("read", v, "ONE", keys=keys)[0] for v in ("rf1", "rf3")}
        kill("cassandra3")
        time.sleep(25)
        one = {v: probe("read", v, "ONE", keys=keys)[0] for v in ("rf1", "rf3")}
        for v in one:
            s.rec(v, 1, "keys_readable_all_up", full[v]["n"], f"khoá trên {len(keys)}")
            s.rec(v, 1, "keys_readable_lost_cassandra3", one[v]["n"], f"khoá trên {len(keys)}")
        lost = {k for k, h in own["rf1"].items() if h == ["cassandra3"]}
        s.rec("rf1", 1, "lost_keys_are_cassandra3_keys", int(set(own["rf1"]) - set(one["rf1"]["ok"]) == lost), "0/1")
        q1, w1 = probe("read", "rf3", "QUORUM", keys=keys)[0], probe("write", "QUORUM")[0]
        kill("cassandra2")
        time.sleep(25)
        q2, o2, w2, w3 = probe("read", "rf3", "QUORUM", keys=keys)[0], probe("read", "rf3", "ONE", keys=keys)[0], probe("write", "QUORUM")[0], probe("write", "ONE")[0]
        for v, k, x in (("mất 1 node", "read_quorum", q1["n"]), ("mất 1 node", "write_quorum_ok", w1["ok"]), ("mất 2 node", "read_quorum", q2["n"]), ("mất 2 node", "read_quorum_error", " ".join(q2["errors"])),
                        ("mất 2 node", "read_one", o2["n"]), ("mất 2 node", "write_quorum_ok", w2["ok"]), ("mất 2 node", "write_quorum_error", w2["error"]), ("mất 2 node", "write_one_ok", w3["ok"])):
            f.rec(v, 1, k, x, f"khoá trên {len(keys)}" if k in ("read_quorum", "read_one") else "")
    finally:
        start("cassandra2", "cassandra3")
        f.rec("bật lại", 1, "seconds_to_3_UN", wait_un(3), "giây")
        time.sleep(10)
        cx("cqlsh -e 'DROP KEYSPACE IF EXISTS demo_rf1' && nodetool clearsnapshot --all >/dev/null", "cassandra1")
    s.verdict(all(len(x) == 1 for x in own["rf1"].values()) and all(len(x) == 3 for x in own["rf3"].values()) and set(own["rf1"]) - set(one["rf1"]["ok"]) == lost and one["rf3"]["n"] == len(keys), "RF 1 mất đúng khoá của node chết; RF 3 không mất")
    f.verdict(q1["n"] == len(keys) and w1["ok"] and q2["n"] == 0 and o2["n"] == len(keys) and not w2["ok"], "đúng như giả thuyết; ba node UN")


TABLE = {"M13": m13, "S3": s3_f12, "F12": s3_f12}
if __name__ == "__main__":
    main(TABLE, ["M13", "S3"])
