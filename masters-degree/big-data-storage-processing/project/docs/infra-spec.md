# Dựng cụm

Đọc `architecture.md` trước để biết vì sao. File này nói làm gì, và vì sao cấu hình như vậy.
File cấu hình thật nằm ở `infra/`, mã job ở `jobs/`, `stream/`. Ở đây không chép lại; lệch nhau thì file thật đúng.

Đường dẫn tính từ `project/`.

## 1. Cần có

- Linux, Docker 24 trở lên, Compose v2.20 trở lên, 4 core, 15 GB RAM, 60 GB đĩa trống (dữ liệu gốc 17, image và cache khoảng 20, lúc chạy khoảng 17).
- Python 3.10 trở lên và `make` trên máy chủ. `download.py` chỉ dùng thư viện chuẩn.
- Không cần Java, Spark hay Hadoop trên máy chủ.

## 2. Cây thư mục

```text
infra/
  Makefile                 lệnh ngắn: make -C infra help
  compose.yml  batch.env  stream.env  publish.env  serve.env  .env.example
  node.Dockerfile  dash.Dockerfile  entrypoint.sh  fetch.sh
  requirements-node.txt  requirements-dash.txt  jars.txt
  conf/  trino/  cassandra/  topics.sh
  up.sh  c.sh  check.sh    bật profile; gọi compose đúng profile; nghiệm thu
  run_batch.sh  collect.py chạy lớp nạp theo bước; gom số đo ra CSV
  trino_sync.sh            tạo bảng ngoài, đăng ký partition
  download.py  data-manifest.json
  wheels/  wheels-dash/  jars/      <- fetch.sh tạo, không commit
jobs/          job lô, mount vào /app/jobs
stream/        job luồng và bộ phát lại, mount vào /app/stream
bench/         công cụ đo, mount vào /app/bench
dashboard/     app.py: ba màn hình
results/pipeline/*.csv, results/logs/
```

- `.gitignore`: `infra/.env`, `infra/.profile`, `infra/wheels*/`, `infra/jars/`.
- Dữ liệu gốc nằm **ngoài** repo. Đường dẫn khai trong `infra/.env`.

## 3. Tải dữ liệu: `infra/download.py`

| Nguồn | Ghim ở commit | Địa chỉ |
|---|---|---|
| StatsBomb Open Data | `4b73468fc5b0f1950f9f66fada70ad3a4f9327cb` | `raw.githubusercontent.com/statsbomb/open-data/<sha>/data/…` |
| SkillCorner, file JSON | `4340d274572876239c154c90bc507a9b3250a656` | `raw.githubusercontent.com/SkillCorner/opendata/<sha>/data/…` |
| SkillCorner, tracking (Git LFS) | cùng commit | `media.githubusercontent.com/media/SkillCorner/opendata/<sha>/data/…` |

- Đọc `competitions.json` → `matches/` → danh sách trận. three-sixty chỉ tải trận có `match_status_360` = `available`.
- 24 luồng (tracking 4), thử lại 5 lần, ghi `.part` rồi `os.replace`. Chạy lại thì bỏ qua file đã có.
- File không parse được: tải lại, hai lần giống hệt nhau thì lỗi ở nguồn. **Vẫn giữ nguyên byte và tính là tải xong**, ghi vào `bad_json` của manifest. Đó là ca thật cho khu cách ly: `three-sixty/3845506.json`.
- Tracking: file con trỏ ở `raw…` có `oid sha256:`. File tải từ `media…` phải khớp số ấy.
- `data-manifest.json`: mỗi nhóm có số file, số byte, SHA-256 gộp (băm các dòng `<sha256>  <đường dẫn>` đã xếp). Kết quả: events 3.961; lineups 3.961; matches 80 và `competitions.json`; three-sixty 426 (một file hỏng); tracking 20.
- `--sample 50`: 50 trận (có trận tâm điểm, file 360 hỏng, một trận 360 mồ côi) và 2 trận tracking, 434 MB, 12 giây. `--focus`: Premier League 2015/16, 380 trận. Hai chế độ này phải dùng thư mục riêng; chúng ghi `_scope.json` để Bronze và luật chất lượng biết đây là bản nhỏ.
- `--verify`: chỉ tính lại manifest, 52 giây.

## 4. Tải thư viện: `infra/fetch.sh`

Container không ra mạng. Wheel và jar tải ở máy chủ rồi COPY vào image. Phiên bản ghim ở hai file `requirements-*.txt` và `jars.txt`.

- Phải có `--no-deps` và ghim đủ gói phụ thuộc. pip tính điều kiện `python_version` theo Python của máy chủ, nên thiếu `typing_extensions` khi máy chủ dùng Python mới hơn 3.10.
- Máy arm64 (Mac M1 trở lên): đổi `x86_64` thành `aarch64`. **Chưa kiểm.**

## 5. Image

