# Kiến trúc

Nền tảng cho phòng phân tích trận đấu của một CLB. Năm câu hỏi nghiệp vụ ở `bq.md`, bẫy dữ liệu ở `eda.md`.
Cách dựng ở `infra-spec.md`, phép thử ở `test-matrix.md`.

## 1. Nói thẳng trước khi vào chi tiết

- **"Realtime" ở đây là phát lại trận cũ.** Bộ phát lại đọc file, gửi vào Kafka theo nhịp của trận, có thể nhanh gấp nhiều lần.
- **Cụm này là cụm mô phỏng.** Mỗi "máy" là một container; tất cả dùng chung 4 core và một ổ đĩa. Nó cho thấy cơ chế chia việc, nhân bản, chịu lỗi. Nó không cho thấy tốc độ của cụm thật.
- **Dữ liệu này một máy vẫn làm được.** Cùng một phép đếm: DuckDB đọc Parquet 0,1 giây, Spark trên YARN 3,7 giây (mục 8). Ta dựng cụm để học và để chứng minh thiết kế chịu được khi dữ liệu lớn lên.
- **Event data không cần Kafka vì tốc độ.** Một trận chỉ khoảng 0,6–0,7 sự kiện mỗi giây. Kafka có mặt vì ba lý do khác: tách nguồn khỏi bên đọc, đọc lại được sau sự cố, và hai app độc lập cùng đọc một dòng (tính BQ3; lưu trữ xuống HDFS).
- **Tracking 10 Hz mới có tốc độ.** Một trận là 10 khung mỗi giây, mỗi khung có bóng và 22 cầu thủ: 230 vị trí mỗi giây, khoảng 15 KB/giây. 20 trận cùng lúc ở tốc độ thật vẫn chỉ 0,3 MB/giây; muốn ép tải thì phải phát nhanh lên.
- **Hai bộ dữ liệu là các trận khác nhau.** Tracking là A-League 2024/25; các BQ dùng bốn giải châu Âu 2015/16. Không ghép hai bộ. three-sixty cũng không có mùa 2015/16.
- **three-sixty và tracking là tải thử, không trả lời BQ nào.** Trong sơ đồ chúng vẽ nét đứt. Bỏ cả hai thì năm câu trả lời không đổi.
- **RF 3 trên 3 node là nhân bản, không phải chia nhỏ.** Node nào cũng giữ đủ mọi thứ. Phần "chia" được chứng minh riêng ở mục 5.1.

## 2. Sơ đồ

```mermaid
flowchart LR
  subgraph N[Nguồn, file ở máy chủ]
    E[events 3.961 file<br/>12,0 GB JSON]
    T[Tải thử: three-sixty<br/>426 file, 3,2 GB]
    K[Tải thử: tracking<br/>20 trận, 1,8 GB]
  end
  subgraph B[Lớp lô: Spark trên YARN]
    P[Gộp file nhỏ<br/>NDJSON.gz] --> BR[(HDFS Bronze<br/>master dataset)]
    BR --> S1[Silver<br/>+ kiểm chất lượng]
    S1 --> SV[(HDFS Silver<br/>Parquet)]
    SV --> S2[BQ1, 2, 4, 5<br/>BQ3 theo phút, trận đã đá<br/>mức thường BQ3]
    S2 --> G[(HDFS Gold<br/>run_id + con trỏ)]
    BR --> MR[MapReduce<br/>phép đối chiếu]
  end
  subgraph L[Lớp luồng: hai app độc lập]
    R[Bộ phát lại] --> KE[[Kafka match.events]]
    KE --> SS[App speed-events<br/>BQ3 theo phút]
    KE --> AR[App archive-events<br/>ghi nguyên văn]
    SS -->|tin hỏng| DL[[Kafka match.dlq]]
    KT[[Kafka match.tracking]] -.-> ST[App speed-tracking<br/>tải thử]
  end
  E --> P
  E --> R
  T -.-> P
  K -.-> P
  K -.-> R
  R -.-> KT
  P -->|file hỏng| Q[(HDFS quarantine)]
  AR -->|trận vừa đá| BR
  G -->|mức thường, stream-static join| SS
  G -->|view lô, bằng chứng| C[(Cassandra 3 node)]
  SS -->|view luồng| C
  ST -.-> C
  G --> TR[Trino]
  SV --> TR
  C --> TR
  C --> D[Dashboard<br/>trước trận, trong trận, sức khoẻ]
  TR -->|câu hỏi tự do| D
```

