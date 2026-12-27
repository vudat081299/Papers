"""Block nào nằm ở DataNode nào: python3 blocks.py <đường dẫn HDFS> → CSV file,block,bytes,host. Chạy trong client."""
import re
import socket
import subprocess
import sys

ip = {}
for h in ("worker1", "worker2", "worker3"):
    try:
        ip[socket.gethostbyname(h)] = h
    except OSError:  # máy đã tắt thì mất luôn tên miền
        pass
txt = subprocess.run(["hdfs", "fsck", sys.argv[1], "-files", "-blocks", "-locations"], capture_output=True, text=True).stdout
f = ""
print("file,block,bytes,host")
for line in txt.splitlines():
    if line.startswith("/"):
        f = line.split(" ")[0].rsplit("/", 1)[1]
    m = re.match(r"\d+\. \S+:(blk_\d+)_\d+ len=(\d+)", line)
    if m:
        for a in re.findall(r"DatanodeInfoWithStorage\[([\d.]+):", line) or ["-"]:
            print(f"{f},{m[1]},{m[2]},{ip.get(a, a)}")
