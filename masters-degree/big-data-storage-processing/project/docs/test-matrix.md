# Ma trận thử

**Đã chạy hết. Kết quả: `results.md`; một dòng mỗi phép: `../results/bench/summary.csv`.** File này là thiết kế viết trước khi chạy: giả thuyết giữ nguyên, kể cả giả thuyết sai.

Ba bảng: chịu lỗi (F), phân mảnh (S), hiệu năng (M). Dựng cụm theo `infra-spec.md` trước.

## 1. Luật chung

- **Phép đúng hay sai chạy 1 lần.** Kết quả là đạt hoặc trượt, kèm bằng chứng. Trượt thì sửa rồi chạy lại, ghi cả lần trượt.
- **Phép đo thời gian chạy 3 lần**, ghi đủ ba số, báo trung vị kèm nhỏ nhất và lớn nhất. M11, M12 chạy 2 lần: ghi cả hai, không gọi là trung vị.
- Trước mỗi nhóm M chạy nháp một lần, không ghi. Lần đọc đầu chậm hơn vì cache của hệ điều hành chưa có gì.
- Mỗi lần chỉ đổi một biến. Không chạy EDA hay tải dữ liệu cùng lúc.
- Viết giả thuyết trước khi chạy. Sai giả thuyết thì giữ nguyên và giải thích.
- Đo thời gian của đúng phép tính, tách riêng khoảng 15–25 giây khởi động Spark.
- Kết quả phải đúng rồi mới nói nhanh: mỗi phép đều có số đối chiếu.
- Đầu ra: `results/bench/<mã>.csv` với cột `test, variant, rep, metric, value, unit, started_at`. Script: `bench/run_faults.sh`, `bench/run_perf.sh`.
- Cột "Đo thăm dò" là số chạy khi thiết kế, phần lớn **một lần**. Không dùng thay cho kết quả chính thức.

Mọi số ở đây là của cụm mô phỏng trên 4 core. Chúng cho thấy xu hướng, không cho thấy tốc độ của cụm thật.

### Ba số ghi ở mọi phép Spark

Để thấy việc có chia ra thật không, mỗi phép lấy từ event log:

| Số | Lấy ở đâu trong `SparkListenerTaskEnd` |
|---|---|
| số task và tổng giây chạy **theo từng máy** | `Task Info` → `Host`, `Launch Time`, `Finish Time` |
| số task theo mức gần dữ liệu | `Task Info` → `Locality` (`NODE_LOCAL`, `RACK_LOCAL`, `ANY`, `PROCESS_LOCAL`) |
| byte shuffle đọc từ máy khác, từ chính máy ấy | `Task Metrics` → `Shuffle Read Metrics` → `Remote Bytes Read`, `Local Bytes Read` |

- Bật: `spark.eventLog.enabled=true`, `spark.eventLog.dir=hdfs:///data/spark-logs`, `spark.eventLog.compress=false`, `spark.eventLog.rolling.enabled=false`. Hai khoá sau phải tắt tay, vì Spark 4 mặc định bật. Tạo thư mục trước.
- Đọc bằng `bench/parse_eventlog.py`: mỗi dòng một JSON.
- MapReduce: lấy `Data-local map tasks` và `Reduce shuffle bytes` trong phần đếm cuối job.
- Lưu `df.explain('formatted')` của mọi phép có join.

## 2. Chịu lỗi

Tắt bằng `docker kill` (mất điện), không phải `docker stop` (tắt êm).

