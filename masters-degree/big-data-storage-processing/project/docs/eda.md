# EDA: hồ sơ dữ liệu, lỗi và bẫy

Mọi số ở đây đếm trên toàn bộ dữ liệu, không lấy mẫu. Bảng gốc ở `results/eda/`, script ở `eda/`.

- StatsBomb Open Data, commit `4b73468fc5b0f1950f9f66fada70ad3a4f9327cb`.
- SkillCorner opendata, 20 trận A-League 2024/25.

## 1. Hồ sơ dữ liệu

### 1.1. Ba nguồn, ba grain

| Nguồn | Một dòng là | Khoá | Số file | Số dòng | Dung lượng |
|---|---|---|---|---|---|
| events | một hành động của một cầu thủ (hoặc một mốc của trận) | `id`; thứ tự: `match_id`, `index` | 3.961 | 13.911.986 | 11,99 GB |
| three-sixty | một cầu thủ thấy trong một khung hình | `event_uuid` = `events.id` + vị trí trong mảng | 426 (425 đọc được) | 1.381.467 khung, 21.561.945 vị trí | 3,21 GB |
| tracking (SkillCorner) | một cầu thủ trong một khung 1/10 giây | `match_id`, `frame`, `player_id` | 20 | 1.244.814 khung, 19.334.986 vị trí | khoảng 1,8 GB |

Bảng phụ: `matches` 3.961 dòng; `lineups` 152.133 dòng cầu thủ-trận.

Ước lượng ban đầu là 14,4 triệu sự kiện. Đếm thật ra 13,9 triệu. Dùng số đếm thật.

### 1.2. Độ phủ

- 24 giải, 80 giải-mùa, 354 đội, 9.884 cầu thủ có ít nhất một sự kiện, 35 loại sự kiện.
- Nam 2.651 trận (67,6% sự kiện), nữ 1.310 trận (32,4%).
- Bốn giải nam 2015/16 đủ mùa: La Liga 380, Premier League 380, Serie A 380, Ligue 1 377 (thiếu 3 trận).
  Cộng lại 1.517 trận, 5.321.459 sự kiện, 4,57 GB. Đây là trục của các BQ.
- Có thể tới 12 trận của bốn giải cùng giờ bóng lăn: đủ để thử tải streaming nhiều trận.

Bảng đầy đủ: `profile_comp_season.csv`, `profile_gender.csv`.

### 1.3. Loại sự kiện

| Loại | Số dòng | Tỉ trọng |
|---|---|---|
| Pass | 3.836.550 | 27,6% |
| Ball Receipt* | 3.589.099 | 25,8% |
| Carry | 3.007.953 | 21,6% |
| Pressure | 1.301.279 | 9,4% |
| Ball Recovery | 433.698 | 3,1% |
| 30 loại còn lại | 1.743.407 | 12,5% |

- Ba loại đầu chiếm 75% số dòng. Shot chỉ 101.227 dòng (0,73%), kể cả luân lưu.
- Hệ quả: đo bằng cú sút thì mẫu nhỏ; đo bằng đường chuyền thì mẫu lớn. Các BQ vì vậy đếm hành động dày hơn cú sút.

### 1.4. Số sự kiện mỗi trận

- Trung vị 3.496; p5 là 2.925; p95 là 4.146; nhỏ nhất 2.101; lớn nhất 5.195.
- File trung bình 3,03 MB, lớn nhất 4,47 MB. Không có trận nào to bất thường.
- Dữ liệu lệch vì số trận mỗi đội, không vì kích thước mỗi trận.

### 1.5. Trường lồng nhau

- Phần chung có ở mọi loại: `id`, `index`, `period`, `timestamp`, `type`, `possession`, `team`, `play_pattern`.
- Phần riêng nằm trong object cùng tên loại: `pass.*`, `shot.*`, `duel.*`… Mỗi loại một schema.
- Trường boolean chỉ có mặt khi đúng. Vắng nghĩa là sai, không phải thiếu.
- `shot.freeze_frame` là mảng lồng trong object, có ở 98,7% cú sút.
- `pass.recipient` có ở 93,6% đường chuyền; `shot.key_pass_id` ở 69,8% cú sút.

Bảng đầy đủ theo từng loại: `profile_nested_fields.csv`.