| Image | Nguồn | Digest đã kiểm |
|---|---|---|
| `matchlab/node:1.0` | tự dựng, 3,9 GB | – |
| `matchlab/dash:1.0` | tự dựng, 1,3 GB | – |
| `apache/hadoop:3.4.1` | chỉ để chép `/opt/hadoop` lúc dựng | `sha256:69ffa973…` |
| `apache/spark:4.0.1-scala2.13-java17-python3-ubuntu` | nền của node; cùng digest với tag `4.0.1` | `sha256:acfe7e06…` |
| `apache/kafka:4.1.0` | | `sha256:bff074a5…` |
| `cassandra:5.0.9` | | `sha256:f65a731d…` |
| `trinodb/trino:477` | | `sha256:ada485e4…` |
| `python:3.12-slim` | nền của dashboard | `sha256:df5f432e…` |

`make -C infra build` tải thư viện rồi dựng hai image. `conf/` nằm trong image: sửa file ở đó thì phải dựng lại (vài giây nhờ cache) và bật lại profile.

Nghiệm thu image:

```bash
docker run --rm --entrypoint bash matchlab/node:1.0 -c 'hadoop version | head -1; java -version 2>&1 | head -1; python3 --version; hadoop checknative 2>/dev/null | grep -E "^(zlib|bzip2|zstd)"; python3 -c "import cassandra, confluent_kafka, pandas, pyarrow; print(\"ok\")"'
```

Mong đợi: `Hadoop 3.4.1`, Java `17`, `Python 3.10.12`, ba dòng `true`, `ok`. Dòng lỗi về `libcrypto.so` là vô hại.

## 6. Cấu hình

### Profile

`.env` chép từ `.env.example`, chứa `STATSBOMB_DIR` và `SKILLCORNER_DIR`.

| Biến | `batch.env` | `stream.env` | `publish.env` | `serve.env` |
|---|---|---|---|---|
| `WORKER_ROLES` | `datanode nodemanager` | `datanode nodemanager` | `datanode nodemanager` | `datanode` |
| `WORKER_MEM` | `3200m` | `2560m` | `2048m` | `640m` |
| `NM_MEM_MB` | `2816` | `2560` | `1536` | `1024` |
| `NM_VCORES` | `2` | `3` | `2` | `1` |
| `CLIENT_MEM` | `1536m` | `768m` | `1536m` | `768m` |
| `EXECUTORS`, `EXEC_MEM`, `DRIVER_MEM` | `3`, `1200m`, `900m` | `2`, `900m`, `512m` | `2`, `1024m`, `768m` | – |
| Container | 6 | 13 | 10 | 10 |

- `publish` = HDFS, YARN, Cassandra, Trino: tính Gold, kiểm chất lượng, nạp Cassandra, đăng ký Trino, đổi con trỏ trong một lượt.
- `stream`: `NM_MEM_MB` bằng `WORKER_MEM` để mất một worker thì hai app luồng vẫn xếp vừa. NodeManager và DataNode dùng thêm khoảng 0,5 GB ngoài số ấy: đừng để container YARN dùng hết 2.560 MB.

### Vì sao cấu hình như vậy

| File | Dòng | Vì sao |
|---|---|---|
| `hdfs-site.xml` | `replace-datanode-on-failure.policy=NEVER` | chỉ có 3 DataNode nên không có máy thay. Cụm từ 4 máy thì bỏ dòng này |
| `hdfs-site.xml` | `heartbeat.recheck-interval` 15 giây | coi một DataNode là chết sau 60 giây, thay vì 10 phút 30 giây |
| `yarn-site.xml` | ngưỡng đĩa 99%, `min-free-space-per-disk-mb` 4096 | xem mục 10: ngưỡng phần trăm sai trên ổ lớn có phần để dành |
| `yarn-site.xml` | `am.max-attempts` 4 | chặn trên của `spark.yarn.maxAppAttempts` |
| `capacity-scheduler.xml` | `maximum-am-resource-percent` 0,5 thay vì 0,1 | cụm nhỏ: 10% không đủ một Application Master |
| `hadoop-env.sh` | `--add-opens` | Hadoop 3.4.1 trên Java 17 |
| `compose.yml` | cổng chỉ mở ở `127.0.0.1` | không dịch vụ nào có mật khẩu |

### `cassandra/schema.cql`

13 bảng, keyspace `football`, RF 3. `up.sh` tự nạp ở `stream`, `publish`, `serve`; chạy lại được.

