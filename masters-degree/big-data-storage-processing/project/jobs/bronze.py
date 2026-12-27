"""Bronze: gộp file JSON nhỏ thành ít file NDJSON.gz trên HDFS, không đổi nội dung.

python3 /app/jobs/bronze.py [--kinds events,three_sixty,…] [--force] [--procs 4]

- Mỗi phần tử của mảng JSON thành một dòng, chỉ thêm match_id. Nén và đẩy thẳng qua ống vào HDFS, không tốn đĩa tạm.
- File không đọc được: chép nguyên byte vào /data/quarantine/<loại>/, ghi lý do vào _manifest.jsonl, đi tiếp.
- Ghi vào thư mục tạm rồi đổi tên. Đã có bản cùng nội dung (cùng sha256 gộp) thì bỏ qua.
Không cần Spark: đây là việc đọc đĩa cục bộ của máy client.
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
import zlib
from multiprocessing import Pool

SB, SK = os.environ.get("RAW_SB", "/raw/statsbomb"), os.environ.get("RAW_SK", "/raw/skillcorner")
DATA = os.environ.get("DATA_ROOT", "/data")
NFILES = {"events": 32, "three_sixty": 12, "lineups": 2, "matches": 1, "tracking_meta": 1}
KINDS = ["matches", "lineups", "events", "three_sixty", "tracking_meta", "tracking"]


def hdfs(*a, check=True, quiet=False):
    r = subprocess.run(["hdfs", "dfs", *a], capture_output=True, text=True)
    if check and r.returncode:
        raise RuntimeError(f"hdfs dfs {' '.join(a)}: {r.stderr.strip()[-300:]}")
    return r


class Put:
    """Ống ghi vào một file HDFS. Mã thoát khác 0 thì ném lỗi, không nuốt."""

    def __init__(self, dst, gz=True):
        self.dst = dst
        self.c = zlib.compressobj(6, zlib.DEFLATED, 31) if gz else None
        self.p = subprocess.Popen(["hdfs", "dfs", "-put", "-f", "-", dst], stdin=subprocess.PIPE, stderr=subprocess.PIPE)
        self.out = 0

    def write(self, b):
        b = self.c.compress(b) if self.c else b
        self.out += len(b)
        self.p.stdin.write(b)

    def close(self):
        if self.c:
            b = self.c.flush()
            self.out += len(b)
            self.p.stdin.write(b)
        _, err = self.p.communicate()
        if self.p.returncode:
            raise RuntimeError(f"ghi {self.dst} hỏng: {err.decode()[-300:]}")
        return self.out


def dump(o):
    return (json.dumps(o, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def quarantine(kind, rel, b):
    q = Put(f"{DATA}/quarantine/{kind}/{os.path.basename(rel)}", gz=False)
    q.write(b)
    q.close()


def pack_arrays(a):
    """Một file đầu ra: gộp nhiều file JSON mảng."""
    kind, root, files, dst, i = a
    p, st = Put(f"{dst}/part-{i:05d}.ndjson.gz"), []
    for rel in files:
        with open(f"{root}/{rel}", "rb") as f:
            b = f.read()
        r = {"file": rel, "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest(), "part": i}
        try:
            rows = json.loads(b)
            if kind == "tracking_meta":
                rows = [rows]
            if not isinstance(rows, list) or not rows:
                raise ValueError("không phải mảng JSON có phần tử")
        except ValueError as e:
            quarantine(kind, rel, b)
            st.append({**r, "rows": 0, "error": f"{type(e).__name__}: {e}"})
            continue
        # events, lineups, three-sixty không mang match_id bên trong; tên file mới có
        key = {"match_id": int(os.path.basename(rel)[:-5])} if kind in ("events", "lineups", "three_sixty") else {}
        s = b"".join(dump({**key, **e}) for e in rows)
        p.write(s)
        st.append({**r, "rows": len(rows), "ndjson_bytes": len(s)})
    return st, p.close()


def pack_tracking(a):
    """Tracking đã là JSONL, 90 MB mỗi trận: đọc theo dòng, chỉ chèn match_id. Dòng hỏng để Silver lọc."""
    kind, root, files, dst, i = a
    rel = files[0]
    mid = os.path.basename(rel).split("_")[0]
    pre, h, n, size, nd = b'{"match_id":' + mid.encode() + b",", hashlib.sha256(), 0, 0, 0
    p = Put(f"{dst}/{mid}.jsonl.gz")
    with open(f"{root}/{rel}", "rb") as f:
        for line in f:
            h.update(line)
            size += len(line)
            line = line.rstrip(b"\n")
            if not line:
                continue
            out = (pre + line[1:] if line[:1] == b"{" else line) + b"\n"
            n, nd = n + 1, nd + len(out)
            p.write(out)
    return [{"file": rel, "bytes": size, "sha256": h.hexdigest(), "part": i, "rows": n, "ndjson_bytes": nd}], p.close()


def sources(kind, scope):
    """Danh sách file gốc phải có, suy ra từ matches chứ không từ những gì tình cờ nằm trên đĩa."""
    if kind.startswith("tracking"):
        ids = sorted(int(d) for d in os.listdir(f"{SK}/matches") if d.isdigit())
        suf = "match.json" if kind == "tracking_meta" else "tracking_extrapolated.jsonl"
        return SK, [f"matches/{i}/{i}_{suf}" for i in ids]
    with open(f"{SB}/competitions.json", encoding="utf-8") as f:
        mrel = sorted({f"matches/{c['competition_id']}/{c['season_id']}.json" for c in json.load(f)})
    if kind == "matches":
        return SB, mrel
    ms = {}
    for r in mrel:
        with open(f"{SB}/{r}", encoding="utf-8") as f:
            ms.update({m["match_id"]: m for m in json.load(f)})
    ids = sorted(i for i in ms if scope is None or i in scope)
    if kind == "three_sixty":
        ids = [i for i in ids if ms[i].get("match_status_360") == "available"]
    return SB, [f"{kind.replace('_', '-')}/{i}.json" for i in ids]


def run(kind, scope, procs, force):
    t = time.time()
    root, files = sources(kind, scope)
    missing = [f for f in files if not os.path.exists(f"{root}/{f}")]
    if missing:
        sys.exit(f"{kind}: thiếu {len(missing)} file gốc, ví dụ {missing[:3]}. Chạy lại infra/download.py")
    dst, tmp = f"{DATA}/bronze/{kind}", f"{DATA}/bronze/_tmp/{kind}"
    old = hdfs("-cat", f"{dst}/_manifest.jsonl", check=False)
    if old.returncode == 0 and not force:
        have = {r["file"]: r["sha256"] for r in map(json.loads, old.stdout.splitlines())}
        with Pool(procs) as p:
            now = dict(p.imap_unordered(sha, [(root, f) for f in files], 32))
        if have == now:
            print(f"{kind}: Bronze đã có đúng {len(files)} file này, bỏ qua", flush=True)
            return
    hdfs("-rm", "-r", "-f", "-skipTrash", tmp, f"{DATA}/quarantine/{kind}")
    hdfs("-mkdir", "-p", tmp, f"{DATA}/quarantine/{kind}")
    if kind == "tracking":
        fn, jobs = pack_tracking, [(kind, root, [f], tmp, i) for i, f in enumerate(files)]
    else:
        # rải vòng tròn để mỗi file đầu ra nặng gần bằng nhau
        n = min(NFILES[kind], len(files))
        fn, jobs = pack_arrays, [(kind, root, files[i::n], tmp, i) for i in range(n)]
    st, out = [], 0
    with Pool(procs) as p:
        for s, b in p.imap_unordered(fn, jobs, 1):
            st += s
            out += b
    st.sort(key=lambda r: r["file"])
    m = Put(f"{tmp}/_manifest.jsonl", gz=False)
    m.write(b"".join(dump(r) for r in st))
    m.close()
    hdfs("-rm", "-r", "-f", "-skipTrash", dst)
    hdfs("-mv", tmp, dst)
    bad = [r for r in st if "error" in r]
    for r in bad:
        print(f"CÁCH LY {kind}/{r['file']}: {r['error']}", flush=True)
    print("METRIC " + json.dumps({
        "step": f"bronze_{kind}", "seconds": round(time.time() - t, 1), "files_in": len(st), "rows_out": sum(r["rows"] for r in st),
        "rejected": len(bad), "reason": bad[0]["error"][:80] if bad else "", "files_out": len(jobs),
        "raw_mb": round(sum(r["bytes"] for r in st) / 1e6, 1), "out_mb": round(out / 1e6, 1)}, ensure_ascii=False), flush=True)


def sha(a):
    h = hashlib.sha256()
    with open(f"{a[0]}/{a[1]}", "rb") as f:
        while b := f.read(1 << 20):
            h.update(b)
    return a[1], h.hexdigest()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--kinds", default=",".join(KINDS))
    ap.add_argument("--procs", type=int, default=4)
    ap.add_argument("--force", action="store_true", help="ghi lại dù nội dung không đổi")
    a = ap.parse_args()
    sf, scope = f"{SB}/_scope.json", None
    if os.path.exists(sf):
        with open(sf) as f:
            scope = set(json.load(f))
        hdfs("-mkdir", "-p", f"{DATA}/bronze")
        hdfs("-put", "-f", sf, f"{DATA}/bronze/_scope.json")
    else:
        hdfs("-rm", "-f", "-skipTrash", f"{DATA}/bronze/_scope.json")
    for k in a.kinds.split(","):
        run(k, scope, a.procs, a.force)
