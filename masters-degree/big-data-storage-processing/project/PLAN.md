# Kế hoạch đồ án nhóm: môn Big Data Storage and Processing

Tên đề tài: **Nền tảng Big Data hỗ trợ ban huấn luyện trước và trong trận đấu**.
Người dùng: phòng phân tích trận đấu của một CLB.
Trọng số môn: 60% big data và xử lý phân tán, 15% EDA, 25% visualization.

## 0. Đọc trong nửa trang

Ta dựng một nền tảng nhỏ. Nó nạp dữ liệu sự kiện bóng đá (mỗi dòng là một hành động của một cầu thủ), tính trước trận bằng xử lý lô, phát lại một trận cũ để tính trong trận bằng xử lý luồng, rồi hiện lên dashboard.

Vì sao dùng công nghệ Big Data:

- Để tập chia dữ liệu, chia việc, nhân bản và chịu mất máy, đúng nội dung môn.
- Để thiết kế vẫn đứng khi dữ liệu lớn lên, hoặc khi nhiều trận đá cùng lúc.
- **Nói thẳng: ở cỡ này một máy vẫn đủ.** Cùng một phép đếm, DuckDB đọc Parquet 0,1 giây, Spark trên YARN 3,7 giây (`docs/architecture.md` mục 8).
- Cụm của ta là **mô phỏng**: mỗi "máy" là một container trên cùng một máy thật. RF 3 trên 3 node là nhân bản, không phải chia nhỏ.
- "Trong trận" là **phát lại** trận cũ.

Năm BQ (business question, câu hỏi nghiệp vụ). Chi tiết ở `docs/bq.md`.

| BQ | Câu hỏi | Quyết định của ban huấn luyện | Lớp | Người làm |
|---|---|---|---|---|
| 1 | Đối thủ vào vòng cấm từ làn nào nhiều hơn mức chung của giải? | Bít làn nào | lô | Trưởng nhóm |
| 2 | Ép khi bóng ở đâu thì lợi hơn rủi ro? | Đẩy cao tới đâu (luật chung) | lô | Trưởng nhóm |
| 3 | Đối thủ lấn sân: nhất thời hay đã thành thế trận? | Can thiệp ngay hay chờ | luồng + mức thường từ lô | B |
| 4 | Đối thủ đưa phạt góc vào đâu? | Xếp người kèm ở đâu | lô | A |
| 5 | Ai là đầu mối tấn công, nhận bóng ở đâu? (đưa ba tên) | Kèm riêng ai, chặn khu nào | lô | Trưởng nhóm |

BQ1 và BQ4 trả lời theo ba mức: **Dồn người** (z ≥ 3), **Nghiêng nhẹ** (2 ≤ z < 3), **Giữ cân, đừng dồn** (còn lại). z là độ lệch chia cho sai số: càng lớn càng khó là may rủi. Ba mức đặt **sau khi đã xem kết quả**, phải nói ra.

Mỗi câu chỉ dịch cán cân một chút, không câu nào tự quyết được một trận. Ví dụ: trận tâm điểm City–Leicester (`3754290`, chọn bằng luật đặt trước) và trận minh hoạ City–Manchester United (`3754124`, **chọn sau khi thấy kết quả**, không dùng làm bằng chứng).

## 1. Kiến trúc

Vì sao từng lựa chọn, và đã loại gì: `docs/architecture.md` mục 4. Cách dựng: `docs/infra-spec.md`.
`infra-spec.md` chưa có profile `publish`, app `archive-events`, hai bảng mới và `NM_MEM_MB` 2560. Chỗ nào lệch thì theo `architecture.md`.

```mermaid
flowchart LR
  F[File StatsBomb, SkillCorner] --> BR[(HDFS Bronze)]
  BR --> SV[(HDFS Silver)] --> GD[(HDFS Gold)]
  F --> RP[Bộ phát lại] --> KF[[Kafka]]
  KF --> SS[App speed-events<br/>BQ3] --> CA[(Cassandra)]
  KF --> AR[App archive-events] -->|bronze/stream_events| BR
  GD -->|mức thường BQ3| SS
  GD -->|nạp| CA
  SV --> TR[Trino]
  GD --> TR
  CA --> TR
  CA --> DB[Dashboard]
  TR --> DB
```