| Mã | Phép thử | Giả thuyết | Cách làm | Đạt khi, và số ghi lại | Đo thăm dò | Lần | Phút |
|---|---|---|---|---|---|---|---|
| F1 | Mất một DataNode khi đang ghi và đọc | ghi, đọc vẫn xong; block thiếu bản sao rồi tự đủ | `-put` file 1 GiB; giây thứ 5 tắt tiến trình DataNode ở worker2; `-get` lại; bật lại | sha256 khớp; sau khi bật còn 0 block thiếu. Ghi số block thiếu theo thời gian | chỉ gộp trong F2: bản sao trung bình về 2,998 | 1 | 2,5 |
| F2 | Mất cả một máy khi Spark đang ghi Silver | executor mất, task chạy lại ở máy khác, chậm hơn, đủ dòng | Silver trên **50%** số file; giây thứ 35 kill worker2; so với bản không kill ở M1 | số dòng bằng manifest, `event_id` không trùng. Ghi giây, số task chạy lại, task theo máy | đủ dữ liệu: ghi 154 → 239 giây | 3 | 9 |
| F3 | Mất một NodeManager khi MapReduce đang chạy | map đã xong ở máy chết phải chạy lại, vì kết quả trung gian nằm ở đĩa máy ấy | tắt tiến trình NodeManager khi map được 50% | 10.555 khoá, tổng 2.973.962. Ghi số map chạy lại | chưa | 1 | 3 |
| F4 | Mất một Kafka broker giữa trận | ISR còn 2, leader mới được bầu, producer không lỗi | phát ở tốc độ 60; kill kafka2; 25 giây sau bật lại | producer 0 lỗi; `match_totals` 0 lệch; ISR về 3. Ghi batch chậm nhất | 0 lỗi trên 14.675 tin; 0 lệch (tắt bằng `stop`) | 3 | 7,5 |
| F5 | Mất hai broker | ghi bị từ chối: chọn nhất quán, bỏ sẵn sàng | nối ngay sau F4 lần cuối: kill hai broker 20 giây | producer phải chờ hoặc báo lỗi; bật lại thì gửi tiếp, 0 lệch | chưa | 1 | 1,5 |
| F6 | Tắt từng app luồng rồi bật lại | hai bên đọc độc lập; đọc tiếp từ checkpoint, không mất, không nhân đôi | cùng một lần phát `--raw-ts`: tắt `archive-events` 30 giây, bật; rồi tắt `speed-events` 30 giây, bật | tắt app này, app kia không chậm đi; cuối trận D13 khớp 82 trên 82 dòng; số `event_id` trong `stream_events` bằng số đã gửi | `speed-events`: 0 lệch; `archive-events`: chưa | 1 | 4 |
| F7 | Mất máy đang chạy driver của `speed-events` | YARN tự mở driver mới ở máy khác | tìm máy bằng `yarn application -status`; kill máy ấy | 0 lệch. Ghi giây tới `attempt 2`, giây tới khi đủ số | khoảng 80 giây; khoảng 2 phút 20 giây; 0 lệch | 2 | 8 |
| F8 | Tin hỏng, trùng, trễ | tin hỏng vào DLQ; tin trùng bị bỏ; tin trễ 40 giây vẫn được tính | đo kèm F4, M12 | DLQ bằng số tin hỏng đã gửi; bị bỏ vì trễ = 0 | 14 trên 14; 163 trên 163; 0 | kèm | 0 |
| F9 | Không sửa Q01 | Ball Receipt* cuối hiệp trễ hơn 15 phút nên bị watermark bỏ ở luồng; lô vẫn đủ | đo kèm F6 (phát `--raw-ts`) | `events` của luồng thiếu đúng số dòng Q01 của trận (1); BQ3 vẫn khớp | BQ3 khớp; tổng chưa so | kèm | 0 |
| F10 | Chạy lại pipeline; hỏng giữa chừng | cùng `run_id` cho cùng kết quả; D4 trượt thì con trỏ đứng yên | profile `publish`, bộ 380 trận: chạy hai lần; rồi cài lỗi để D4 trượt | tổng kiểm từng bảng Gold bằng nhau; con trỏ không đổi khi D4 trượt | đổi con trỏ: đạt; còn lại chưa | 1 | 4 |
| F11 | Mất NameNode | mọi lệnh HDFS lỗi; bật lại thì qua safe mode rồi đủ dữ liệu | kill, đợi 20 giây, bật | `HEALTHY`, số file không đổi. Ghi giây tới khi hết safe mode | 40 giây | 1 | 1,5 |
| F12 | Mất một, rồi hai node Cassandra | mất một: `QUORUM` chạy. Mất hai: `QUORUM` lỗi, `ONE` vẫn trả lời | kill cassandra3, đọc và ghi; kill cassandra2, đọc cả hai mức | đúng như giả thuyết; bật lại thì ba node `UN` | đúng cả ba | 1 | 2 |
| F13 | File gốc hỏng | job đi tiếp, file nằm ở quarantine, có lý do | đo kèm bước nạp three-sixty | 425 tốt, 1 cách ly, mã thoát 0 | đúng như vậy | kèm | 0 |

Cộng khoảng **43 phút**.