- Lô, khoá bắt đầu bằng `run_id`: `pre_match_answer`, `evidence_match`, `bq_evidence`, `player_grid`, `player_grid_ref`, `bq2_zone`, `bq3_minute_batch`. Thêm `current_run`.
- Luồng, có TTL 7 ngày: `bq3_minute`, `live_evidence`, `match_totals`, `player_load`, `stream_progress`.
- `part` của BQ3 là phút. Của BQ5 là `<player_id>:tham gia` hoặc `<player_id>:<ô>`, để đọc theo cầu thủ mà không phải quét cả đội. Khoá logic trong `bq.md` (`bq, event_id, part`) vẫn duy nhất trong bảng này.
- `bq_evidence.late` chỉ có nghĩa với BQ5 (183.241 dòng true). Màn hình luôn lọc true.
- `bq3_minute_batch`: cùng khoá với `bq3_minute` nhưng theo `run_id`, không TTL. Trận vừa phát xong có ở cả hai bảng; dashboard ưu tiên bảng lô.
- Mọi lần ghi và đọc dùng `LOCAL_QUORUM`.
- `cassandra/demo_rf1.cql`: keyspace RF 1 cho phép đo S3. Không tự nạp; đo xong thì `DROP KEYSPACE demo_rf1`.

### HDFS: chỗ của từng thứ

- `/data/bronze/stream_events/`: master dataset của luồng, app `archive-events` ghi. Chưa phát trận nào thì chưa có thư mục; job lô tự bỏ qua.
- `/data/tmp/silver_rf1`: bản sao RF 1 của `silver/events` cho phép đo S1, chỉ tạo khi đo: `hdfs dfs -D dfs.replication=1 -cp /data/silver/events /data/tmp/silver_rf1`. Tốn 0,6 GB. Đo xong thì xoá riêng nó, trong `client`: `hdfs dfs -rm -r -skipTrash /data/tmp/silver_rf1`. `make -C infra clean-tmp` xoá cả log Spark, nên chỉ chạy khi đã trích số ra CSV.
- `/data/spark-logs/`: event log của Spark. `/data/tmp/`: đồ tạm, lúc nào cũng xoá được.

## 7. Bật, tắt, đổi profile

```bash
make -C infra up P=batch        # batch | stream | publish | serve
make -C infra check
make -C infra down              # tắt, giữ dữ liệu
infra/c.sh logs trino           # c.sh = docker compose với đúng profile đang bật
```

- Thứ tự khởi động do `depends_on` và healthcheck lo: NameNode → 3 worker; Cassandra 1 → 2 → 3. Kafka ba broker cùng lúc.
- `up.sh` tự chờ safe mode, tạo topic (`stream`), nạp lược đồ Cassandra.
- Đổi profile sẽ tạo lại container worker với mức RAM mới. Volume giữ nguyên, dữ liệu không mất.
- `make nuke` xoá sạch, kể cả dữ liệu HDFS.

| Profile | Giây để bật |
|---|---|
| `batch` | 19 |
| `publish` | 241 (lần đầu tạo Cassandra) |
| `stream` | 155 |
| `serve` | 156 |

Phần lớn thời gian bật là chờ ba node Cassandra vào vòng lần lượt. RAM từng profile: `architecture.md` mục 7.

## 8. Nghiệm thu từng dịch vụ

`infra/check.sh`: in ĐẠT hoặc TRƯỢT từng dòng, có dòng trượt thì thoát mã 1. Kết quả thật ở `results/pipeline/check_<profile>.csv`. Các file ấy đo khi Cassandra mới có 12 bảng.

| Dịch vụ | Kiểm gì | Mong đợi |
|---|---|---|
| Container | số đang chạy, số không khoẻ | 6, 13, 10, 10 theo profile; 0 |
| HDFS | DataNode sống; safe mode; ghi rồi đọc; `fsck /data` | 3; OFF; `hi` với 3 bản sao; `HEALTHY`, 0 block thiếu bản sao |
| YARN | `yarn node -list` | 3 `RUNNING`, tên `worker1` tới `worker3` |
| Spark trên YARN | job Python trả tên máy và phiên bản | có worker, Python 3.10.12 |
| Kafka | partition; ISR; ghi ở broker 2, đọc ở broker 3 | 6, 6, 1; đủ ba; `hi` |
| Cassandra | `nodetool status`; số bảng; ghi, đọc `LOCAL_QUORUM` | 3 `UN`, ba rack; 13; `hi` |
| Trino | catalog; đếm `lake.silver.events`; đọc Cassandra | `cassandra`, `lake`; 13.911.986 |
| Dashboard | `/_stcore/health` | `ok` |

Trước lần kiểm Trino đầu tiên phải tạo bảng ngoài: `infra/trino_sync.sh silver`.

## 9. Chạy job

### 9.1. Tham số Spark

