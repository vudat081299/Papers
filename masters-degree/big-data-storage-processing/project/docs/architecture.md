# Kiến trúc

Nền tảng cho phòng phân tích trận đấu của một CLB. Năm câu hỏi nghiệp vụ ở `bq.md`, bẫy dữ liệu ở `eda.md`.
Cách dựng ở `infra-spec.md`, phép thử ở `test-matrix.md`.

## 1. Nói thẳng trước khi vào chi tiết

- **"Realtime" ở đây là phát lại trận cũ.** Bộ phát lại đọc file, gửi vào Kafka theo nhịp của trận, có thể nhanh gấp nhiều lần.
- **Cụm này là cụm mô phỏng.** Mỗi "máy" là một container; tất cả dùng chung 4 core và một ổ đĩa. Nó cho thấy cơ chế chia việc, nhân bản, chịu lỗi. Nó không cho thấy tốc độ của cụm thật.
- **Dữ liệu này một máy vẫn làm được.** Cùng một phép đếm: DuckDB đọc Parquet 0,1 giây, Spark trên YARN 3,7 giây (mục 8). Ta dựng cụm để học và để chứng minh thiết kế chịu được khi dữ liệu lớn lên.
- **Event data không cần Kafka vì tốc độ.** Một trận chỉ khoảng 0,6–0,7 sự kiện mỗi giây. Kafka có mặt vì ba lý do khác: tách nguồn khỏi bên đọc, đọc lại được sau sự cố, và nhiều bên đọc cùng một dòng.
- **Tracking 10 Hz mới có tốc độ.** Một trận là 10 khung mỗi giây, mỗi khung có bóng và 22 cầu thủ: 230 vị trí mỗi giây, khoảng 15 KB/giây. 20 trận cùng lúc ở tốc độ thật vẫn chỉ 0,3 MB/giây; muốn ép tải thì phải phát nhanh lên.
- **Hai bộ dữ liệu là các trận khác nhau.** Tracking là A-League 2024/25; các BQ dùng bốn giải châu Âu 2015/16. Không ghép hai bộ. three-sixty cũng không có mùa 2015/16.

## 2. Sơ đồ

```mermaid
flowchart LR
  subgraph N[Nguồn, file ở máy chủ]
    E[events 3.961 file<br/>12,0 GB JSON]
    T[three-sixty 426 file<br/>3,2 GB]
    K[tracking 20 trận<br/>1,8 GB JSONL]
  end
  subgraph B[Lớp lô: YARN]
    P[Gộp file nhỏ<br/>NDJSON.gz] --> BR[(HDFS Bronze)]
    BR --> S1[Spark: Silver<br/>+ kiểm chất lượng]
    S1 --> SV[(HDFS Silver<br/>Parquet)]
    SV --> S2[Spark: BQ1, 2, 4, 5<br/>mức thường BQ3]
    S2 --> G[(HDFS Gold<br/>run_id + con trỏ)]
    BR --> MR[MapReduce<br/>phép đối chiếu]
  end
  subgraph L[Lớp luồng]
    R[Bộ phát lại] --> KE[[Kafka match.events]]
    R --> KT[[Kafka match.tracking]]
    KE --> SS[Structured Streaming<br/>BQ3]
    KT --> ST[Structured Streaming<br/>quãng đường, tốc độ]
    SS -->|tin hỏng| DL[[Kafka match.dlq]]
  end
  E --> P
  T --> P
  K --> P
  P -->|file hỏng| Q[(HDFS quarantine)]
  E --> R
  K --> R
  G -->|mức thường, stream-static join| SS
  G -->|nạp câu trả lời, bằng chứng| C[(Cassandra 3 node)]
  SS --> C
  ST --> C
  G --> TR[Trino]
  SV --> TR
  C --> TR
  C --> D[Dashboard<br/>trước trận, trong trận, sức khoẻ]
  TR --> D
```

Một BQ đi qua hệ thống:

| | Lớp | Tính ở đâu | Dashboard đọc ở đâu |
|---|---|---|---|
| BQ1 làn vào vòng cấm | lô | Spark, Silver → Gold | Cassandra `pre_match_answer` |
| BQ2 vùng ép | lô, shuffle lớn nhất | Spark, ghép Pass với Pressure và Shot | Trino trên Gold (luật chung, không theo đối thủ) |
| BQ3 thế trận | **luồng + mức thường từ lô** | Structured Streaming | Cassandra `bq3_minute` |
| BQ4 phạt góc | lô | Spark | Cassandra `pre_match_answer` |
| BQ5 đầu mối, bản đồ nhiệt | lô | Spark | Cassandra `pre_match_answer`, `player_grid` |
| Bằng chứng, bấm ra trận và pha | lô; trận đang đá thì luồng | Spark | Cassandra `evidence_match` → `bq_evidence`, `live_evidence` |
| Quãng đường, tốc độ | luồng | Structured Streaming | Cassandra `player_load`. Không phải BQ: đây là tải tốc độ cao và số bổ trợ |

