# Năm câu hỏi nghiệp vụ

Stakeholder duy nhất: **phòng phân tích trận đấu của một CLB**, tư vấn cho HLV trước và trong trận.
Dữ liệu trục: bốn giải nam 2015/16, 1.517 trận. Mỗi dòng gốc là một hành động của **một cầu thủ**, có toạ độ và thời điểm.
Số đối chiếu ở `results/eda/`. Cách tính ở `eda/`.

## Tóm tắt

| | Câu hỏi | Quyết định | Câu trả lời dữ liệu cho phép | Đứng vững? |
|---|---|---|---|---|
| BQ1 (lô) | Đối thủ đưa bóng vào vòng cấm từ làn nào nhiều hơn mức chung của giải? | Bít làn nào | 29% đội-trận có đối thủ lệch rõ. Khi ấy họ vào qua làn đó nhiều hơn mức chung 22% | **Có, mức vừa** |
| BQ2 (lô) | Ép khi bóng ở vùng nào thì lợi hơn rủi ro? | Đặt vạch ép ở đâu | 30 đơn vị đầu của đối thủ: +1,5 cú sút ròng trên 100 đường chuyền | **Có, như luật chung.** Không trả lời riêng cho từng đối thủ |
| BQ3 (luồng) | Đối thủ đang lấn sân: nhất thời, hay đã thành thế trận? | Can thiệp ngay hay chờ | Lệch cả 5 và 15 phút: 76% còn lệch 10 phút sau | **Có**, khi có đủ hai cửa sổ |
| BQ4 (lô) | Đối thủ đưa phạt góc vào đâu nhiều hơn mức chung? | Xếp người kèm ở đâu | 34% đội-trận có báo; vùng ấy nhận thêm 25% số quả | **Một phần.** Đạt 3 trong 4 tiêu chuẩn đặt trước |
| BQ5 (lô) | Cầu thủ nào của đối thủ là đầu mối tạo cơ hội, nhận bóng ở đâu? | Kèm riêng ai, chặn khu nào | Người được chỉ đứng đầu đội 23% số trận, chọn ngẫu nhiên 10% | **"Ai": có. "Ở đâu": có, mức vừa** |

Đã thử và loại sáu câu hoặc cách làm khác: xem mục cuối.

## Quy ước chung

- Bảng vào: Silver, đã sửa timestamp theo luật Q01 trong `eda.md`.
- `t` là `timestamp` trong hiệp, mili giây. Mọi cửa sổ nằm trong một `(match_id, period)`. Chỉ dùng `period` 1 và 2.
- Sân 120×80, luôn theo hướng tấn công của `team`. Một đơn vị khoảng 0,9 m. y nhỏ là cánh trái.
- "Đường chuyền bóng sống": `type` = Pass, `pass.type` không thuộc {Corner, Free Kick, Throw-in, Goal Kick, Kick Off}.
- "Cú sút": `type` = Shot, `shot.type` khác Penalty.
- "Trước trận": chỉ các trận có `match_date` **nhỏ hơn** ngày đang xét, cùng mùa. Mỗi trận tính cho cả hai phía.
- Năm làn theo `y`: cánh trái < 18 ≤ nách trái < 30 ≤ trung lộ ≤ 50 < nách phải ≤ 62 < cánh phải.
- **Phép "lệch so với mức chung"** (BQ1, BQ4, phần "ở đâu" của BQ5). Với `c[i,k]` là số lượt ở trận i, ô k; `T[i]` là tổng trận i; n là số trận:
  - `S[k] = Σ c[i,k] / Σ T[i]`; `L[k]` là mức chung; `E[k] = S[k] − L[k]`.
  - `SE[k] = sqrt( n/(n−1) · Σ (c[i,k] − S[k]·T[i])² ) / Σ T[i]`; `z = E / SE`.
  - Trả lời ô có `E` lớn nhất nếu `z` ≥ 2. Không thì nói "không lệch rõ".

**Chọn và kiểm (BQ4, BQ5).** Tối đa ba biến thể, tiêu chuẩn đặt trước. Trận xếp theo ngày: thứ chẵn để chọn, thứ lẻ để kiểm. Khoảng 95% lấy lại mẫu theo trận.
"Đối chứng" là cùng ô, cùng mức chung, nhưng chấm trên trận của đội khác (BQ5: cầu thủ cùng vị trí ở đội khác).

