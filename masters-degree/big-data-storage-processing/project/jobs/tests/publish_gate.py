"""Phép thử công bố: luật chặn trượt thì con trỏ đứng yên; đạt thì đổi; giữ 3 bản; quay về được."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from common import DATA, GOLD, Hdfs, session
from dq import SCHEMA
from publish import GateError, current_run, gold_path, publish, set_pointer, write_gold

assert DATA != "/data", "phép thử phải chạy với DATA_ROOT riêng"
s = session("publish_gate")
h = Hdfs(s)
h.rm(GOLD)
bad = 0


def check(name, got, exp):
    global bad
    bad += got != exp
    print("ĐẠT  " if got == exp else "TRƯỢT", name, "|", got, "|", exp, flush=True)


def dq(run, status):
    for st in ("silver", "gold"):
        s.createDataFrame([("D4", "thử", "chặn", status, "0", "0", ""), ("D6", "thử", "báo", "TRƯỢT", "0", "0", "")], SCHEMA).write.mode("overwrite").parquet(f"{GOLD}/dq_result/run_id={run}/stage={st}")


def attempt(run, tables=("t",), hook=None):
    try:
        publish(s, run, list(tables), hook)
        return "công bố"
    except GateError:
        return "từ chối"
    except ZeroDivisionError:
        return "hook lỗi"


t = s.range(5)
write_gold(s, t, "t", "r1")
check("chưa kiểm chất lượng", (attempt("r1"), current_run(s)), ("từ chối", None))
dq("r1", "ĐẠT")
check("đủ điều kiện, luật báo trượt không chặn", (attempt("r1"), current_run(s)), ("công bố", "r1"))
write_gold(s, t, "t", "r2")
dq("r2", "TRƯỢT")
check("luật chặn trượt", (attempt("r2"), current_run(s)), ("từ chối", "r1"))
dq("r2", "BỎ QUA")
check("luật chặn bị bỏ qua", (attempt("r2"), current_run(s)), ("từ chối", "r1"))
dq("r2", "ĐẠT")
check("bảng thiếu", (attempt("r2", ["t", "khong_co"]), current_run(s)), ("từ chối", "r1"))
check("bước nạp trước khi đổi con trỏ bị lỗi", (attempt("r2", hook=lambda r, n: 1 / 0), current_run(s)), ("hook lỗi", "r1"))
for r in ("r2", "r3", "r4"):
    write_gold(s, t, "t", r)
    dq(r, "ĐẠT")
    attempt(r)
check("bản cũ nhất bị dọn, còn ba bản", (current_run(s), [h.exists(gold_path("t", r)) for r in ("r1", "r2", "r3", "r4")]), ("r4", [False, True, True, True]))
set_pointer(s, "r2")
check("quay về bản cũ", current_run(s), "r2")
# để run_tests.sh kiểm mã thoát của dq.py: một dòng trước trận dùng chính dữ liệu của ngày đang xét
write_gold(s, s.sql("select 'BQ1' bq, '0' part, date'2016-02-06' match_date, date'2016-02-06' max_input_date"), "bq_evidence", "leak")
s.stop()
sys.exit(1 if bad else 0)