Nét đứt là tải thử.

Một BQ đi qua hệ thống:

| | Lớp | Tính ở đâu | Dashboard đọc ở đâu |
|---|---|---|---|
| BQ1 làn vào vòng cấm | lô | Spark, Silver → Gold | Cassandra `pre_match_answer` |
| BQ2 vùng ép | lô, shuffle lớn nhất | Spark, ghép Pass với Pressure và Shot | Cassandra `bq2_zone` (luật chung, không theo đối thủ) |
| BQ3 thế trận | **cả hai lớp** | trận đang đá: Structured Streaming; trận đã đá: Spark; mức thường: Spark | Cassandra `bq3_minute_batch` nếu có trận ấy, không thì `bq3_minute` |
| BQ4 phạt góc | lô | Spark | Cassandra `pre_match_answer` |
| BQ5 đầu mối, bản đồ nhiệt | lô | Spark | Cassandra `pre_match_answer`, `player_grid`, `player_grid_ref` |
| Bằng chứng, bấm ra trận và pha | lô; trận đang đá thì luồng | Spark | Cassandra `evidence_match` → `bq_evidence`, `live_evidence` |
| Tải thử: tracking | luồng | Structured Streaming | Cassandra `player_load`; chỉ hiện tốc độ xử lý ở màn hình sức khoẻ |

Ba màn hình: **trước trận** (BQ1, 2, 4, 5), **trong trận** (BQ3, tỷ số), **sức khoẻ hệ thống** (độ trễ, tin hỏng, tin trễ bị bỏ, block thiếu bản sao, số chất lượng, tải thử tracking).

### 2.1. Lambda ở đây gồm những gì

| Phần của Lambda | Ở đây |
|---|---|
| Master dataset, chỉ ghi thêm | `/data/bronze/events` (lịch sử) và `/data/bronze/stream_events` (app `archive-events` ghi mọi tin, nguyên văn, kể cả tin hỏng và trùng) |
| Batch view | `bq3_minute_batch`: BQ3 theo phút cho mọi trận đã đá, tính lại từ đầu mỗi lần chạy lô |
| Real-time view | `bq3_minute`: trận đang đá |
| Truy vấn gộp | dashboard đọc bảng lô; không có trận ấy thì đọc bảng luồng |

- **Hai view không chồng nhau.** Mỗi trận chỉ lấy từ một view, nên không đếm đôi.
- **Mốc cắt `as_of`.** Trận đem phát lại đã có sẵn trong file lịch sử. Nếu không chặn thì bảng lô luôn có trận ấy và bảng luồng không bao giờ được dùng. Vì vậy job lô nhận `--as-of <ngày>` và chỉ ghi vào `bq3_minute_batch` các trận có `match_date` nhỏ hơn ngày ấy.
- Diễn đủ một vòng: chạy lô với `--as-of 2016-02-06` → phát trận 3754290 → chạy lô với `--as-of 2016-02-07`. Lần thứ hai lấy trận ấy từ `stream_events`, không lấy từ file lịch sử. Dashboard tự chuyển sang bảng lô.
- Đường lô tính lại từ tin nguyên văn: tự bỏ tin hỏng, tự khử trùng theo `event_id`, tự sửa Q01, dùng `period` và `timestamp` chứ không dùng `event_time`. Nhờ thế D13 so hai cách tính thật sự khác nhau.
- Hai app có checkpoint và offset riêng. Tắt app này không đụng tới app kia.
- App lưu trữ dùng sink file Parquet của Spark, trigger 60 giây, một file mỗi lần có tin. Trận tâm điểm ở tốc độ 90 ra 3 file. Đá thật thì khoảng 100 file mỗi trận: khi ấy phải thêm bước gộp, nay chưa có.
- Lô chỉ lấy một trận từ `stream_events` khi đã thấy tin hết hiệp 2. Trận lưu dở thì vẫn lấy từ file lịch sử.
- `bq3_minute_batch` chỉ có trận mà cả hai đội đã đá đủ 5 trận (1.317 trên 1.517), vì trước đó chưa có mức thường.
- Mốc `as_of` chỉ cắt `bq3_minute_batch`. Các bảng trước trận không cần: mỗi dòng đã chỉ dùng trận có ngày nhỏ hơn ngày đấu.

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

