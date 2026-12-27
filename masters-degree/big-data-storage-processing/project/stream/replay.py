"""Phát lại trận cũ vào Kafka theo nhịp trận.

python3 replay.py --session N --kind events|tracking --speed S [--raw-ts] <match_id …>

Mọi trận trong một phiên bóng lăn cùng lúc: 2030-01-01 15:00 UTC + N ngày. event_time = giờ bóng lăn + mốc hiệp + timestamp.
Cố ý làm bẩn events (seed 7): 1% gửi trễ 40 giây, 1% gửi trùng sau 5 giây, 0,1% thêm một bản cắt cụt.
"""
import argparse
import datetime as dt
import glob
import heapq
import json
import random
import time

from confluent_kafka import Producer

PERIOD = {1: 0, 2: 3900, 3: 7200, 4: 8400, 5: 9600}  # giây


def seconds(ts):
    h, m, s = ts.split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--session", type=int, required=True)
    ap.add_argument("--kind", choices=["events", "tracking"], default="events")
    ap.add_argument("--speed", type=float, default=60)
    ap.add_argument("--until", type=float, help="dừng ở giây thứ này của trận, tính từ tin đầu tiên")
    ap.add_argument("--raw-ts", action="store_true", help="không sửa Q01, để thấy tin bị watermark bỏ")
    ap.add_argument("ids", nargs="+")
    a = ap.parse_args()
    rid, rnd = f"r{a.session}", random.Random(7)
    t0 = dt.datetime(2030, 1, 1, 15, tzinfo=dt.timezone.utc) + dt.timedelta(days=a.session)
    stat = dict.fromkeys(["unique", "late", "dup", "bad", "fixed"], 0)

    def msg(i, t, body):
        return json.dumps({"replay_id": rid, "match_id": int(i), "event_time": (t0 + dt.timedelta(seconds=t)).isoformat(timespec="milliseconds"), **body}, ensure_ascii=False)

    def events(i):
        out, top = [], {}
        with open(f"/raw/statsbomb/events/{i}.json", encoding="utf-8") as f:
            for e in json.load(f):
                ts, p = seconds(e["timestamp"]), e["period"]
                m = top.get(p, 0)
                q01 = e["type"]["name"] == "Ball Receipt*" and ts < m - 10  # cùng luật với Silver
                if q01 and not a.raw_ts:
                    ts = m
                    stat["fixed"] += 1
                top[p] = max(m, ts)
                t = PERIOD[p] + ts
                b, r = msg(i, t, {"e": e}), rnd.random()
                if q01:  # --raw-ts: event_time vẫn sai, nhưng tin tới đúng lúc nó xảy ra, không phải ở đầu hiệp
                    t = PERIOD[p] + m
                stat["unique"] += 1
                stat["late"] += r < .01
                out.append((t + 40 * (r < .01), i, b))
                if .01 < r < .02:
                    out.append((t + 5, i, b))
                    stat["dup"] += 1
                if .02 < r < .021:
                    out.append((t, i, b[:60]))
                    stat["bad"] += 1
        return sorted(out, key=lambda x: x[0])

    def tracking(i):  # đọc theo dòng, không nạp cả trận vào RAM
        with open(glob.glob(f"/raw/skillcorner/matches/{i}/*.jsonl")[0], encoding="utf-8") as f:
            for line in f:
                d = json.loads(line)
                if d["period"] is not None and d["player_data"]:
                    stat["unique"] += 1
                    t = d["frame"] / 10
                    yield t, i, msg(i, t, {"frame": d["frame"], "period": d["period"], "ball": d["ball_data"], "players": d["player_data"]})

    p = Producer({"bootstrap.servers": "kafka1:9092,kafka2:9092,kafka3:9092", "enable.idempotence": True, "acks": "all", "compression.type": "zstd",
                  "linger.ms": 20, "delivery.timeout.ms": 120000, "queue.buffering.max.messages": 200000})
    done, wait_s = {"ok": 0, "err": 0}, []

    def ack(err, m):
        done["err" if err else "ok"] += 1
        wait_s[:] = [max([m.latency() or 0, *wait_s])]  # tin phải chờ xác nhận lâu nhất, tính từ lúc gọi produce

    n, size, start, first = 0, 0, None, 0
    for t, i, m in heapq.merge(*[(events if a.kind == "events" else tracking)(i) for i in a.ids], key=lambda x: x[0]):
        if start is None:
            start, first = time.time(), t
        if a.until and t - first > a.until:
            break
        wait = (t - first) / a.speed - (time.time() - start)
        while wait > .01:  # chờ bằng poll: xác nhận được đọc ngay, không dồn tới lúc nghỉ giữa hiệp xong
            p.poll(wait)
            wait = (t - first) / a.speed - (time.time() - start)
        while True:
            try:
                p.produce(f"match.{a.kind}", m.encode(), key=str(i), callback=ack)
                break
            except BufferError:
                p.poll(.2)
        n, size = n + 1, size + len(m)
        p.poll(0)
    p.flush()
    sec = time.time() - start
    print(json.dumps({"replay_id": rid, "kind": a.kind, "sent": n, **done, **stat, "max_ack_wait_s": round(max(wait_s, default=0), 2), "seconds": round(sec, 1), "msg_per_s": round(n / sec), "mb_per_s": round(size / sec / 1e6, 2)}))
    raise SystemExit(1 if done["err"] else 0)


if __name__ == "__main__":
    main()