Ba màn hình: **trước trận** (BQ1, 2, 4, 5), **trong trận** (BQ3, tỷ số), **sức khoẻ hệ thống** (độ trễ, tin hỏng, tin trễ bị bỏ, block thiếu bản sao, số chất lượng).

## 3. Phiên bản và bằng chứng

Mọi dòng "đạt" là đã chạy thật trong container trên máy 4 core, 15 GB, cgroup v1.

| Thành phần | Bản | Ghi chú |
|---|---|---|
| Hadoop | 3.4.1 | HDFS, YARN, MapReduce, Hadoop Streaming |
| Spark | 4.0.1 | Scala 2.13, Java 17, Python 3.10.12. Client Hadoop đi kèm cũng là 3.4.1 |
| Kafka | 4.1.0 | KRaft; Spark dùng `kafka-clients` 3.9.1 |
| Cassandra | 5.0.9 | driver Python 3.30.1 |
| Trino | 477 | |
| Dashboard | Python 3.12, Streamlit 1.69.0, Plotly 7.3.0 | |

| Mã | Chỗ rủi ro | Kết quả | Bằng chứng |
|---|---|---|---|
| K1 | Image Hadoop chính thức có Java 8, Python 2.7; Spark 4 cần Java 17, Python 3 ngay trên NodeManager | Image gốc **không chạy được**. Dựng một image chung từ image Spark, chép Hadoop vào: **đạt** | UDF Python trả về `worker1 3.10.12`, `worker2`, `worker3` |
| K2 | Daemon Hadoop 3.4.1 trên Java 17 (tài liệu Hadoop chỉ nêu 8 và 11) | **Đạt** với `--add-opens`. Theo dõi khi dựng thật | HDFS, YARN, MapReduce chạy hơn một giờ, có tắt máy và bật lại |
| K3 | Spark trên YARN | **Đạt**, cả client mode và cluster mode | Silver đủ 13.911.986 dòng, `event_id` không trùng |
| K4 | MapReduce bằng Python 3 | **Đạt** | 3.501 khoá, 0 lệch so với Spark (400 trận); đủ dữ liệu ra 10.555 khoá |
| K5 | Spark ↔ Kafka 4.1 | **Đạt**, đọc và ghi | DLQ nhận đúng 14 trên 14 tin hỏng |
| K6 | Spark 4 ↔ Cassandra bằng connector | Connector mới nhất 3.5.1 (6/2024) chỉ công bố tới Spark 3.5. Đọc và ghi đơn giản **chạy được** trên 4.0.1, nhưng không được hỗ trợ | đọc 16 dòng, ghi 10 dòng |
| K7 | Spark 4 → Cassandra bằng `foreachBatch` + driver Python | **Đạt. Đây là cách được chọn** | 309.211 dòng trong 65 giây; chạy lại không nhân đôi |
| K8 | Trino ↔ HDFS, metastore bằng file | **Đạt**, không cần Hive Metastore, không cần thêm dịch vụ | đếm 13.911.986 dòng; đếm theo loại 3,3 giây kể cả khởi động CLI |
| K9 | Trino ↔ Cassandra, ghép hai kho trong một câu SQL | **Đạt** | 2,7 giây |
| K10 | Cassandra 3 node, heap 512 MB | **Đạt**, khoảng 0,8 GB mỗi node | đọc bằng chứng p95 41 ms (733 dòng), bảng BQ3 p95 4 ms |
| K11 | BQ3 bằng luồng có đúng không | **Khớp 164 trên 164** dòng chấm được của `bq3_focus_timeline.csv` | vàng phút 20, 73–75, 80; đỏ phút 81; 45 dòng bằng chứng |
| K12 | Tracking bằng luồng có đúng không | **Khớp** phép tính lô, lệch tối đa 3·10⁻¹⁴ m | 2.114 dòng cầu thủ-phút của một trận |

`infra-spec.md` đã được thử lại từ đầu: trích mọi file ra thư mục trống, dựng image, bật ba profile, nạp, chạy Silver, MapReduce, BQ3, Trino. Tất cả đạt.