Cả chuỗi đã chạy trên đủ dữ liệu: Gold năm BQ khớp EDA (`results/pipeline/gold_check.csv`), công bố trong profile `publish`, một vòng Lambda với trận 3754290, dashboard nối cụm (`results/pipeline/check_dashboard.txt`).

**Chưa kiểm:** Spark History Server; chạy lại toàn bộ trên máy của người khác.

## 4. Quyết định

Bài là số bài trong trang bài giảng của môn.

### 4.1. Lưu trữ và lô

| Chọn | Đã loại | Vì sao | Bài |
|---|---|---|---|
| HDFS 1 NameNode + 3 DataNode, RF 3 | thư mục chung; MinIO | bám môn học; thấy được block, bản sao, tự vá. RF 3 trên 3 node chỉ là nhân bản: mất hai node vẫn đọc được, nhưng không tiết kiệm chỗ và không cho thấy data locality (mục 5.1) | 3.1, 3.3 |
| Mỗi worker là **một** container chạy cả DataNode và NodeManager | tách hai container | giống máy Hadoop thật; tắt container là mất một máy. Tên máy trùng nhau nên YARN đưa việc tới chỗ có dữ liệu | 2, 6 |
| Gộp file nhỏ thành NDJSON.gz, 32 file khoảng 32 MB | giữ 3.961 file; bzip2; SequenceFile; Avro; Parquet thẳng | xem 4.2 | 3.3 |
| Silver là Parquet, zstd | JSON; CSV; SequenceFile; Avro; ORC | BQ chỉ đọc vài cột trong hàng chục cột: cần định dạng theo cột, nên loại SequenceFile và Avro. ORC cũng theo cột; Parquet là mặc định của Spark. Còn 0,62 GB, đọc nhanh hơn JSON 9 lần | 3.3 |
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
- **SequenceFile, Avro** cũng gói được file nhỏ, nén và cắt được: đó là cách chuẩn của bài giảng. Loại vì: SequenceFile gần như chỉ Java đọc, MapReduce bằng Python phải giải mã thêm. Avro cần khai lược đồ ngay lúc nạp, mà 35 loại sự kiện có trường lồng khác nhau. NDJSON giữ nguyên bản gốc, mở bằng mắt được. Nếu nguồn đổi lược đồ thường xuyên thì Avro là lựa chọn đúng.
- Gộp không làm mất gì: mỗi dòng vẫn là một sự kiện đủ trường, chỉ thêm `match_id`. `_manifest.jsonl` ghi sha256, số dòng của từng file gốc.

### 4.3. Công bố Gold nguyên tử mà không cần Iceberg

1. Ghi mọi bảng vào `gold/<bảng>/run_id=<mã>/`. Bản cũ còn nguyên.
2. Chạy các luật chất lượng. Trượt luật chặn thì dừng: con trỏ không đổi, người dùng vẫn thấy bản cũ.
3. Nạp bản mới vào Cassandra (khoá có `run_id`), rồi đọc lại và đếm từng partition.
4. Đăng ký partition mới với Trino, rồi so số dòng Trino đếm với số dòng Gold.
5. Ghi file con trỏ tạm, rồi `FileContext.rename(..., OVERWRITE)` đè lên `gold/_pointer/current.json`. Đây là một thao tác nguyên tử của NameNode, đổi cùng lúc mọi bảng.
6. Đổi dòng `current_run` ở Cassandra.

