"""M4: nạp cùng 400 trận theo bốn cách, bản sao 1. Chạy trong client. In dòng BENCH."""
import json
import os
import shutil
import subprocess
import sys
import time
from multiprocessing import Pool

sys.path.insert(0, "/app/jobs")
import bronze

D, N = "/data/tmp/m4", 400
ids = sorted(os.listdir("/raw/statsbomb/events"))[:N]
RAW = [f"/raw/statsbomb/events/{i}" for i in ids]


class Put1(bronze.Put):
    def __init__(self, dst, gz=True):
        self.dst, self.out = dst, 0
        self.c = bronze.zlib.compressobj(6, bronze.zlib.DEFLATED, 31) if gz else None
        self.p = subprocess.Popen(["hdfs", "dfs", "-D", "dfs.replication=1", "-put", "-f", "-", dst], stdin=subprocess.PIPE, stderr=subprocess.PIPE)


def put(files, dst):
    subprocess.run(["hdfs", "dfs", "-D", "dfs.replication=1", "-put", *files, dst], check=True, capture_output=True)


def pack(i):
    bronze.Put = Put1
    return bronze.pack_arrays(("events", "/raw/statsbomb", [f"events/{x}" for x in ids[i::4]], f"{D}/gz4", i))[1]


def one(i):  # một file .gz mỗi trận, cùng nội dung và cùng kiểu nén với gz4: chỉ khác số file
    import gzip
    with open(f"/raw/statsbomb/events/{i}", "rb") as f, gzip.open(f"/tmp/m4/{i[:-5]}.ndjson.gz", "wb", 6) as g:
        g.write(b"".join(bronze.dump({"match_id": int(i[:-5]), **e}) for e in json.load(f)))


def clock(name, f, files):
    subprocess.run(["hdfs", "dfs", "-mkdir", "-p", f"{D}/{name}"], check=True, capture_output=True)
    t = time.time()
    f()
    s = time.time() - t
    out = subprocess.run(["hdfs", "dfs", "-count", f"{D}/{name}"], capture_output=True, text=True).stdout.split()
    print("BENCH " + json.dumps({"variant": name, "load_seconds": round(s, 1), "loaded": files, "files": int(out[1]), "mb": round(int(out[2]) / 1e6, 1)}), flush=True)


if __name__ == "__main__":
    for x in RAW:  # nháp: cho đĩa gốc vào cache của hệ điều hành trước mọi cách
        with open(x, "rb") as f:
            f.read()
    clock("raw400", lambda: put(RAW, f"{D}/raw400"), N)
    clock("raw40_tung_lenh", lambda: [put([x], f"{D}/raw40_tung_lenh") for x in RAW[:40]], 40)
    with Pool(4) as p:
        clock("gz4", lambda: p.map(pack, range(4), 1), N)
        os.makedirs("/tmp/m4", exist_ok=True)
        p.map(one, ids, 8)
    clock("gz400", lambda: put([f"/tmp/m4/{i[:-5]}.ndjson.gz" for i in ids], f"{D}/gz400"), N)
    shutil.rmtree("/tmp/m4")