## 2. Lỗi và bẫy

Mỗi mục: thấy gì, nghi gì, kiểm bằng gì, kết luận, luật xử lý. Số đếm ở `quality.csv`, dòng thật ở `quality_evidence.json`.

### Bảng tóm tắt

| Mã | Bẫy | Số đếm | Luật |
|---|---|---|---|
| Q01 | `timestamp` của Ball Receipt* nhảy về đầu hiệp | 576 dòng, 572 trận | sửa, gắn cờ |
| Q03 | Nhiều sự kiện trùng `timestamp` | 4.390.349 dòng (31,6%) | xếp bằng `index` |
| Q09 | Bỏ Own Goal thì sai tỷ số | 375 trận (9,5%) | cộng Own Goal For |
| Q10 | Cộng luân lưu thì sai tỷ số | 36 trận | chỉ `period` 1–4 |
| Q13 | `outcome` null nghĩa là thành công | 2.973.962 Pass (77,5%) | null → `Complete` |
| Q18 | Mùa chỉ có trận của một đội | 23 trên 80 giải-mùa | không so giữa mùa |
| Q22 | Khung 360 không khớp events | 7 trận, 23.840 khung | cách ly |
| Q26 | File 360 hỏng | 1 file | cách ly, đếm |
| Q28 | Khung tracking rỗng | 303.381 khung (24,4%) | bỏ khỏi mẫu số thời gian |

### 2.1. Timestamp quay về 0 mỗi hiệp, và 576 dòng quay về sai chỗ

- Thấy: `timestamp` bắt đầu lại ở mỗi `period`. Đúng tài liệu.
- Nghi: trong một hiệp, `timestamp` có luôn tăng theo `index` không?
- Kiểm: so mỗi dòng với giá trị lớn nhất trước nó trong cùng trận, cùng hiệp.
- Kết luận: 576 dòng Ball Receipt* lùi hơn 10 giây, lùi từ 15 tới 54 phút, ở 572 trận. Tất cả nằm trong 7 dòng cuối hiệp.

```text
match_id  index  period  timestamp     type
3869685   3437   2       00:53:35.867  Pass
3869685   3438   2       00:00:00.275  Ball Receipt*   <- phải ở khoảng 00:53:37
3869685   3439   2       00:53:37.921  Half End
```

- Hậu quả: xếp theo thời gian thì cú nhận bóng nhảy lên đầu hiệp. Trong luồng, nó thành sự kiện trễ 50 phút và bị watermark bỏ.
- Luật: nếu là Ball Receipt* và lùi hơn 10 giây thì gán bằng `timestamp` lớn nhất trước đó trong hiệp. Giữ giá trị gốc, gắn cờ `ts_fixed`.
- 85 dòng khác lùi dưới 3,5 giây (80 dòng là Half End). Để nguyên; watermark trên 10 giây là đủ.

### 2.2. Timestamp không đủ để xếp thứ tự

- Thấy: Pass và Ball Receipt* hay cùng mili giây.
- Kiểm: đếm số dòng trùng `timestamp` với dòng ngay trước.
- Kết luận: 4.390.349 dòng, gần một phần ba.
- Hậu quả: `ORDER BY timestamp` cho kết quả khác nhau mỗi lần chạy.
- Luật: thứ tự trong trận là `(match_id, index)`. `index` liên tục, không có lỗ nào.
- Ngoại lệ: trận 3825848, `index` 2590–2591 ghi `period` 1 nhưng nằm giữa hiệp 2. Luôn chia window theo cả `match_id` và `period`.
- `possession` lùi ở 63 dòng, đều là Ball Receipt*. Đừng suy lượt cầm bóng từ thứ tự; dùng thẳng cột `possession`.

### 2.3. Hướng tấn công: mỗi đội một hệ toạ độ

- Thấy: trung bình x của Shot là 103,6 ở hiệp 1 và 103,8 ở hiệp 2. Đội không đổi hướng khi đổi sân.
- Nghi: hai đội dùng chung một hệ, hay mỗi đội một hệ?
- Kiểm: ghép Pressure với hành động liên quan của đối thủ qua `related_events` (mẫu: các trận có `match_id` chia hết cho 10).
- Kết luận: 93–99% cặp khớp khi lấy đối xứng `(120 − x, 80 − y)`; chỉ 1–3% khớp khi giữ nguyên (cho lệch 12 đơn vị).
- Hậu quả: vẽ hai đội chung một sân mà không lật thì mọi bản đồ sai.
- Luật: toạ độ luôn theo hướng tấn công của `team` trong dòng ấy. Pressure ở x = 90 nghĩa là ép khi bóng ở x = 30 của đối thủ.
- y nhỏ là cánh trái: Left Back trung bình y = 9,7, Right Back y = 70,6.