- Trino đọc qua view ghép với con trỏ. Đã kiểm: đổi con trỏ là view trả bản mới ngay.
- **Bẫy đã gặp:** đổi con trỏ trước khi đăng ký partition thì view trả 0 dòng. Vì vậy bước 4 phải đứng trước bước 5.
- Đã thử: làm hỏng một bản Gold thật (một dòng dùng dữ liệu tương lai, thiếu một pha bằng chứng). D10, D11 trượt, `publish.py` từ chối, con trỏ đứng yên (`make -C infra test-gate`).
- `hdfs dfs -put -f` không nguyên tử: nó xoá rồi mới đổi tên. Đừng dùng cho con trỏ.
- HDFS và Cassandra là hai con trỏ, nên có thể lệch nhau vài giây. Dashboard đọc `run_id` một lần cho mỗi lần mở trang.
- Giữ 3 bản gần nhất.

Chuỗi này cần HDFS, YARN, Cassandra và Trino cùng sống, nên có profile riêng tên `publish` (mục 7).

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
| App lưu trữ tách khỏi app tính BQ3 | thêm một truy vấn trong cùng app | hai bên đọc độc lập thật: hỏng, sửa, chạy lại từng bên. Đây cũng là lý do có Kafka ở giữa | 5, 9 |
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

**Đối chiếu với lô.** Luồng ghi `match_totals` (sự kiện, đường chuyền, cú sút, xG, bàn) cho từng đội. Hết trận thì so với số lô tính từ `stream_events`: phải bằng nhau. Khi thiết kế, tôi so với số đếm từ JSON gốc: 0 lệch, kể cả khi có 1% tin trùng, 1% tin trễ, 0,1% tin hỏng, tắt broker, tắt máy chạy job.

### 4.6. Phục vụ

| Chọn | Đã loại | Vì sao | Bài |
|---|---|---|---|
| Cassandra 3 node, RF 3 | PostgreSQL; Redis; MongoDB; HBase | ba lý do: mọi màn hình đọc theo khoá biết trước; mất một node vẫn phục vụ giữa trận; thấy được quorum của bài Dynamo. **Không** phải vì ghi nhiều: một trận chỉ vài trăm dòng | 4.1–4.3 |
| Ghi và đọc `LOCAL_QUORUM` (W = 2, R = 2, N = 3) | `ONE`; `ALL` | R + W = 4 > 3: tập đọc chạm tập ghi. Mất một node vẫn chạy; mất hai node thì từ chối, không trả số có thể cũ | 4.2, 4.3 |
| Bảng thiết kế theo câu hỏi, chấp nhận chép | chuẩn hoá rồi join | Cassandra không join; mỗi màn hình đọc một partition | 4.1 |
| Trino, một node, cho câu hỏi tự do | Spark SQL; Presto | hỏi SQL ngay, không phải mở job; một câu đọc được cả HDFS lẫn Cassandra. Trino là nhánh do nhóm tác giả Presto tiếp tục | 4.6 |
| Metastore bằng file trên HDFS | Hive Metastore | đỡ hai container (metastore và CSDL), khoảng 1 GB RAM. Chỉ hợp khi một Trino dùng | 4.6 |
| Streamlit | Superset, Grafana | phải vẽ sân bóng và bấm từ ô bản đồ nhiệt ra danh sách pha | – |

**PostgreSQL đủ ở cỡ này.** Khoảng 0,7 triệu dòng bằng chứng, một máy PostgreSQL trả lời thừa nhanh, lại join được. Cassandra được chọn để hệ còn chạy khi mất node và để học đúng bài 4.3. Một CLB thật chỉ có một máy chủ thì nên dùng PostgreSQL.

**Trino trả lời ba câu mà bảng Cassandra không phục vụ:**