- Tắt riêng một tiến trình: `./c.sh exec worker2 bash -c 'kill -9 $(cat /tmp/hadoop-hadoop-datanode.pid)'`. Kiểm tên file bằng `ls /tmp/*.pid`. Bật lại: `hdfs --daemon start datanode`, `yarn --daemon start nodemanager`.
- Sau F1, F2, F3: đợi `fsck` hết block thiếu bản sao rồi mới sang phép kế.

## 3. Phân mảnh: dữ liệu có được chia không?

RF 3 trên 3 node làm mọi node có đủ mọi thứ, nên không thấy phần chia. Ba phép dưới dùng RF 1, mỗi phép một lần (riêng S1 đo thời gian 3 lần). Xong thì xoá.

| Mã | Phép thử | Giả thuyết | Cách làm | Ghi lại | Phút |
|---|---|---|---|---|---|
| S1 | Silver RF 1 so với RF 3 | RF 1: mỗi DataNode giữ một phần rời nhau, khoảng một phần ba. Bản RF 3 mọi task `NODE_LOCAL`; bản RF 1 có task phải đọc qua mạng, hoặc dồn việc về máy có dữ liệu | `hdfs dfs -D dfs.replication=1 -cp /data/silver/events /data/tmp/silver_rf1`; `fsck <đường dẫn> -files -blocks -locations`; chạy phép đếm của M3 trên cả hai | block và byte mỗi DataNode ở hai bản; task theo máy; task theo `Locality`; giây | 3 |
| S2 | Một file lớn thành nhiều block | 1 GiB = 8 block 128 MB, rải trên ba node; mất một node thì mất đúng các block của nó | ghi 1 GiB ngẫu nhiên bằng RF 1; `fsck -files -blocks -locations`; tắt DataNode ở một worker, `-get` | bảng block → node; lỗi khi đọc; bật lại thì sha256 khớp | 2 |
| S3 | Khoá Cassandra nằm ở đâu | RF 1: mỗi khoá đúng một node. RF 3: mỗi khoá cả ba. Mất một node: RF 1 mất một phần khoá, RF 3 không mất | keyspace `demo_rf1` với bảng giống `evidence_match`, nạp 98 đội; `nodetool getendpoints demo_rf1 evidence_match '<run_id>:<bq>:<team_id>'`; làm lại với `football`; tắt một node (chung với F12) | số khoá mỗi node; số khoá đọc được khi mất một node, ở `ONE` | 2 |

- S1: file Silver phần lớn nhỏ hơn 128 MB nên mỗi file một block. Muốn thấy một file nhiều block thì nhìn S2.
- S1 có thể ra "nhanh như nhau": mạng giữa các container là RAM. Số đáng nhìn là vị trí block và `Locality`, không phải giây.
- S2 cần client không nằm trên DataNode; container `client` đúng như vậy, nên block được rải.

## 4. Hiệu năng