Bronze là dữ liệu thô đã gộp file, không sửa nội dung. Silver là bảng đã làm sạch. Gold là bảng đã tính xong để trả lời BQ.

| Dùng gì | Để làm gì | Vì sao (một câu) |
|---|---|---|
| Docker Compose | mô phỏng cụm; profile là nhóm dịch vụ bật cùng lúc (`batch`, `publish`, `stream`, `serve`) | máy không đủ RAM để bật tất cả; `publish` dùng khi tính Gold, kiểm, nạp, đổi con trỏ trong một lần |
| HDFS, 3 DataNode, RF 3 (mỗi block ba bản) | lưu Bronze, Silver, Gold | thấy được block, bản sao, tự vá |
| YARN | chia tài nguyên cho Spark và MapReduce | một bộ quản lý cho mọi job |
| Spark 4.0.1 | xử lý lô | DataFrame có bộ tối ưu, chạy song song |
| MapReduce | một phép đối chiếu với Spark | so hai mô hình trên cùng câu hỏi |
| Kafka, 3 broker | hàng đợi sự kiện | đọc lại được sau sự cố, nhiều app đọc độc lập |
| Structured Streaming | tính BQ3 và tải tracking | cùng API với lô |
| Cassandra, 3 node | phục vụ câu trả lời theo khoá | mất một node vẫn đọc ghi được |
| Trino | hỏi SQL tự do trên HDFS và Cassandra | không phải mở job |
| Streamlit + Plotly | dashboard | vẽ được sân bóng và bấm ra từng pha |

Lớp lô cộng lớp luồng gọi là kiến trúc Lambda (`docs/architecture.md` mục 2.1):

- Hai app độc lập đọc `match.events`: `speed-events` tính BQ3; `archive-events` ghi nguyên văn mọi tin vào `/data/bronze/stream_events`.
- Sau trận, job lô tính lại từ tin thô ra `bq3_minute_batch`. Dashboard đọc bảng lô; chưa có thì đọc `bq3_minute` của luồng.
- Job lô nhận `--as-of <ngày>`: chỉ ghi các trận trước ngày ấy. Diễn một vòng: `--as-of 2016-02-06` → phát trận 3754290 → `--as-of 2016-02-07`.

**Trạng thái:** `archive-events`, `bq3_minute_batch`, profile `publish` mới là **thiết kế, chưa chạy lần nào**. Dashboard thật và job Gold BQ1, 2, 4, 5 cũng chưa kiểm (`docs/architecture.md` mục 3). Phải dựng và đo, đừng coi là đã đạt.

## 2. Dữ liệu và giấy phép

| Nguồn | Là gì | Dùng cho | Điều kiện |
|---|---|---|---|
| StatsBomb Open Data: events | 3.961 trận, 13.911.986 sự kiện, 11,99 GB | cả 5 BQ (trục: 4 giải nam 2015/16, 1.517 trận) | phải ghi nguồn StatsBomb khi công bố |
| StatsBomb three-sixty | vị trí cầu thủ trong khung hình, 426 file, 1 file hỏng | **tải thử** (join lớn), không phục vụ BQ | như trên |
| SkillCorner tracking | 20 trận A-League 2024/25, 10 khung mỗi giây | **tải thử** (luồng nhanh), không phục vụ BQ | giấy phép MIT |

- Không ghép StatsBomb với SkillCorner: khác trận.
- Không commit dữ liệu thô vào repo. Đọc điều khoản của StatsBomb trước khi đưa ảnh, số ra ngoài lớp.
- Bẫy dữ liệu: `docs/eda.md` mục 2.

Tải (chạy từ `project/`, chỉ cần Python 3.10 trở lên). Trước đó chép `infra/.env.example` thành `infra/.env` và khai hai thư mục đích.

```bash
python3 -I infra/download.py --sample 50   # làm trước: 50 trận, 2 trận tracking
python3 -I infra/download.py --focus       # Premier League 2015/16, 380 trận
python3 -I infra/download.py               # đủ, khoảng 17 GB
python3 -I infra/download.py --verify      # không tải, tính lại manifest
```

- Bản nhỏ và bản đủ phải ở **hai thư mục khác nhau**; script từ chối trộn.
- Bản 50 trận có sẵn trận tâm điểm `3754290`, file 360 hỏng `3845506` và một trận 360 không khớp.
- Số neo (con số đối chiếu) chỉ đúng trên bản đủ. Bản 50 trận chỉ để chạy thử code, **không đủ để tính mức thường BQ3**.