**Chưa kiểm:** dashboard thật (mới kiểm image, cổng sức khoẻ, kết nối Cassandra); Spark History Server; các job Gold cho BQ1, 2, 4, 5; chạy lại toàn bộ trên máy của người khác.

## 4. Quyết định

Bài là số bài trong trang bài giảng của môn.

### 4.1. Lưu trữ và lô

| Chọn | Đã loại | Vì sao | Bài |
|---|---|---|---|
| HDFS 1 NameNode + 3 DataNode, RF 3 | thư mục chung; MinIO | bám môn học; thấy được block, bản sao, tự vá. RF 3 trên 3 node: mất hai node vẫn đọc được | 3.1, 3.3 |
| Mỗi worker là **một** container chạy cả DataNode và NodeManager | tách hai container | giống máy Hadoop thật; tắt container là mất một máy. Tên máy trùng nhau nên YARN đưa việc tới chỗ có dữ liệu | 2, 6 |
| Gộp file nhỏ thành NDJSON.gz, 32 file khoảng 32 MB | giữ 3.961 file; bzip2; Parquet thẳng | xem 4.2 | 3.3 |
| Silver là Parquet, zstd | JSON; CSV; ORC | 1,03 GB NDJSON.gz còn 0,62 GB, và đọc nhanh hơn 9 lần. Trino, Spark, DuckDB đều đọc tốt | 3.3 |
| Silver chia theo `competition_id` | theo `match_id`; theo giải và mùa | theo trận: 3.961 thư mục, mỗi file khoảng 160 KB. Theo giải-mùa: 80 thư mục, trung bình 8 MB. Theo giải: 25 file, trung bình 25 MB | 3.3, 7 |
| Spark (DataFrame) trên YARN | Spark Standalone; pandas | YARN chia tài nguyên cho cả Spark và MapReduce; DataFrame có bộ tối ưu | 2, 7 |
| MapReduce cho đúng một phép đối chiếu | viết cả pipeline bằng MapReduce | đủ để so hai mô hình trên cùng câu hỏi | 6 |
| Công bố Gold bằng `run_id` và một file con trỏ | ghi đè tại chỗ; Iceberg | xem 4.3. Iceberg là phần mở rộng | 3.3, 9 |

### 4.2. Vì sao phải gộp file nhỏ

- HDFS chia file thành block 128 MB. File 3 MB vẫn chiếm một mục trong RAM của NameNode, và mặc định mỗi file là một map task.
- Đĩa cũng buộc: 12,0 GB JSON × 3 bản = 36 GB, không vừa máy này. Sau khi gộp và nén còn 1,03 GB, ba bản 3,1 GB.
- Đo trên 400 trận (1,2 GB):

| | Đưa vào HDFS | Đọc bằng Spark (lần đầu, lần hai) | Số mục ở NameNode |
|---|---|---|---|
| 400 file gốc, RF 1 | 120 giây | 8,7; 3,3 giây | 400 file, 400 block |
| 4 file NDJSON.gz, RF 3 | 15 giây | 3,1; 2,6 giây | 4 file, 4 block |

- Đọc ít bị phạt hơn dự đoán, vì Spark tự gom nhiều file nhỏ vào một partition. Giá đắt nằm ở lúc ghi và ở NameNode.
- **gzip hay bzip2?** bzip2 cắt được, gzip không. Nhưng Spark đọc bzip2 chậm hơn 2,7 lần (37,9 so với 14,1 giây ở bước ghi Silver), mà chỉ nhỏ hơn 21%. Vì ta tự quyết cỡ file lúc gộp, mỗi file gzip 32 MB là một task: lợi thế "cắt được" không còn cần.
- Gộp không làm mất gì: mỗi dòng vẫn là một sự kiện đủ trường, chỉ thêm `match_id`. `_manifest.jsonl` ghi sha256, số dòng của từng file gốc.

### 4.3. Công bố Gold nguyên tử mà không cần Iceberg

1. Ghi mọi bảng vào `gold/<bảng>/run_id=<mã>/`. Bản cũ còn nguyên.
2. Đăng ký partition mới với Trino.
3. Chạy các luật chất lượng. Trượt luật chặn thì dừng: con trỏ không đổi, người dùng vẫn thấy bản cũ.
4. Nạp bản mới vào Cassandra (khoá có `run_id`), rồi kiểm số dòng.
5. Ghi file con trỏ tạm, rồi `FileContext.rename(..., OVERWRITE)` đè lên `gold/_pointer/current.json`. Đây là một thao tác nguyên tử của NameNode, đổi cùng lúc mọi bảng.
6. Đổi dòng `current_run` ở Cassandra.

