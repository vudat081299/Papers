# Giao việc: Thành viên B (luồng và phục vụ, BQ3)

**Mục tiêu:** phát lại một trận, ra tín hiệu BQ3 đúng từng phút trên dashboard, không mất dòng khi có sự cố, và tự trình bày BQ3.

Lịch chung và hợp đồng: `../PLAN.md`. Đường dẫn `docs/` tính từ `project/`.

## Đọc trước (theo thứ tự, khoảng 4 giờ)

1. `PLAN.md`: 20 phút.
2. `docs/bq.md`: "Cách đọc", BQ3, "Dẫn ngược về trận": 30 phút.
3. `docs/eda.md` mục 2.1, 2.2, 4: 30 phút.
4. `docs/architecture.md` mục 1, 2 (cả 2.1), 4.4–4.6, 5.1, 7, 8: 60 phút.
5. `docs/infra-spec.md` mục 1–8, 9.4–9.6, 10: 75 phút.
6. `docs/test-matrix.md`: 20 phút.

Chưa quen Kafka, Spark Streaming, Cassandra thì cộng thêm thời gian học.

Luật: tự dựng trước. Bí quá 2 giờ mới xem code, cụm trong repo gốc. Giải thích được mọi dòng mình nộp.

## Tuần 1: cụm luồng và bộ phát lại

- [ ] Tải bản 50 trận (`download.py --sample 50`). Xong khi: có trận 3754290 và file tracking.
- [ ] Dựng image, bật `stream`. Xong khi: mọi container `healthy` (`client` chỉ cần `Up`).
- [ ] Tạo topic (`topics.sh`). Xong khi: 6, 6, 1 partition; `Isr` đủ ba.
- [ ] Cùng A chốt schema Cassandra và tin Kafka (**ngày 3**). Xong khi: `schema.cql` vào repo; `describe football` ra đủ bảng ở `PLAN.md` mục 6, trừ ba bảng thêm ở tuần 3.
- [ ] Bộ phát lại đọc **thẳng từ file gốc** (không chờ Silver). Xong khi: phát 3754290, số lỗi producer = 0, sửa được Q01.

## Tuần 2: BQ3 chạy đúng

- [ ] App `speed-events`: BQ3 bằng Structured Streaming, checkpoint trên HDFS. Xong khi: `bq3_minute` (82 dòng, nhìn từ đội nhà) khớp 164 dòng chấm được của `bq3_focus_timeline.csv` (file có 180 dòng).
- [ ] Trước khi A giao mức thường: lấy `e` của trận tâm điểm từ `results/eda/bq3_baseline_pl.csv` (City −0,61296). Xong khi: đổi sang bảng của A vẫn khớp.
- [ ] `live_evidence` và `match_totals`. Xong khi: tổng khớp số đếm của trận, 0 lệch.
- [ ] Tin hỏng vào DLQ, bỏ tin trùng, chịu tin trễ 40 giây. Xong khi: DLQ = số tin hỏng đã gửi; bị bỏ vì trễ = 0.
- [ ] App `archive-events` (bản mẫu đã chạy: `stream/archive_events.py`): ghi nguyên văn mọi tin, kể cả hỏng và trùng, vào `/data/bronze/stream_events` (Parquet, trigger 60 giây), checkpoint riêng. Xong khi: số dòng trên HDFS = số tin đã gửi; A đọc được.
- [ ] Xếp chỗ cho hai app trên YARN. Xong khi: `stream.env` đặt `NM_MEM_MB=2560` (`architecture` mục 7), cả hai app `RUNNING`.

## Tuần 3: phục vụ và chịu lỗi

- [ ] `load_cassandra.py` nạp Gold, đếm lại. Xong khi: số dòng Cassandra = Gold; chạy lại không nhân đôi.
- [ ] Các bảng `bq2_zone`, `bq3_minute_batch`, `player_grid_ref` trong `schema.cql`. Xong khi: `describe football` ra 13 bảng.
- [ ] Sau trận, so D13 với A. Xong khi: `match_totals` 0 lệch; `bq3_minute` = `bq3_minute_batch`, 82/82 dòng.
- [ ] Trino đọc HDFS và Cassandra. Xong khi: `count(*)` Silver = 13911986 và một câu ghép hai kho chạy được.
- [ ] Nơi chạy dashboard (profile `serve`, khung của trưởng nhóm). Xong khi: `/_stcore/health` ra `ok`, màn hình BQ3 cập nhật theo phút.
- [ ] Job tracking: quãng đường, tốc độ vào `player_load`. Xong khi: khớp phép tính lô trên một trận.
- [ ] Phép F4–F9, F12 và S3. Xong khi: đạt `test-matrix` mục 2, 3 (F4 3 lần, F7 2 lần, còn lại 1; F8, F9 đo kèm). F6 tắt từng app một.
- [ ] Đổi vai: dựng phần của A từ máy sạch. Xong khi: ra được Silver, ghi lại chỗ tài liệu thiếu.