- Lô: `jobs/submit.sh <job.py>`, client mode, `shuffle.partitions` 12, `memoryOverhead` 512 MB. Số executor, RAM executor, RAM driver lấy từ file `.env` của profile: `batch` 3 × 1.200 MB, 900 MB; `publish` 2 × 1.024 MB, 768 MB; `stream` 2 × 900 MB, 512 MB.
- `serve` không có YARN. Việc lặt vặt thì `spark-submit --master 'local[1]' --driver-memory 512m`; dưới 450 MB Spark không chịu chạy.
- Luồng: `stream/submit_stream.sh`, cluster mode, mỗi app một executor hai core 900 + 600 MB (`archive-events`: một core 512 + 256 MB), `shuffle.partitions` 3, `maxAppAttempts` 4.
- `spark.yarn.jars=local:…` nghĩa là jar có sẵn trong image của mọi worker. Khỏi chép 405 MB lên HDFS (1,2 GB ba bản).
- `shuffle.partitions` mặc định 200 làm micro-batch chậm rõ trên máy 4 core.
- Container `client` có `/app`, worker thì không. Job cluster mode phải gửi file phụ bằng `--py-files`; dữ liệu tĩnh để trên HDFS.
- Event log bật, ghi ở `/data/spark-logs`; `compress` và `rolling` tắt để mỗi app là một file JSON từng dòng. Đọc bằng `bench/parse_eventlog.py --all` (chạy trong `client`): số task theo máy và Locality, byte shuffle lấy tại chỗ và lấy từ máy khác.

### 9.2. Thứ tự pipeline lô

`make -C infra batch` chạy bước 1 tới 7, dừng ở bước lỗi. Chạy một vài bước: `infra/run_batch.sh events dq`.

| Bước | Lệnh | Việc | Giây (lần 1; lần 2) | Vào → ra |
|---|---|---|---|---|
| 1 | `bronze` | gộp file nhỏ, cách ly file hỏng, 4 tiến trình | 340 cả bước: events 189, three-sixty 50, tracking 29 | 8.468 file, 17,1 GB → 68 file, 1,64 GB |
| 2 | `ref` | `matches`, `players`, `starters` | 34; 28 | 3.961; 152.133; 87.142 dòng |
| 3 | `events` | trải phẳng, khử trùng, sửa Q01, kẹp toạ độ, ghép giải | 256; 215 | 13.911.986 → 13.911.986; 576 dòng sửa giờ; 626 MB |
| 4 | `three_sixty` | mở mảng, ghép sự kiện, cách ly trận mồ côi | 78; 64 | 21.561.945 → 21.193.648 + 368.297 cách ly; 147 MB |
| 5 | `tracking` | mở mảng; bảng khung | 39; 31 | 1.244.814 khung → 19.334.986 dòng; 183 MB |
| 6 | `dq` | D1–D9, D12; tính lại Q01–Q30 | 48 (chưa gồm Q01–Q30) | 12 dòng luật, đều đạt |
| 7 | `mr` | MapReduce rồi so với Spark | 102 + 12 | 10.555 khoá, 0 lệch |

Số giây của job Spark chưa gồm khoảng 15–20 giây khởi động. Cả chuỗi, tính cả khởi động: khoảng 18 phút.

`make -C infra gold` chạy trong profile `publish`; `AS_OF=<ngày>` là mốc của `bq3_minute_batch`. Trọn chuỗi 534–579 giây.

| Bước | Việc | Giây ghi và tính |
|---|---|---|
| `bq1`, `bq4` | câu trả lời trước trận cho 1.317 trận × hai đội × năm ô; bằng chứng | 20; 20 |
| `bq2` | ghép Pass với Pressure bằng ô 5 giây, Shot bằng broadcast; `bq2_match`, `bq2_zone` | 34 |
| `bq3` | mức thường `bq3_normal`, `bq3_minute_batch` | 29 |
| `bq5` | phong độ, khu nhận bóng, ba tên, `player_grid`, `player_grid_ref` | 99 |
| `evidence` | `evidence_match`: số pha mỗi trận mỗi ô | 10 |
| `dq_gold` | D10, D11; chép kết quả kiểm Silver nếu Silver chưa đổi từ lần kiểm | 12 |
| `publish` | cửa kiểm → nạp Cassandra, đếm lại (187) → partition Trino, đếm lại (7) → đổi con trỏ | 203 |
| `check_gold` (chạy riêng) | so với mọi số ở `bq.md` và `results/eda` | 46 |
| `d13` (chạy riêng, cần `REPLAY`, `MATCH`, `RUN_ID`) | luồng = lô | 9 |
| `bq2_log` (chạy riêng) | event log của BQ2 → `bq2_stages.csv` | – |

**Bước 1, Bronze.** Danh sách file phải có suy ra từ `matches/`, không từ những gì có trên đĩa: thiếu một file là dừng. Mỗi file: đọc byte, tính sha256, `json.loads`. Lỗi thì chép **nguyên byte** vào `/data/quarantine/<loại>/<file>`, ghi `error` vào `_manifest.jsonl`, đi tiếp. Mỗi tiến trình nén và đẩy thẳng qua ống vào `hdfs dfs -put`, không tốn đĩa tạm. Chạy lại mà nội dung không đổi thì bỏ qua.

