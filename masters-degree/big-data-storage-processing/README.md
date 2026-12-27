# Big Data Storage and Processing

Mọi thứ của môn Lưu trữ và xử lý dữ liệu lớn (IT4043E): ghi chép bài học và đồ án nhóm.

## Bài học

- [Ghi chép cả môn](https://vudat081299.github.io/Papers/masters-degree/big-data-storage-processing/big-data-storage-processing.html): 14 bài theo thứ tự slide.

## Đồ án: Match Lab

Nền tảng dữ liệu trả lời năm câu hỏi của ban huấn luyện bóng đá, từ 13,9 triệu sự kiện trận đấu.

**Đọc trước:** [trang kể cả đồ án](https://vudat081299.github.io/Papers/masters-degree/big-data-storage-processing/football-data-platform.html), từ chọn câu hỏi tới dựng cụm, lỗi dữ liệu, kết quả, thử làm hỏng và dashboard.

| Bạn cần | Mở |
|---|---|
| Hiểu cả đồ án, ai làm gì, lịch từng tuần | [`project/PLAN.md`](project/PLAN.md) |
| Việc của thành viên A: HDFS, YARN, Spark, MapReduce, BQ4 | [`project/tasks/member-a.md`](project/tasks/member-a.md) |
| Việc của thành viên B: Kafka, Streaming, Cassandra, Trino, BQ3 | [`project/tasks/member-b.md`](project/tasks/member-b.md) |
| Tin nhắn giao việc, chép gửi được ngay | [`project/tasks/messages.md`](project/tasks/messages.md) |
| Năm câu hỏi: ai hỏi, đo thế nào, trả lời ra sao | [`project/docs/bq.md`](project/docs/bq.md) |
| Dữ liệu có gì, lỗi gì, xử lý thế nào | [`project/docs/eda.md`](project/docs/eda.md) |
| Vì sao chọn kiến trúc và công cụ này | [`project/docs/architecture.md`](project/docs/architecture.md) |
| Dựng cụm từng bước | [`project/docs/infra-spec.md`](project/docs/infra-spec.md) |
| Các phép thử hiệu năng và chịu lỗi: thiết kế, giả thuyết | [`project/docs/test-matrix.md`](project/docs/test-matrix.md) |
| Kết quả 27 phép thử, giả thuyết nào sai | [`project/docs/results.md`](project/docs/results.md) |
| Chạy hệ thống, số đã đo, ảnh dashboard | [`project/README.md`](project/README.md) |
| Code | [`project/`](project/): `infra/`, `jobs/`, `stream/`, `dashboard/`, `eda/` |

Dữ liệu gốc 17 GB không nằm trong repo. `project/infra/` có lệnh tải về.