- Trino đọc qua view ghép với con trỏ. Đã kiểm: đổi con trỏ là view trả bản mới ngay.
- **Bẫy đã gặp:** đổi con trỏ trước khi đăng ký partition thì view trả 0 dòng. Vì vậy bước 2 phải đứng trước bước 5.
- `hdfs dfs -put -f` không nguyên tử: nó xoá rồi mới đổi tên. Đừng dùng cho con trỏ.
- HDFS và Cassandra là hai con trỏ, nên có thể lệch nhau vài giây. Dashboard đọc `run_id` một lần cho mỗi lần mở trang.
- Giữ 3 bản gần nhất.

### 4.4. Kafka

| Chọn | Đã loại | Vì sao | Bài |
|---|---|---|---|
| 3 broker, KRaft, vai kép broker và controller | 1 broker; ZooKeeper | 3 là số nhỏ nhất vừa có RF 3 vừa mất một node vẫn bầu được controller. Kafka 4 đã bỏ ZooKeeper | 5 |
| RF 3, `min.insync.replicas` 2, `acks=all` | `acks=1`; ISR tối thiểu 3 | mất một broker vẫn ghi được, và bản đã xác nhận còn ít nhất hai chỗ | 5 |
| Producer idempotent | gửi thường | gửi lại khi lỗi mạng không sinh trùng, không đảo thứ tự | 5 |
| Key là `match_id`, 6 partition | key ngẫu nhiên; một partition mỗi trận | cần thứ tự trong một trận; 6 là trần song song đủ cho 4 core | 5 |
| Topic riêng cho tracking | chung một topic | khác lược đồ, khác tốc độ, khác thời hạn giữ. Tracking đầy không đẩy event ra | 5 |
| Topic `match.dlq` cho tin hỏng | bỏ qua; dừng job | job đi tiếp, tin hỏng còn nguyên để xem lại | 5, 8 |

- Key theo trận gây lệch khi ít trận: 6 trận băm vào 6 partition thì một partition nhận hai trận và có partition trống. Chấp nhận, vì đổi lại là thứ tự.
- Giữ lại: events 7 ngày; tracking 2 giờ hoặc 64 MB mỗi partition. Nén zstd ở producer: 446 MB tracking còn 49 MB mỗi bản.

### 4.5. Luồng

| Chọn | Đã loại | Vì sao | Bài |
|---|---|---|---|
| Structured Streaming, micro-batch 10 giây | DStream; Flink | cùng API với lô; BQ3 kết luận theo phút nên 10 giây là thừa nhanh | 8 |
| Cửa sổ trượt 15 phút, bước 1 phút; số 5 phút tính ngay trong cửa sổ ấy | hai truy vấn, hai cửa sổ | một state, một lần shuffle; hai số luôn cùng thời điểm | 8 |
| Mức thường ghép bằng stream-static join, ghim theo `run_id` | đọc Cassandra mỗi batch | bảng tĩnh nhỏ, broadcast được; suốt trận không đổi thước đo | 8, 9 |
| Tracking dùng `applyInPandasWithState` | cửa sổ thường | quãng đường cần vị trí ngay trước đó: phải tự giữ state | 8 |
| Sink ghi đè theo khoá chính, ghi giá trị tuyệt đối | `counter` của Cassandra; cộng dồn | chạy lại batch vẫn ra cùng kết quả | 8 |
| Checkpoint trên HDFS | đĩa trong container | job chuyển sang máy khác vẫn đọc được | 3.3, 8 |

**Event time.** `event_time` = giờ bóng lăn giả lập + mốc của hiệp + `timestamp`. Mốc hiệp 1 là 0 phút, hiệp 2 là 65 phút, nên hai hiệp không đè nhau.

- Không dùng ngày thật của trận. Watermark là một mốc chung cho cả truy vấn: phát cùng lúc trận 2015 và 2022 thì mọi sự kiện 2015 bị coi là trễ.
- Mỗi phiên phát lại có `replay_id` tăng dần, giờ bóng lăn là ngày gốc cộng số phiên. Nếu dùng lại cùng giờ, phiên sau rơi vào quá khứ của watermark và bị bỏ.
- 576 dòng Ball Receipt* cuối hiệp có `timestamp` nhảy về đầu hiệp (Q01). Bộ phát lại sửa giống Silver, theo thứ tự `index`, và gắn cờ. Không sửa thì chúng trễ 15 tới 54 phút và bị watermark bỏ. BQ3 không dùng loại này, nhưng tổng đối chiếu thì có.
- 31,6% dòng trùng `timestamp`. Thứ tự luôn lấy từ `index`, không lấy từ thời gian.

