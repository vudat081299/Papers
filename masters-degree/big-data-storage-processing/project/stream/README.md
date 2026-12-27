# Lớp luồng: nguyên mẫu đã chạy

| File | Việc | Còn thiếu |
|---|---|---|
| `replay.py` | phát lại events hoặc tracking vào Kafka, có tin trùng, trễ, hỏng cố ý | – |
| `speed_events.py` | BQ3 theo phút, bằng chứng, tổng đối chiếu, DLQ, tiến độ | lấy mức thường theo con trỏ Gold; app `archive-events` |
| `speed_tracking.py` | quãng đường, tốc độ theo phút, chỉ để thử tải | – |
| `sink.py` | ghi Cassandra bằng driver Python, `LOCAL_QUORUM` | – |
| `submit_stream.sh` | nộp job luồng, cluster mode | – |
| `check_bq3.py` | so BQ3 trận tâm điểm với kết quả EDA | – |

```bash
infra/up.sh stream
cd infra
./c.sh exec -T client hdfs dfs -mkdir -p /data/demo
awk -F, 'NR==1{print "match_id,home_id,away_id,e_home"} NR>1&&$7!=""{print $1","$3","$4","$7}' ../results/eda/bq3_baseline_pl.csv | ./c.sh exec -T client hdfs dfs -put -f - /data/demo/bq3_baseline.csv
./c.sh exec -T client /app/stream/submit_stream.sh speed-events speed_events.py --baseline /data/demo/bq3_baseline.csv --checkpoint /data/checkpoint/speed_events
./c.sh exec -T client python3 /app/stream/replay.py --session 1 --kind events --speed 90 3754290
./c.sh exec -T client python3 /app/stream/check_bq3.py r1 < ../results/eda/bq3_focus_timeline.csv
./c.sh exec -T client /app/jobs/submit.sh /app/jobs/dq.py --run-id thu --stage stream --replay r1 --match 3754290
./c.sh exec -T client yarn application -list          # rồi: yarn application -kill <mã>
```

- `--session` phải lớn hơn mọi phiên trước dùng cùng checkpoint, nếu không tin rơi vào sau watermark.
- Trận tâm điểm: 180 dòng (90 phút × hai đội), 164 dòng chấm được. 16 dòng còn lại là phút 1–4 của mỗi hiệp, chưa đủ cửa sổ 5 phút.
