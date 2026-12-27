# Kết quả đo

Chạy đủ 27 phép của `test-matrix.md` trên cụm mô phỏng: một máy, 4 core, 15 GB RAM. Số cho thấy xu hướng, không cho thấy tốc độ của cụm thật.
Các phép chính thức chạy hết khoảng 2 giờ 40 phút, chưa kể đổi profile và chạy lại phép trượt.

- Nguồn: `../results/bench/<mã>.csv`, `summary.csv`. Dạng `a (b–c)`: trung vị, nhỏ nhất, lớn nhất của ba lần. `a và b`: hai lần.
- `spark_tasks.csv`: task theo máy, Locality, shuffle từ xa. `series.csv`: chuỗi thời gian để vẽ. `plan_m6.txt`: kế hoạch của hai cách join.
- Chạy lại: `bench/run_perf.sh [mã…]`, `bench/run_faults.sh [mã…]`.

## 1. Hiệu năng

| Mã | Đo gì | Kết quả | Giả thuyết |
|---|---|---|---|
| M1 | Silver trên 25%, 50%, 100% | 74,8 (71,4–77,2); 121,7 (121,5–122); 216 (212–216) giây | đúng |
| M2 | đếm với 1, 2, 3 executor | 31,6 (31,5–31,9); 17,2 (16,7–19,3); 13,0 (12,7–15,2) giây | sai một phần |
| M3 | JSON; Parquet | 23,4 (23,0–25,2); 1,75 (1,61–2,60) giây | đúng |
| M4 | nạp 400 file; 4 file gộp | 131; 14,3 giây (1 lần) | đúng |
| M4 | Spark đọc 400 file gz; 4 file gz | 3,60 (3,40–3,88); 5,39 (5,21–5,46) giây | sai |
| M4 | MapReduce 400 file; 4 file | 499; 22 giây (1 lần) | – |
| M6 | join theo khoảng; theo ô 5 giây | 5,15 (4,44–7,01); 4,19 (3,97–5,30) giây | sai một phần |
| M9 | MapReduce; Spark RDD, cả khởi động | 110 (108–111); 54 (51–54) giây | đúng |
| M10 | DuckDB trên JSON; trên Parquet | 9,25 (7,78–10,1); 0,19 (0,18–0,21) giây | đúng |
| M11 | tracking 1.513; 3.770; 7.100 khung/giây, batch p95 | 2,3 và 2,1; 3,1 và 2,6; 4,3 và 3,9 giây | chưa chạm ngưỡng |
| M12 | 1 trận; 12 trận, batch p95 | 3,1 và 2,8; 7,4 và 7,4 giây | sai |
| M13 | Cassandra, ba câu, p95 | 14,8; 17,2; 5,1 ms | đúng |
| M13 | Trino, ba câu, p50 | 288; 225; 441 ms | đúng |
| M14 | K-means viết tay, không cache; cache | 11,2 (10,3–18,6); 6,1 (5,6–9,5) giây | đúng |
| M14 | K-means MLlib, không cache; cache | 5,6 (4,9–14,5); 6,0 (5,8–8,0) giây | đúng |