## Trận tâm điểm

- Luật chọn, đặt trước khi xem kết quả: Premier League 2015/16, sau vòng 19, đội nhất gặp đội nhì.
- Chỉ một trận thoả: **Manchester City 1–3 Leicester City**, 2016-02-06, `match_id` 3754290 (`focus_match.csv`).
- "Ta" là Manchester City (nhì, 47 điểm). Đối thủ là Leicester City (nhất, 50 điểm).
- Không định nghĩa nào được chọn theo trận này.

---

## BQ1. Đối thủ vào vòng cấm từ làn nào?

**Quyết định.** Dồn thêm người bít một làn, hay giữ khối cân.

**Định nghĩa.** Lượt vào vòng cấm (box entry) là một dòng thoả tất cả:

1. `team` = `possession_team`.
2. Đường chuyền bóng sống thành công (`outcome` null), hoặc Carry.
3. Điểm cuối trong vòng cấm: `end_x` ≥ 102 và 18 ≤ `end_y` ≤ 62.
4. Điểm đầu ngoài vòng cấm: không thoả (`x` ≥ 102 và 18 ≤ `y` ≤ 62).

Ô là làn theo `y` của điểm đầu. Mức chung: mọi đội khác trong giải, trận trước D. Cần n ≥ 5.

**Kết quả.**

- 35.895 lượt, khoảng 12 lượt mỗi đội mỗi trận.
- Mức chung: 28,0%; 14,8%; 14,4%; 14,4%; 28,3% (từ cánh trái sang cánh phải).
- Trung lộ nguy hiểm nhất: 0,092 xG trong 15 giây sau mỗi lượt; hai cánh chỉ 0,053–0,056.
- Trước trận tâm điểm, 8 trên 20 đội lệch rõ. Rõ nhất: Newcastle United, cánh phải 39,7% so với 26,7% (z = 4,2).
- **Leicester City: không lệch rõ.** Cao nhất là cánh trái, 30,4% so với 28,1% (z = 1,2).

**Độ tin cậy.** Chọn làn từ các trận trước, chấm trên trận ấy. "Đúng" là tỉ trọng làn đó cao hơn mức chung.

| Nhóm | Đội-trận | Đúng | Số lượt so với kỳ vọng |
|---|---|---|---|
| z ≥ 2 | 766 (29%) | 59,7% | +22% |
| z < 2 | 1.867 (71%) | 50,5% | +7% |
| Xáo trộn trận trong giải, z ≥ 2 | 15% | 47,8% | +2% |

- Độ lệch làn, nửa mùa với nửa mùa: r = 0,47. Xáo trộn: −0,04.

**Giới hạn.**

- Mù với bóng chết: 37% cú sút, 34% xG. BQ4 lấp một phần.
- Chỉ 47% cú sút bóng sống có lượt vào vòng cấm trong 15 giây trước, nhưng chúng chiếm 64% xG. Phần còn lại, 65% là sút xa.
- Chưa hiệu chỉnh theo đối thủ. Bít làn này thì đối thủ có thể sang làn khác.

**Biểu đồ.** Năm cột lệch quanh 0, xếp theo vị trí trên sân; y là phần vượt mức chung, có vạch ±2 SE; màu nhấn khi z ≥ 2, còn lại xám.
Tiêu đề: "Leicester không lệch về làn nào: giữ khối cân". Loại bỏ: heatmap (đội nào cũng dày ở cánh), radar, mũi tên từng đường.

**Bằng chứng.** Mỗi lượt vào vòng cấm một dòng, kèm cú sút trong 15 giây sau. Leicester: 263 lượt, 24 trận.

---

## BQ2. Ép ở vùng nào thì lợi hơn rủi ro?

**Quyết định.** Đẩy cao khi bóng ở đâu, lùi khi bóng đã qua đâu.

**Định nghĩa.**

