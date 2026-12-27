# Match Lab: nền tảng dữ liệu cho phòng phân tích trận đấu

Đồ án môn Lưu trữ và xử lý dữ liệu lớn. Trả lời năm câu hỏi của ban huấn luyện (`docs/bq.md`) từ 13,9 triệu sự kiện bóng đá.
Lớp lô: HDFS, YARN, Spark, MapReduce. Lớp luồng: Kafka, Structured Streaming. Phục vụ: Cassandra, Trino, dashboard.
Cả cụm chạy bằng Docker trên một máy: đây là cụm mô phỏng, xem `docs/architecture.md` mục 1.

**Đã chạy trên đủ dữ liệu:** Bronze, Silver, Gold của năm BQ, kiểm chất lượng, công bố, luồng BQ3, app lưu trữ, một vòng Lambda, dashboard nối cụm, MapReduce.
**Đã đo:** 27 phép chịu lỗi, phân mảnh, hiệu năng: `docs/results.md`.
**Chưa làm:** chạy lại trên máy của người khác.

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
make -C infra gold                    # Gold → D10, D11 → Cassandra → Trino → đếm lại → đổi con trỏ
make -C infra test-gate               # làm hỏng một bản Gold: con trỏ phải đứng yên
make -C infra up P=stream             # rồi theo stream/README.md, có đủ một vòng Lambda
make -C infra up P=serve              # dashboard: http://127.0.0.1:8501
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
| Kiểm chất lượng | 48 | 12 phép kiểm đạt |
| MapReduce | 102 | 10.555 khoá |
| Gold tới đổi con trỏ | 534–579 | 12 bảng, 2,2 triệu dòng, 46 MB; nạp khoảng 1 triệu dòng vào Cassandra trong 187–208 giây |

- Silver chạy hai lần: số dòng và dấu băm của cả tám bảng bằng nhau (`silver_repeat.csv`).
- 30 trên 30 số đếm lỗi khớp EDA, vốn tính bằng DuckDB từ JSON gốc (`compare_eda.csv`).
- MapReduce và Spark khớp cả 10.555 khoá.
- Gold khớp EDA ở 35 trên 35 phép so, tới từng dòng (`gold_check.csv`). Bản có mốc `as_of` khớp 34, bỏ qua 2 phép cần trận sau mốc.
- Trận 3754290 phát qua Kafka, trộn 39 tin trùng, 37 tin trễ, 6 tin hỏng: luồng và lô bằng nhau 82 trên 82 phút.
- Dashboard đọc từ cụm và đọc từ CSV ra cùng số (`check_dashboard.txt`; chạy lại ở `serve`: `infra/c.sh exec -T dashboard python /app/check_sources.py`).
- Job BQ2 chỉ có hai lần shuffle lớn (`plan_bq2.txt`, `bq2_stages.csv`).

| Trước trận | Trong trận | Sức khoẻ hệ thống |
|---|---|---|
| ![Trước trận](results/shots/truoc-tran.png) | ![Trong trận](results/shots/trong-tran.png) | ![Sức khoẻ](results/shots/suc-khoe.png) |

## Bố cục

| Đường dẫn | Có gì |
|---|---|
| `PLAN.md` | kế hoạch nhóm: phân công, lịch, hợp đồng giữa các phần, nghiệm thu |
| `tasks/` | việc của từng thành viên, tin nhắn giao việc |
| `docs/` | `bq.md` câu hỏi, `eda.md` lỗi dữ liệu, `architecture.md` vì sao, `infra-spec.md` cách dựng, `test-matrix.md` phép thử, `results.md` kết quả đo |
| `infra/` | compose, cấu hình, script bật tắt, tải dữ liệu, nghiệm thu |
| `jobs/` | job lô: `bronze.py`, `silver_*.py`, `gold_*.py`, `dq.py`, `load_cassandra.py`, `publish.py`, `check_gold.py`, MapReduce, `tests/` |
| `stream/` | bộ phát lại và job luồng |
| `dashboard/` | ba màn hình; `data.py` lấy số từ cụm hoặc từ CSV |
| `bench/` | `run_perf.sh`, `run_faults.sh` chạy ma trận thử; đọc Spark event log ra CSV |
| `eda/` | phân tích khám phá bằng DuckDB |
| `results/` | `eda/` kết quả EDA, `pipeline/` số đo pipeline, `bench/` số đo của ma trận thử, `shots/` ảnh dashboard, `logs/` trích log |

## Dữ liệu và giấy phép

- **StatsBomb Open Data**: sự kiện, đội hình, trận, khung 360. Dùng theo điều khoản của StatsBomb; mọi công bố phải ghi nguồn StatsBomb. <https://github.com/statsbomb/open-data>
- **SkillCorner Open Data**: tracking 20 trận A-League 2024/25, giấy phép MIT. <https://github.com/SkillCorner/opendata>
- Repo không chứa dữ liệu gốc. Commit đã ghim và SHA-256 gộp ở `infra/data-manifest.json`.