1. *Trận đang đá có bất thường với chính đối thủ này không?* Đỏ của phút này cao hơn bao nhiêu phần trăm số phút trong các trận trước của họ. Ghép `cassandra.football.bq3_minute` (đang chạy) với `lake.gold.bq3_minute_batch` (lịch sử trên HDFS).
2. *Ai vừa là đầu mối vừa đá phạt góc?* Ghép bằng chứng BQ5 với BQ4 theo `player_id`: nếu kèm riêng người ấy thì có phải đổi cả cách chống phạt góc.
3. *Mỗi giải ép ở đâu?* Đếm Pressure theo vùng và theo giải trên Silver, để xem luật chung của BQ2 có đứng ở từng giải.

- Câu 1 chạy khi trận đang phát thì phải bật thêm Trino trong profile `stream` (khoảng 1 GiB) và tắt tải thử tracking. Chưa kiểm.
- **Một node Trino không minh hoạ MPP.** Bài 4.6 dạy coordinator chia stage, task cho nhiều worker; ở đây một tiến trình làm cả hai vai. Đồ án chỉ dùng phần connector và phần SQL. Vẫn xem được cách cắt stage bằng `EXPLAIN (TYPE DISTRIBUTED)`.

**Bảng Cassandra theo truy vấn** (DDL đủ 13 bảng: `infra/cassandra/schema.cql`):

| Người dùng bấm | Bảng | Partition key | Clustering |
|---|---|---|---|
| Mở trận sắp đấu, xem mọi câu trả lời | `pre_match_answer` | `run_id, match_id, opponent_id` | `bq, rank, part` |
| Bấm một ô → các trận góp nhiều nhất | `evidence_match` | `run_id, bq, team_id` | `part, match_date ↓, match_id` |
| Bấm một trận → từng pha | `bq_evidence` | `run_id, bq, team_id` | `part, match_date ↓, match_id, period, event_index, event_id` |
| Bản đồ nhiệt một cầu thủ | `player_grid` | `run_id, team_id, player_id` | `match_date ↓, match_id, gx, gy` |
| Lưới của người cùng vị trí, cạnh bản đồ nhiệt | `player_grid_ref` | `run_id, match_id, opponent_id` | `player_id`; một dòng là 96 ô |
| Vùng ép (BQ2), luật chung | `bq2_zone` | `run_id` | `scope, zone` |
| Một trận đã đá, theo phút | `bq3_minute_batch` | `run_id, match_id` | `period ↓, minute ↓` |
| Trận đang đá, theo phút | `bq3_minute` | `replay_id, match_id` | `period ↓, minute ↓` |
| Bằng chứng của phút đang báo | `live_evidence` | `replay_id, match_id` | `period, minute, event_index, event_id` |

