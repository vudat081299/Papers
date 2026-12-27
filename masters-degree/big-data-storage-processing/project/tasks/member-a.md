# Giao việc: Thành viên A (lưu trữ và xử lý lô, BQ4)

**Mục tiêu:** từ file JSON thô ra bảng Gold đúng số, trên cụm chịu được mất một máy, và tự trình bày BQ4.

Lịch chung và hợp đồng: `../PLAN.md`. Đường dẫn `docs/` tính từ `project/`.

## Đọc trước (theo thứ tự, khoảng 4 giờ)

1. `PLAN.md`: 20 phút.
2. `docs/bq.md`: "Cách đọc", BQ4, BQ3 phần "Mức thường", mục cuối: 40 phút.
3. `docs/eda.md` mục 1, 2: 40 phút.
4. `docs/architecture.md` mục 1–7: 60 phút.
5. `docs/infra-spec.md` mục 1–8, 9.1–9.3, 10: 60 phút.
6. `docs/test-matrix.md`: 20 phút.

Chưa quen HDFS, YARN, MapReduce, Spark thì cộng thêm thời gian học.

Luật: tự dựng trước. Bí quá 2 giờ mới xem code, cụm trong repo gốc. Giải thích được mọi dòng mình nộp.

## Tuần 1: cụm lô và Silver 50 trận

- [ ] Tải bản 50 trận (`download.py --sample 50`). Xong khi: thư mục riêng có 50 file events.
- [ ] Dựng image (`infra-spec` mục 4, 5). Xong khi: ra Hadoop 3.4.1, Java 17, Python 3.10.12, `ok`.
- [ ] Bật `batch`. Xong khi: `Live datanodes (3)`, YARN 3 node `RUNNING`.
- [ ] Cùng B chốt schema Cassandra, ai viết phần nào của publish. Xong khi: có một dòng trong nhật ký quyết định (ngày 3).
- [ ] Bronze: gộp file nhỏ, cách ly file hỏng. Xong khi: `3845506.json` nằm ở quarantine, có lý do, job mã thoát 0.
- [ ] Silver 50 trận. Xong khi: số dòng = Bronze, `event_id` không trùng, toạ độ trong sân.
- [ ] **Giao Silver 50 trận** cho trưởng nhóm và B: đường dẫn, danh sách cột, lệnh chạy.

## Tuần 2: Silver đủ, mức thường BQ3, BQ4

- [ ] Silver đủ (thử `--focus` trước). Xong khi: 13.911.986 dòng; 576 dòng sửa timestamp; 0 trận lệch tỷ số.
- [ ] Mức thường BQ3 (`match_id, home_id, away_id, e_home`), **giao B giữa tuần**. Xong khi: `e` của City ở trận 3754290 = −0,61296.
- [ ] MapReduce đối chiếu với Spark. Xong khi: 10.555 khoá, tổng 2.973.962, 0 lệch.
- [ ] Job Gold BQ4 (xem dưới). Xong khi: năm vùng ra 2.229; 5.190; 5.405; 2.202; 449.

## Tuần 3: công bố và chịu lỗi

- [ ] Profile `publish` (bản mẫu đã chạy: `make -C infra gold`; `architecture` mục 7). Xong khi: tính Gold → kiểm → nạp → đăng ký → đổi con trỏ chạy một lần, không đổi profile; ghi RAM đo được.
- [ ] Luật chất lượng D1–D12 trong job. Xong khi: cài lỗi cho D4 trượt thì con trỏ không đổi.
- [ ] `publish.py`: đăng ký partition **trước**, đổi con trỏ **sau**. Xong khi: view Trino đổi sang bản mới ngay, không ra 0 dòng.
- [ ] `bq3_minute_batch` (bản mẫu: `jobs/gold_bq3.py`): BQ3 theo phút bằng lô, đọc cả lịch sử lẫn `stream_events` của B, nhận `--as-of <ngày>`; tự bỏ tin hỏng, khử trùng theo `event_id`, sửa Q01, dùng `period` và `timestamp`. Xong khi: trận 3754290 ra 82 dòng nhìn từ đội nhà, khớp 164 dòng chấm được của CSV.
- [ ] Phép F1, F2, F3, F10, F11, F13 và S1, S2. Xong khi: đạt đúng `test-matrix` mục 2, 3 (F2 chạy 3 lần, S1 đo giờ 3 lần, còn lại 1; F13 đo kèm bước nạp).
- [ ] Đổi vai: dựng phần của B từ máy sạch. Xong khi: phát được một trận, ghi lại chỗ tài liệu thiếu.

## Tuần 4: đo và trình bày

