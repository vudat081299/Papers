#!/usr/bin/env python3
"""Gộp results/bench/<mã>.csv thành summary.csv: một dòng một phép. Số lấy từ CSV; câu đúng hay sai giả thuyết do người viết ở judgement.json."""
import csv
import json
import os
import statistics

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("OUT", f"{HERE}/../results/bench")
HYP = json.load(open(f"{HERE}/hypotheses.json", encoding="utf-8"))
JUDGE = json.load(open(f"{HERE}/judgement.json", encoding="utf-8"))
# mã: (đơn vị, [(nhãn, cách, số đo)…])
MAIN = {
    "M1": ("giây", [(v, v, "seconds") for v in ("25%", "50%", "100%")]),
    "M2": ("giây", [(f"{n} executor", f"{n}_executor", "seconds") for n in (1, 2, 3)]),
    "M3": ("giây", [("JSON", "json", "seconds"), ("Parquet", "parquet", "seconds")]),
    "M4": ("giây", [("nạp 400 file gốc", "raw400", "load_seconds"), ("nạp 4 file gộp", "gz4", "load_seconds"), ("Spark đọc 400 file gốc", "raw400", "seconds"), ("Spark đọc 400 file gz", "gz400", "seconds"),
                    ("Spark đọc 4 file gz", "gz4", "seconds"), ("MapReduce 400 file", "gz400", "mapreduce_seconds"), ("MapReduce 4 file", "gz4", "mapreduce_seconds")]),
    "M6": ("giây", [("join theo khoảng", "khoang", "seconds"), ("join theo ô 5 giây", "o_5_giay", "seconds")]),
    "M9": ("giây, cả khởi động", [("MapReduce", "mapreduce", "wall_seconds"), ("Spark RDD", "spark_rdd", "wall_seconds")]),
    "M10": ("giây", [("DuckDB, JSON", "duckdb_json", "seconds"), ("DuckDB, Parquet", "duckdb_parquet", "seconds")]),
    "M11": ("giây, batch p95", [(v, v, "batch_p95") for v in ("2000 khung/giây", "5000 khung/giây", "10000 khung/giây")]),
    "M12": ("giây, batch p95", [("1 trận", "1 trận", "batch_p95"), ("12 trận", "12 trận", "batch_p95")]),
    "M13": ("ms, p95", [(n, v, "p95") for n, v in (("trước trận", "cassandra_truoc_tran"), ("bằng chứng", "cassandra_bang_chung"), ("phút BQ3", "cassandra_phut_bq3"), ("Trino đếm", "trino_dem_su_kien"), ("Trino ghép", "trino_ghep_gold"), ("Trino quét", "trino_quet_silver"))]),
    "M14": ("giây, 10 vòng", [("viết tay, không cache", "tay_khong_cache", "seconds"), ("viết tay, cache", "tay_cache", "seconds"), ("MLlib, không cache", "mllib_khong_cache", "seconds"), ("MLlib, cache", "mllib_cache", "seconds")]),
    "S1": ("giây", [("RF 3", "rf3", "seconds"), ("RF 1", "rf1", "seconds")]),
    "S2": ("block", [(f"worker{i}", "rf1", f"blocks_worker{i}") for i in (1, 2, 3)] + [("mất khi tắt worker2", "mất worker2", "missing_blocks")]),
    "S3": ("khoá đọc được khi mất một node, trên 80", [("RF 1", "rf1", "keys_readable_lost_cassandra3"), ("RF 3", "rf3", "keys_readable_lost_cassandra3")]),
    "F1": ("giây", [("ghi 1 GiB", "mất worker2", "write_seconds"), ("tới 0 block thiếu sau khi bật lại", "bật lại", "seconds_to_zero_under_replicated")]),
    "F2": ("giây", [("mất worker2", "mất worker2", "seconds")]),
    "F3": ("giây", [("lần đầu", "reduce kéo sớm, lần đầu", "seconds"), ("lần hai", "reduce kéo sớm (mặc định)", "seconds"), ("reduce đợi hết map", "reduce đợi hết map", "seconds")]),
    "F4": ("giây", [("batch chậm nhất", "mất kafka2", "batch_max"), ("ISR về 3", "mất kafka2", "isr_back_to_3")]),
    "F5": ("giây", [("tin chờ xác nhận lâu nhất", "mất kafka2, kafka3", "max_ack_wait")]),
    "F6": ("phút khớp trên 82", [("BQ3", "tắt lần lượt hai app", "bq3_same")]),
    "F7": ("giây", [("tới attempt 2", "mất máy có driver", "seconds_to_attempt_2"), ("tới khi đủ số", "mất máy có driver", "seconds_to_correct")]),
    "F8": ("tin", [("hỏng đã gửi, 12 trận", "12 trận", "bad_sent"), ("vào DLQ", "12 trận", "dlq"), ("bỏ vì trễ", "12 trận", "late_dropped")]),
    "F9": ("sự kiện", [("thiếu ở luồng", "--raw-ts", "missing_events")]),
    "F10": ("giây", [("tính lại trọn Gold", "tính lại", "seconds")]),
    "F11": ("giây", [("tới khi hết safe mode", "bật lại", "seconds_to_safemode_off")]),
    "F12": ("khoá trả lời, trên 80", [("mất 1, QUORUM", "mất 1 node", "read_quorum"), ("mất 2, QUORUM", "mất 2 node", "read_quorum"), ("mất 2, ONE", "mất 2 node", "read_one")]),
    "F13": ("file", [("tốt", "file hỏng", "good_files"), ("cách ly", "file hỏng", "quarantined_files")]),
}


def fmt(x):
    return f"{x:.2f}".rstrip("0").rstrip(".") if abs(x) < 10 else f"{x:.0f}" if abs(x) >= 100 else f"{x:.1f}".rstrip("0").rstrip(".")


def number(rows, variant, metric):
    v = [float(r["value"]) for r in rows if r["variant"] == variant and r["metric"] == metric]
    if not v:
        return "–", 0
    if len(v) == 1:
        return fmt(v[0]), 1
    if len(v) == 2:  # hai lần thì ghi cả hai, không gọi là trung vị
        return " và ".join(map(fmt, v)), 2
    return f"{fmt(statistics.median(v))} ({fmt(min(v))}–{fmt(max(v))})", len(v)


out = []
for code, (unit, spec) in MAIN.items():
    p = f"{OUT}/{code}.csv"
    if not os.path.exists(p):
        continue
    rows = list(csv.DictReader(open(p, encoding="utf-8")))
    num = [(name, *number(rows, v, m)) for name, v, m in spec]
    verdict = [r["value"] for r in rows if r["metric"] == "verdict" and r["variant"] == "–"]
    out.append({"code": code, "name": HYP[code][0], "hypothesis": HYP[code][1], "result": verdict[-1] if verdict else "chưa xong", "hypothesis_holds": JUDGE.get(code, ["chưa kết luận", ""])[0],
                "main": "; ".join(f"{a}: {b}" for a, b, _ in num), "unit": unit, "runs": max(n for *_, n in num), "why": JUDGE.get(code, ["", ""])[1]})
with open(f"{OUT}/summary.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, list(out[0]), lineterminator="\n")
    w.writeheader()
    w.writerows(out)
for r in out:
    print(r["code"], r["result"], "|", r["hypothesis_holds"], "|", r["main"], r["unit"])