**Watermark 2 phút.** Lớn hơn 3,5 giây lùi tự nhiên của dữ liệu (`eda.md` 2.1) và 40 giây trễ do bộ phát lại cố ý tạo ra. Khử trùng bằng `dropDuplicatesWithinWatermark(replay_id, event_id)`.

**Không đặt `maxOffsetsPerTrigger` cho events.** Đã thử 8 trận tồn đọng, giới hạn 5.000 tin mỗi batch:

| Watermark | Giới hạn 5.000 | Không giới hạn |
|---|---|---|
| 2 phút | mất 17.809 trên 30.000 sự kiện | mất 0 |
| 10 phút | mất 13.706 | – |

Lý do: giới hạn làm các partition tiến không đều theo giờ trận, partition nhanh kéo watermark đi trước. Một trận chỉ khoảng 3.500 sự kiện nên đọc hết một lần không sao. Tracking thì vẫn giới hạn, vì phép tính ấy không bỏ dòng theo watermark.

**Đối chiếu với lô.** Luồng ghi `match_totals` (sự kiện, đường chuyền, cú sút, xG, bàn) cho từng đội. Hết trận thì so với Gold: phải bằng nhau. Đã chạy: 0 lệch, kể cả khi có 1% tin trùng, 1% tin trễ, 0,1% tin hỏng, tắt broker, tắt máy chạy job.

### 4.6. Phục vụ

| Chọn | Đã loại | Vì sao | Bài |
|---|---|---|---|
| Cassandra 3 node, RF 3 | Redis; MongoDB; HBase; PostgreSQL | dòng Dynamo của bài giảng; ghi nhiều, đọc theo khoá biết trước; mất một node vẫn phục vụ | 4.1–4.3 |
| Ghi và đọc `LOCAL_QUORUM` (W = 2, R = 2, N = 3) | `ONE`; `ALL` | R + W = 4 > 3: tập đọc chạm tập ghi. Mất một node vẫn chạy; mất hai node thì từ chối, không trả số có thể cũ | 4.2, 4.3 |
| Bảng thiết kế theo câu hỏi, chấp nhận chép | chuẩn hoá rồi join | Cassandra không join; mỗi màn hình đọc một partition | 4.1 |
| Trino cho câu hỏi tự do | Spark SQL cho dashboard; Presto | không phải mở job; ghép Gold trên HDFS với số đang chạy ở Cassandra. Trino là nhánh do nhóm tác giả Presto tiếp tục | 4.6 |
| Metastore bằng file trên HDFS | Hive Metastore | đỡ hai container (metastore và CSDL), khoảng 1 GB RAM. Chỉ hợp khi một Trino dùng | 4.6 |
| Streamlit | Superset, Grafana | phải vẽ sân bóng và bấm từ ô bản đồ nhiệt ra danh sách pha | – |

**Bảng Cassandra theo truy vấn** (DDL ở `infra-spec.md`):

| Người dùng bấm | Bảng | Partition key | Clustering |
|---|---|---|---|
| Mở trận sắp đấu, xem mọi câu trả lời | `pre_match_answer` | `run_id, match_id, opponent_id` | `bq, rank, part` |
| Bấm một ô → các trận góp nhiều nhất | `evidence_match` | `run_id, bq, team_id` | `part, match_date ↓, match_id` |
| Bấm một trận → từng pha | `bq_evidence` | `run_id, bq, team_id` | `part, match_date ↓, match_id, period, event_index, event_id` |
| Bản đồ nhiệt một cầu thủ | `player_grid` | `run_id, team_id, player_id` | `match_date ↓, match_id, gx, gy` |
| Trong trận, theo phút | `bq3_minute` | `replay_id, match_id` | `period ↓, minute ↓` |
| Bằng chứng của phút đang báo | `live_evidence` | `replay_id, match_id` | `period, minute, event_index, event_id` |

- `match_date` là cột clustering nên "chỉ các trận trước ngày D" là một lát cắt liền, không phải quét lọc.
- Partition lớn nhất đo được ở phép thử nạp là 4,9 MB (mức nên tránh là 100 MB).
- Với BQ5, `part` bắt đầu bằng `player_id` (ví dụ `3750:tham gia`): bấm tên một người vẫn là một lát cắt liền.
- "Trận góp nhiều nhất" sắp xếp ở ứng dụng: mỗi đội chỉ khoảng 38 trận mỗi ô.
- Cassandra là hệ AP. Hai lần ghi đồng thời cùng một dòng thì bản có timestamp mới hơn thắng. Ở đây mỗi dòng chỉ có một job ghi, nên không có xung đột thật. Cassandra không dùng vector clock như Dynamo.