## 3. Yêu cầu máy

Cần: Linux, Docker 24+, Compose 2.20+, 4 core, 15 GB RAM, 60 GB đĩa trống. Không cần cài Java, Spark, Hadoop.

Nếu máy yếu hơn (các cách này **chưa đo**):

- Làm với `--sample 50`, rồi `--focus`. Bản đủ chạy trên máy của người khác trong nhóm.
- Mỗi lúc chỉ bật một profile. Tắt trình duyệt nặng và IDE khi chạy job.
- Dựng từng phần: người làm lô không cần Kafka, người làm luồng chưa cần chạy Silver.
- Mượn hoặc thuê một máy đủ cấu hình cho tuần đo.
- Máy không còn 60 GB: bỏ tracking, bỏ three-sixty khi phát triển.
- Mac chip arm64, Windows WSL2: **chưa kiểm**. Thử ngay ngày đầu (`docs/infra-spec.md` mục 4).

Nếu có từ 3 máy thật: xem `docs/infra-spec.md` mục 12 (tối thiểu mỗi máy 8 core, 32 GB, SSD riêng, mạng 1 Gbps). Mục đó **chưa kiểm**, nên chỉ làm khi bản một máy đã xong. Không ghép laptop qua Wi-Fi.

## 4. Phân công

| Người | Hệ thống | EDA, BQ, trình bày | Chịu trách nhiệm chính | Ai kiểm |
|---|---|---|---|---|
| Thành viên A | HDFS, YARN, Spark, MapReduce, Bronze, Silver, chất lượng dữ liệu phía job, công bố Gold; thử tắt node lưu trữ và tính toán; đo hiệu năng lô | BQ4 trọn vòng | lớp lô | B |
| Thành viên B | Kafka, bộ phát lại, Structured Streaming, Cassandra, Trino, nơi chạy dashboard; thử tắt broker, tắt và bật job luồng, tin hỏng, tải tracking | BQ3 trọn vòng | lớp luồng và phục vụ | A |
| Trưởng nhóm | không dựng hệ thống, nhưng phải chạy được và giải thích được | EDA chung, hồ sơ dữ liệu, luật làm sạch, BQ1, BQ2, BQ5, khung dashboard, câu chuyện báo cáo, slide | phân tích và báo cáo | A kiểm số, B kiểm dashboard |

- **Kiến trúc và chọn tool là việc chung của A và B.** Mỗi người viết lý do cho phần mình, rồi dựng lại được phần của người kia từ máy sạch.
- **Trọn vòng** một BQ: xem dữ liệu → định nghĩa → chạy trên cụm → kiểm độ tin cậy → biểu đồ → tự thuyết trình.
- Ranh giới giữa A và B (đề xuất, chốt ở họp tuần 1): A viết `publish.py`, cổng chất lượng và con trỏ; B viết lược đồ Cassandra, `load_cassandra.py`, bảng Trino; `publish.py` gọi phần của B.
- **Code và cụm trong repo gốc là bản đối chiếu.** Tự dựng trước; bí quá 2 giờ thì xem. Mọi dòng bạn nộp, bạn phải giải thích được.

## 5. Lịch 4 tuần

Chưa có hạn nộp thật. Cách co giãn:

- Dài hơn 4 tuần: giữ thứ tự, giãn tuần 2 và 3, giữ tuần cuối cho số đo và tập bảo vệ.
- Ngắn hơn: bỏ theo thứ tự ở mục 10, không bỏ tuần đo và tuần tập.

```mermaid
flowchart LR
  A1[Tuần 1: A ra Silver 50 trận] --> TN[Trưởng nhóm: job BQ1, 2, 5]
  A1 --> B2[B: kiểm Trino, dashboard]
  S[Tuần 1: chốt topic và schema Cassandra] --> B1[B: phát lại và luồng]
  S --> A2[A: publish và nạp]
  A3[Tuần 2: A ra mức thường BQ3] --> B3[B: BQ3 khớp CSV]
```

