"""So player_load của một phiên phát với phép tính lô trên cùng file. python3 check_tracking.py r1 <match_id> [giây cuối đã phát]"""
import glob
import json
import sys

import numpy as np
import pandas as pd

from sink import connect

rid, mid = sys.argv[1], int(sys.argv[2])
until = float(sys.argv[3]) if len(sys.argv) > 3 else 1e9
rows = []
with open(glob.glob(f"/raw/skillcorner/matches/{mid}/*.jsonl")[0], encoding="utf-8") as f:
    for line in f:
        d = json.loads(line)
        if d["period"] and d["frame"] % 5 == 0 and d["frame"] / 10 <= until:
            rows += [(d["frame"], p["player_id"], p["x"], p["y"]) for p in d["player_data"]]
d = pd.DataFrame(rows, columns=["frame", "pid", "x", "y"]).sort_values(["pid", "frame"])
g = d.groupby("pid")
df = g.frame.diff()
v = np.hypot(g.x.diff(), g.y.diff()) / (df / 10)
ok = (df > 0) & (df <= 20) & (v <= 10)
want = d[ok].assign(dist=(v * df / 10)[ok], m=d.frame // 600).groupby(["pid", "m"]).agg(dist=("dist", "sum"), n=("dist", "size"))
c, s = connect()
got = {(r.player_id, r.minute): r for r in s.execute("select * from player_load where replay_id=%s and match_id=%s", (rid, mid))}
c.shutdown()
miss = sum(k not in got for k in want.index)
off = max((abs(got[k].distance_m - r.dist) for k, r in want.iterrows() if k in got), default=0)
steps = sum(got[k].frames != r.n for k, r in want.iterrows() if k in got)
print(f"tracking {rid}/{mid}: lô {len(want)} dòng, luồng {len(got)}, thiếu {miss}, lệch quãng đường lớn nhất {off:.1e} m, lệch số bước {steps}")
sys.exit(1 if miss or steps or off > 1e-6 or len(got) != len(want) else 0)