## 5. Bố cục HDFS

```text
/data/bronze/events/part-000NN.ndjson.gz        32 file, 1,03 GB
/data/bronze/three_sixty/part-000NN.ndjson.gz   12 file, 0,42 GB
/data/bronze/tracking/<match_id>.jsonl.gz       20 file, 0,18 GB (ước lượng từ 3 trận)
/data/bronze/{matches,lineups}/
/data/bronze/<loại>/_manifest.jsonl             file gốc, sha256, số dòng, lỗi
/data/quarantine/<loại>/<file gốc>              nguyên bản, chưa vá
/data/silver/events/competition_id=NN/          Parquet zstd, 0,62 GB, 25 file
/data/silver/{freeze_frame,tracking,matches,players}/
/data/gold/<bảng>/run_id=<mã>/
/data/gold/_pointer/current.json                con trỏ, một dòng JSON
/data/gold/dq_result/run_id=<mã>/               kết quả từng luật
/data/checkpoint/<truy vấn>/
```

- Trong mỗi file Silver, xếp theo `season_id, match_id, event_index`: đọc một mùa bỏ qua được phần lớn row group, và thứ tự trong trận còn nguyên.
- `run_id` = ngày giờ UTC + 8 ký tự đầu của commit dữ liệu.
- Bronze không sửa, không xoá. Sửa luật thì tính lại Silver từ Bronze.
- three-sixty: không BQ nào dùng (lý do ở `bq.md`). Giữ nó cho phép đo join lớn với lớn (21.561.945 dòng ghép 13.911.986 dòng) và cho hai ca lỗi thật.

## 6. Kiểm chất lượng

Chặn = không đổi con trỏ. Báo = ghi vào `dq_result`, hiện ở màn hình sức khoẻ.

| Mã | Luật | Mong đợi ở commit này | Trượt thì |
|---|---|---|---|
| D1 | Mỗi file gốc hoặc vào Bronze, hoặc vào quarantine | events 3.961/3.961; three-sixty 425/426, cách ly `3845506.json` | chặn nếu thiếu file; báo số cách ly |
| D2 | Số dòng Bronze (manifest) = Silver | 13.911.986 | chặn |
| D3 | `event_id` không rỗng, không trùng | 0 dòng | chặn |
| D4 | Tổng bàn = tỷ số (Shot Goal + Own Goal For, `period` 1–4) | 0 trận lệch trên 3.961 | chặn |
| D5 | `event_index` liên tục từ 1 trong mỗi trận | 0 trận | chặn |
| D6 | Số dòng sửa `timestamp` (Q01) | 576 | báo |
| D7 | Toạ độ trong sân, cho lệch 1 đơn vị, rồi kẹp | 0 dòng quá 1 đơn vị | cách ly dòng |
| D8 | Mọi `match_id` có trong matches; `type_id` thuộc 35 loại đã biết | 0 dòng lạ | chặn |
| D9 | Khung 360 có sự kiện khớp | 23.840 khung mồ côi, 7 trận | cách ly trận |
| D10 | Không rò tương lai: mọi số trước trận chỉ dùng trận có ngày nhỏ hơn | 0 dòng vi phạm | chặn |
| D11 | Số neo BQ khớp mục cuối `bq.md` | BQ1 10.068; 5.307; 5.184; 5.163; 10.173. Bằng chứng 35.895; 45.335; 316.412; 15.475; 252.860 | chặn |
| D12 | Tracking: đủ khung; khung rỗng không vào mẫu số | 1.244.814 khung; 303.381 rỗng | báo |
| D13 | Luồng = lô cho trận vừa phát | `match_totals` 0 lệch; BQ3 180 dòng | báo |

Cộng số thực song song cho kết quả lệch ở chữ số cuối. So xG phải cho dung sai 1e-9 tương đối.

## 7. Tài nguyên

### RAM

Ba profile, mỗi lúc một profile. Cột "đo" là tổng `docker stats` cao nhất khi đang chạy việc thật.