- **M1.** Dữ liệu gấp 4, thời gian gấp 2,9. Phần tăng tỉ lệ với dữ liệu; khoảng 27 giây thì không. Khởi động Spark 16–18 giây ở mọi cỡ.
- **M2.** Nhanh 2,4 lần, hiệu suất 81%. 16 file gzip không cắt nhỏ được nên chia cho ba máy không đều; mỗi task cũng chậm đi khi driver và ba executor chung 4 core.
- **M3.** Parquet nhanh 13 lần vì chỉ đọc 49 MB, JSON phải đọc đủ 1.034 MB.
- **M4.** Nạp mất khoảng 0,31 giây mỗi file, dù file 3 MB hay 0,26 MB: chi phí nằm ở số file. NameNode giữ 800 mục thay vì 8. MapReduce mở một tiến trình cho mỗi file nên chậm 23 lần.
- **M6.** 399.999.440 cặp giảm còn 2.154.873 (186 lần), hai cách ra cùng dấu băm, đúng 45.335 và 113.490. Cả phép chỉ nhanh 1,2 lần, xem mục 5.
- **M9.** Cùng phép đếm, cùng ba tiến trình. MapReduce mở một container cho mỗi map, Spark dùng lại executor.
- **M10.** Ở 12 GB, một máy thắng: 9,25 giây so với 23,4 của Spark và 110 của MapReduce. Cụm có ích khi dữ liệu vượt một máy, hoặc khi cần sống qua lúc mất máy.
- **M11.** Không tồn tin ở cả ba mức, đủ khung, quãng đường khớp phép tính lô. Lúc đang tính, app xử lý khoảng 11.000 khung mỗi giây. Chưa tìm ra ngưỡng: ma trận không phát nhanh hơn 7.100.
- **M12.** Batch chậm gấp 2,5 khi tin vào gấp 11. Trễ từ Kafka tới Cassandra p95 chỉ từ 10,7 lên 11,4 giây, vì phần lớn là chờ nhịp 10 giây. 984 trên 984 phút BQ3 khớp.
- **M13.** Cassandra tra theo khoá, Trino quét file: hai việc khác nhau, đừng đọc như một cuộc đua.
- **M14.** Từ vòng 2, có cache mất 0,6 giây mỗi vòng, không cache 1,2 giây; đọc HDFS 18 MB thay vì 184 MB. MLlib tự giữ dữ liệu trong RAM nên gọi thêm `cache()` không đổi gì.

## 2. Phân mảnh

| Mã | Kết quả | Giả thuyết |
|---|---|---|
| S1 | RF 1: 10, 11, 9 block (261, 213, 152 MB) trên ba máy; RF 3: mỗi máy đủ 30 block. 1,65 và 1,86 giây | sai một phần |
| S2 | 1 GiB thành 8 block, chia 2, 4, 2; tắt worker2 mất đúng 4 block | đúng |
| S3 | RF 1: 18, 33, 29 khoá; tắt cassandra3 còn đọc được 51 trên 80. RF 3: 80 trên 80 | đúng |

- **S1.** Dữ liệu được chia thật. Nhưng cả hai bản đều `NODE_LOCAL` 100%, không task nào đọc qua mạng: mỗi máy có một executor và phần dữ liệu gần bằng nhau. Việc dồn về máy có dữ liệu lại thấy ở M4: 4 file nằm trên hai máy thì máy thứ ba ngồi không.
- **S2.** Đọc tới block bị mất thì báo `BlockMissingException` sau 128 MB đầu. Bật lại node, sha256 khớp.
- **S3.** 29 khoá không đọc được đúng là 29 khoá `nodetool getendpoints` chỉ vào cassandra3.

## 3. Chịu lỗi

| Mã | Mất gì | Kết quả | Giả thuyết |
|---|---|---|---|
| F1 | DataNode khi đang ghi | sha256 khớp; 65 giây để NameNode nhận ra; bật lại 2,7 giây thì hết block thiếu | đúng |
| F2 | cả máy khi Spark ghi Silver | 184 (183–247) giây so với 122; đủ 6.996.202 dòng, không trùng | đúng |
| F3 | NodeManager khi MapReduce chạy | 317 giây so với 110; 8 map chạy lại; đủ 10.555 khoá | đúng ở lần hai |
| F4 | một Kafka broker | 0 lỗi, 0 lệch ở cả ba lần; tin chờ lâu nhất 7,9–9,4 giây; ISR về 3 sau 5–6 giây | đúng |
| F5 | hai Kafka broker, 20 giây | tin chờ lâu nhất 36,5 giây, 0 lỗi, 0 lệch; ISR về 3 sau 17 giây | đúng |
| F6 | lần lượt hai app luồng | BQ3 82 trên 82; lưu trữ đủ 3.528 tin, không lặp | đúng |
| F7 | máy chạy driver luồng | driver mới sau 68 và 83 giây; đủ số sau 95 và 108 giây; 0 lệch | đúng |
| F8 | tin hỏng, trùng, trễ | 12 trận: 37 trên 37 tin hỏng vào DLQ; tin trùng bị bỏ đúng số; bỏ vì trễ 0 | đúng |
| F9 | không sửa Q01 | luồng thiếu đúng 1 sự kiện; BQ3 vẫn 82 trên 82 | đúng ở lần hai |
| F10 | chạy lại Gold; luật chặn trượt | con trỏ đứng yên; 8 trên 11 bảng giống hệt, 3 bảng lệch 10⁻¹⁵, đã sửa | sai một phần |
| F11 | NameNode | mọi lệnh HDFS lỗi; bật lại 38 giây thì hết safe mode, đủ 683 file | đúng |
| F12 | một, rồi hai node Cassandra | `QUORUM` 80 trên 80, rồi 0 (`Unavailable`); `ONE` vẫn 80 | đúng |
| F13 | file gốc hỏng | 425 tốt, 1 cách ly nguyên byte, mã thoát 0 | đúng |