- **Đơn vị:** mỗi đường chuyền bóng sống của đối thủ, `team` = `possession_team`, `x` < 80, thời điểm t.
- **Bị ép:** có ít nhất một Pressure của ta trong [t − 5.000, t], cùng hiệp.
- **Vùng:** `floor(x / 10)`, từ 0 tới 7.
- **Lợi:** ta có cú sút trong (t, t + 30.000]. **Rủi ro:** đối thủ có cú sút trong cùng khoảng.
- **Lợi ròng** trên 100 đường chuyền = (lợi khi ép − lợi khi không) − (rủi ro khi ép − rủi ro khi không).
- **Khoảng 95%** gom theo trận: `u[m,g] = (S[m,g] − r[g]·n[m,g]) / N[g]`; phương sai là tổng theo m của `(u[m,ép] − u[m,không])²`.

**Kết quả.** 2.423.227 đường chuyền. Đây là job gây shuffle lớn nhất của phần lô.

| Bóng ở (x của đối thủ) | Lợi | Rủi ro | Lợi ròng [95%] | 2.444 trận khác |
|---|---|---|---|---|
| 0–30 | +1,08 | −0,41 | **+1,49** [1,08; 1,90] | +1,64 [1,34; 1,93] |
| 30–70 | +0,47 | +0,36 | +0,11 [−0,13; 0,35] | +0,91 [0,73; 1,10] |

- Đỉnh ở vùng 10–20: +2,1. Dải 30–70: hai tập không đồng ý, nên không kết luận.
- Lời khuyên: ép khi bóng còn trong khoảng 26 m đầu của đối thủ. Qua vạch ấy thì ưu tiên giữ cự ly.

**Độ tin cậy.**

- So trong cùng trận, cùng đội ép, cùng vùng (x < 40): lợi +0,75, rủi ro −0,03. Không phải chỉ do đội mạnh ép nhiều.
- Bỏ 8 giây đầu của lượt cầm bóng: dải 0–30 còn +1,07 [0,41; 1,73].
- **Theo từng đối thủ thì không đứng vững:** nửa mùa với nửa mùa r = −0,05. Leicester: +4,3 [−1,5; 10,2] từ 403 đường bị ép ở x < 40.

**Giới hạn.**

- Là liên hệ, không phải nhân quả. Đội chọn ép lúc thuận lợi, nên lợi thật có thể nhỏ hơn.
- Không đo được giá thể lực. Đường chuyền gần nhau dùng chung một cú sút.
- three-sixty không giúp được: chỉ 0,03% khung bị ép ở 1/3 sân nhà đối thủ thấy tới x ≥ 110, nên không đếm được người ở lại phía sau.

**Biểu đồ.** Điểm và khoảng 95% theo vùng, có đường số 0; điểm đậm khi khoảng không chứa 0; tập 2.444 trận vẽ mờ phía sau; tô nền dải 0–30.
Tiêu đề: "Ép có lời khi bóng còn trong 30 đơn vị đầu của đối thủ". Vùng 70–80 cũng dương (+0,72) nhưng là phòng ngự sân nhà: vẽ và ghi chú.

**Bằng chứng.** Mỗi đường chuyền bị ép ở x < 30 một dòng, kèm cú sút của bên ép trong 30 giây sau. Leicester: 245 đường.

---

## BQ3. Đối thủ lấn sân: nhất thời hay đã thành thế trận?

**Quyết định.** Can thiệp ngay, hay chờ thêm.

**Định nghĩa.**

- `D[m]` = số Pass của đối thủ có `x` ≥ 80 trừ số Pass của ta có `x` ≥ 80, trong phút m. Đếm mọi Pass, kể cả hỏng và bóng chết.
- m = `floor(t / 60.000)`, từ 0 trong mỗi hiệp. Kết luận ở cuối phút m.
- **Mức thường** (lô): `r[đội]` là trung bình theo trận của `ΣD / 90` (chỉ phút 0–44 mỗi hiệp), từ ít nhất 5 trận trước, `D` nhìn từ đội ấy. `e = (r[ta] − r[đối thủ]) / 2`, đường chuyền mỗi phút.
- `R5 = Σ D[m−4..m] − 5e` (m ≥ 4). `R15 = Σ D[m−14..m] − 15e` (m ≥ 14).
- **Vàng:** `R5` ≥ 10: theo dõi. **Đỏ:** vàng và `R15` ≥ 20: báo HLV. Ngưỡng ứng với phân vị 90.
- **Đợt báo động:** các phút báo cách nhau không quá 5 phút gộp làm một.

