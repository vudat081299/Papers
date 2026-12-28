"""Vòng chờ của driver: chép tiến độ của từng truy vấn vào football.stream_progress."""
import datetime as dt
import sys
import time

from sink import connect, insert

COLS = ["query", "day", "ts", "batch_id", "input_rows", "rows_per_s", "trigger_ms", "state_rows", "late_dropped", "dup_dropped", "max_lag", "output_rows"]


def lag(p):
    """Số tin chưa đọc lớn nhất trên một partition, None nếu nguồn không báo."""
    v = [(s["metrics"] or {}).get("maxOffsetsBehindLatest") for s in p["sources"]]
    v = [int(x) for x in v if x is not None]
    return max(v) if v else None


def written(p):
    """Số dòng đã ghi ra, None nếu đích không báo (foreachBatch). Với truy vấn dlq đây là số tin hỏng."""
    n = p["sink"]["numOutputRows"]
    return n if n is not None and n >= 0 else None


def row(name, p):
    ops, now = p["stateOperators"], dt.datetime.now(dt.timezone.utc)
    return (name, now.date(), now, p["batchId"], p["numInputRows"], float(p["processedRowsPerSecond"] or 0), p["durationMs"].get("triggerExecution"),
            sum(o["numRowsTotal"] for o in ops), sum(o["numRowsDroppedByWatermark"] for o in ops),
            sum((o["customMetrics"] or {}).get("numDroppedDuplicateRows", 0) for o in ops), lag(p), written(p))


def watch(queries, seconds=None):
    c, k = connect()
    st, seen, end = k.prepare(insert("stream_progress", COLS)), {}, time.time() + (seconds or 1e12)
    try:
        while time.time() < end:
            time.sleep(3)
            for q in queries:
                if q.exception():
                    print(q.name, str(q.exception())[-2500:], flush=True)
                    sys.exit(1)
                # recentProgress giữ các batch gần nhất: đọc hết phần chưa ghi, lastProgress sẽ bỏ sót batch ngắn
                for p in list(q.recentProgress):
                    # lúc rảnh Spark báo tiến độ rỗng mang số của batch SẮP chạy: ghi nó thì batch thật cùng số bị coi là đã ghi
                    if p["batchId"] <= seen.get(q.name, -1) or "addBatch" not in p["durationMs"]:
                        continue
                    seen[q.name] = p["batchId"]
                    k.execute(st, row(q.name, p))
                    print(q.name, p["batchId"], p["numInputRows"], p["durationMs"].get("triggerExecution"), flush=True)
    finally:
        # dừng êm: script thoát giữa một batch thì ném Py4JException
        for q in queries:
            q.stop()
        c.shutdown()