## Tuần 4: đo và trình bày

- [ ] Viết giả thuyết trước mỗi phép đo. Xong khi: có trong file trước lần chạy đầu.
- [ ] Đo M11, M12 (2 lần), M13 (1 lượt). Xong khi: `results/bench/<mã>.csv` đủ số, có p50/p95.
- [ ] Viết phần luồng và phục vụ trong báo cáo. Xong khi: A đọc và hỏi không còn chỗ hổng.
- [ ] Tập BQ3 và câu 3, 4, 6, 10. Xong khi: nói được trong 3 phút, có demo và video dự phòng.

## BQ3: đối thủ lấn sân nhất thời hay đã thành thế trận?

1. **Xem dữ liệu:** Pass có `x` ≥ 80 của hai đội, theo phút của một trận.
2. **Định nghĩa:** `D[m]` = số Pass `x` ≥ 80 của đối thủ trừ của ta trong phút m. Đếm mọi Pass, kể cả hỏng và bóng chết.
3. **Mức thường:** `e = (r[ta] − r[đối thủ]) / 2`, từ ít nhất 5 trận trước.
4. **Hai cửa sổ:** `R5 = tổng 5 phút − 5e`; `R15 = tổng 15 phút − 15e`. Vàng: `R5` ≥ 10. Đỏ: vàng và `R15` ≥ 20.
5. **Chạy trên cụm:** cả hai lớp (luồng khi đang đá, lô sau trận); cửa sổ trượt 15 phút, bước 1 phút; watermark (mốc bỏ tin quá trễ) 2 phút; `dropDuplicatesWithinWatermark`.
6. **Độ tin cậy:** đỏ còn lệch 10 phút sau ở 75,5% số phút (không báo 48,2%); báo giả 24,5%. Nói cả điều này: cộng dồn từ đầu hiệp đúng hơn (79,6%); cửa sổ 5 phút không làm tăng độ đúng, chỉ cho biết "bây giờ".
7. **Biểu đồ:** cột `R5` theo phút (xám/vàng/đỏ), thêm đường 15 phút từ phút 15 mỗi hiệp, hai vạch ngưỡng có nhãn, chấm bàn thắng. Bằng chứng: Pass trong 15 phút tới lúc báo.

Trận tâm điểm phải ra: vàng ở phút 20, 73–75, 80; đỏ ở phút 81. Trận Manchester United (`3754124`): không cảnh báo nào.

Cạm bẫy đã biết:

- `period` phải nằm trong khoá gom, không thì cửa sổ hiệp 2 dính hiệp 1.
- Đừng lọc trước khi gom: phút không có đường chuyền vẫn cần một dòng.
- Đừng đặt `maxOffsetsPerTrigger` cho events: mất hàng nghìn dòng khi đọc dồn.
- Phiên phát lại mới phải tăng `--session`, không thì ra 0 dòng.
- Thứ tự sự kiện lấy từ `index`, không từ `timestamp`.
- Chỉ hiện phút đã đá xong (`window_end` ≤ `last_event_time`).
- Bàn thắng cộng cả Own Goal For; bỏ `period` 5.
- Sink ghi đè theo khoá chính, không dùng `counter`.
- **Phải nói thật:** ba bàn thua ở phút 3, 48, 60 không có cảnh báo.
- Đỏ chỉ có thể xuất hiện ở 62 trên 90 phút (mù 14 phút đầu mỗi hiệp); chấm được độ tin cậy ở 42 phút. Số này khác "164 dòng chấm được" của CSV.
- Ở bản 50 trận không tính được mức thường đúng. Dùng CSV hoặc bảng của A.

## Nhận và giao

| Nhận | Từ | Giao | Cho |
|---|---|---|---|
| Silver 50 trận | A, cuối tuần 1 | Topic, tin Kafka, `schema.cql` (ngày 3) | A, trưởng nhóm |
| Mức thường BQ3 | A, giữa tuần 2 | Tin thô `/data/bronze/stream_events` (tuần 2) | A |
| Gold BQ1, 2, 5 | trưởng nhóm, cuối tuần 2 | `load_cassandra.py`, bảng Trino (tuần 3) | A |
| Khung dashboard | trưởng nhóm, tuần 2 | Dashboard chạy với dữ liệu thật (tuần 3) | trưởng nhóm |

## Câu bảo vệ bạn phải trả lời được

- 0,7 sự kiện mỗi giây, sao cần Kafka? Sao key là `match_id`, mất gì?
- Lambda là gì ở đây? Bảng lô có thay bảng luồng không? Sao không Kappa (chỉ một đường luồng)?
- Job chết giữa trận thì sao? Gì bảo đảm không mất, không nhân đôi?
- Watermark là gì, sao 2 phút?
- Sao Cassandra mà không PostgreSQL? Mất một node, hai node thì sao?
- Ba bàn thua không cảnh báo, BQ3 để làm gì?
- Phần của A: dữ liệu đi từ JSON tới Gold thế nào, mất một worker thì sao?