- [ ] Viết giả thuyết trước mỗi phép đo. Xong khi: có trong file trước lần chạy đầu.
- [ ] Đo M1, M2, M3, M4, M6, M9, M10, M14 (M5, M7, M8 đã bỏ). Xong khi: `results/bench/<mã>.csv` đủ số lần (M4: nạp 1, đọc 3); có số task theo máy từ event log.
- [ ] M14: `KMeans` của MLlib tự `persist`, nên viết thêm vòng K-means bằng tay. Xong khi: có giây mỗi vòng của MLlib và bản tay, có và không `cache()`.
- [ ] M6 là join của BQ2 (khoảng thời gian so với ô 5 giây): hỏi trưởng nhóm logic. Xong khi: hai cách ra 45.335 và 113.490.
- [ ] Viết phần lô trong báo cáo, lý do chọn từng tool của mình. Xong khi: B đọc và hỏi không còn chỗ hổng.
- [ ] Tập BQ4 và câu 1, 2, 5. Xong khi: nói được trong 3 phút không nhìn giấy.

## BQ4: đối thủ đưa phạt góc vào đâu?

1. **Xem dữ liệu:** lọc `type` = Pass và `pass.type` = Corner. Nhìn `end_location` của vài chục quả.
2. **Lật:** `ny = 80 − end_y` nếu `y` > 40, không thì `ny = end_y`.
3. **Chia vùng, dừng ở điều kiện đúng đầu tiên:** ngắn (`ny` < 18) → ngoài vòng cấm (`end_x` < 102) → cột gần (`ny` < 36) → trước khung thành (`ny` ≤ 44) → cột xa.
4. **Mức chung:** mọi đội khác trong giải, chỉ trận có ngày **nhỏ hơn** ngày đang xét. Cần ít nhất 5 trận và 20 quả.
5. **Lệch:** tính `E`, `SE`, `z` như `bq.md` BQ1 "Kỹ thuật". Ô có `E` lớn nhất: z ≥ 3 "Dồn người", 2 ≤ z < 3 "Nghiêng nhẹ", còn lại "Giữ cân, đừng dồn".
6. **Bằng chứng:** mỗi quả một dòng, kèm cú sút trong 15 giây sau.
7. **Độ tin cậy:** chọn trên trận thứ tự chẵn, kiểm trên trận lẻ, so với đối chứng (cùng câu trả lời chấm trên đội khác).
8. **Biểu đồ:** nửa vòng cấm chia vùng, tô màu vùng bị báo, dưới tên vùng ghi xG mỗi quả. Đặt Leicester cạnh Manchester United.

Cạm bẫy đã biết:

- Quên lật thì hai cánh triệt tiêu nhau.
- Đổi thứ tự điều kiện vùng thì số khác.
- Dùng trận ngày sau là rò tương lai (luật D10).
- File `bq4_*` trong `results/eda/` là câu đã loại. BQ4 dùng `bq_setpiece_*`. Câu trả lời chỉ tính phạt góc, không tính đá phạt biên.
- Vùng là chỗ bóng tới, không phải ý định đá.
- **Phải nói thật:** nửa kiểm đúng 53,0% (đối chứng 40,6%), trượt tiêu chuẩn "đúng ≥ 55%" đặt trước. Không sửa tiêu chuẩn cho đẹp.
- **+25% số quả không phải công của tín hiệu cả:** không báo, vùng cao nhất cũng đã +13%. Phần thêm thật chỉ khoảng một nửa.
- Ba mức đặt sau khi đã xem kết quả.
- Phải ra: Leicester "Giữ cân" (ngắn 19% so với 12%, 114 quả); Manchester United "Dồn người" chống phạt góc ngắn (25% so với 12%, 166 quả).

## Nhận và giao

| Nhận | Từ | Giao | Cho |
|---|---|---|---|
| Luật làm sạch, định nghĩa cột | trưởng nhóm, tuần 1 | Silver 50 trận (cuối tuần 1), Silver đủ (tuần 2) | trưởng nhóm, B |
| Schema Cassandra, topic | chốt chung, ngày 3 | Mức thường BQ3 (giữa tuần 2) | B |
| `load_cassandra.py`, bảng Trino | B, tuần 3 | `publish.py`, cổng chất lượng, Gold BQ4 | B, trưởng nhóm |
| Tin thô trong `/data/bronze/stream_events` | B, tuần 2 | `bq3_minute_batch` | B |

## Câu bảo vệ bạn phải trả lời được

- Dữ liệu cỡ này sao cần cụm? Một máy thì phân tán chỗ nào? RF 3 trên 3 node chia dữ liệu ở đâu?
- Vì sao gộp file nhỏ? Vì sao gzip mà không bzip2? Vì sao Silver chia theo `competition_id`?
- Mất một máy giữa job thì chuyện gì xảy ra? Vì sao MapReduce phải chạy lại cả map đã xong?
- Công bố Gold nguyên tử bằng cách nào? Sao không ghi đè tại chỗ?
- Join nào broadcast được? Barcelona lệch khoá thì làm gì?
- BQ4 đáng tin tới đâu, tiêu chuẩn nào trượt, phần thêm thật là bao nhiêu?
- Phần của B: vì sao Kafka và Cassandra, mất một broker thì sao?
