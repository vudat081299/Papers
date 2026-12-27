"""Công bố Gold: mỗi lần chạy ghi vào run_id riêng, người dùng chỉ thấy bản mà con trỏ chỉ tới.

Dùng trong job:
    from publish import new_run_id, write_gold, publish
    rid = args.run_id or new_run_id()
    write_gold(spark, df, "ten_bang", rid)             # /data/gold/ten_bang/run_id=<rid>/, chạy lại thì ghi đè đúng thư mục ấy
    publish(spark, rid, ["ten_bang", …])               # kiểm rồi đổi con trỏ

Dòng lệnh (submit.sh --py-files /app/stream/sink.py,/app/jobs/load_cassandra.py publish.py …):
    submit.sh publish.py --run-id R --serve            công bố mọi bảng: kiểm → nạp Cassandra → đăng ký Trino → đếm lại → đổi con trỏ (profile publish)
    submit.sh publish.py --run-id R --tables a,b       chỉ kiểm rồi đổi con trỏ trên HDFS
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

from common import GOLD, Hdfs, Timer, expected, metric, session

KEEP = 3
# mọi bảng của một bản Gold; bảng nhiều BQ cùng ghi thì liệt kê đủ BQ phải có
TABLES = ["pre_match_answer", "bq_evidence", "evidence_match", "bq2_zone", "bq2_match", "bq3_normal", "bq3_minute_batch", "bq5_player_form", "bq5_player_zone", "player_grid", "player_grid_ref"]
PARTS = {"pre_match_answer": ("BQ1", "BQ4", "BQ5"), "bq_evidence": ("BQ1", "BQ2", "BQ3", "BQ4", "BQ5")}
POINTER = f"{GOLD}/_pointer/current.json"


class GateError(RuntimeError):
    pass


def new_run_id():
    return time.strftime("%Y%m%dT%H%M%SZ", time.gmtime()) + "-" + expected()["statsbomb_commit"][:8]


def gold_path(table, run_id):
    return f"{GOLD}/{table}/run_id={run_id}"


def write_gold(spark, df, table, run_id, bq=None):
    """bq: bảng nhiều BQ cùng ghi thì mỗi BQ một thư mục con, chạy lại BQ nào chỉ đụng BQ ấy."""
    p = gold_path(table, run_id) + (f"/bq={bq}" if bq else "")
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
        for sub in [f"/bq={q}" for q in PARTS.get(t, ())] or [""]:
            if not h.exists(f"{gold_path(t, run_id)}{sub}/_SUCCESS"):
                raise GateError(f"bảng {t}{sub} chưa ghi xong cho {run_id}")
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
    """before_flip(run_id, số dòng từng bảng): gọi sau khi qua cửa kiểm, trước khi đổi con trỏ. Nó ném lỗi thì con trỏ không đổi."""
    n = gate(spark, run_id, tables)
    if before_flip:
        before_flip(run_id, n)
    old = current_run(spark)
    set_pointer(spark, run_id)
    return {"run_id": run_id, "previous": old, "rows": n, "pruned": prune(spark)}


def serve(spark):
    """before_flip của bản công bố thật: Cassandra và Trino phải có đủ dòng của bản mới thì mới được đổi con trỏ."""
    from load_cassandra import load
    from trino_ddl import register_gold

    def step(run_id, n):
        t = Timer()
        load(spark, run_id)
        metric("load_cassandra", seconds=t.lap())
        got = register_gold(spark, count_run=run_id)
        off = {k: (v, got.get(k)) for k, v in n.items() if got.get(k) != v}
        metric("register_trino", seconds=t.lap(), rows_out=sum(got.values()), note=f"{len(got)} bảng, {len(off)} lệch")
        if off:
            raise GateError(f"Trino đếm khác Gold: {off}")
    return step


def show(spark, run_id, gone=()):
    """Sau khi con trỏ HDFS đã đổi: đổi con trỏ của Cassandra, bỏ các bản đã dọn."""
    from load_cassandra import drop_run, set_current
    from trino_ddl import register_gold
    set_current(run_id)
    for r in gone:
        drop_run(r)
    if gone:
        register_gold(spark)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--run-id")
    ap.add_argument("--tables", default="")
    ap.add_argument("--serve", action="store_true")
    ap.add_argument("--check-only", action="store_true")
    ap.add_argument("--rollback", metavar="RUN_ID")
    a = ap.parse_args()
    s = session("publish")
    tabs, clock = [t for t in a.tables.split(",") if t] or TABLES, Timer()
    try:
        if a.rollback:
            if not Hdfs(s).exists(f"{GOLD}/dq_result/run_id={a.rollback}"):
                raise GateError(f"không còn bản {a.rollback}")
            set_pointer(s, a.rollback)
            if a.serve:
                show(s, a.rollback)
            print("quay về", a.rollback)
        elif a.check_only:
            print("đủ điều kiện:", gate(s, a.run_id, tabs))
        else:
            r = publish(s, a.run_id, tabs, serve(s) if a.serve else None)
            if a.serve:
                show(s, a.run_id, r["pruned"])
            print("đã công bố:", json.dumps(r, ensure_ascii=False))
            metric("publish", seconds=clock.lap(), rows_out=sum(r["rows"].values()), note=f"bản trước {r['previous']}")
    except GateError as e:
        print("TỪ CHỐI:", e, "| con trỏ vẫn là", current_run(s))
        s.stop()
        sys.exit(2)
    s.stop()