Luồng chỉ cần Pass, Shot, Own Goal For. Mức thường là bảng tĩnh một dòng mỗi đội-trận, đọc bằng stream-static join.

**Kết quả.** 2.634 đội-trận, 110.628 phút chấm được.

| Tín hiệu | Phút | 10 phút sau còn lệch | Đối thủ có sút | Đối thủ ghi bàn |
|---|---|---|---|---|
| Không báo | 90,4% | 48,2% | 68,9% | 13,0% |
| Vàng, chưa đỏ | 5,1% | 58,7% | 74,2% | 14,5% |
| **Đỏ** | 4,5% | **75,5%** | 79,7% | **18,7%** |
| Đỏ gán sang trận khác | – | 52,5% | 71,6% | 14,2% |

- **Báo động giả của đỏ: 24,5%.** Của vàng: 41,3%. Đỏ có ở 45% đội-trận, 0,7 đợt mỗi trận.
- Đỏ so với không báo, 95%: còn lệch +25 tới +30 điểm; bàn thua +3,7 tới +7,9 điểm.
- Vì sao cần 15 phút: tương quan với 10 phút sau là 0,31 (cửa sổ 5 phút) và 0,40 (15 phút). Khi đã biết các số khác, cửa sổ 5 phút chỉ đưa R² từ 0,228 lên 0,230.

**Trận tâm điểm.** City nhận vàng ở phút 20, 73–75, 80 và đỏ ở phút 81. **Ba bàn thua ở phút 3, 48, 60 đều không có cảnh báo.**
Hai bàn đầu tới khi cửa sổ của hiệp chưa đầy. Trước bàn thứ ba, City đang lấn sân (248 đường chuyền ở 1/3 cuối so với 83), nhưng Leicester có xG cao hơn (1,64 so với 1,09).

**Giới hạn.**

- Báo thế trận kéo dài, không báo bàn thua: 81% số phút đỏ không có bàn thua trong 10 phút sau.
- Mù ở đầu mỗi hiệp, với phản công và bóng chết. Phút bù giờ không được chấm.
- Đội dẫn bàn hay lùi lại. Đưa tỷ số vào mức thường không đổi kết quả (72,8% so với 75,0%), nên chỉ hiện tỷ số cạnh tín hiệu.
- 400 trên 3.034 đội-trận đầu mùa chưa có mức thường. Ngưỡng phải tính lại cho mùa khác (theo từng ngày: 9,8 và 19,8 ở cuối mùa).

**Biểu đồ.** Cột theo phút của `R5`, có vạch ngưỡng 10; xám, vàng, đỏ theo tín hiệu; bàn thắng là chấm có nhãn tỷ số.
Tiêu đề: "Phút 81: Leicester lấn sân kéo dài". Loại bỏ: xG cộng dồn, đồng hồ kim, hai đường riêng cho hai đội.

**Bằng chứng.** Mỗi Pass ở x ≥ 80 của hai đội một dòng; lấy các dòng trong 15 phút tới lúc báo. Phút 81: 30 của Leicester, 15 của City.

---

## BQ4. Đối thủ đưa phạt góc vào đâu?

**Quyết định.** Dồn người kèm ở cột gần, trước khung thành hay cột xa; có cử người chống phạt góc ngắn không.

**Định nghĩa.** Quả phạt góc: `type` = Pass, `pass.type` = Corner. Lật để mọi quả đá từ phía y = 0: `ny = 80 − end_y` nếu `y` > 40, không thì `ny = end_y`. Dừng ở dòng đầu tiên thoả:

| Vùng | Điều kiện | Tỉ trọng | xG mỗi quả ±95% (15 giây sau) |
|---|---|---|---|
| ngắn | `ny` < 18 | 14,4% | 0,023 ±0,003 |
| ngoài vòng cấm | `end_x` < 102 | 2,9% | 0,024 ±0,007 |
| cột gần | `ny` < 36 | 33,5% | 0,028 ±0,002 |
| trước khung thành | `ny` ≤ 44 | 34,9% | 0,038 ±0,002 |
| cột xa | còn lại | 14,2% | 0,034 ±0,004 |

