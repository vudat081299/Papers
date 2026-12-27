# Ma trận thử

Hai bảng: chịu lỗi (F) và hiệu năng (M). Dựng cụm theo `infra-spec.md` trước.

## 1. Luật chung

- Mỗi phép chạy **3 lần**, ghi đủ ba số, báo trung vị kèm nhỏ nhất và lớn nhất. Không bỏ số xấu.
- Trước mỗi nhóm M chạy nháp một lần, không ghi. Lần đọc đầu chậm hơn vì cache của hệ điều hành chưa có gì.
- Mỗi lần chỉ đổi một biến. Không chạy EDA hay tải dữ liệu cùng lúc.
- Viết giả thuyết trước khi chạy. Sai giả thuyết thì giữ nguyên và giải thích.
- Đo thời gian của đúng phép tính, tách riêng khoảng 15–25 giây khởi động Spark.
- Kết quả phải đúng rồi mới nói nhanh: mỗi phép đều có số đối chiếu.
- Đầu ra: `results/bench/<mã>.csv` với cột `test, variant, rep, metric, value, unit, started_at`. Script: `bench/run_faults.sh`, `bench/run_perf.sh`.
- Lưu kế hoạch thực thi của các phép có join (`df.explain('formatted')`) và ảnh Spark UI.
- Cột "Đo thăm dò" là số tôi đã chạy khi thiết kế, phần lớn **một lần**. Không dùng thay cho kết quả chính thức.

Mọi số ở đây là của cụm mô phỏng trên 4 core. Chúng cho thấy xu hướng, không cho thấy tốc độ của cụm thật.

## 2. Chịu lỗi

Tắt bằng `docker kill` (mất điện), không phải `docker stop` (tắt êm). Tên container: `matchlab-worker2-1`…