`bq2_zone.zone`: 0–7 là tám vùng; 10 = dải 0–30, 11 = 30–70, 12 = 0–20 (18 m gần khung thành). Có cả cột cú sút lẫn cột xG.
`bq3_minute_batch.source`: `history` hoặc `stream_archive`.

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
/data/bronze/stream_events/                      Parquet; key, value nguyên văn, partition, offset, giờ Kafka
/data/bronze/<loại>/_manifest.jsonl             file gốc, sha256, số dòng, lỗi
/data/quarantine/<loại>/<file gốc>              nguyên bản, chưa vá
/data/silver/events/competition_id=NN/          Parquet zstd, 0,63 GB, 30 file
/data/silver/{freeze_frame,tracking,matches,players}/
/data/gold/<bảng>/run_id=<mã>/
/data/gold/_pointer/current.json                con trỏ, một dòng JSON
/data/gold/dq_result/run_id=<mã>/               kết quả từng luật
/data/checkpoint/<truy vấn>/
```

- Trong mỗi file Silver, xếp theo `season_id, match_id, event_index`: đọc một mùa bỏ qua được phần lớn row group, và thứ tự trong trận còn nguyên.
- `run_id` = ngày giờ UTC + 8 ký tự đầu của commit dữ liệu.
- Bronze không sửa, không xoá. Sửa luật thì tính lại Silver từ Bronze.
- three-sixty: không BQ nào dùng (lý do ở `bq.md`). Giữ nó làm tải thử và cho hai ca lỗi thật (D1, D9).

### 5.1. Phân tán ở đâu?

Hai việc khác nhau, hay bị gộp làm một:

| | Nhân bản | Chia nhỏ (phân mảnh) |
|---|---|---|
| Để làm gì | chịu lỗi | chứa được nhiều hơn một máy, làm song song |
| HDFS RF 3, 3 DataNode | có: mỗi node giữ **đủ** mọi block | block có chia, nhưng node nào cũng có hết: không thấy |
| Cassandra RF 3, 3 node | có: mỗi node giữ **đủ** mọi dòng | vòng băm có chia, nhưng không thấy |
| Kafka RF 3, 3 broker | có: mỗi broker giữ đủ mọi partition | leader chia đều cho ba broker: thấy được |
| Spark, MapReduce | không | có: task và partition nằm rải trên ba worker |

Phần lưu trữ vì vậy phải chứng minh riêng, bằng RF 1 (chỉ dùng để đo, xoá sau đó):

- **S1.** Chép Silver sang RF 1. Đếm block mỗi DataNode: ba phần rời nhau, cộng lại đủ. Chạy cùng một job trên hai bản: bản RF 3 mọi task đều data-local; bản RF 1 phải chọn máy, hoặc đọc qua mạng.
- **S2.** Một file 1 GiB RF 1 thành 8 block rải trên các DataNode. Tắt một node thì mất đúng các block của nó.
- **S3.** Keyspace RF 1 ở Cassandra: `nodetool getendpoints` cho mỗi khoá đúng một node; ở RF 3 thì cả ba. Tắt một node thì chỉ mất một phần khoá.

Mọi phép đo Spark ghi thêm số task theo máy và số byte shuffle đọc từ máy khác, lấy từ event log. Cách làm ở `test-matrix.md`.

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
| D13 | Luồng = lô cho trận vừa phát, cả hai từ cùng một dòng tin | `match_totals` 0 lệch; `bq3_minute` = `bq3_minute_batch`, 82 trên 82 dòng | báo |

Đếm dòng BQ3 của trận tâm điểm: `bq3_focus_timeline.csv` có **180 dòng** (2 đội × 90 phút), trong đó **164 chấm được** (bỏ 4 phút đầu mỗi hiệp). Bảng Cassandra nhìn từ đội nhà nên có 82 dòng; đổi dấu thì ra 164.

Cộng số thực song song cho kết quả lệch ở chữ số cuối. So xG phải cho dung sai 1e-9 tương đối.

## 7. Tài nguyên

### RAM

Bốn profile, mỗi lúc một profile. Cột "đo" là tổng `docker stats` cao nhất khi đang chạy việc thật. Chi tiết: `results/pipeline/ram_peak.csv`.

| Profile | Dùng khi |
|---|---|
| `batch` | nạp Bronze, tính Silver, các phép đo M |
| `publish` | tính Gold → kiểm chất lượng → nạp Cassandra → đăng ký Trino → đổi con trỏ, trong một lần, không đổi profile giữa chừng |
| `stream` | phát trận, BQ3, lưu trữ |
| `serve` | xem dashboard trước trận, hỏi Trino |

| Dịch vụ | Giới hạn | batch | publish | stream | serve |
|---|---|---|---|---|---|
| NameNode | 640 MB | 0,2 GiB | 0,2 GiB | 0,2 GiB | 0,2 GiB |
| ResourceManager | 640 MB | 0,3 | 0,3 | 0,3 | – |
| 3 worker | 3.200 / 2.048 / 2.560 / 640 MB mỗi máy | phần còn lại | 4,3 | 5,0 | 0,5 |
| client (driver hoặc bộ phát lại) | 1.536 / 1.536 / 768 / 768 MB | dưới 1,5 | 0,5 | 0,5 | 0 |
| 3 Kafka | 640 MB mỗi máy | – | – | 1,1 | – |
| 3 Cassandra | 1.200 MB mỗi máy | – | 2,5 | 2,4 | 2,3 |
| Trino | 2.560 MB | – | 1,7 | – | 0,7 |
| Dashboard | 384 MB | – | – | 0,1 | 0,1 |
| **Tổng đo** | | **8,5 GiB** | **9,4 GiB** | **9,6 GiB** | **3,8 GiB** |
| Tổng giới hạn | | 12,1 GiB | 14,8 GiB | 15,3 GiB | 9,6 GiB |

- Đích là tổng đo không quá 13 GB: cả bốn profile đều đạt.
- `publish`: 9,4 GiB lúc nạp Cassandra cùng một câu Trino lớn; chạy trọn chuỗi Gold thì đỉnh 9,5 GiB, ở job BQ5.
- `batch`: đo lúc Silver events trên đủ dữ liệu. `serve`: đo lúc không tải.
- `stream`: số trong bảng là một trận events, một trận tracking, thêm một job lô nhỏ. Hai app `speed-events` và `archive-events` thì đỉnh 7,7 GiB.
- Tổng giới hạn của `publish` và `stream` vượt 13 GB nhưng vẫn dưới RAM của máy (15,7 GiB). Giới hạn là lưới an toàn, không phải mức dùng.
- Không có swap: vượt giới hạn là container bị tắt. Đừng chạy EDA nặng cùng lúc với `batch`, `publish` hoặc `stream`.

**`publish`, một worker:** `WORKER_MEM=2048m`, `NM_MEM_MB=1536`, `NM_VCORES=2`, client `1536m`. Spark client mode, driver 768 MB (640 MB trong container 1.024 MB thì job BQ5 bị tắt giữa chừng, mã 137), 2 executor một core, mỗi executor 1.024 + 512 MB; worker còn lại chứa Application Master.

**`stream`, chỗ cho ba app:** nâng `NM_MEM_MB` từ 2.048 lên 2.560, giữ `WORKER_MEM`.

| App | Application Master | Executor |
|---|---|---|
| `speed-events` | 1.024 MB | 1 × 1.536 MB |
| `archive-events` (chỉ JVM, không có Python) | 768 MB (512 + 256) | 1 × 768 MB (512 + 256) |
| `speed-tracking`, chỉ bật khi thử tải | 1.024 MB | 1 × 1.536 MB |

Lý do nâng: mất một worker thì hai app đầu vẫn xếp vừa hai máy còn lại, xếp kiểu nào cũng vừa. Ở mức 2.048 thì có cách xếp làm executor của BQ3 hết chỗ.

### Đĩa

Còn trống 22 GB, đo sau khi đã có dữ liệu gốc và mọi image.

| Khoản | Ba bản |
|---|---|
| Bronze | 4,9 GB (events 3,1; three-sixty 1,3; tracking 0,5) |
| Silver | 3,3 GB (events 1,9; freeze_frame 0,8; tracking, bảng phụ khoảng 0,6, ước lượng) |
| Gold, 3 bản gần nhất | 0,42 GB |
| Checkpoint, log, thư mục tạm | 0,3 GB |
| Kafka | trần 3,8 GB; dùng thật khoảng 0,6 GB |
| Cassandra | 0,3 GB dữ liệu, thêm tới khoảng 1 GB commit log |
| Shuffle, spill, dữ liệu tạm của phép đo (kể cả bản RF 1, file 1 GiB) | 3 GB |
| **Cộng, tính trần Kafka** | **khoảng 17 GB**, còn 5 GB |

- Dựng xong image thì có thể xoá `apache/hadoop:3.4.1` để lấy lại chỗ.
- YARN tự ngừng dùng ổ đĩa đầy trên 90%, tính cả phần hệ điều hành để dành. Ngưỡng đặt 99%, kèm điều kiện còn trống ít nhất 4 GB.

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
Lớp lô còn sửa được sai của lớp luồng: công thức BQ3 sai thì sửa rồi chạy lại từ master dataset, `bq3_minute_batch` đúng lại cho mọi trận.
Cái giá là một logic viết hai lần. Ta giới hạn nó ở BQ3 và bảng tổng, và D13 so hai bên sau mỗi trận.
Hai view phủ hai phần rời nhau: trận đã đá lấy từ lô, trận đang đá lấy từ luồng. Lô còn thêm một vai: cho mức thường để luồng so. (Bài 9)
Nói thẳng: BQ3 chạy được bằng Kappa, vì một mùa chỉ 5,3 triệu sự kiện. Lambda hợp hơn vì bốn BQ kia vốn là việc của lô, và lịch sử đến dưới dạng file, không phải dòng.

**Vì sao Kafka ở giữa, không đọc thẳng file?**
Không phải vì tốc độ của event. Vì khi job luồng chết, dữ liệu vẫn ở đó. Đã thử: tắt máy chạy job giữa trận, khoảng 2 phút 20 giây sau job tự chạy ở máy khác và đủ số. Và vì có hai bên đọc thật: `speed-events` tính BQ3, `archive-events` ghi master dataset. Mỗi app có offset riêng; tắt app lưu trữ thì BQ3 vẫn chạy, bật lại thì nó đọc tiếp từ chỗ dừng. Đọc thẳng file thì mỗi bên phải tự nhớ đã đọc tới đâu, và nguồn phải chờ bên chậm nhất. (Bài 5)

**Vì sao Cassandra, PostgreSQL không đủ à?**
Đủ, ở cỡ này. Cassandra có mặt vì đọc theo khoá, còn phục vụ khi mất một node, và cho thấy R + W > N. Không phải vì ghi nhiều. (Bài 4.1–4.3)

**Ba bản trên ba node thì phân tán chỗ nào?**
Lưu trữ thì chỉ là nhân bản. Tính toán mới chia thật: task chạy trên ba worker. Phần chia của lưu trữ được chứng minh bằng RF 1, xem mục 5.1.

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
2. **Thời gian lô.** Silver events 256 giây thành khoảng 7 giờ trên cùng 3 executor. Thêm máy thì giảm gần tỉ lệ, vì bước đọc JSON không phụ thuộc nhau.
3. **Nạp Cassandra.** 67 triệu dòng bằng chứng với 4.800 dòng mỗi giây là gần 4 giờ. Phải nạp thẳng SSTable hoặc bỏ bớt bằng chứng cũ.
4. **Shuffle và lệch khoá.** Barcelona chiếm 8,9% sự kiện, gấp 5,4 lần đội thứ hai. Gom theo đội thì một task làm lâu hơn hẳn: cần AQE skew join hoặc salting. Ở cỡ hiện tại AQE không can thiệp, vì ngưỡng mặc định là một partition từ 256 MB, mà cả Silver chỉ 623 MB. Nên đây là lập luận, không phải số đo.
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
| 4 BQ, hai câu dùng luồng | 5 BQ, lớp luồng chỉ còn BQ3 | theo bản chốt trong `bq.md` |
| Hai view lô và luồng ghép ở truy vấn | có thêm app lưu trữ, bảng BQ3 của lô, mốc `as_of` | để đúng là Lambda: có master dataset của luồng, hai view cùng một câu hỏi |
| 3 profile | 4 profile, thêm `publish` | bước công bố cần Spark, Cassandra và Trino cùng lúc |
| – | thêm three-sixty, SkillCorner | tải thử, không phục vụ BQ |
| Trino, Cassandra | giữ nguyên | đều đạt K7–K10 |

**Phần mở rộng, không phải lõi:** Iceberg (thay con trỏ tự viết), Airflow (thay script chạy tuần tự), Superset, Flink, Kubernetes, Wyscout. K-means bằng MLlib (bài 10) chỉ là phép đo M14, không phải một câu trả lời.