Mức chung như BQ1. Cần n ≥ 5 và ít nhất 20 quả trước trận.

**Kết quả trên nửa kiểm** (ba biến thể; luật chọn lấy bản năm vùng):

| | Có báo | Đúng | Đối chứng | Hơn đối chứng, 95% (điểm) | Số quả so với kỳ vọng |
|---|---|---|---|---|---|
| **BQ4** | 34% | **53,0%** | 40,6% | 7,8 tới 17,1 | +25% |
| BQ1, cùng thước | 30% | 60,4% | 46,9% | 8,6 tới 18,4 | +23% |

- **Trượt một tiêu chuẩn đặt trước: "đúng ≥ 55%".** Ba tiêu chuẩn kia đạt. Hai biến thể khác đạt cả bốn (58,8% và 61,5%), nhưng luật không chọn chúng.
- Mỗi trận chỉ khoảng 5 quả nên vùng nhỏ hay bằng 0. Mức 55% chung cho mọi vùng là chưa hợp; nhận xét này có sau khi thấy kết quả nên không đổi tiêu chuẩn.
- r nửa mùa 0,51 (xáo trộn dưới 0,07). Lặp lại ở 1.124 trận giải khác: 56,3% so với 40,8%, nhưng r chỉ 0,27.
- Chắc ở phạt góc ngắn (+78% số quả) và cột xa (+52%). Yếu ở cột gần (+16%) và trước khung thành (+8%).
- Báo cột xa đáng lo nhất. Phạt góc ngắn ít nguy hiểm nhất: cử một người ra, đừng rút hai.

**Trận tâm điểm.** Leicester không lệch rõ (114 quả; cao nhất là ngắn, 19,3% so với 12,1%, z = 1,4). Bàn phút 60 từ phạt góc của Christian Fuchs tới trước khung thành, vùng họ dùng **ít hơn** mức chung. Công cụ không báo sai, cũng không giúp tránh bàn ấy.

**Giới hạn.**

- Phạt góc chiếm 41% xG bóng chết, khoảng 14% tổng xG. Đá phạt biên chưa có trong bản được chọn; bàn phút 3 là đá phạt biên.
- Vùng là **chỗ bóng tới**, không phải ý định: quả hỏng ghi chỗ bị phá.
- Không biết ai kèm ai, không biết đổi cách kèm có ích không.

**Biểu đồ.** Cùng kiểu BQ1, thứ tự ngắn, cột gần, trước khung thành, cột xa; dưới tên vùng ghi xG mỗi quả.
Tiêu đề: "Sunderland nhắm cột xa: 34% số quả, giải 15%"; với Leicester: "Không lệch rõ: giữ cách kèm thường dùng".

**Bằng chứng.** Mỗi quả một dòng, kèm cú sút trong 15 giây sau. Leicester: 114 quả.

---

## BQ5. Ai là đầu mối tạo cơ hội của đối thủ, nhận bóng ở đâu?

**Quyết định.** Kèm riêng ai, và chặn ở khu nào. Đây là vai trò trong lối đá, không phải xếp hạng hay dở.

**Định nghĩa.**

- **Chuỗi:** một `(match_id, possession)` có ít nhất một cú sút của `possession_team`, và `play_pattern` không phải From Corner, From Free Kick.
- **Có mặt:** cầu thủ của đội cầm bóng có ít nhất một Pass, Carry, Dribble hoặc Shot trong 15 giây trước cú sút **cuối cùng** của chuỗi (tính cả chính cú sút).
- **Phút trên sân:** từ 0 hoặc lúc vào thay, tới lúc bị thay, thẻ đỏ, hoặc 90. Phút = `(period − 1)·45 + min(t / 60.000, 45)`.
- **Chỉ số:** số chuỗi có mặt trước trận / số phút trước trận × 90.
- **Trả lời "ai":** người có chỉ số cao nhất trong đội hình ra sân, không tính thủ môn, có ít nhất 5 trận và 450 phút.
- **"Ở đâu":** Ball Receipt* thành công của người ấy trong mọi chuỗi. 15 ô: ba dải (`x` < 60; 60–80; ≥ 80) × năm làn. Mức chung `L` là tỉ trọng của người **cùng vị trí** ở các đội khác, cân theo các vị trí người ấy đã đá. Cần 5 trận và 20 lần nhận.
- Vị trí gộp: hậu vệ biên với wing back; tiền vệ cánh với chạy cánh; mọi attacking midfield làm một. Trái, phải, giữa vẫn tách.

