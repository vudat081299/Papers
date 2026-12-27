"""Công bố Gold: mỗi lần chạy ghi vào run_id riêng, người dùng chỉ thấy bản mà con trỏ chỉ tới.

Dùng trong job:
    from publish import new_run_id, write_gold, publish
    rid = args.run_id or new_run_id()
    write_gold(spark, df, "ten_bang", rid)             # /data/gold/ten_bang/run_id=<rid>/, chạy lại thì ghi đè đúng thư mục ấy
    publish(spark, rid, ["ten_bang", …])               # kiểm rồi đổi con trỏ

Dòng lệnh:
    submit.sh publish.py --run-id R --tables a,b       công bố
    submit.sh publish.py --run-id R --check-only       chỉ kiểm điều kiện
    submit.sh publish.py --rollback R                  quay về bản cũ còn giữ

publish() từ chối (GateError, con trỏ không đổi) khi: thiếu kết quả kiểm của stage silver hoặc gold,
có luật chặn TRƯỢT hay BỎ QUA, bảng thiếu hoặc rỗng.
Nạp Cassandra và đăng ký partition Trino đi vào before_flip: TRƯỚC khi đổi con trỏ, không phải sau.
"""
import argparse
import json
import sys
import time

from common import GOLD, Hdfs, expected, session

KEEP = 3
POINTER = f"{GOLD}/_pointer/current.json"


class GateError(RuntimeError):
    pass


def new_run_id():
    return time.strftime("%Y%m%dT%H%M%SZ", time.gmtime()) + "-" + expected()["statsbomb_commit"][:8]


def gold_path(table, run_id):
    return f"{GOLD}/{table}/run_id={run_id}"


def write_gold(spark, df, table, run_id):
    p = gold_path(table, run_id)
    df.write.mode("overwrite").option("compression", "zstd").parquet(p)
    return p


def current_run(spark):
    """run_id đang công bố, None nếu chưa có. Job luồng đọc một lần lúc khởi động."""
    h = Hdfs(spark)
    return json.loads(h.read_text(POINTER))["run_id"] if h.exists(POINTER) else None


def gate(spark, run_id, tables, stages=("silver", "gold")):
    h = Hdfs(spark)
    for st in stages:
        p = f"{GOLD}/dq_result/run_id={run_id}/stage={st}"
        if not h.exists(f"{p}/_SUCCESS"):
            raise GateError(f"chưa có kết quả kiểm chất lượng stage={st} của {run_id}")
        bad = [f"{r.rule} {r.status} ({r.observed})" for r in spark.read.parquet(p).where("severity='chặn' and status<>'ĐẠT'").collect()]
        if bad:
            raise GateError(f"stage={st}: " + "; ".join(bad))
    n = {}
    for t in tables:
        if not h.exists(f"{gold_path(t, run_id)}/_SUCCESS"):
            raise GateError(f"bảng {t} chưa ghi xong cho {run_id}")
        n[t] = spark.read.parquet(gold_path(t, run_id)).count()
        if n[t] == 0:
            raise GateError(f"bảng {t} rỗng")
    return n


def set_pointer(spark, run_id):
    """Ghi file tạm rồi đổi tên đè lên: một thao tác nguyên tử của NameNode, đổi cùng lúc mọi bảng."""
    h = Hdfs(spark)
    h.fs.mkdirs(h.path(f"{GOLD}/_pointer"))
    tmp = f"{GOLD}/_tmp/{run_id}.json"
    h.write_text(tmp, json.dumps({"run_id": run_id, "published_at": int(time.time())}) + "\n")
    h.rename_over(tmp, POINTER)


def prune(spark, keep=KEEP):
    """Giữ các bản mới nhất; không bao giờ xoá bản đang công bố."""
    h, cur, gone = Hdfs(spark), current_run(spark), []
    tables = [t for t in h.ls(GOLD) if not t.startswith("_")]
    runs = sorted({d[7:] for t in tables for d in h.ls(f"{GOLD}/{t}") if d.startswith("run_id=")}, reverse=True)
    for r in runs[keep:]:
        if r != cur:
            for t in tables:
                h.rm(gold_path(t, r))
            gone.append(r)
    return gone


def publish(spark, run_id, tables, before_flip=None):
    """before_flip(run_id): gọi sau khi qua cửa kiểm, trước khi đổi con trỏ. Nó ném lỗi thì con trỏ không đổi."""
    n = gate(spark, run_id, tables)
    if before_flip:
        before_flip(run_id)
    old = current_run(spark)
    set_pointer(spark, run_id)
    return {"run_id": run_id, "previous": old, "rows": n, "pruned": prune(spark)}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--run-id")
    ap.add_argument("--tables", default="")
    ap.add_argument("--check-only", action="store_true")
    ap.add_argument("--rollback", metavar="RUN_ID")
    a = ap.parse_args()
    s = session("publish")
    tabs = [t for t in a.tables.split(",") if t]
    try:
        if a.rollback:
            if not Hdfs(s).exists(f"{GOLD}/dq_result/run_id={a.rollback}"):
                raise GateError(f"không còn bản {a.rollback}")
            set_pointer(s, a.rollback)
            print("quay về", a.rollback)
        elif a.check_only:
            print("đủ điều kiện:", gate(s, a.run_id, tabs))
        else:
            print("đã công bố:", json.dumps(publish(s, a.run_id, tabs), ensure_ascii=False))
    except GateError as e:
        print("TỪ CHỐI:", e)
        s.stop()
        sys.exit(2)
    s.stop()
