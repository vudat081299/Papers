# Match Lab: nền tảng dữ liệu cho phòng phân tích trận đấu

Đồ án môn Lưu trữ và xử lý dữ liệu lớn. Trả lời năm câu hỏi của ban huấn luyện (`docs/bq.md`) từ 13,9 triệu sự kiện bóng đá.
Lớp lô: HDFS, YARN, Spark, MapReduce. Lớp luồng: Kafka, Structured Streaming. Phục vụ: Cassandra, Trino, dashboard.
Cả cụm chạy bằng Docker trên một máy: đây là cụm mô phỏng, xem `docs/architecture.md` mục 1.

**Đã xong:** hạ tầng bốn profile, tải dữ liệu, Bronze, Silver, kiểm chất lượng, cơ chế công bố Gold, MapReduce.
**Chưa làm:** job Gold của các BQ, app lưu trữ luồng, dashboard. `stream/` là nguyên mẫu đã chạy.

## Cần gì

Linux, Docker 24+, Compose 2.20+, `make`, Python 3.10+; 4 core, 15 GB RAM, 60 GB đĩa trống. Không có swap thì đừng chạy việc nặng khác cùng lúc.

## Chạy

```bash
cp infra/.env.example infra/.env      # sửa hai đường dẫn dữ liệu, đặt ngoài repo
make -C infra download                # 17 GB; chạy lại thì tải tiếp. Thử nhanh: make -C infra sample
make -C infra build                   # tải thư viện, dựng hai image
make -C infra up P=batch
make -C infra check                   # nghiệm thu từng dịch vụ
make -C infra batch                   # Bronze → Silver → kiểm chất lượng → MapReduce
make -C infra test                    # dữ liệu bẩn và cửa công bố
make -C infra up P=publish && infra/trino_sync.sh silver    # bảng Silver trong Trino
make -C infra up P=stream             # rồi theo stream/README.md
make -C infra up P=serve
make -C infra down                    # tắt, giữ dữ liệu
```

Mỗi lúc một profile. Đổi profile không mất dữ liệu. `make -C infra help` liệt kê mọi lệnh.

## Đo được

Máy 4 core, 15 GB RAM. Chi tiết ở `results/pipeline/steps.csv`.

| Bước | Giây | Ra |
|---|---|---|
| Tải và kiểm dữ liệu | 12 cho bản nhỏ 434 MB | 17,1 GB bản đủ, SHA-256 gộp |
| Bronze | 340 | 8.468 file → 68 file; 1 file JSON hỏng vào quarantine |
| Silver events | 256 | 13.911.986 dòng, 576 dòng sửa giờ, 626 MB |
| Silver three-sixty | 78 | 21.193.648 dòng, 368.297 dòng cách ly |
| Silver tracking | 39 | 19.334.986 dòng |
| Kiểm chất lượng | 48 | 12 luật đạt |
| MapReduce | 102 | 10.555 khoá |

- Silver chạy hai lần: số dòng và dấu băm của cả tám bảng bằng nhau (`silver_repeat.csv`).
- 30 trên 30 số đếm lỗi khớp EDA, vốn tính bằng DuckDB từ JSON gốc (`compare_eda.csv`).
- MapReduce và Spark khớp cả 10.555 khoá.

## Bố cục

| Thư mục | Có gì |
|---|---|
| `docs/` | `bq.md` câu hỏi, `eda.md` lỗi dữ liệu, `architecture.md` vì sao, `infra-spec.md` cách dựng, `test-matrix.md` phép thử |
| `infra/` | compose, cấu hình, script bật tắt, tải dữ liệu, nghiệm thu |
| `jobs/` | job lô: `bronze.py`, `silver_*.py`, `dq.py`, `publish.py`, MapReduce, `tests/` |
| `stream/` | bộ phát lại và job luồng |
| `bench/` | đọc Spark event log ra CSV |
| `eda/` | phân tích khám phá bằng DuckDB |
| `results/` | `eda/` kết quả EDA, `pipeline/` số đo, `logs/` trích log |

## Dữ liệu và giấy phép

- **StatsBomb Open Data**: sự kiện, đội hình, trận, khung 360. Dùng theo điều khoản của StatsBomb; mọi công bố phải ghi nguồn StatsBomb. <https://github.com/statsbomb/open-data>
- **SkillCorner Open Data**: tracking 20 trận A-League 2024/25, giấy phép MIT. <https://github.com/SkillCorner/opendata>
- Repo không chứa dữ liệu gốc. Commit đã ghim và SHA-256 gộp ở `infra/data-manifest.json`.