| Mã | Phép đo | Giả thuyết | Cách làm | Ghi lại | Đo thăm dò | Lần | Phút |
|---|---|---|---|---|---|---|---|
| M1 | Tăng dữ liệu | thời gian tăng gần tuyến tính, phần khởi động không đổi | Silver trên 25%, 50%, 100% số file Bronze | giây; MB mỗi giây | 100%: 88–91 giây | 3 | 9 |
| M2 | Tăng core | 1 → 3 executor nhanh lên gần 3 lần | đếm đường chuyền trên 50% Bronze với 1, 2, 3 executor × 1 core | giây; tăng tốc; hiệu suất | đủ dữ liệu, 3 executor: 33 giây | 3 | 7,5 |
| M3 | JSON với Parquet | Parquet nhanh hơn 5 lần trở lên vì chỉ đọc vài cột | cùng phép đếm trên Bronze và Silver | giây; byte đọc vào | 33,1 và 3,7 giây | 3 | 3 |
| M4 | File nhỏ với file gộp | nạp chậm hơn nhiều; NameNode giữ nhiều mục hơn; đọc bằng Spark chậm hơn ít | 400 trận: 400 file gốc (RF 1) và 4 file `.gz`. **Nạp 1 lần, đọc 3 lần.** Thêm một lần MapReduce để thấy 400 map | giây nạp; giây đọc; số file, block, partition | nạp 120 và 15 giây; đọc 3,3 và 2,6 giây | 1 / 3 | 4,5 |
| M6 | **Join của BQ2**: theo khoảng thời gian, so với join bằng theo ô 5 giây | join khoảng chỉ có khoá bằng là trận và hiệp, nên ghép mọi cặp trong hiệp rồi mới lọc; ô 5 giây giảm số cặp hàng trăm lần | 2.423.227 đường chuyền (mọi trận) ghép Pressure của đối thủ. A: `match_id, period` và `t_ép` trong [t − 5.000, t]. B: thêm khoá `floor(t/5000)`, mỗi Pressure nhân ra ô của nó và ô kế tiếp | giây; số dòng ra của toán tử Join **trước** khi lọc; byte shuffle đọc từ xa; hai cách cùng kết quả; ở dải x < 30 của bốn giải phải ra 45.335 và 113.490 | chưa. Ước lượng khoảng 400 triệu cặp so với 1–2 triệu | 3 | 4,5 |
| M9 | MapReduce với Spark | Spark nhanh hơn; với việc một bước thì không cách xa | cùng phép đếm trên Bronze: MapReduce Python, Spark RDD Python; DataFrame lấy từ M3 | giây tổng; byte ghi đĩa trung gian | 86–103; 35; 33 giây (hai số sau chưa gồm khởi động) | 3 | 7 |
| M10 | Spark với một máy | ở 12 GB, DuckDB thắng rõ | cùng phép đếm: DuckDB 4 luồng, giới hạn 8 GB RAM, trên JSON gốc và Parquet | giây | 9,5 và 0,1 giây | 3 | 1,5 |
| M11 | Tải luồng, tracking | độ trễ giữ đều tới một ngưỡng, rồi tồn đọng tăng dần | 20 trận; 3 mức: 2.000; 5.000; 10.000 khung mỗi giây, mỗi mức 90 giây | vào, ra mỗi giây; batch p50, p95; tin tồn; RAM | 1.520 khung/giây chạy êm với 1 executor 2 core; dồn 5.000–7.400 khung/giây với 3 executor | 2 | 11 |
| M12 | Tải luồng, events, cả hai app | nhiều trận cùng lúc không làm chậm BQ3 | 1 và 12 trận ở tốc độ 60 | batch p95; trễ từ lúc vào Kafka tới lúc có trong Cassandra | một trận, tốc độ 90, chỉ BQ3: batch 1,1–3,0 giây | 2 | 7 |
| M13 | Truy vấn phục vụ | Cassandra dưới 100 ms, Trino vài trăm ms trở lên | một lượt, 200 lần mỗi câu: câu trả lời trước trận, bằng chứng, phút BQ3; 20 lần mỗi câu trong ba câu Trino | p50, p95 | p95: 41 ms cho 733 dòng, 4 ms cho BQ3 | 1 | 1 |
| M14 | K-means, có và không giữ dữ liệu trong RAM | thuật toán lặp hưởng lợi từ `cache()`: 10 vòng thì không cache phải đọc lại Parquet 10 lần | chỗ nhận bóng thành công (`x, y`) của bốn giải, k = 8, 10 vòng, `seed` cố định | giây mỗi vòng; byte đọc vào; tổng bình phương sai lệch | chưa | 3 | 5 |

Cộng khoảng **61 phút**.

Ghi chú từng phép:

- **M2.** Không đo 4 executor: cộng driver là 5 tiến trình trên 4 core, kết quả nói về tranh chấp chứ không nói về mở rộng.
- **M6.** Đọc số cặp ở `number of output rows` của toán tử Join trong Spark UI hoặc `explain` sau khi chạy. Nếu Spark đưa điều kiện thời gian vào trong join thì số ấy là sau lọc: khi đó đếm cặp bằng một job riêng. Đặt `spark.sql.autoBroadcastJoinThreshold=-1` cho cả hai để so công bằng. Tổng 158.825 đường chuyền x < 30 nằm trong `bq2_band.csv`.
- **M9.** Cho MapReduce `mapreduce.job.running.map.limit=3` để cùng mức song song với 3 executor.
- **M10.** Hai bên khác nhau: DuckDB đọc đĩa cục bộ với 4 luồng; Spark đọc HDFS với 3 executor.
- **M11.** Bộ phát lại phải đọc file theo dòng và trộn theo thời gian. Nạp hết 20 trận vào RAM sẽ vượt giới hạn của `client`. Tắt `archive-events` khi đo.
- **M12.** Trễ đầu cuối = giờ ghi Cassandra (`writetime`) trừ giờ tin vào Kafka. Không so với `event_time`, vì đó là giờ giả lập.
- **M14. Bẫy:** `KMeans` của MLlib tự `persist` khi thấy dữ liệu vào chưa được cache (đã xem mã nguồn 4.0.1), nên có hay không `cache()` gần như bằng nhau. Vì vậy đo hai thứ:
  1. MLlib `KMeans(maxIter=10, tol=0)` gọi có và không `cache()`: dự đoán không khác nhau.
  2. Vòng lặp K-means viết tay bằng DataFrame, 10 vòng, có và không `cache()`: dự đoán khác rõ từ vòng 2.

  M14 **chỉ là phép đo** cho bài 7 và bài 10. Không đưa cụm tìm được vào câu trả lời nào, và không đặt tên cụm như một phát hiện.