### 2.4. Toạ độ ngoài sân

- 368 `location` và 1.294 `end_location` vượt 120 hoặc 80, nhiều nhất 0,9 đơn vị. Không có giá trị âm.
- Kết luận: bóng ở sát vạch, không phải lỗi hệ toạ độ.
- Luật: kẹp về [0, 120] × [0, 80]. Vượt quá 1 đơn vị thì mới cách ly (hiện 0 dòng).

### 2.5. Một hành động, hai góc nhìn

- Pass và Ball Receipt*: đường chuyền thành công thì điểm nhận trùng `end_location` ở 99,99% cặp. Cộng cả hai là đếm đôi.
- Own Goal For và Own Goal Against: đúng 387 mỗi loại, luôn đi cặp. Chỉ dùng Own Goal For.
- Ball Receipt* có 616.617 dòng `Incomplete`: ghi người được nhắm tới, không phải người chạm bóng.
- Luật: đếm chuyền bằng Pass. Đếm "chạm bóng" thì không cộng Ball Receipt*.

### 2.6. Tổng bàn so với tỷ số

- Kiểm ba cách tính trên 3.961 trận:

| Cách tính | Số trận sai |
|---|---|
| chỉ đếm Shot có `outcome` Goal | 375 |
| cộng Own Goal For, tính cả `period` 5 | 36 |
| cộng Own Goal For, `period` 1–4 | **0** |

- Kết luận: tỷ số khớp tuyệt đối khi tính đúng. Đây là phép kiểm tốt nhất cho pipeline.
- Luật: làm luật chất lượng chặn Gold. Lệch một trận là dừng.

### 2.7. Null có nghĩa

- `pass.outcome` null là chuyền thành công. `ball_receipt.outcome` null là nhận được.
- Hậu quả: `dropna` xoá 77,5% đường chuyền, và xoá đúng những đường tốt.
- Luật: đổi null thành `Complete` ngay ở Silver.
- `under_pressure` là 100% ở Duel, Clearance và Dribble. Đó là quy ước ghi, không phải đo. Đừng so tỉ lệ bị ép giữa các loại.

### 2.8. Độ phủ mùa lệch và lệch theo khoá

- 23 trên 80 giải-mùa (tính mùa có từ 5 trận) có một đội đá mọi trận trong mẫu. Ví dụ mọi mùa La Liga từ 2004/05 tới 2020/21, trừ 2015/16, là mùa của Barcelona.
- 32 trên 80 giải-mùa có không quá 5 trận.
- Barcelona chiếm 1.241.590 sự kiện (8,9%), gấp 5,4 lần đội thứ hai.
- Hậu quả phân tích: "trung bình La Liga" ngoài 2015/16 thực ra là "các trận có Barcelona".
- Hậu quả hệ thống: `groupBy(team)` hay join theo `team` có một partition nặng hơn hẳn. Đây là chỗ thử salting hoặc AQE skew join có lý do thật.
- Luật: so đội chỉ trong bốn giải 2015/16. Các trận còn lại chỉ dùng để kiểm lại kết quả chung (BQ2) và thử tải.

### 2.9. Thiếu metadata

- 202 trận thiếu trọng tài (5,1%), 10 trận thiếu sân, 5 trận thiếu giờ bóng lăn.
- 243 trận thiếu `shot_fidelity_version` hoặc `xy_fidelity_version`.
- Luật: giữ trận, để null, không chặn. Không BQ nào cần các cột này. Bốn giải 2015/16 đủ giờ bóng lăn cho bộ phát lại.

### 2.10. xG có đồng nhất không?