| Mã | Phép thử | Giả thuyết | Cách làm | Ghi lại | Đạt khi | Đo thăm dò | Phút × 3 |
|---|---|---|---|---|---|---|---|
| F1 | Mất một DataNode khi đang ghi và đọc | ghi, đọc vẫn xong; block thiếu bản sao rồi tự đủ | `hdfs dfs -put` file 1 GB; giây thứ 5 tắt tiến trình DataNode ở worker2; `-get` lại; bật lại | thời gian; sha256; số block thiếu bản sao theo thời gian | sha256 khớp; sau khi bật lại còn 0 block thiếu | chỉ thử gộp trong F2: bản sao trung bình về 2,998 | 2,5 × 3 |
| F2 | Mất cả một máy khi Spark đang ghi Silver | executor mất, task chạy lại ở máy khác, chậm hơn, đủ dòng | giây thứ 75 của Silver: kill worker2 | thời gian; số task chạy lại; số dòng; tổng xG | 13.911.986 dòng, `event_id` không trùng | bước ghi 154 → 239 giây; đủ dòng | 5 × 3 |
| F3 | Mất một NodeManager khi MapReduce đang chạy | map đã xong ở máy chết phải chạy lại, vì kết quả trung gian nằm ở đĩa máy ấy | tắt tiến trình NodeManager khi map được 50% | số map chạy lại; thời gian | 10.555 khoá, tổng 2.973.962 | chưa | 3 × 3 |
| F4 | Mất một Kafka broker giữa trận | ISR còn 2, leader mới được bầu, producer không lỗi | phát trận ở tốc độ 60; kill kafka2; 25 giây sau bật lại | số tin lỗi; ISR; độ trễ batch lớn nhất | producer 0 lỗi; `match_totals` 0 lệch; ISR về 3 | 0 lỗi trên 14.675 tin; 0 lệch (tắt bằng `stop`) | 2,5 × 3 |
| F5 | Mất hai broker | ghi bị từ chối, vì ISR 1 < 2: chọn nhất quán, bỏ sẵn sàng | như F4, kill hai broker | lỗi của producer; số tin chờ | có lỗi `NOT_ENOUGH_REPLICAS` hoặc mất quorum controller; bật lại thì gửi tiếp, 0 lệch | chưa | 2 × 3 |
| F6 | Tắt job luồng rồi bật lại | đọc tiếp từ checkpoint, không mất, không nhân đôi | phát ở tốc độ 60; `yarn application -kill`; đợi 30 giây; nộp lại cùng checkpoint | thời gian đuổi kịp; số lệch | `match_totals` 0 lệch; BQ3 khớp 180 dòng | 0 lệch | 3 × 3 |
| F7 | Mất máy đang chạy driver của job luồng | YARN tự mở driver mới ở máy khác | tìm máy bằng `yarn application -status`; kill máy ấy | giây tới khi `attempt 2` chạy; giây tới khi đủ số | attempt 2 `RUNNING`; 0 lệch | khoảng 80 giây có driver mới, khoảng 2 phút 20 giây đủ số; 0 lệch | 4 × 3 |
| F8 | Tin hỏng, trùng, trễ | tin hỏng vào DLQ; tin trùng bị bỏ; tin trễ 40 giây vẫn được tính | bật sẵn trong bộ phát lại; đếm ở mọi phép luồng | số tin DLQ; số trùng bị bỏ; số bị watermark bỏ | DLQ = số tin hỏng đã gửi; bị bỏ vì trễ = 0 | 14 trên 14; 163 trên 163; 0 | 0 |
| F9 | Không sửa Q01 | Ball Receipt* cuối hiệp trễ hơn 15 phút nên bị watermark bỏ | phát 3754290 với `--raw-ts`, so với bản có sửa | số dòng bị bỏ; `events` lệch | lệch đúng bằng số dòng Q01 của trận (1) | BQ3 vẫn khớp khi không sửa; tổng chưa so | 2 × 3 |
| F10 | Chạy lại pipeline | cùng `run_id` cho cùng kết quả; hỏng giữa chừng thì người dùng vẫn thấy bản cũ | bộ 380 trận: chạy hai lần; rồi cài lỗi để D4 trượt | tổng kiểm của từng bảng Gold; giá trị con trỏ | tổng kiểm bằng nhau; con trỏ không đổi khi D4 trượt | đổi con trỏ: đạt; phần còn lại chưa | 4 × 3 |
| F11 | Mất NameNode | mọi lệnh HDFS lỗi; bật lại thì qua safe mode rồi đủ dữ liệu | kill, đợi 20 giây, bật | giây tới khi hết safe mode; `fsck` | `HEALTHY`, số file không đổi | 40 giây | 1,5 × 3 |
| F12 | Mất một, rồi hai node Cassandra | mất một: `QUORUM` chạy. Mất hai: `QUORUM` lỗi, `ONE` vẫn trả lời | kill cassandra3, đọc và ghi; kill cassandra2, đọc cả hai mức | kết quả từng mức; độ trễ | đúng như giả thuyết; bật lại thì ba node `UN` | đúng cả ba | 2 × 3 |
| F13 | File gốc hỏng | job đi tiếp, file nằm ở quarantine, có lý do | nạp three-sixty | nội dung `_manifest.jsonl` | 425 tốt, 1 cách ly, mã thoát 0 | đúng như vậy | có sẵn ở bước nạp |

Cộng: 31,5 phút × 3, khoảng **95 phút** cả chờ hồi phục.

- F2 và F7 tắt cả máy, nên mất DataNode và NodeManager cùng lúc. F1 và F3 chỉ tắt một tiến trình: `./c.sh exec worker2 bash -c 'kill -9 $(cat /tmp/hadoop-hadoop-datanode.pid)'` (NodeManager: `hadoop-hadoop-nodemanager.pid`; kiểm tên bằng `ls /tmp/*.pid`). Bật lại bằng `hdfs --daemon start datanode`.
- Sau F1, F2, F3: đợi `fsck` hết block thiếu bản sao rồi mới sang phép kế.

## 3. Hiệu năng