**Bước 3, `silver/events`.** Lược đồ khai sẵn. Mỗi dòng bị loại có một lý do: `corrupt_json`, `missing_key`, `unknown_match`, `unknown_type`, `outside_pitch`, `duplicate`; nằm ở `/data/quarantine/silver_events/reason=…/`. Số vào phải bằng số ra cộng số loại, không thì job lỗi.

- Chia theo `competition_id`, xếp theo `season_id, match_id, event_index`. Giải lớn chia khoảng 250 trận một file: 30 file.
- Một lần shuffle theo `(competition_id, bucket)` dùng chung cho khử trùng, sửa Q01 và ghi, vì mọi khoá phía sau đều chứa hai cột ấy.
- `ts_ms` đã sửa, `ts_ms_raw` giữ số gốc, `ts_fixed` là cờ. `loc_clamped`, `end_clamped`: toạ độ đã kẹp về sân.
- `outcome`, `subtype`, `end_x`, `end_y`, `body_part`, `technique` gộp từ mọi loại sự kiện về một cột. `subtype` là `pass.type`, `shot.type`…
- Không giữ `related_events`, `shot.freeze_frame`, `tactics.lineup`: không BQ nào dùng. Cần thì đọc Bronze.

**Các bảng Silver khác.**

| Bảng | Một dòng là | Số dòng |
|---|---|---|
| `matches` | một trận; `big4` là bốn giải 2015/16 | 3.961 |
| `players` | một cầu thủ có tên trong đội hình, kèm mảng `positions` | 152.133 |
| `starters` | một cầu thủ đá chính, từ sự kiện Starting XI. `lineups` thiếu dấu đá chính ở 66 dòng | 87.142 |
| `freeze_frame` | một cầu thủ trong một khung 360. 7 trận mồ côi (368.297 dòng) ở `quarantine/freeze_frame` | 21.193.648 |
| `tracking` | một cầu thủ trong một khung, chia theo `match_id` | 19.334.986 |
| `tracking_frame` | một khung, giữ cả khung rỗng, kèm bóng và đội cầm bóng | 1.244.814 |
| `tracking_player` | một cầu thủ của một trận tracking | 719 |

**Thay bảng.** Ghi ra `silver/_tmp/`, xong mới đổi tên. Job chết giữa chừng thì bản cũ còn nguyên. Trong lúc chạy cần chỗ cho hai bản.

**Kiểm chất lượng.** `dq.py --stage silver|gold|stream`, ghi `gold/dq_result/run_id=…/stage=…`, luật chặn trượt thì thoát mã 2. Hai quy ước cho người viết Gold:

- Mọi bảng số trước trận có cột `match_date` (ngày trận sắp đấu) và `max_input_date` (ngày trận mới nhất đã dùng). D10 so hai cột này.
- Bảng `bq_evidence` có cột `bq`, `part`, `late`; `part` của BQ1 là làn. D11 đếm từ đây.

**BQ2.** Join theo khoảng thời gian trần bắt Spark xét mọi cặp trong từng hiệp: 400 triệu cặp thay vì 2,2 triệu. Ở cỡ này chỉ chậm hơn 1,2 lần (`results.md`, M6); hiệp càng nhiều sự kiện thì càng cách xa. Đổi thành join bằng: khoá `(match_id, period, floor(t/5000))`, cho mỗi Pressure thêm bản ở ô kế tiếp, rồi mới lọc đúng khoảng 5 giây và bỏ trùng theo `event_id`.

**Công bố.** `jobs/publish.py`:

```python
from publish import new_run_id, write_gold, publish
write_gold(spark, df, "ten_bang", rid)
publish(spark, rid, ["ten_bang", …], before_flip=ham)   # ham(run_id, số dòng từng bảng): nạp, đăng ký, đếm; publish.py --serve đã có sẵn
```

- Từ chối khi thiếu kết quả kiểm của `silver` hoặc `gold`, khi luật chặn TRƯỢT hoặc BỎ QUA, khi bảng thiếu hay rỗng.
- `before_flip` lỗi thì con trỏ không đổi. Giữ 3 bản; `--rollback <run_id>` quay về bản cũ.
- Con trỏ đổi bằng `FileContext.rename(…, OVERWRITE)`, một thao tác nguyên tử của NameNode.

**Trino.** `infra/trino_sync.sh silver|gold` sinh DDL từ lược đồ Parquet thật, tạo bảng ngoài, gọi `sync_partition_metadata`; với Gold thì thêm bảng con trỏ và view ghép với con trỏ. DDL đã sinh nằm ở `infra/trino/silver.sql`. Cột kiểu lồng nhau bị bỏ.

**Phép thử.** `make -C infra test`: Silver với 7 dòng cố ý bẩn, và cửa công bố. Chạy trên `/data/tmp/test`, xong thì xoá.

### 9.3. MapReduce đối chiếu

`jobs/mapreduce.sh`: đếm đường chuyền thành công theo đội và ô sân 6×5, đọc Bronze bằng Hadoop Streaming. Rồi `mr_compare.py` so từng khoá với Spark đọc Silver.