| Điểm bàn giao | Ai giao → ai nhận | Hạn | Trong lúc chờ |
|---|---|---|---|
| Topic và schema Cassandra chốt | A + B | ngày 3 tuần 1 | làm theo `docs/infra-spec.md` mục 6 |
| Silver 50 trận (đường dẫn HDFS + danh sách cột) | A → trưởng nhóm, B | cuối tuần 1 | trưởng nhóm thử định nghĩa bằng DuckDB (`eda/`); B phát lại thẳng từ file gốc |
| Mức thường BQ3 (`match_id, home_id, away_id, e_home`) | A → B | giữa tuần 2 | B đọc số của trận tâm điểm từ `results/eda/bq3_baseline_pl.csv` |
| Bảng Gold BQ1, 2, 5 | trưởng nhóm → B, A | cuối tuần 2 | B làm dashboard bằng file CSV trong `results/eda/` |
| Cassandra có dữ liệu | B → trưởng nhóm | đầu tuần 3 | dashboard đọc CSV, đổi nguồn sau |

### Tuần 1: dựng nền

| Ai | Việc | Sản phẩm | Xong khi |
|---|---|---|---|
| A | image, HDFS, YARN, Bronze, Silver | cụm `batch`; Silver 50 trận | HDFS `Live datanodes (3)`; YARN 3 node `RUNNING`; số dòng Silver = Bronze |
| B | Kafka, topic, Cassandra, lược đồ, bộ phát lại | cụm `stream` | topic 6, 6, 1 partition; `nodetool status` 3 dòng `UN`; phát một trận, 0 tin lỗi |
| Trưởng nhóm | chạy `eda/`, chốt luật làm sạch, hồ sơ dữ liệu | bản hồ sơ và luật cho A | A cài đúng luật Q01, Q13; số khớp `docs/eda.md` |
| Cả nhóm | tải dữ liệu, repo nhóm, chốt ranh giới, schema | biên bản họp đầu | ai cũng tải được bản 50 trận |

### Tuần 2: đường đi chính

| Ai | Việc | Sản phẩm | Xong khi |
|---|---|---|---|
| A | Silver đủ, mức thường BQ3, BQ4 Gold, MapReduce | Silver đủ, bảng mức thường | 13.911.986 dòng; MapReduce 10.555 khoá |
| B | app `speed-events` (BQ3), app `archive-events`, DLQ (hàng đợi tin hỏng) | luồng chạy trọn một trận | `bq3_minute` 82 dòng, khớp 164 dòng chấm được của CSV |
| Trưởng nhóm | job Gold BQ1, BQ2, BQ5 trên cụm; khung dashboard | ba bảng Gold, ba màn hình rỗng | số neo BQ1, BQ2, BQ5 khớp |

### Tuần 3: nối lại, công bố, thử lỗi

| Ai | Việc | Sản phẩm | Xong khi |
|---|---|---|---|
| A | profile `publish`, cổng chất lượng, `publish.py`, `bq3_minute_batch`, phép F và S1, S2 | Gold có con trỏ; bảng lỗi lô | cài lỗi cho D4 trượt thì con trỏ không đổi |
| B | Trino, `load_cassandra.py`, nơi chạy dashboard, tracking, phép F của luồng, D13 | dashboard đọc dữ liệu thật; bảng lỗi luồng | D13 đạt sau khi tắt broker và từng app |
| Trưởng nhóm | biểu đồ 5 BQ, ba màn hình, dàn ý báo cáo | dashboard đủ 5 BQ | mỗi biểu đồ có tiêu đề là một kết luận |
| Cả nhóm | **đổi vai**: A dựng phần B, B dựng phần A, từ máy sạch | danh sách chỗ tài liệu thiếu | cả hai dựng được không cần hỏi quá 3 câu |

### Tuần 4: đo, viết, tập

| Ai | Việc | Sản phẩm | Xong khi |
|---|---|---|---|
| A | M1–M4, M6, M9, M10, M14 (phép đo giờ: 3 lần) | `results/bench/*.csv`, hình | đủ số, có giả thuyết viết trước |
| B | M11, M12 (2 lần), M13 (1 lượt), S3 | như trên | như trên |
| Trưởng nhóm | báo cáo, slide, chạy thử cả hệ | báo cáo, slide | checklist mục 11 xong |
| Cả nhóm | tập bảo vệ hai lần | ghi chú câu trả lời | mỗi người trả lời được câu của mình không nhìn giấy |

