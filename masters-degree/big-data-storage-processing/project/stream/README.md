# Lớp luồng

| File | Việc |
|---|---|
| `replay.py` | phát lại events hoặc tracking vào Kafka, có tin trùng, trễ, hỏng cố ý |
| `speed_events.py` | BQ3 theo phút, bằng chứng, tổng đối chiếu, DLQ, tiến độ. Đọc mức thường từ bản Gold mà con trỏ đang chỉ |
| `archive_events.py` | app riêng: ghi nguyên văn mọi tin của `match.events` xuống `/data/bronze/stream_events` |
| `speed_tracking.py` | quãng đường, tốc độ theo phút, chỉ để thử tải |
| `sink.py`, `progress.py` | ghi Cassandra bằng driver Python, `LOCAL_QUORUM`; ghi tiến độ từng micro-batch |
| `submit_stream.sh` | nộp job luồng, cluster mode, cỡ RAM theo app |
| `reset.sh` | xoá dấu vết mọi phiên phát cũ để diễn lại từ đầu |
| `check_bq3.py` | so BQ3 trận tâm điểm với kết quả EDA |
| `check_tracking.py` | so `player_load` của một phiên phát với phép tính lô |

## Diễn một vòng Lambda

Chạy từ `infra/`. Trận 3754290 đá ngày 06/02/2016.

```bash
make up P=publish && AS_OF=2016-02-06 make gold      # bảng lô chưa có trận ấy
make up P=stream && ../stream/reset.sh
./c.sh exec -T client /app/stream/submit_stream.sh speed-events speed_events.py --checkpoint /data/checkpoint/speed_events
./c.sh exec -T client /app/stream/submit_stream.sh archive-events archive_events.py --checkpoint /data/checkpoint/archive_events
./c.sh exec -T client python3 /app/stream/replay.py --session 1 --kind events --speed 90 3754290
./c.sh exec -T client python3 /app/stream/check_bq3.py r1 < ../results/eda/bq3_focus_timeline.csv
# dashboard, màn Trong trận: "đang phát, r1". Chờ một phút cho app lưu trữ ghi nốt, rồi tắt hai app:
./c.sh exec -T client yarn application -list         # rồi: yarn application -kill <mã>
make up P=publish && AS_OF=2016-02-07 make gold      # lô lấy trận ấy từ stream_events; in ra RUN_ID
REPLAY=r1 MATCH=3754290 RUN_ID=<mã vừa in> ./run_batch.sh d13 && ./trino_sync.sh gold
make up P=serve                                      # màn Trong trận: "đã đá", đọc từ bảng lô
```

![Lúc đang phát](../results/shots/dang-phat.png)

Đo được: gửi 3.528 tin (39 trùng, 37 trễ, 6 hỏng); lưu trữ đủ 3.528 dòng trong 3 file; tổng luồng 3.483 sự kiện; DLQ 6; bị bỏ vì trễ 0; D13 khớp 82 trên 82.

- `--session` phải lớn hơn mọi phiên trước dùng cùng checkpoint, nếu không tin rơi vào sau watermark. `reset.sh` cho đếm lại từ 1.
- Trận tâm điểm: 180 dòng (90 phút × hai đội), 164 dòng chấm được. 16 dòng còn lại là phút 1–4 của mỗi hiệp, chưa đủ cửa sổ 5 phút.
- `speed-events` ghim `run_id` của mức thường lúc nộp job: driver chết, YARN mở lại vẫn dùng đúng bản ấy.