| Dịch vụ | Giới hạn | batch | stream | serve |
|---|---|---|---|---|
| NameNode | 640 MB | 0,2 GiB | 0,2 GiB | 0,2 GiB |
| ResourceManager | 640 MB | 0,3 | 0,3 | – |
| 3 worker | 3.200 / 2.560 / 640 MB mỗi máy | phần còn lại | 1,8 + 1,4 + 1,3 | 0,6 |
| client (driver hoặc bộ phát lại) | 1.536 / 768 / 768 MB | dưới 1,5 | 0,4 | 0 |
| 3 Kafka | 640 MB mỗi máy | – | 1,3 | – |
| 3 Cassandra | 1.200 MB mỗi máy | – | 2,4 | 2,4 |
| Trino | 2.560 MB | – | – | 1,0 |
| Dashboard | 384 MB | – | 0,1 | 0,1 |
| **Tổng đo** | | **8,7 GiB** | **8,9 GiB** | **4,1 GiB** |
| Tổng giới hạn | | 12,1 GiB | 15,3 GiB | 9,6 GiB |

- Đích là tổng đo không quá 13 GB: đạt cả ba.
- Tổng giới hạn của `stream` vượt 13 GB nhưng vẫn dưới RAM của máy (15,7 GiB). Giới hạn là lưới an toàn, không phải mức dùng.
- Không có swap: vượt giới hạn là container bị tắt. Đừng chạy EDA nặng cùng lúc với `batch` hoặc `stream`.

### Đĩa

Còn trống 22 GB, đo sau khi đã có dữ liệu gốc và mọi image.

| Khoản | Ba bản |
|---|---|
| Bronze | 4,9 GB (events 3,1; three-sixty 1,3; tracking 0,5) |
| Silver | 3,3 GB (events 1,9; freeze_frame 0,8; tracking, bảng phụ khoảng 0,6, ước lượng) |
| Gold, 3 bản gần nhất | khoảng 0,5 GB, ước lượng |
| Checkpoint, log, thư mục tạm | 0,3 GB |
| Kafka | trần 3,8 GB; dùng thật khoảng 0,6 GB |
| Cassandra | 0,3 GB dữ liệu, thêm tới khoảng 1 GB commit log |
| Shuffle, spill, dữ liệu tạm của phép đo | 3 GB |
| **Cộng, tính trần Kafka** | **khoảng 17 GB**, còn 5 GB |

- Dựng xong image thì có thể xoá `apache/hadoop:3.4.1` để lấy lại chỗ.
- YARN tự ngừng dùng ổ đĩa đầy trên 90%. Máy này đã gần mức ấy nên đặt 95%.

### Cổng (chỉ mở ở 127.0.0.1)

| Cổng | Dịch vụ |
|---|---|
| 9870 | NameNode |
| 8088 | YARN |
| 8080 | Trino |
| 8501 | Dashboard |

Kafka 9092, Cassandra 9042, HDFS 8020 chỉ dùng trong mạng Docker. Không dịch vụ nào có mật khẩu: đừng mở ra ngoài.

## 8. Câu giảng viên hay hỏi

**Vì sao Lambda, không Kappa?**
Mức thường của BQ3 cần cả mùa, tính từ file có sẵn trên HDFS. Kappa buộc nạp 13,9 triệu sự kiện vào Kafka và phát lại mỗi lần sửa công thức. Ở đây lô chạy lại từ Bronze trong vài phút.
Cái giá của Lambda là một logic viết hai lần. Ta giảm nó: chỉ BQ3 và tổng đối chiếu có ở cả hai lớp, và D13 so hai kết quả. Khác bài giảng một điểm: ta không cộng hai view, mà dùng view lô làm thước đo cho view luồng. Hai phần vẫn phủ hai khoảng thời gian rời nhau: trước trận và trong trận. (Bài 9)

**Vì sao Kafka ở giữa, không đọc thẳng file?**
Không phải vì tốc độ của event. Vì khi job luồng chết, dữ liệu vẫn ở đó. Đã thử: tắt máy chạy job giữa trận, khoảng 2 phút 20 giây sau job tự chạy ở máy khác và đủ số. Ngoài ra BQ3, bảng tổng và DLQ cùng đọc một topic mà không biết nhau. (Bài 5)

**Vì sao HDFS, không phải một database?**
Dữ liệu thô là file JSON lồng nhau, ghi một lần, đọc quét cả bảng. HDFS rẻ, chia được, nhiều engine cùng đọc. Database cần lược đồ trước và giữ dữ liệu trong định dạng riêng. Phần cần đọc theo khoá thì ta đưa sang Cassandra. (Bài 3.3, 4.1)

**Partition theo `match_id` thì sao?**
Ở HDFS: hỏng. 3.961 thư mục, file 160 KB, quay lại bệnh file nhỏ. Ở Kafka và Cassandra: đúng. Kafka cần thứ tự trong trận; Cassandra đọc mỗi lần một trận. Cùng một khoá, ba nơi, ba câu trả lời khác nhau vì mỗi nơi đọc một kiểu.