| Mã | Phép đo | Giả thuyết | Cách làm | Ghi lại | Đo thăm dò | Phút × 3 |
|---|---|---|---|---|---|---|
| M1 | Tăng dữ liệu | thời gian tăng gần tuyến tính, phần khởi động không đổi | Silver trên 25%, 50%, 100% số file Bronze | giây; MB mỗi giây | 100%: 88–91 giây (bộ cấu hình `batch`) | 3,5 × 3 |
| M2 | Tăng core | 1 → 3 executor nhanh lên gần 3 lần; 4 thì chững vì hết core | đếm đường chuyền từ Bronze, 1, 2, 3, 4 executor × 1 core | giây; tăng tốc; hiệu suất | 3 executor: 33 giây | 4 × 3 |
| M3 | JSON với Parquet | Parquet nhanh hơn 5 lần trở lên vì chỉ đọc 4 cột | cùng phép đếm trên Bronze và Silver | giây; byte đọc vào | 33,1 và 3,7 giây | 1 × 3 |
| M4 | File nhỏ với file gộp | nạp chậm hơn nhiều; đọc chậm hơn; NameNode giữ nhiều mục hơn | 400 trận: 400 file gốc (RF 1) và 4 file `.gz` | giây nạp; giây đọc; số file, block; số partition; heap NameNode | nạp 120 và 15 giây; đọc lần hai chỉ 3,3 và 2,6 giây | 3 × 3 |
| M5 | gzip với bzip2 | bzip2 nhỏ hơn, cắt được, nhưng đọc chậm hơn | 400 trận, hai bản nén | giây; byte; số partition | ghi Silver 14,1 và 37,9 giây; 101 và 80 MB | 2 × 3 |
| M6 | Broadcast với sort-merge | bảng một phía nhỏ thì broadcast nhanh hơn, không shuffle bảng lớn | `freeze_frame` 21,6 triệu dòng ghép Pressure 1,3 triệu dòng; đổi hint | giây; byte shuffle | 8,4 và 16,8 giây | 1 × 3 |
| M7 | Lớn với lớn | không broadcast được; shuffle theo cỡ dữ liệu | `freeze_frame` ghép toàn bộ events; `shuffle.partitions` 12, 48, 200 | giây; byte shuffle, spill | 22–24 giây với 12 | 2 × 3 |
| M8 | Lệch dữ liệu | task của Barcelona lâu nhất; AQE skew join hoặc salting kéo xuống | ghép events với chính bảng đếm theo `team_id` bằng sort-merge: tắt AQE; bật AQE; salting 8 | giây; task lâu nhất chia trung vị; byte lớn nhất mỗi task | chưa. Barcelona 8,9% sự kiện | 2 × 3 |
| M9 | MapReduce với Spark | Spark nhanh hơn khi có nhiều bước; với một bước thì gần nhau | cùng phép đếm trên Bronze: MapReduce Python, Spark RDD Python, Spark DataFrame | giây tổng; byte ghi đĩa trung gian | 86; 35; 33 giây (hai số sau chưa gồm khởi động) | 4 × 3 |
| M10 | Spark với một máy | ở 12 GB, DuckDB thắng rõ | cùng phép đếm: DuckDB 4 luồng, giới hạn 8 GB RAM, trên JSON gốc và Parquet | giây; RAM | 9,5 và 0,1 giây | 0,5 × 3 |
| M11 | Tải luồng, tracking | độ trễ giữ đều tới một ngưỡng, rồi tồn đọng tăng dần | 20 trận, 4 mức: 200; 2.000; 5.000; 10.000 khung mỗi giây, mỗi mức 90 giây | vào, ra mỗi giây; thời gian batch p50, p95; tin tồn; RAM | 1.520 khung/giây chạy êm với 1 executor 2 core; xử lý dồn 5.000–7.400 khung/giây với 3 executor | 8 × 3 |
| M12 | Tải luồng, events | nhiều trận cùng lúc không làm chậm BQ3 | 1, 4, 12 trận ở tốc độ 60 | thời gian batch p95; độ trễ từ lúc gửi tới lúc có trong Cassandra | một trận, tốc độ 90: batch 1,1–3,0 giây | 5 × 3 |
| M13 | Truy vấn phục vụ | Cassandra trả lời dưới 100 ms, Trino vài trăm ms trở lên | 200 lần mỗi câu: câu trả lời trước trận, bằng chứng, phút BQ3; cùng câu bằng Trino | p50, p95, p99 | p95: 41 ms cho 733 dòng, 4 ms cho 68 dòng, 4 ms cho BQ3 | 1 × 3 |