- Phải ra 10.555 khoá, tổng 2.973.962 (Q13). Đo thật: 32 map đều data-local, 0 khoá lệch.
- `-files` phải đứng trước `-mapper`. Thư mục đích phải chưa có.
- File bắt đầu bằng `_` (như `_manifest.jsonl`) được Hadoop và Spark tự bỏ qua.

### 9.4. Bộ phát lại: `stream/replay.py`

Lệnh chạy cả lớp luồng (9.4 tới 9.6) theo thứ tự: `stream/README.md`.

`replay.py --session N --kind events|tracking --speed S [--raw-ts] <match_id…>`, chạy trong `client`.

- Mỗi tin là JSON: `replay_id`, `match_id`, `event_time`, rồi `e` (sự kiện gốc, nguyên vẹn) hoặc `frame`, `period`, `ball`, `players`.
- `replay_id` = `r<N>`. Giờ bóng lăn giả lập = `2030-01-01 15:00 UTC` + N ngày. N phải lớn hơn mọi phiên trước.
- Mốc hiệp, giây: 1 → 0; 2 → 3.900; 3 → 7.200; 4 → 8.400; 5 → 9.600.
- Sửa Q01: đi theo `index`, giữ `timestamp` lớn nhất của từng hiệp; Ball Receipt* lùi quá 10 giây thì lấy số lớn nhất ấy. `--raw-ts` tắt phép sửa: tin vẫn được gửi đúng lúc nó xảy ra nhưng mang `event_time` sai, nên bị watermark bỏ. `--until <giây>` dừng sớm.
- Cố ý làm bẩn, `random.Random(7)`: 1% gửi trễ 40 giây, 1% gửi trùng sau 5 giây, 0,1% thêm một bản cắt cụt.
- Producer (`confluent-kafka`): `enable.idempotence=true`, `acks=all`, `compression.type=zstd`, `linger.ms=20`, `delivery.timeout.ms=120000`, key = `str(match_id)`.
- Cuối phiên in: số tin gửi, số được xác nhận, số lỗi. Số lỗi phải là 0.
- Tracking: bỏ khung `period` null và khung rỗng. Dùng số `frame`/10 làm giây.
- Trận tâm điểm: `3754290`. Muốn nhiều trận: các trận cùng ngày trong bốn giải.

### 9.5. Job luồng events: `stream/speed_events.py`

Hai truy vấn chính, thêm hai truy vấn phụ, chung một app. Mỗi truy vấn một checkpoint, trigger 10 giây.

1. `bq3_minute`, update. 2. `live_evidence`, append. 3. `match_totals`, update. 4. `match.dlq`, append, sink Kafka.
- `match_totals.goal_minutes`: phút từng bàn, để màn hình đánh dấu bàn khi trận đang phát mà không phải nhìn trước vào lịch sử.

Đo thật: trận tâm điểm có 180 dòng (90 phút × hai đội), **164 dòng chấm được**, khớp cả 164. 16 dòng còn lại là phút 1–4 mỗi hiệp, chưa đủ cửa sổ 5 phút. Tổng đối chiếu (D13) 0 lệch; DLQ 6 trên 6 tin hỏng.

Lõi:

```python
g = (parsed.withWatermark('event_time', '2 minutes')
     .dropDuplicatesWithinWatermark(['replay_id', 'event_id'])
     .join(F.broadcast(baseline), 'match_id'))           # match_id, home_id, away_id, e_home

tilt = F.expr('case when ty=30 and x>=80 then case when tid=away_id then 1 else -1 end else 0 end')
w = (g.where('period in (1,2)').withColumn('f3', tilt)
     .withColumn('w', F.window('event_time', '15 minutes', '1 minute'))
     .withColumn('in5', F.expr('case when event_time >= w.end - interval 5 minutes then f3 else 0 end'))
     .groupBy('replay_id', 'match_id', 'period', 'home_id', 'away_id', 'e_home', 'w')
     .agg(F.sum('f3').cast('int').alias('d15'), F.sum('in5').cast('int').alias('d5')))
# minute = (w.end − đầu hiệp)/60 − 1; giữ 4..44; r5 = d5 − 5e; r15 = d15 − 15e, chỉ khi minute ≥ 14
# vàng: |r5| ≥ 10; đỏ: vàng và r15 cùng dấu, |r15| ≥ 20; signal_side: r5 > 0 là báo cho đội nhà
```

- `period` phải nằm trong khoá: cửa sổ đầu hiệp 2 không được dính cuối hiệp 1.
- **Không lọc trước khi gom.** Phút không có đường chuyền nào vẫn cần một dòng để kết luận.
- Phút đang đá dở cũng có dòng. Dashboard chỉ hiện phút có `window_end` ≤ `last_event_time` của trận.
- Cộng bàn cần cả Own Goal For; `period` 5 không tính.
- Đọc mức thường một lần lúc khởi động, theo con trỏ Gold; ghi `baseline_run_id` vào từng dòng.
- `startingOffsets=earliest`, không đặt `maxOffsetsPerTrigger` (lý do ở `architecture.md` 4.5).

