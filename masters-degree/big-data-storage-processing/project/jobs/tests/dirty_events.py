"""Phép thử Silver với dữ liệu cố ý bẩn. make: dựng Bronze nhỏ có 7 lỗi; check: kiểm từng lỗi vào đúng chỗ."""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from pyspark.sql import functions as F

from common import BRONZE, DATA, QUAR, SILVER, Hdfs, session

IDS = [3754290, 3869685]  # trận tâm điểm: 1 dòng Q01; trận có hiệp phụ: 2 dòng Q01
assert DATA != "/data", "phép thử phải chạy với DATA_ROOT riêng"
s = session("dirty_events")
h = Hdfs(s)
if sys.argv[1] == "make":
    real = "/data/bronze"
    s.read.text(f"{real}/matches").coalesce(1).write.mode("overwrite").text(f"{BRONZE}/matches")
    s.read.text(f"{real}/lineups").where(F.expr(f"get_json_object(value,'$.match_id') in ({','.join(map(str, IDS))})")).coalesce(1).write.mode("overwrite").text(f"{BRONZE}/lineups")
    rows = [r[0] for r in s.read.text(f"{real}/events").where(" or ".join(f"value like '{{\"match_id\":{i},%'" for i in IDS)).collect()]
    e = json.loads(next(r for r in rows if '"name":"Pass"' in r and f'"match_id":{IDS[0]},' in r))

    def like(uid, **kv):
        return json.dumps({**e, "id": uid, "index": 90000 + int(uid[-1]), **kv})

    dirty = [rows[10], rows[11],                                     # 2 dòng trùng event_id
             rows[12][:80],                                          # dòng cắt cụt
             json.dumps({k: v for k, v in e.items() if k != "id"}),  # thiếu khoá
             like("dirty-1", match_id=1),                            # trận lạ
             like("dirty-2", type={"id": 999, "name": "Teleport"}),  # loại lạ
             like("dirty-3", location=[125.0, 40.0])]                # ngoài sân 5 đơn vị
    s.createDataFrame([(x,) for x in rows + dirty], "value string").repartition(2).write.mode("overwrite").option("compression", "gzip").text(f"{BRONZE}/events")
    h.write_text(f"{BRONZE}/_scope.json", json.dumps(IDS))
    h.write_text(f"{BRONZE}/_clean.json", json.dumps(len(rows)))
else:
    st, clean = json.loads(h.read_text(f"{SILVER}/_stats/events.json")), json.loads(h.read_text(f"{BRONZE}/_clean.json"))
    want = {"corrupt_json": 1, "missing_key": 1, "unknown_match": 1, "unknown_type": 1, "outside_pitch": 1, "duplicate": 2}
    q = {r.reason: r["count"] for r in s.read.parquet(f"{QUAR}/silver_events").groupBy("reason").count().collect()}
    e = s.read.parquet(f"{SILVER}/events")
    tests = {"dòng sạch còn đủ": (st["rows_out"], clean), "đếm theo lý do": (st["rejects"], want), "quarantine giữ đủ dòng": (q, want),
             "event_id không trùng": (e.select("event_id").distinct().count(), clean), "Q01 vẫn sửa": (st["ts_fixed"], 3),
             "lùi thời gian sau khi sửa": (e.where("match_id=3869685 and event_index=3438").first()["ts_ms"], 3215867)}
    bad = 0
    for k, (got, exp) in tests.items():
        bad += got != exp
        print("ĐẠT  " if got == exp else "TRƯỢT", k, "|", got, "|", exp, flush=True)
    s.stop()
    sys.exit(1 if bad else 0)
s.stop()