- Nghi: xG tính bằng nhiều đời mô hình.
- Kiểm: bàn không tính phạt đền chia cho tổng xG, theo giải-mùa có từ 60 trận.
- Kết luận: từ 0,90 (World Cup 2018) tới 1,16 (Indian Super League 2021/22). Bốn giải 2015/16 nằm gọn trong 1,02–1,06.
- Chưa tách được bao nhiêu là do mô hình, bao nhiêu là may rủi. World Cup 2018 cũng thuộc nhóm thiếu fidelity.
- Luật: chỉ cộng xG trong bốn giải 2015/16. Không so xG giữa các giải khác.
- Phạt đền có xG 0,78. Tách khỏi mọi phép tính, vì nó không nói gì về cách tạo cơ hội.

### 2.11. Duration vô lý

- 32 dòng âm hoặc trên 60 giây. Ví dụ: trận 3825609, `index` 2985, một Shot dài 1.746,6 giây.
- Luật: không dùng `duration` để dựng thời điểm kết thúc. Cần thì kẹp về [0, 60].

### 2.12. Danh tính

- Không có `id` sự kiện trùng (so 64 bit đầu của UUID trên toàn bộ dữ liệu).
- 42 `player_id` có nhiều cách viết tên. Luật: ghép bằng id, tên chỉ để hiển thị.
- 38.510 dòng lineup (25,3%) là người ngồi dự bị cả trận. Đừng lấy lineup làm danh sách ra sân; dùng Starting XI và Substitution.

## 3. three-sixty

### 3.1. File hỏng ngay từ nguồn

- Thấy: `three-sixty/3845506.json` không parse được, lỗi ở dòng 92794, byte 2.637.824.
- Kiểm: tải lại lần hai giống hệt. Nhìn byte: một đoạn 16.387 byte gồm dấu cách, xuống dòng và NUL đè lên nội dung.
- Kết luận: file mất một khối ở nguồn, không phải lỗi đường truyền.
- Hậu quả: đọc `multiLine` mặc định của Spark (`PERMISSIVE`) cho một dòng toàn null, không báo gì. Đọc `FAILFAST` thì cả job chết vì một file.
- Luật: đưa file vào vùng cách ly, ghi tên file, số byte, vị trí lỗi. Báo cáo "425 trên 426 file". Không vá tay.

### 3.2. Bảy trận có khung nhưng không khớp events

- Trận 3837706, 3877115, 3877170, 3877194, 3895158, 3895266, 3895309: 23.840 khung, không `event_uuid` nào có trong events.
- Nghi: hai file sinh từ hai lần thu thập khác nhau.
- Hậu quả: inner join mất bảy trận mà không báo.
- Luật: left join từ khung, đếm khung mồ côi theo trận, cách ly trận có tỉ lệ 100%.

### 3.3. Chỉ thấy phần sân trong khung hình

- Trung bình 15,6 người mỗi khung; 99,97% khung không đủ 22 người.
- `visible_area` trung bình chỉ phủ 29% mặt sân.
- Hậu quả: "không thấy" khác "không có". Đếm người ở lại phía sau là sai từ đầu, xem BQ2 ở `bq.md`.
- 189.128 vị trí (0,9%) ngoài sân.
- Ở Duel, Dribble, Ball Receipt*, 14,2% khung có actor lệch vị trí sự kiện quá 1 đơn vị, vì khung lấy theo góc nhìn của người khác. Pass, Carry, Pressure lệch dưới 0,4%.
- Luật: chỉ dùng khung của Pass, Carry, Pressure.

## 4. SkillCorner tracking

- 1.244.814 khung, trong đó 62.570 khung ngoài giờ thi đấu (`period` null).
- 303.381 khung trong hiệp có `player_data` rỗng (24,4%): lúc quay chậm hoặc cận cảnh.
- Trong các khung có người, luôn đủ 22 người, nhưng 43,2% vị trí là ngoại suy (`is_detected` = false).
- Vị trí ngoại suy "chạy" chậm hơn thật: chỉ 0,7% thời gian trên 5,5 m/s, so với 4,0% khi thấy thật. Mô hình ngoại suy làm mượt chuyển động.
- Tốc độ trên 10 m/s: 1.326 dòng khi đo qua 0,5 giây. Đo qua từng khung 0,1 giây thì có giá trị tới 243 m/s.
- 43,6% khung không gán được đội cầm bóng.
- Luật: tính tốc độ qua 5 khung (0,5 giây); bỏ giá trị trên 10 m/s; chia cho số khung có dữ liệu, không chia cho phút đồng hồ; báo riêng số chỉ từ khung thấy thật.