Sink Cassandra: `foreachBatch` → `df.foreachPartition(ghi)`. Trong `ghi`: mở `Cluster` với `TokenAwarePolicy(DCAwareRoundRobinPolicy('dc1'))`, `prepare` câu `INSERT`, `execute_concurrent_with_args(..., concurrency=32, raise_on_first_error=True)`, đóng. Partition rỗng thì thoát trước khi mở kết nối.

`stream_progress` (`stream/progress.py`): driver đọc `query.recentProgress` mỗi 3 giây và ghi mọi batch chưa ghi. `lastProgress` bỏ sót batch ngắn. Lấy `numRowsDroppedByWatermark`, `numDroppedDuplicateRows` từ `stateOperators`, `numOutputRows` từ `sink`. Với truy vấn `dlq`, `output_rows` là số tin hỏng: màn sức khoẻ đọc cột này nên Kafka tắt vẫn có số.

**App lưu trữ, `stream/archive_events.py`.** App riêng, checkpoint riêng, không có Python ở executor. Mỗi 60 giây ghi một file Parquet: `key`, `value` nguyên văn, `topic`, `partition`, `offset`, `kafka_time`. Không lọc, không khử trùng: việc ấy để job lô.

### 9.6. Job luồng tracking: `stream/speed_tracking.py`

- `groupBy('replay_id','match_id').applyInPandasWithState(...)`, `outputMode('update')`, `maxOffsetsPerTrigger=40000`.
- Lấy một khung mỗi 5 khung (0,5 giây). Bỏ bước có khoảng cách trên 2 giây hoặc tốc độ trên 10 m/s (`eda.md` mục 4).
- State: vị trí cuối của từng cầu thủ, tổng của 3 phút gần nhất.
- **Phải phát kết quả trước rồi mới cắt state.** Làm ngược lại thì một batch lớn chỉ ra được 3 phút cuối, và không báo lỗi.
- `sum` theo 5 phút tính lúc đọc, từ 5 dòng phút.
- Đo được: 5.000 tới 7.400 khung mỗi giây với 3 executor một core. Bằng khoảng 500 trận ở tốc độ thật.
- 43% vị trí là ngoại suy. Ghi `frames` để biết mẫu số.

## 10. Bẫy đã gặp

| Thấy | Vì sao | Cách sửa |
|---|---|---|
| Job luồng đứng mãi ở `ACCEPTED`, `Queue's AM resource limit exceeded` | mặc định chỉ 10% RAM cụm cho Application Master | `maximum-am-resource-percent=0.5` |
| `SafeModeException` ngay sau khi bật | NameNode chờ báo cáo block thêm 30 giây | `up.sh` đã gọi `dfsadmin -safemode wait`. Đừng đưa vào healthcheck của NameNode: worker chờ NameNode, NameNode chờ worker, khoá chết |
| Phiên phát lại thứ hai ra 0 dòng | `event_time` nằm sau watermark | tăng số phiên |
| Luồng thiếu hàng nghìn sự kiện sau khi khởi động lại | `maxOffsetsPerTrigger` | bỏ giới hạn cho events |
| View Trino trả 0 dòng sau khi công bố | chưa đăng ký partition | đăng ký trước, đổi con trỏ sau |
| `Py4JException: Error while sending a command` khi dừng job | script Python thoát giữa một batch | `query.stop()` rồi `awaitTermination()`. Bật lại từ checkpoint vẫn đủ số |
| `Failed to acquire idempotence PID … Coordinator load in progress` | Kafka vừa tạo topic nội bộ | vô hại, producer tự thử lại |
| `usage: hadoop fs` thay vì lỗi mạng | container NameNode tắt thì tên miền cũng mất | xem `./c.sh ps` |
| `tail: cannot open …log` | log chưa kịp tạo | `entrypoint.sh` đã chờ |
| Cả ba worker `UNHEALTHY` cùng lúc, mọi executor bị giết (mã 143, -100) giữa job, dù `df` báo mới dùng 82% | YARN tính phần trăm trên dung lượng ổ, gồm cả phần hệ điều hành để dành: ổ 252 GB còn 12,6 GB là đã "95%" | ngưỡng đặt 99%, thêm `min-free-space-per-disk-mb=4096`. Silver chạy lại tốn thêm hơn 4 GB tạm |
| Job Spark lỗi ngay lúc khởi động ở profile `publish` | profile `publish` có NodeManager nhỏ | `submit.sh` lấy cỡ executor theo profile; đừng ghi cứng trong job |
| Job BQ5 bị tắt giữa chừng, mã 137, ở profile `publish` | container `client` 1.024 MB không đủ cho driver | `CLIENT_MEM=1536m`, `DRIVER_MEM=768m` |
| Event log một job lên tới 450 MB, driver phình theo | AQE ghi lại chuỗi kế hoạch dài mỗi lần đổi | `spark.sql.maxPlanStringLength=30000` trong `submit.sh` |
| Bấm giờ thấy Silver chậm hơn nguyên mẫu (256 so với 154 giây) | thêm hai window (khử trùng, sửa Q01), nhiều cột hơn, một lần shuffle 2 GB | chấp nhận |
| Thiếu lệnh trong container khi viết script | mọi lệnh HDFS chạy trong `client`, bằng người dùng `hadoop` | `./c.sh exec -T client …` |
| File đọc bằng `hdfs dfs -cat` có dòng WARN lẫn vào khi một DataNode chết | `log4j.properties` của image gốc ghi log ra stdout | `conf/log4j.properties` ghi ra stderr |
| Bảng `stream_progress` thiếu batch đầu tiên sau một quãng nghỉ | lúc rảnh Spark báo tiến độ rỗng mang số của batch sắp chạy | `progress.py` bỏ báo cáo không có `addBatch` |
| Hai lần chạy Gold lệch nhau ở chữ số thứ 16 | cộng số thực theo thứ tự dòng tới sau shuffle | làm tròn tổng xG 10 chữ số ngay ở phép cộng (nguồn không quá 10 chữ số lẻ) |
| Lỗi chứng chỉ khi tải, máy sau proxy | công cụ chưa tin CA của proxy | tải ở máy chủ, không tải trong container; đặt CA cho pip và curl |