Ma trận thử chạy khoảng 2 giờ máy (ước lượng; `docs/test-matrix.md`): phép đúng/sai 1 lần (F2, F4 3 lần; F7 2 lần), phép đo thời gian 3 lần, M11 và M12 2 lần. Tính thêm thời gian viết script.

## 6. Hợp đồng giữa các phần

Đổi một dòng ở đây thì phải báo cả nhóm trước khi đổi code.

| Thứ | Nội dung chính | Chi tiết |
|---|---|---|
| Đường dẫn HDFS | `/data/bronze/` (tin thô: `/data/bronze/stream_events/`), `/data/silver/events/competition_id=NN/`, `/data/gold/<bảng>/run_id=<mã>/`, `/data/gold/_pointer/current.json`, `/data/quarantine/`, `/data/checkpoint/` | `docs/architecture.md` mục 5 |
| Profile và RAM | `publish`: worker 2048m, `NM_MEM_MB` 1536; `stream` thêm `archive-events` cần `NM_MEM_MB` 2560 | `docs/architecture.md` mục 7 |
| Cột chính | `match_id`, `event_id` (không trùng), `event_index` (thứ tự trong trận), `period`, `timestamp`, `team`, `x`, `y`, `end_x`, `end_y` | `docs/bq.md` mục "Quy ước chung"; tên cột thật do A công bố cùng Silver |
| Topic | `match.events` (6 partition), `match.tracking` (6), `match.dlq` (1); key là `match_id` | `docs/infra-spec.md` mục 6, `topics.sh` |
| Tin trong Kafka | `replay_id`, `match_id`, `event_time`, `e` (sự kiện gốc) hoặc khung tracking | `docs/infra-spec.md` mục 9.4 |
| Bảng Cassandra | `current_run`, `pre_match_answer`, `evidence_match`, `bq_evidence`, `player_grid`, `bq3_minute`, `live_evidence`, `match_totals`, `player_load`, `stream_progress`, `bq2_zone`, `bq3_minute_batch` (12 bảng) | `docs/infra-spec.md` mục 6; DDL hai bảng cuối ở `docs/architecture.md` mục 4.6 |
| Bằng chứng | một dòng một sự kiện góp vào BQ: `bq, team, match_id, match_date, …, part, shot_xg`; BQ5 thêm `late` (màn hình lọc true) | `docs/bq.md` mục "Dẫn ngược về trận" |
| Luật chất lượng | D1 tới D13; luật chặn trượt thì không đổi con trỏ | `docs/architecture.md` mục 6 |

## 7. Tiêu chí nghiệm thu

Lệnh chạy từ `project/infra/`. `X` = `./c.sh exec -T`. Bảng đầy đủ: `docs/infra-spec.md` mục 8.