Đội hình ra sân có trước giờ bóng lăn khoảng một giờ. Trước đó thì xếp hạng trên mọi người đủ điều kiện.

**Kết quả "ai", nửa kiểm (1.172 đội-trận).** Chấm bằng: ai có mặt trong nhiều chuỗi nhất ở trận ấy (đồng hạng thì chia đều).

| Cách chọn | Đứng đầu đội | Trong ba người đứng đầu | Phần chuỗi của đội có mặt |
|---|---|---|---|
| **BQ5** | **23,5%** | **66,7%** | 60,6% |
| Nhiều đường chuyền nhất | 13,9% | 54,3% | 53,9% |
| Nhiều bàn nhất | 15,1% | 58,2% | 55,3% |
| Ngẫu nhiên trong người đủ điều kiện | 10,3% | 42,7% | 47,7% |

- Hơn ngẫu nhiên 11,1 tới 15,3 điểm; hơn số đường chuyền 6,9 tới 12,4 điểm; hơn số bàn 5,8 tới 10,8 điểm (95%). **Đạt cả bốn tiêu chuẩn đặt trước.**
- Ba biến thể đã thử: có mặt cả chuỗi, xG của chuỗi, 15 giây cuối. Cả ba đều đạt; luật chọn lấy bản 15 giây cuối.
- r nửa mùa 0,86. Chỉ biết vị trí thi đấu thì đã được tới 0,77: phần lớn độ ổn định là do vị trí.

**Kết quả "ở đâu", nửa kiểm.** 36% đội-trận có ô lệch rõ. Đúng 42,4% so với đối chứng 31,8%, hơn 6,0 tới 15,2 điểm; số lần nhận +45% [31; 59].

- r nửa mùa 0,33; xáo trộn giữa người cùng vị trí trong giải: phân vị 95 là 0,22.
- Phép xáo trộn này đã sửa sau lần chạy đầu. Bản đầu xáo tên trong cùng đội, cùng vị trí, nơi thường chỉ có một người, nên không xáo được gì; theo bản ấy thì phần này trượt sát (0,327 so với 0,330). Cả hai ngưỡng ở `bq5_stability.csv`.

**Trận tâm điểm** (`bq5_pre_match.csv`).

| Leicester, đá chính | Chuỗi mỗi 90 phút | Có mặt cả chuỗi, phần của đội | Trong trận (8 chuỗi) |
|---|---|---|---|
| **Riyad Mahrez** | 4,5 | 58% | 4 |
| Jamie Vardy | 4,1 | 56% | 5 |
| Danny Drinkwater | 3,5 | 49% | 3 |
| Marc Albrighton | 3,4 | 46% | 6 |

- Trước trận: kèm riêng Mahrez. Chỗ nhận bóng của Mahrez giống các cầu thủ chạy cánh phải khác: **không có ô nào lệch rõ**, nên không cần chặn khu riêng.
- Trong trận: Mahrez có mặt ở nửa số chuỗi và ghi bàn phút 48, nhưng Albrighton mới đứng đầu.

**Giới hạn.**

- Ba trên bốn trận, người được chỉ **không** đứng đầu. Nên hiện ba người, đừng chỉ một.
- Đo sự có mặt, không đo công lao. Người dứt điểm nhiều được tính cao.
- Có khoảng 7 chuỗi mỗi đội mỗi trận; phần "ở đâu" chỉ vài lần nhận mỗi trận.
- Không biết kèm riêng có làm đội ấy yếu đi không. Chưa kiểm ở giải khác.
- Toạ độ là chỗ nhận bóng, không phải chỗ đứng khi không có bóng.

**Biểu đồ.** Hai phần cạnh nhau:

- Trái: thanh ngang, 5 người đứng đầu, số chuỗi mỗi 90 phút; màu nhấn cho người đầu tiên.
- Phải: **bản đồ nhiệt** nửa sân tấn công của người ấy, lưới 10×10 từ `evidence_grid.csv`, một dải màu theo số lần nhận bóng. Viền đậm ô nào lệch rõ so với người cùng vị trí.
- Bấm vào ô hoặc vào tên thì ra danh sách trận và pha.
- Tiêu đề: "Mahrez là đầu mối: có mặt trong 58% số chuỗi có sút". Dòng phụ: "Cách chọn này đúng người đứng đầu ở khoảng 1 trên 4 trận".
- Loại bỏ: tô màu theo chênh lệch từng ô nhỏ (115 lần nhận trên 96 ô, toàn nhiễu); mạng lưới đường chuyền (không đọc được trong 10 giây).

**Bằng chứng.** Mỗi lần nhận bóng trong chuỗi một dòng, mỗi lần có mặt trong chuỗi một dòng, đều kèm cú sút cuối chuỗi. Mahrez: 115 lần nhận, 104 chuỗi; nhiều nhất là trận gặp Swansea City, 2015-12-05.

---

## Dẫn ngược về trận: bảng `bq_evidence`

Một dòng = một sự kiện góp vào một BQ. Bảng không gắn với trận sắp đấu: khi hỏi thì lọc `match_date` < ngày đấu và `team` = đối thủ.

| Cột | Nghĩa |
|---|---|
| `bq`, `team`, `match_id`, `match_date`, `opponent` | câu hỏi; đội thực hiện hành động; trận |
| `period`, `clock`, `event_id`, `event_type` | hiệp; phút:giây; id gốc của StatsBomb; loại sự kiện |
| `player`, `x`, `y`, `end_x`, `end_y` | cầu thủ; toạ độ theo hướng tấn công của `team` |
| `part` | ô của câu trả lời: làn, vùng, phút, hoặc "tham gia 15 giây cuối" |
| `note`, `shot_event_id`, `shot_xg` | kết quả; cú sút liên quan |

- Khoá: (`bq`, `event_id`, `part`). Chia partition theo `bq`. BQ3 lọc theo trận và phút thay vì theo ngày.
- Từ một câu trả lời: lọc theo `part`, nhóm theo `match_id` để ra trận góp nhiều nhất, bấm vào trận để ra từng pha.
- Bản xuất cho Leicester (`eda/15_evidence.py`; BQ3 gồm cả City): `evidence_events.csv` (1.286 pha), `evidence_matches.csv` (xếp hạng trận), `evidence_grid.csv` (lưới 10×10 cho BQ1 và ba đầu mối của BQ5).
- `shot_xg` lặp lại khi nhiều dòng dẫn tới cùng cú sút. Muốn cộng thì bỏ trùng theo `shot_event_id`.

---

## Câu chuyện liền mạch

1. **Trước trận, theo đội.** Leicester không lệch về làn nào, phạt góc cũng không: đừng dồn người một bên. Luật chung: ép khi bóng còn trong 30 đơn vị đầu.
2. **Trước trận, theo cầu thủ.** Không có khu nào nổi bật, nhưng có người nổi bật: Riyad Mahrez có mặt trong 58% số chuỗi có sút, rồi tới Jamie Vardy. Bấm vào Mahrez để xem các pha ấy.
3. **Trong trận.** Leicester dẫn 3–0 sau 60 phút mà không có tín hiệu đỏ: City vẫn lấn sân. Hai bàn từ bóng chết, bàn còn lại do Mahrez ghi.
4. **Phút 81.** Đỏ lần đầu: Leicester lấn sân thật.
5. **Sau trận.** Nói thẳng phần công cụ không thấy: đá phạt biên, phản công, đầu mỗi hiệp. Rồi đưa bảng đúng, sai trên cả 1.517 trận.

## Đã thử và loại