- **F2.** Bốn task đã xong phải chạy lại, vì kết quả shuffle nằm trên đĩa của máy chết. Dấu băm bằng bản không mất máy. Lần 3 chậm nhất (247 giây, 14 task chạy lại): máy chết giữ cả Application Master, nên hai executor còn sống cũng bị thay.
- **F3.** Lần đầu không map nào chạy lại: job xong 37 giây sau khi mất máy, trong khi YARN cần 60 giây mới coi máy là chết.
- **F4.** Khoảng 9 giây không có leader. Hai trên ba lần có một batch kéo tới 24–26 giây rồi tự đuổi kịp. Bộ đếm tin trùng lệch 3 so với số gửi (36, 42, 36 thay vì 39) dù tổng vẫn khớp; chưa tìm ra vì sao.
- **F5.** Kafka chọn nhất quán: không đủ hai bản sao thì không xác nhận. Producer chờ được vì `delivery.timeout.ms` là 120 giây.
- **F6.** Tắt `archive-events` thì batch của `speed-events` không chậm đi: 2,2 so với 2,3 giây.
- **F7.** Phần lớn thời gian là chờ YARN coi máy là chết (60 giây).

## 4. Việc có chia ra thật không

| Phép | Task theo worker1, 2, 3 | Locality | Shuffle đọc từ máy khác |
|---|---|---|---|
| M1, 100% | 124, 130, 121 | `NODE_LOCAL` mọi task đọc dữ liệu | 66% của 8,3 GB, ba lần |
| M2, 1 executor | 54, 0, 0 | `NODE_LOCAL` | 0% |
| M2, 3 executor | 17, 19, 18 | `NODE_LOCAL` | 68% |
| M4, 4 file gz | 7, 0, 11 | `NODE_LOCAL` | 58% |
| M6, ô 5 giây | 54, 49, 56 | `NODE_LOCAL` | 66% của 238 MB |
| F2, mất worker2 | 133, 38, 125 | `NODE_LOCAL` | 48% |

Số task và byte là tổng của ba lần chạy. Ba máy chia đều thì hai phần ba shuffle phải đi qua mạng: đúng con số 66%. F2 xuống 48% vì chỉ còn hai máy. MapReduce: 32 trên 32 map `Data-local`.

## 5. Tối ưu: trước và sau

| Tối ưu | Trước | Sau | Được gì |
|---|---|---|---|
| BQ2: join khoảng → ô 5 giây | 400 triệu cặp; 5,15 giây | 2,2 triệu cặp; 4,19 giây | cặp giảm 186 lần, giờ chỉ giảm 1,2 lần |
| Gộp file nhỏ (nạp) | 400 file: 131 giây | 4 file: 14,3 giây | nhanh 9 lần, NameNode giữ ít mục hơn 100 lần |
| Gộp file nhỏ (MapReduce) | 499 giây | 22 giây | nhanh 23 lần |
| JSON → Parquet | 23,4 giây; 1.034 MB | 1,75 giây; 49 MB | nhanh 13 lần |
| `cache()` cho vòng lặp | 11,2 giây | 6,1 giây | nhanh 1,8 lần |