| Phần | Lệnh hoặc phép | Phải ra | Ai |
|---|---|---|---|
| Tải | `python3 -I infra/download.py` (từ `project/`) | events 3.961; lineups 3.961; matches 80; three-sixty 426 (1 hỏng); tracking 20 | cả nhóm |
| Image | lệnh nghiệm thu ở mục 5 | Hadoop 3.4.1, Java 17, Python 3.10.12, `ok` | A |
| Lô theo mốc | job lô với `--as-of <ngày>` | chỉ có trận trước ngày ấy trong `bq3_minute_batch` (chưa chạy) | A |
| HDFS | `X client hdfs dfsadmin -report` | `Live datanodes (3)` | A |
| HDFS sức khoẻ | `X client hdfs fsck /data` | `HEALTHY`, 0 block thiếu bản sao | A |
| YARN | `X client yarn node -list` | 3 dòng `RUNNING` | A |
| Bronze | `_manifest.jsonl` của three-sixty | 425 tốt, 1 cách ly | A |
| Silver | đếm dòng | 13.911.986, `event_id` không trùng; 576 dòng sửa timestamp; 0 trận lệch tỷ số | A |
| MapReduce | lệnh mục 9.3 | 10.555 khoá, tổng 2.973.962 | A |
| Kafka | `kafka-topics.sh --describe` | 6, 6, 1 partition; `Isr` đủ ba | B |
| Cassandra | `X cassandra1 nodetool status` | 3 dòng `UN`, ba rack | B |
| Luồng BQ3 | phát `3754290`, so `results/eda/bq3_focus_timeline.csv` (180 dòng, 164 chấm được) | khớp 164/164; DLQ = số tin hỏng đã gửi | B |
| Lưu trữ | đếm `event_id` trong `/data/bronze/stream_events` | bằng số đã gửi (chưa chạy) | B |
| Luồng = lô (D13) | so hai bảng sau trận | `match_totals` 0 lệch; `bq3_minute` = `bq3_minute_batch`, 82/82 dòng nhìn từ đội nhà (chưa chạy) | B |
| Trino | `X trino trino --execute 'select count(*) from lake.silver.events'` | `13911986` | B |
| Dashboard | `curl -s localhost:8501/_stcore/health` | `ok` | B |
| BQ1 | lượt vào vòng cấm, năm làn | 10.068; 5.307; 5.184; 5.163; 10.173 | trưởng nhóm |
| BQ2 | đường chuyền x < 30 và x < 20, bốn giải | 45.335 bị ép, 113.490 không; 22.748 bị ép, 58.970 không | trưởng nhóm |
| BQ4 | phạt góc: ngắn, gần, giữa, xa, ngoài | 2.229; 5.190; 5.405; 2.202; 449 | A |
| BQ5 | số chuỗi bốn giải; từng cầu thủ so `bq5_pre_match.csv` | 21.587; khớp từng dòng | trưởng nhóm |
| Bằng chứng | số dòng `bq_evidence` BQ1 → BQ5 | 35.895; 45.335; 316.412; 15.475; 252.860 (BQ5 có `late` = true: 183.241) | mỗi chủ BQ |

## 8. Cách làm việc

- **Repo:** nhóm mở một repo riêng cho code mình viết. Repo gốc chỉ để đọc và đối chiếu.
- **Nhánh:** mỗi việc một nhánh `a/...`, `b/...`, `lead/...`; vào `main` qua pull request; `main` luôn chạy được.
- **Review chéo:** A ↔ B review nhau. Trưởng nhóm review định nghĩa và số của mọi BQ. Người review phải chạy thử, không chỉ đọc.
- **Nhật ký quyết định** (`DECISIONS.md` của repo nhóm): ngày, chọn gì, đã loại gì, vì sao, khi nào xem lại. Đây là nguyên liệu bảo vệ.
- **Họp tuần** 45 phút: mỗi người demo một thứ chạy được, nêu một chỗ kẹt, chốt việc tuần sau. Kẹt quá nửa ngày thì nhắn ngay, không đợi họp.
- **Dùng AI:** được hỏi để hiểu và gỡ lỗi. Không nộp dòng nào mình không giải thích được. Số AI đưa ra phải tự chạy lại. Không dán mật khẩu, khoá vào chat. Xem quy định của môn về AI (**chưa biết**).
- Không commit dữ liệu thô, `infra/.env`, wheel, jar.

## 9. Rủi ro và phương án lùi

| Rủi ro | Dấu hiệu | Lùi về |
|---|---|---|
| Máy không đủ RAM | container tự tắt | `--focus`; một profile; mượn máy |
| Image không dựng được | lỗi tải, lỗi kiến trúc arm64 | dựng trên máy x86; đối chiếu `docs/infra-spec.md` mục 4, 5 |
| Silver đủ không chạy nổi | OOM, đĩa đầy | Silver chỉ 4 giải 2015/16 cho BQ; ghi rõ trong báo cáo |
| Luồng sai số | BQ3 không khớp CSV | đọc bẫy ở `docs/infra-spec.md` mục 10; bỏ tin làm bẩn, sửa đúng trước |
| Trễ bàn giao Silver hoặc mức thường | quá hạn 2 ngày | dùng CSV trong `results/eda/` để đi tiếp, thay sau |
| Một người nghỉ | không demo hai tuần liền | người kia nhận nhờ đã dựng lại được; trưởng nhóm cắt phần mở rộng |
| Thiếu thời gian đo | tuần 4 chưa có số | chạy ưu tiên: F2, F4, F6, F7, F10; S1, S3; M2, M3, M4, M6, M9, M10, M11 |

## 10. Thiếu giờ thì bỏ gì