## 5. Quá trình nghĩ

| Bước | Thấy | Nghi | Kiểm | Kết luận |
|---|---|---|---|---|
| 1 | 80 giải-mùa | dùng hết được? | đếm trận của đội có nhiều trận nhất | 23 mùa là mẫu theo một đội; so đội chỉ ở 2015/16 |
| 2 | Shot 0,73% | BQ đo bằng cú sút có đủ mẫu? | tương quan nửa mùa với nửa mùa | không ở mức từng đội; đếm hành động dày hơn |
| 3 | Lượt vào vòng cấm nhiều hơn cú tạo sút | nó có ổn định hơn? | độ lệch theo làn, nửa mùa với nửa mùa | r = 0,47 so với khoảng 0,31 của đường kiến tạo sút |
| 4 | Ép sân cao đi cùng nhiều cú sút hơn | do đội mạnh? do vừa mất bóng? | so trong cùng trận, cùng đội, cùng vùng; bỏ 8 giây đầu | hiệu ứng nhỏ đi nhưng còn |
| 5 | Kết quả BQ2 đẹp | may rủi? | chạy lại trên 2.444 trận khác | dải 0–30 lặp lại; dải 30–70 thì không nhất quán |
| 6 | Cảnh báo 5 phút đi trước nhiều cú sút hơn | nó thêm gì so với cả trận? | so với độ lấn sân từ đầu trận | gần như không thêm; phải có xác nhận 15 phút |
| 7 | Cầu thủ tụt mạnh lúc 60 phút | tụt thật hay nhiễu? | nhìn 15 phút sau | phần lớn tự trở lại; loại câu này |
| 8 | 360 có vị trí mọi người | đo được người ở lại phía sau? | tỉ lệ khung thấy tới sát vùng cấm địa | 0,03%; không đo được |
| 9 | Phạt góc, đầu mối tạo cơ hội | có hơn đối chứng không? | chọn trên nửa số trận, kiểm trên nửa còn lại | giữ cả hai, ghi rõ tiêu chuẩn trượt |

## 6. Chạy lại

Thư viện: `duckdb` 2.0.1, `polars` 2.2.0, `orjson` 3.13.0, `numpy` 2.5.5, `pyarrow` 27.0.0. Chạy từ `project/`:

```bash
SB=/đường/dẫn/open-data/data; SC=/đường/dẫn/skillcorner/matches; PQ=/thư/mục/tạm; OUT=results/eda
python3 -I eda/01_extract.py          --data $SB --out $PQ
python3 -I eda/02_extract_360.py      --data $SB --out $PQ
python3 -I eda/03_extract_tracking.py --data $SC --out $PQ
for s in 04_profile 05_quality 06_bq1 07_bq2 08_bq3 09_bq4 10_focus_match 11_bq4_candidates 13_set_pieces; do
  python3 -I eda/$s.py --pq $PQ --out $OUT
done
python3 -I eda/12_side_checks.py --pq $PQ --data $SB --out $OUT
python3 -I eda/14_players.py     --pq $PQ --out $OUT
python3 -I eda/16_present.py     --pq $PQ --out $OUT
python3 -I eda/15_evidence.py    --pq $PQ --data $SB --out $OUT
python3 -I eda/17_figures.py     --pq $PQ --data $SB --out $OUT
python3 -I eda/18_goals.py       --data $SB
```

- `05_quality.py` ghi `silver.parquet` (đã sửa Q01). Các bước sau đọc file ấy.
- `16_present.py` đọc kết quả của `06`, `07`, `08`, `13`, `14`; `15_evidence.py` đọc kết quả của `14` và `16`.
- `17_figures.py` ghi `viz_*` và `dashboard/fixtures.csv`; `18_goals.py` đọc `fixtures.csv`, ghi `dashboard/goals.csv`. Hai file CSV trong `dashboard/` là cho dashboard.
- `12_side_checks.py` ghi `side_checks.csv`: các số phụ được trích ở đây và ở `bq.md` mà script khác không tính.
- Vài số của BQ1, BQ2, BQ3 và phần tracking chỉ in ra màn hình khi chạy `06`–`09`, không có trong file CSV.