| Câu hoặc cách làm | Kết quả | Vì sao loại | Script |
|---|---|---|---|
| Cầu thủ nào của ta đang tụt so với chính họ? (tỉ trọng đường chuyền 30 phút qua, mốc 60) | Báo 8,2% cầu thủ; tụt còn 53% rồi tự về 84%; chỉ 39,3% còn dưới 70% mức thường (không báo: 23,1%) | 61% số lần báo tự hết. Người bị báo không được thay nhiều hơn (21,8% so với 22,2%) | `09_bq4.py` |
| A. Đối thủ đang dồn vào làn khác kế hoạch? (5 biến thể) | Còn lệch 15 phút sau: 56,0%; không báo 50,0%; xáo trộn 44,3% | Dưới mức 65% đặt trước; cú sút không tăng rõ | `11_bq4_candidates.py` |
| B. Pressing của ta còn ăn không? (4 biến thể) | Còn lệch 64,6%; không báo 50,0%; xáo trộn 52,0% | Dưới mức 65%; cú sút không tăng rõ. Bản "đối thủ thoát ép" đạt (66,8%) nhưng luật không chọn, và không cho thấy nên hạ vạch | `11_bq4_candidates.py` |
| BQ6. Nên ép ai khi đối thủ triển khai bóng? (3 biến thể) | Người được chỉ chuyền hỏng hơn kỳ vọng 15% [4; 27], nhưng so với đồng đội thì khoảng 95% chạm 0 [−0,00; 0,25] | Mỗi trận chỉ khoảng 3 đường bị ép ở người ấy: thêm chừng 0,1 đường hỏng. Ta không sút nhiều hơn (2,7 so với 3,4 trên 100) | `14_players.py` |
| three-sixty cho BQ2 | 0,03% khung thấy tới vùng cấm địa đối diện | Không đo được người ở lại phía sau | `07_bq2.py` |
| Tracking SkillCorner cho câu xuống sức | 15 phút cuối: quãng đường bằng 89%, chạy nhanh bằng 75% của 15 phút đầu; mức từng người r = 0,16 và 0,32 | Khác giải, khác mùa. Chỉ dùng làm tải streaming | `09_bq4.py` |

- Tên file `bq4_*` trong `results/eda/` thuộc các câu đã loại. BQ4 hiện tại dùng `bq_setpiece_*`.
- BQ6 có tín hiệu thật ở mức cả mùa (r nửa mùa 0,47; xáo trộn 0,19), ví dụ Kasper Schmeichel chuyền hỏng 68% khi bị ép, kỳ vọng 40%. Nó quá nhỏ để đổi quyết định trong một trận.

## Đối chiếu khi cài bằng Spark

| Số phải khớp | Giá trị | File |
|---|---|---|
| Sự kiện; trận | 13.911.986; 3.961 | `profile_total.csv` |
| Dòng sửa timestamp; trận lệch tỷ số | 576; 0 | `quality.csv` |
| BQ1, lượt vào vòng cấm, năm làn | 10.068; 5.307; 5.184; 5.163; 10.173 | `bq1_lane_value.csv` |
| BQ1, Premier League theo trận | từng dòng | `bq1_entries_pl.csv` |
| BQ2, đường chuyền x < 30, bốn giải | 45.335 bị ép; 113.490 không | `bq2_band.csv` |
| BQ2, trận tâm điểm | 8 dòng | `bq2_focus_actual.csv` |
| BQ3, `e` của City ở trận tâm điểm | −0,61296 đường chuyền mỗi phút | `bq3_baseline_pl.csv` |
| BQ3, từng phút trận tâm điểm | 180 dòng | `bq3_focus_timeline.csv` |
| BQ4, phạt góc theo vùng (ngắn, gần, giữa, xa, ngoài) | 2.229; 5.190; 5.405; 2.202; 449 | `bq_setpiece_zone_value.csv` |
| BQ4, trận tâm điểm (gồm đá phạt biên) | 20 dòng | `bq_setpiece_focus.csv` |
| BQ5, số chuỗi ở bốn giải | 21.587 | – |
| BQ5, từng cầu thủ hai đội trước trận tâm điểm | từng dòng | `bq5_pre_match.csv` |
| Số dòng `bq_evidence`, BQ1 tới BQ5, bốn giải | 35.895; 45.335; 316.412; 15.475; 252.860 | `evidence_counts.csv` |

Ở trận tâm điểm, BQ2, BQ4 và số chuỗi của BQ5 đã được tính lại bằng Python thuần trên JSON gốc và khớp. 200 dòng bằng chứng lấy ngẫu nhiên cũng khớp JSON gốc.