- **BQ2 được ít hơn dự đoán.** Riêng stage Join: 5,6–8,2 giây executor so với 4,4–5,2. Spark đưa điều kiện thời gian vào trong toán tử Join, nên xét một cặp chỉ là vài phép so sánh trong RAM. Đổi lại, cách ô nhân đôi dòng Pressure và thêm khoá: shuffle 79 MB thay vì 41 MB.
- Vẫn giữ cách ô: số cặp của join khoảng tăng theo bình phương số sự kiện trong một hiệp. Dữ liệu dày hơn, như tracking, thì chênh lệch sẽ lớn hơn; điều này là lập luận, chưa đo.
- **Đừng gộp quá tay.** File gzip không cắt được: 4 file cho 4 task, Spark đọc chậm hơn 400 file 1,5 lần. Số file nên bằng vài lần số core; Bronze đang có 32.

## 6. Điều bất ngờ

1. **Join khoảng không chậm như đã viết trong thiết kế.** Con số "giảm hàng trăm lần" đúng cho số cặp, không đúng cho thời gian.
2. **400 file đọc nhanh hơn 4 file** bằng Spark, vì song song thắng chi phí mở file.
3. **Mất đa số broker thì Kafka vẫn báo ISR đủ 3.** Không còn đa số controller để ghi lại thay đổi, nên metadata đứng ở số cũ suốt 20 giây. Giám sát chỉ nhìn ISR sẽ tưởng cụm khoẻ.
4. **Mất cùng một máy mà cái giá khác nhau.** F2 tốn thêm 62 hay 126 giây tuỳ máy ấy có giữ Application Master hay không. F3 mất 104 hay 317 giây tuỳ job có xong trước khi YARN nhận ra.
5. **Cùng dữ liệu, cùng mã, Gold vẫn lệch ở chữ số thứ 16.** Phép cộng số thực phụ thuộc thứ tự dòng tới sau shuffle.

## 7. Lỗi thật tìm được và đã sửa

| Phép | Lỗi | Sửa |
|---|---|---|
| F1, lần đầu trượt | client HDFS ghi log ra stdout. DataNode chết thì `hdfs dfs -cat` trộn dòng WARN vào nội dung file; `submit_stream.sh` đọc con trỏ Gold bằng đúng lệnh ấy | `infra/conf/log4j.properties` ghi ra stderr |
| M11, lần đầu trượt | `progress.py` bỏ sót batch đầu tiên sau quãng nghỉ: thiếu 149 khung trong bảng tiến độ, dữ liệu vẫn đủ | bỏ qua báo cáo rỗng của Spark |
| F9, lần đầu trượt | `replay.py --raw-ts` gửi tin theo `event_time` sai nên tin không hề đến trễ | gửi đúng lúc sự kiện xảy ra |
| F10 | ba bảng Gold lệch tới 1,8 × 10⁻¹⁵ giữa hai lần chạy | làm tròn tổng xG 10 chữ số ngay ở phép cộng |

- F10 sau khi sửa: `bq2` và `bq5` chạy hai lần, mọi bảng cùng dấu băm. Lần sửa đầu (làm tròn kết quả của `bq5_player_form`) chưa đủ, vì phép chia cho ra số nằm đúng giữa hai mức tròn; phải làm tròn ở tổng.
- Bản Gold đang công bố tính bằng mã cũ, không đổi: lệch với mã mới dưới 10⁻¹⁰.
- Không bảng nào trong năm câu trả lời đổi số vì các lỗi trên.

## 8. Giới hạn

- Mạng giữa các container là RAM, ba "máy" chung một ổ đĩa. Chi phí đọc từ xa vì thế bị đánh giá thấp.
- M4 phần nạp và MapReduce, F1, F3, F5, F6, S1–S3, F11–F13: một lần. M11, M12, F7: hai lần.
- Lần đầu của mỗi nhóm M hay chậm hơn hai lần sau dù đã chạy nháp; trung vị che bớt, khoảng nhỏ nhất–lớn nhất cho thấy.
- M13: p95 của Trino là lần chậm nhất trong 20 lần, nên bảng dùng p50.