### Đã bỏ khỏi ma trận

| Phép | Vì sao | Còn dùng gì |
|---|---|---|
| M5 gzip với bzip2 | quyết định đã chốt, đo lại không đổi gì | số thăm dò: ghi Silver 14,1 và 37,9 giây; 101 và 80 MB cho 400 trận |
| M6 cũ, broadcast với sort-merge trên three-sixty | không gắn với BQ nào | số thăm dò: 8,4 và 16,8 giây |
| M7 join lớn với lớn trên three-sixty | không gắn với BQ nào; M6 mới là join lớn có ích | số thăm dò: 22–24 giây cho 21,6 triệu dòng ghép 13,9 triệu |
| M8 lệch khoá | AQE không kích hoạt: ngưỡng mặc định 256 MB mỗi partition, cả Silver chỉ 623 MB | lập luận trong `architecture.md` mục 8: Barcelona chiếm 8,9% sự kiện |

### Khác với thiết kế khi chạy thật

- F4, F5: tắt broker ở giây 12, không phải giữa trận. Ở tốc độ 60, giây 47–65 là nghỉ giữa hiệp, không có tin nào để thử.
- F3: thêm cách "reduce đợi hết map".
- F10: tính lại trọn Gold vào `run_id` nháp rồi so dấu băm với bản đang công bố; không công bố bản nháp.
- S3, F12: 80 khoá, không phải 98: BQ1 có 80 đội.
- M4: thêm 400 file `.gz` cùng nội dung với 4 file gộp, để chỉ đổi đúng một biến là số file.
- M11: tốc độ thật là 1.513; 3.770; 7.100 khung mỗi giây, vì khoảng một phần tư khung là rỗng và không được phát.

## 5. Lịch chạy

| Phần | Phút |
|---|---|
| F | 43 |
| S | 7 |
| M | 61 |
| Đổi profile, khởi động, chờ hồi phục ngoài phép đo | khoảng 10 |
| **Cộng** | **khoảng 2 giờ** (ước lượng) |

Thứ tự, để mỗi profile chỉ bật một lần:

1. **`batch`, khoảng 65 phút:** M1 → M3 → S1 → M2 → M4 → M6 → M9 → M10 → M14, rồi F2, S2, F1, F3, F11.
2. **`publish`, khoảng 5 phút:** F10.
3. **`stream`, khoảng 42 phút:** M12 (kèm F8) → M11 → F4, F5 → F6 (kèm F9) → F7.
4. **`serve`, khoảng 5 phút:** M13 → S3 → F12.

- Chạy nền bằng script, ghi log từng phép. Một phép quá 3 lần thời gian dự kiến thì dừng, ghi `timeout`.
- Phép F làm sau phép M trong cùng profile, để lỗi không làm bẩn số đo.
- Thiếu giờ thì ưu tiên: F2, F4, F6, F7, F10; S1, S3; M2, M3, M4, M6, M9, M10, M11.

## 6. Trình bày kết quả

- M1, M2, M11: đường, có khoảng nhỏ nhất–lớn nhất. M2 vẽ thêm đường tăng tốc lý tưởng.
- Các phép so hai, ba cách: chấm ngang, ghi số ở đầu.
- S1, S3: ba cột, mỗi cột một node, tô phần dữ liệu node ấy giữ; đặt RF 1 cạnh RF 3.
- F4, F6, F7: một trục thời gian cho mỗi phép, đánh dấu lúc tắt, lúc bật, lúc đủ số.
- Mỗi phép Spark kèm một dòng nhỏ: task mỗi máy, phần trăm shuffle đọc từ xa.
- Mỗi hình một câu tiêu đề nói kết luận, kể cả khi kết luận là "Spark chậm hơn một máy".