Lệnh che lỗi như `2>/dev/null` từng giấu một lần nạp hỏng. Trong script, kiểm mã thoát và `hdfs dfs -test -e`.

## 11. Thứ tự làm cho người dựng

1. `infra/.env`, `make -C infra download`, `build`, nghiệm thu image.
2. `make -C infra up P=batch`, rồi `check`.
3. Chạy thử với bản nhỏ (`download.py --sample 50`, thư mục riêng) trước, rồi mới chạy đủ.
4. `make -C infra batch`: Silver đủ 13.911.986 dòng, 12 phép kiểm chất lượng đạt, 30 trên 30 mã khớp EDA. `make -C infra test`.
5. `up P=publish`, `trino_sync.sh silver`, `check`.
6. `make -C infra gold`, `test-gate`; so với EDA: `RUN_ID=<mã> infra/run_batch.sh check_gold`.
7. `up P=stream`, làm theo `stream/README.md`: 164 dòng BQ3 chấm được trên 180, D13 khớp 82 trên 82.
8. `up P=serve`, dashboard. Rồi `test-matrix.md`.

## 12. Nếu có từ 3 máy thật

Tối thiểu 3 máy, mỗi máy 8 core, 32 GB RAM, một ổ SSD riêng cho dữ liệu, cùng mạng 1 Gbps trở lên, 1 giờ đồng hồ chung (chrony).

| Đổi | Thành |
|---|---|
| Xếp chỗ | mỗi máy: DataNode + NodeManager, một Kafka, một Cassandra. Máy 1 thêm NameNode, ResourceManager, Trino, dashboard |
| Mạng Docker `bd` | `network_mode: host`, tên máy thật trong `/etc/hosts` hoặc DNS. Đừng dùng mạng bridge qua nhiều máy |
| `compose.yml` | tách ba file, mỗi máy một file; `depends_on` không qua được máy khác nên bật theo thứ tự: NameNode, worker, Kafka, Cassandra lần lượt |
| Kafka `ADVERTISED_LISTENERS`, `QUORUM_VOTERS`; Cassandra `SEEDS`, `BROADCAST_ADDRESS` | tên hoặc IP thật; Cassandra lấy hai seed |
| Cassandra | mỗi máy một rack; heap 4 GB; ổ riêng cho commit log |
| HDFS | khai báo rack nếu có hơn một switch; `du.reserved` 10% ổ; bỏ `recheck-interval` đã rút ngắn |
| YARN | `NM_MEM_MB` khoảng 60% RAM; executor 4 core, 8 GB; `shuffle.partitions` bằng 2–3 lần tổng core |
| NameNode, ResourceManager | HA nếu cụm phải sống lâu: 2 NameNode, 3 JournalNode, 3 ZooKeeper. Đồ án thì chỉ cần nêu |
| Bảo mật | tường lửa chỉ mở trong cụm; mật khẩu Cassandra, SASL cho Kafka. Không bao giờ mở 8088, 9870, 9092, 9042 ra Internet: cổng 8088 hở là bị cài mã đào coin |

**Đo lại gì để thấy phân tán thật:** Silver với 1, 2, 3 máy; rút dây mạng một máy; so `Data-local map tasks` khi RF 1 và RF 3. Trên một máy, RF 3 với 3 node làm mọi task đều local nên không thấy gì.
Mục này **chưa kiểm**.