Cộng: 37 phút × 3 và khoảng 10 phút khởi động, đổi profile; khoảng **2 giờ**.

Ghi chú từng phép:

- **M2.** 4 executor cộng driver là 5 tiến trình trên 4 core, nên mức 4 đo cả sự tranh chấp. Cần tăng `NM_MEM_MB=3584` và `WORKER_MEM=3900m` chỉ cho mức này (tổng giới hạn thành 14,2 GiB), và xem `docker stats`.
- **M4.** Giả thuyết "đọc chậm hơn nhiều" có thể sai: Spark gom file nhỏ thành 22 partition. MapReduce thì không gom, nên chạy thêm một lần MapReduce trên 400 file để thấy 400 map.
- **M9.** Cho MapReduce `mapreduce.job.running.map.limit=3` để cùng mức song song với 3 executor. Số 86 giây ở trên chưa đặt giới hạn; có giới hạn thì khoảng 100 giây.
- **M10.** Nói rõ hai bên khác nhau: DuckDB đọc đĩa cục bộ với 4 luồng; Spark đọc HDFS với 3 executor.
- **M11.** Bộ phát lại phải đọc file theo dòng và trộn theo thời gian. Nạp hết 20 trận vào RAM sẽ vượt giới hạn của `client`. Đo trước xem bộ phát lại có gửi nổi 10.000 khung mỗi giây không (đo được 36.600 khi gửi hết tốc lực).
- **M12.** Trễ đầu cuối = giờ ghi Cassandra (`writetime`) trừ giờ tin vào Kafka. Không so với `event_time`, vì đó là giờ giả lập.

## 4. Lịch chạy

F và M cộng lại khoảng **3 giờ 35 phút** nếu chạy đủ 3 lần, vượt đích 3 giờ. Cách rút còn khoảng **2 giờ 50 phút** mà vẫn đủ ba lần mỗi phép:

| Gộp | Tiết kiệm |
|---|---|
| F1 làm trong lúc nạp Bronze của F10 | 7 phút |
| F9, F8 đo ngay trong các lần chạy M12 | 6 phút |
| F2 chạy trên 50% dữ liệu (kill ở giây 35) | 6 phút |
| M1 lấy mức 100% từ lần Silver chính thức | 5 phút |
| M9 dùng lại số DataFrame và RDD của M2, M3 | 4 phút |
| M11 bỏ mức 200 khung mỗi giây, đo ở M12 | 5 phút |
| M7 chỉ đo `shuffle.partitions` 12 và 200 | 2 phút |
| F5, F4 nối nhau trong một phiên phát | 5 phút |
| F12, M13 chung một lần bật `serve` | 4 phút |

Thứ tự, để chỉ đổi profile hai lần:

1. **`batch`, khoảng 80 phút:** M1 → M3 → M2 → M4 → M5 → M6 → M7 → M8 → M9 → M10, rồi F10, F1, F2, F3, F11.
2. **`stream`, khoảng 75 phút:** M12 (kèm F8, F9) → M11 → F4, F5 → F6 → F7.
3. **`serve`, khoảng 15 phút:** M13 → F12.

- Chạy nền bằng script, ghi log từng phép. Một phép quá 3 lần thời gian dự kiến thì dừng, ghi `timeout`.
- Phép F làm sau phép M trong cùng profile, để lỗi không làm bẩn số đo.
- Thiếu giờ thì ưu tiên: F2, F4, F6, F7, F10; M2, M3, M4, M6, M9, M10, M11.

## 5. Trình bày kết quả

- M1, M2, M11: đường, có khoảng nhỏ nhất–lớn nhất. M2 vẽ thêm đường tăng tốc lý tưởng.
- Các phép so hai, ba cách: chấm ngang, ghi số ở đầu.
- F4, F6, F7: một trục thời gian cho mỗi phép, đánh dấu lúc tắt, lúc bật, lúc đủ số.
- Mỗi hình một câu tiêu đề nói kết luận, kể cả khi kết luận là "Spark chậm hơn một máy".