Bỏ theo thứ tự: phần mở rộng (Iceberg, Airflow…) → cụm nhiều máy → M14 (K-means có và không cache) → S2 → tải tracking → Trino ghép hai kho. Không bỏ: Bronze → Silver → Gold, luồng BQ3, một phép mất máy, 5 biểu đồ.

## 11. Checklist trước khi nộp

- [ ] Dựng lại từ máy sạch theo README của repo nhóm, người không viết phần đó làm.
- [ ] Mọi dòng ở mục 7 đạt, có log hoặc ảnh.
- [ ] Ma trận thử đủ số lần chạy theo `docs/test-matrix.md` mục 1, kèm giả thuyết và kết luận, kể cả giả thuyết sai.
- [ ] S1, S2, S3 (chứng minh phân mảnh bằng bản RF 1, mỗi block một bản): block mỗi node, task theo máy, khoá mỗi node.
- [ ] Mỗi BQ: định nghĩa, độ tin cậy, giới hạn, biểu đồ, bấm ra được trận và pha.
- [ ] Ghi nguồn StatsBomb và SkillCorner trong báo cáo, slide, dashboard.
- [ ] Nói rõ: cụm mô phỏng, trận phát lại, một máy vẫn đủ ở cỡ này.
- [ ] Không có dữ liệu thô, mật khẩu, tên người thật trong repo công khai.
- [ ] Video dự phòng quay demo.
- [ ] Mỗi người thuyết trình được phần mình và trả lời câu ở mục 12.

## 12. Chuẩn bị bảo vệ

| # | Câu hỏi khó | Ai trả lời | Gợi ý |
|---|---|---|---|
| 1 | Dữ liệu 1 GB thì cần gì cụm? | A | Không để nhanh hơn (DuckDB 0,1 giây, Spark 3,7 giây) mà để chứng minh chịu lỗi và chia việc. 1,03 GB là cỡ Bronze đã nén. |
| 2 | Một máy thì phân tán ở đâu? | A | Mô phỏng: tiến trình, đĩa ảo, mạng tách riêng. Bằng chứng: mất một máy giữa job vẫn đủ dòng; số task theo máy. |
| 3 | 0,7 sự kiện mỗi giây, sao dùng Kafka? | B | Đọc lại được sau sự cố; hai app đọc độc lập một dòng. |
| 4 | Lambda: bảng lô có thay bảng luồng không? | B (A hỗ trợ) | Có: `bq3_minute_batch`, tính lại từ tin thô. Hai view không chồng: trận đã đá lấy lô, trận đang đá lấy luồng. Sửa công thức sai thì chạy lại lô. |
| 5 | RF 3 trên 3 node thì chia dữ liệu ở đâu? | A | Không chia, chỉ nhân bản. Tính toán thì chia: task trên ba worker. Lưu trữ: S1–S3 với RF 1. |
| 6 | Sao không dùng PostgreSQL? | B | Ở cỡ này đủ. Cassandra để vẫn phục vụ khi mất node, với R + W > N (số bản đọc cộng số bản ghi lớn hơn số bản). |
| 7 | Bao nhiêu cảnh báo là may rủi? | Trưởng nhóm | Vì thế chia ba mức. BQ1: "Dồn người" 9,0% đội-trận (may rủi 2,0%); "Nghiêng nhẹ" 20,2% (may rủi 11,7%, hơn nửa). BQ3: đỏ báo giả 24,5%. |
| 8 | BQ5 hơn gì đếm cú sút và kiến tạo sút? | Trưởng nhóm | Chưa chính xác hơn: ba tên có người đứng đầu đội 55,7% so với 55,1% (ngẫu nhiên 30,9%). Hơn ở chỗ mở ra từng pha và khu nhận bóng. |
| 9 | Ép thì lợi, hay đội mạnh mới ép? | Trưởng nhóm | Là liên hệ, không phải nhân quả. So trong cùng trận, cùng đội ép, cùng vùng: lợi +0,75, rủi ro −0,03. |
| 10 | Ba bàn thua không có cảnh báo, công cụ để làm gì? | B | BQ3 báo thế trận kéo dài, không báo bàn thua. Sau một phút đỏ, khả năng thủng lưới 18,7% so với 13,0%. |

Hai con số BQ5 dễ nhầm: **66,7%** là người **đầu** danh sách thuộc ba người đứng đầu đội; **55,7%** là **ba tên đưa ra** có người đứng đầu đội.