**Hỏng cái nào thì cả hệ dừng?**

| Thành phần | Hỏng thì | Đã thử | Chạy thật thì |
|---|---|---|---|
| NameNode | mọi việc đọc ghi HDFS dừng, kể cả checkpoint | tắt rồi bật: 40 giây mới ra khỏi safe mode, dữ liệu đủ | hai NameNode, 3 JournalNode, ZooKeeper. Secondary NameNode không phải dự phòng |
| ResourceManager | job mới không chạy được | chưa thử | hai ResourceManager, bật lưu trạng thái |
| Trino coordinator | mất câu hỏi tự do, dashboard chính vẫn chạy | chưa thử | hai cụm sau một gateway |
| Bộ phát lại | mất nguồn | chưa thử | nguồn thật có hai đường gửi |
| Một worker | job chậm lại | Silver từ 154 lên 239 giây, đủ dòng | – |
| Một broker, một node Cassandra | không ai thấy | 0 lệch; đọc ghi `QUORUM` vẫn chạy | – |
| Hai node Cassandra | đọc `QUORUM` bị từ chối | đúng như vậy; `ONE` vẫn đọc được | thêm node, thêm rack |
| **Máy chủ thật** | **mất tất cả** | – | ít nhất 3 máy, xem `infra-spec.md` |

**Dữ liệu gấp 100 thì nghẽn đâu trước?**
1. **Đĩa.** Bronze và Silver ba bản thành khoảng 800 GB.
2. **Thời gian lô.** Silver 1,5 phút thành khoảng 2,5 giờ trên cùng 3 executor. Thêm máy thì giảm gần tỉ lệ, vì bước đọc JSON không phụ thuộc nhau.
3. **Nạp Cassandra.** 67 triệu dòng bằng chứng với 4.800 dòng mỗi giây là gần 4 giờ. Phải nạp thẳng SSTable hoặc bỏ bớt bằng chứng cũ.
4. **Shuffle và lệch khoá.** Barcelona chiếm 8,9% sự kiện, gấp 5,4 lần đội thứ hai. Gom theo đội thì một task làm lâu hơn hẳn: cần AQE skew join hoặc salting.
5. NameNode chưa phải chỗ nghẽn nếu đã gộp file: 100 lần nhiều hơn vẫn chỉ vài nghìn file.

Luồng không tăng theo tổng dữ liệu, mà theo số trận đá cùng lúc.

**Khi nào không cần Spark?**
Ở đúng cỡ dữ liệu này. Cùng phép đếm đường chuyền theo đội và ô sân, trên đủ 13,9 triệu sự kiện, lần chạy thứ hai:

| Cách | JSON | Parquet |
|---|---|---|
| DuckDB, một tiến trình, 4 luồng | 9,5 giây | 0,1 giây |
| Spark DataFrame, 3 executor × 1 core | 33 giây | 3,7 giây |
| Spark RDD bằng Python | 35 giây | – |
| MapReduce bằng Python | 86 giây, tính cả khởi động | – |

- DuckDB đọc 3.961 file gốc; ba cách kia đọc bản đã gộp trên HDFS. DuckDB dùng 4 luồng, Spark dùng 3 executor. Bảng này cho thấy bậc độ lớn, không phải cuộc đua công bằng.
- Dưới vài trăm GB và một người dùng: dùng một máy.
- Cần Spark khi dữ liệu không vừa đĩa hay RAM một máy, khi job dài cần sống sót lúc mất máy, hoặc khi muốn cùng một API cho lô và luồng. Đồ án có lý do thứ hai và thứ ba, chưa có lý do thứ nhất.

## 9. Khác với hướng đã duyệt

| Hướng ban đầu | Nay | Lý do |
|---|---|---|
| Mỗi dịch vụ một container | DataNode và NodeManager chung một container | giữ được data locality; "tắt một máy" đúng nghĩa |
| Image Hadoop chính thức | image chung dựng từ image Spark | image chính thức có Python 2.7, Java 8 (K1) |
| BQ4 luồng "cầu thủ tụt" | bỏ; lớp luồng chỉ còn BQ3 | 61% lần báo là giả, xem `bq.md` |
| – | thêm three-sixty, SkillCorner | tải join lớn và tải luồng nhanh |
| Trino, Cassandra | giữ nguyên | đều đạt K7–K10 |

**Phần mở rộng, không phải lõi:** Iceberg (thay con trỏ tự viết), Airflow (thay script chạy tuần tự), Superset, Flink, Kubernetes, MLlib K-means để gom kiểu nhận bóng (bài 10), Wyscout.
