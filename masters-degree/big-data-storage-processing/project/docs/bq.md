# Năm câu hỏi nghiệp vụ

Stakeholder duy nhất: **phòng phân tích trận đấu của một CLB**, tư vấn cho HLV trước và trong trận.
Dữ liệu trục: bốn giải nam 2015/16, 1.517 trận. Mỗi dòng gốc là một hành động của **một cầu thủ**, có vị trí trên sân và thời điểm.
Số đối chiếu ở `results/eda/`, cách tính ở `eda/`.

## Tóm tắt

| | Câu hỏi | Quyết định | Trả lời | Đứng vững? |
|---|---|---|---|---|
| BQ1 (lô) | Đối thủ đưa bóng vào vòng cấm từ làn nào nhiều hơn mức chung của giải? | Bít làn nào | Một trong ba mức: Dồn người (9% đội-trận), Nghiêng nhẹ (20%), Giữ cân (71%) | **Có, mức vừa** |
| BQ2 (lô) | Ép khi bóng ở đâu thì lợi hơn rủi ro? | Đẩy cao tới đâu | Càng gần khung thành họ, ép càng lợi; chắc nhất khoảng 18 m đầu | **Có, như luật chung.** Không riêng cho từng đối thủ |
| BQ3 (luồng) | Đối thủ đang lấn sân: nhất thời, hay đã thành thế trận? | Can thiệp ngay hay chờ | Lệch cả 5 và 15 phút: 76% còn lệch 10 phút sau | **Có** |
| BQ4 (lô) | Đối thủ đưa phạt góc vào đâu nhiều hơn mức chung? | Xếp người kèm ở đâu | Ba mức như BQ1: 12%, 23%, 65% | **Trượt 1 trong 4 tiêu chuẩn đặt trước** |
| BQ5 (lô) | Ai là đầu mối tấn công của đối thủ, nhận bóng ở đâu? | Kèm riêng ai, chặn khu nào | Ba cái tên, kèm từng pha và khu nhận bóng | **Có**, nhưng không chính xác hơn việc đếm cú sút và kiến tạo sút |

Mỗi câu chỉ dịch cán cân một chút (dòng "Đáng giá"), không câu nào tự quyết định được một trận. Sáu hướng đã thử và loại ở gần cuối.

## Cách đọc

- **xG** của một cú sút: xác suất nó thành bàn, từ 0 tới 1, StatsBomb tính sẵn. 0,1 xG bằng một phần mười bàn.
- **Đợt tấn công có cú sút:** một lượt cầm bóng liền mạch kết thúc hoặc đi qua ít nhất một cú sút, không bắt đầu từ phạt góc hay đá phạt.
- **Năm làn**, nhìn theo hướng tấn công của đối thủ: cánh trái; giữa cánh trái và trung lộ; trung lộ; giữa cánh phải và trung lộ; cánh phải.
- **Mét:** sân trong dữ liệu dài 120 đơn vị; coi là 105 m, nên 1 đơn vị dọc = 0,875 m. Phần kỹ thuật giữ đơn vị gốc để cài lại.
- **[a; b]** là khoảng tin cậy 95%, gom theo trận.
- **Đối chứng:** cùng câu trả lời ấy đem chấm trên trận của các đội khác (BQ5: cầu thủ cùng vị trí ở đội khác).

**Ba mức quyết định của BQ1 và BQ4:** "Dồn người" khi z ≥ 3, "Nghiêng nhẹ" khi 2 ≤ z < 3, còn lại "Giữ cân, đừng dồn" (z ở phần kỹ thuật).
Ba mức này đặt **sau khi đã xem kết quả**, thay cho một ngưỡng z ≥ 2 ban đầu. Chúng chỉ đổi cách nói, không đổi phép tính.

**Hai trận dùng làm ví dụ.**

- **Trận tâm điểm:** Manchester City 1–3 Leicester City, 2016-02-06, `match_id` 3754290. Chọn bằng luật đặt trước: Premier League, sau vòng 19, đội nhất gặp đội nhì. "Ta" là City.
- **Trận minh hoạ:** Manchester City 0–1 Manchester United, 2016-03-20, `match_id` 3754124. **Chọn sau khi thấy kết quả**, để có một ví dụ công cụ lên tiếng. Không dùng nó làm bằng chứng.

## BQ1. Đối thủ vào vòng cấm từ làn nào?

**Quyết định.** Dồn thêm người bít một làn, nghiêng nhẹ, hay giữ khối cân.

**Trả lời.**

- **Leicester: Giữ cân, đừng dồn.** Làn cao nhất là cánh trái, 30% số lượt; mức chung của giải 28%.
- **Manchester United: Dồn người** về cánh trái của họ: 39% số lượt, mức chung 27%. Trong trận, 6 trên 9 lượt đi qua làn ấy.

**Đáng giá.** Khi có báo, trận ấy có thêm khoảng 0,57 lượt vào vòng cấm qua làn bị báo, ứng với 0,04 xG. Mỗi đội có khoảng 12 lượt mỗi trận.

**Độ tin cậy** (cả mùa, 2.633 đội-trận). "Đúng" là trong trận ấy, tỉ trọng làn được chỉ cao hơn mức chung.

| Mức | Đội-trận | Nếu chỉ do may rủi | Đúng | Đối chứng | Số lượt so với kỳ vọng |
|---|---|---|---|---|---|
| Dồn người | 9,0% | 2,0% | 64,0% | 47,1% | +33% |
| Nghiêng nhẹ | 20,2% | 11,7% | 57,7% | 46,8% | +17% |
| Giữ cân, đừng dồn | 70,9% | 86,3% | 50,5% | 46,6% | +7% |

- "Giữ cân" là câu trả lời thật: nếu vẫn dồn theo làn cao nhất khi không có báo, chỉ đúng 50,5%, gần mức nền 46,6%.
- Ở mức "Nghiêng nhẹ", hơn một nửa số báo có thể chỉ do may rủi (11,7 trên 20,2). Vì vậy chỉ nên nghiêng.
- Độ lệch làn nửa đầu mùa với nửa sau: r = 0,47; xáo trộn: −0,04.

**Giới hạn.**

- Mù với bóng chết: 37% cú sút, 34% xG. BQ4 lấp một phần.
- 47% cú sút bóng sống có lượt vào vòng cấm trong 15 giây trước, chiếm 64% xG. Phần còn lại, 65% là sút ngoài vòng cấm.
- Chưa hiệu chỉnh theo đối thủ. Bít làn này thì đối thủ có thể sang làn khác.

**Biểu đồ.** Hai sân nhỏ cạnh nhau, mỗi sân chia năm làn: Leicester (không lệch) và một đội có lệch (Manchester United).
Mỗi làn ghi tỉ trọng và mức chung ("39%, giải 27%"). Chỉ tô màu làn bị báo: đậm cho "Dồn người", nhạt cho "Nghiêng nhẹ".
Tiêu đề: "Leicester không lệch về làn nào: giữ cân, đừng dồn". Số vẽ: `bq_examples.csv`. Loại bỏ: heatmap (đội nào cũng dày ở cánh), radar, mũi tên từng đường.

**Bằng chứng.** Mỗi lượt một dòng, kèm cú sút trong 15 giây sau. Leicester 263 lượt, Manchester United 421.

**Kỹ thuật.** Lượt vào vòng cấm (box entry) là một dòng thoả tất cả:

1. `team` = `possession_team`.
2. Đường chuyền bóng sống thành công (`outcome` null), hoặc Carry.
3. Điểm cuối trong vòng cấm: `end_x` ≥ 102 và 18 ≤ `end_y` ≤ 62.
4. Điểm đầu ngoài vòng cấm: không thoả (`x` ≥ 102 và 18 ≤ `y` ≤ 62).

Ô là làn theo `y` của điểm đầu: < 18; < 30; ≤ 50; ≤ 62; còn lại. **Phép lệch so với mức chung** (dùng lại ở BQ4, BQ5), với `c[i,k]` là số lượt ở trận i, ô k, `T[i]` là tổng trận i, n là số trận trước ngày đấu (cần ≥ 5):

- `S[k] = Σ c[i,k] / Σ T[i]`; `L[k]` cùng công thức cho mọi đội **khác** trong giải; `E[k] = S[k] − L[k]`.
- `SE[k] = sqrt( n/(n−1) · Σ (c[i,k] − S[k]·T[i])² ) / Σ T[i]`; `z = E / SE`. Lấy ô có `E` lớn nhất rồi xét `z`.

## BQ2. Ép khi bóng ở đâu thì lợi hơn rủi ro?

**Quyết định.** Đẩy đội hình lên ép cao tới đâu, từ đâu thì ưu tiên giữ cự ly.

**Trả lời. Càng gần khung thành họ, ép càng lợi; chắc nhất trong khoảng 18 m đầu.**

| Bóng cách khung thành đối thủ | Cú sút ròng trên 100 đường chuyền | xG ròng trên 100 đường chuyền | Đọc là |
|---|---|---|---|
| 0–18 m | **+2,0** [1,5; 2,5] | **+0,27** [0,18; 0,36] | chắc |
| 18–26 m | +1,0 [0,4; 1,5] | +0,03 [−0,06; 0,13] | thêm cú sút, chưa rõ thêm cơ hội tốt |
| 26–61 m | +0,1 [−0,1; 0,4] | −0,02 [−0,06; 0,02] | không thấy lợi |

"Ròng" là phần ta được thêm khi ép, trừ phần đối thủ được thêm. Trong 18 m đầu, 9 m gần và 9 m xa chưa phân được hơn kém.

**Đáng giá.** Mỗi trận một đội bị ép khoảng 15 đường chuyền trong 26 m đầu. So với không ép, số ấy ứng với 0,22 cú sút ròng, 0,023 xG.

**Độ tin cậy.**

- 0–26 m: +1,49 [1,08; 1,90] cú sút ròng. Lặp lại trên 2.444 trận khác: +1,64 [1,34; 1,93].
- 26–61 m: 2.444 trận khác cho +0,91 [0,73; 1,10]. Hai tập không đồng ý, nên không kết luận.
- So trong cùng trận, cùng đội ép, cùng vùng (35 m đầu): lợi +0,75, rủi ro −0,03. Không phải chỉ do đội mạnh ép nhiều.
- Bỏ 8 giây đầu của lượt cầm bóng: 0–26 m còn +1,07 [0,41; 1,73].
- **Không trả lời riêng cho từng đối thủ:** nửa mùa với nửa mùa r = −0,05. Leicester: +4,3 [−1,5; 10,2].

**Giới hạn.**

- Là liên hệ, không phải nhân quả: đội chọn ép lúc thuận lợi. Không đo được giá thể lực.
- three-sixty không giúp được: chỉ 0,03% khung thấy tới phần sân cần xem, nên không đếm được người ở lại phía sau.

**Biểu đồ.** Điểm và khoảng 95% theo từng vùng khoảng 9 m, có đường số 0; điểm đậm khi khoảng không chứa 0. Trục x ghi bằng mét, từ khung thành đối thủ. Tô nền đậm 0–18 m, nhạt 18–26 m.
Tiêu đề: "Càng gần khung thành họ, ép càng lợi". Vùng 61–70 m cũng dương (+0,7) nhưng là phòng ngự sân nhà: vẽ và ghi chú.

**Bằng chứng.** Mỗi đường chuyền bị ép trong 26 m đầu một dòng, kèm cú sút của bên ép trong 30 giây sau. Leicester 245, Manchester United 437.

**Kỹ thuật.**

- Đơn vị: mỗi đường chuyền bóng sống của đối thủ, `team` = `possession_team`, `x` < 80, thời điểm t. Vùng: `floor(x / 10)`. Dải trong bảng: `x` < 20; 20–30; 30–70.
- **Bị ép:** có ít nhất một Pressure của ta trong [t − 5.000, t]. **Lợi, rủi ro:** ta, đối thủ có cú sút (hoặc tổng xG) trong (t, t + 30.000].
- Lợi ròng = (lợi khi ép − lợi khi không) − (rủi ro khi ép − rủi ro khi không).
- Khoảng 95%: `u[m,g] = (S[m,g] − r[g]·n[m,g]) / N[g]`; phương sai là tổng theo trận m của `(u[m,ép] − u[m,không])²`.
- 2.423.227 đường chuyền: job gây shuffle lớn nhất của phần lô.

## BQ3. Đối thủ lấn sân: nhất thời hay đã thành thế trận?

**Quyết định.** Can thiệp ngay, hay chờ thêm.

**Trả lời.** So số đường chuyền ở 35 m cuối của hai đội với mức thường của chính cặp đấu ấy.

- **Vàng:** 5 phút qua lệch hẳn. Theo dõi, chưa đổi. **Đỏ:** 15 phút qua cũng lệch hẳn. Báo HLV.
- **Leicester:** City nhận vàng ở phút 20, 73–75, 80 và đỏ ở phút 81. **Ba bàn thua ở phút 3, 48, 60 đều không có cảnh báo.**
- **Manchester United:** City không nhận cảnh báo nào, và thua 0–1.

**Đáng giá.** 0,7 đợt đỏ mỗi trận. Trong 10 phút sau một phút đỏ, khả năng thủng lưới cao hơn 5,7 điểm (18,7% so với 13,0%).

**Độ tin cậy** (2.634 đội-trận, 110.628 phút chấm được).

| Tín hiệu | Phút | 10 phút sau còn lệch | Đối thủ ghi bàn |
|---|---|---|---|
| Không báo | 90,4% | 48,2% | 13,0% |
| Vàng, chưa đỏ | 5,1% | 58,7% | 14,5% |
| **Đỏ** | 4,5% | **75,5%** | **18,7%** |
| Đỏ gán sang trận khác | – | 52,5% | 14,2% |

So với cách đơn giản hơn, cùng số phút báo:

| Cách báo | Còn lệch | Ghi bàn | So với đỏ (còn lệch, điểm) |
|---|---|---|---|
| Chỉ 15 phút qua | 75,6% | 19,5% | −1,7 tới 1,9 |
| Chỉ 5 phút qua | 69,6% | 17,1% | −7,5 tới −4,5 |
| Cộng dồn từ đầu hiệp | **79,6%** | **21,9%** | 1,7 tới 6,4 |

- **Cửa sổ 5 phút không làm tăng độ đúng.** Nó chỉ cho biết chuyện ấy đang diễn ra lúc này: khi chỉ dùng 15 phút, 43% số phút báo rơi vào lúc 5 phút qua đã dịu.
- Cộng dồn từ đầu hiệp đúng hơn. Vẫn giữ định nghĩa vì HLV cần biết "bây giờ"; số cộng dồn nên hiện cạnh tín hiệu.
- Ngưỡng 10 và 20 chọn trên chính mùa này. Tính lại chỉ từ các ngày trước: còn lệch 75,2%, ghi bàn 18,9%. Kết luận không đổi.
- Báo động giả của đỏ: 24,5%; của vàng chưa đỏ: 41,3%. Đỏ có ở 45% đội-trận.

**Giới hạn.**

- Đỏ chỉ có thể xuất hiện ở 62 trên 90 phút (mù 14 phút đầu mỗi hiệp); chấm được ở 42 phút. Không chấm phút bù giờ.
- Báo thế trận, không báo bàn thua: 81% số phút đỏ không có bàn thua trong 10 phút sau. Mù với phản công và bóng chết.
- Lấn sân không phải nguy hiểm: trận tâm điểm City có 248 đường chuyền ở 35 m cuối, Leicester 83, nhưng Leicester có xG cao hơn (1,64 so với 1,09).
- Đưa tỷ số vào mức thường không cải thiện (72,8% so với 75,0%), nên chỉ hiện tỷ số cạnh tín hiệu. 400 trên 3.034 đội-trận đầu mùa chưa có mức thường.

**Biểu đồ.** Cột theo phút là 5 phút qua, màu xám, vàng, đỏ theo tín hiệu. **Vẽ thêm một đường là 15 phút qua**, bắt đầu từ phút 15 mỗi hiệp; để trống phần chưa đủ dữ liệu. Hai vạch ngưỡng có nhãn. Bàn thắng là chấm có tỷ số.
Tiêu đề: "Phút 81: Leicester lấn sân kéo dài". Số vẽ: `bq3_examples.csv`. Loại bỏ: xG cộng dồn, đồng hồ kim, hai đường riêng cho hai đội.

**Bằng chứng.** Mỗi đường chuyền ở 35 m cuối của hai đội một dòng; lấy 15 phút tới lúc báo. Phút 81: 30 của Leicester, 15 của City.

**Kỹ thuật.**

- `D[m]` = số Pass của đối thủ có `x` ≥ 80 trừ số Pass của ta có `x` ≥ 80, trong phút m = `floor(t / 60.000)` của hiệp. Đếm mọi Pass, kể cả hỏng và bóng chết.
- Mức thường (lô): `r[đội]` là trung bình theo trận của `ΣD / 90` (phút 0–44 mỗi hiệp), từ ≥ 5 trận trước, nhìn từ đội ấy. `e = (r[ta] − r[đối thủ]) / 2`.
- `R5 = Σ D[m−4..m] − 5e` (m ≥ 4). `R15 = Σ D[m−14..m] − 15e` (m ≥ 14). Vàng: `R5` ≥ 10. Đỏ: vàng và `R15` ≥ 20. Các phút báo cách nhau ≤ 5 phút là một đợt.
- Luồng chỉ cần Pass, Shot, Own Goal For. Mức thường là bảng tĩnh, đọc bằng stream-static join.

## BQ4. Đối thủ đưa phạt góc vào đâu?

**Câu này trượt một trong bốn tiêu chuẩn đặt trước:** trên nửa số trận để kiểm, nó đúng 53,0%, dưới mức 55%. Ba tiêu chuẩn kia đạt. Giữ lại vì nó lấp một phần điểm mù của BQ1.

**Quyết định.** Dồn người kèm ở cột gần, trước khung thành hay cột xa; có cử người chống phạt góc ngắn không.

**Trả lời.**

- **Leicester: Giữ cân.** Cao nhất là phạt góc ngắn, 19% so với mức chung 12%, từ 114 quả.
- **Manchester United: Dồn người** chống phạt góc ngắn: 25% so với 12%. Trong trận chỉ 1 trên 5 quả là ngắn.
- Báo cột xa đáng lo nhất. Phạt góc ngắn ít nguy hiểm nhất: chỉ cử một người ra.

**Đáng giá.** Khi có báo, trận ấy có thêm khoảng 0,39 quả tới vùng bị báo, ứng với 0,012 xG. Mỗi đội có khoảng 5 quả mỗi trận.

**Độ tin cậy.** Nửa để kiểm: đúng 53,0%, đối chứng 40,6%, hơn 7,8 tới 17,1 điểm; +25% số quả. **Khi không báo, vùng cao nhất cũng đã +13%**, nên phần thêm thật của tín hiệu chỉ khoảng một nửa. Cả mùa (2.553 đội-trận có phạt góc):

| Mức | Đội-trận | Nếu chỉ do may rủi | Đúng | Đối chứng | Số quả so với kỳ vọng |
|---|---|---|---|---|---|
| Dồn người | 12,0% | 1,5% | 57,0% | 40,9% | +42% |
| Nghiêng nhẹ | 22,8% | 9,3% | 54,1% | 40,3% | +30% |
| Giữ cân, đừng dồn | 65,2% | 89,2% | 48,8% | 43,3% | +11% |

- Ba biến thể đã thử; luật chọn lấy bản năm vùng. Hai biến thể kia đạt cả bốn tiêu chuẩn (58,8% và 61,5%) nhưng luật không chọn chúng.
- r nửa mùa 0,51 (xáo trộn dưới 0,07). Lặp lại ở 1.124 trận giải khác: 56,3% so với 40,8%, nhưng r chỉ 0,27.
- Chắc ở phạt góc ngắn (+78% số quả) và cột xa (+52%). Yếu ở cột gần (+16%) và trước khung thành (+8%).

**Giới hạn.**

- Phạt góc chiếm 41% xG bóng chết, khoảng 14% tổng xG. Không tính đá phạt biên; bàn phút 3 của Leicester là đá phạt biên.
- Bàn phút 60 từ phạt góc tới trước khung thành, vùng Leicester dùng **ít hơn** mức chung. Công cụ không báo sai, cũng không giúp tránh bàn ấy.
- Vùng là **chỗ bóng tới**, không phải ý định: quả hỏng ghi chỗ bị phá. Không biết ai kèm ai.

**Biểu đồ.** Nửa vòng cấm chia vùng, cùng cách tô màu với BQ1; dưới tên vùng ghi xG mỗi quả. Đặt Leicester cạnh Manchester United.
Tiêu đề: "Manchester United hay đá phạt góc ngắn: 25% số quả, giải 12%".

**Bằng chứng.** Mỗi quả một dòng, kèm cú sút trong 15 giây sau. Leicester 114 quả, Manchester United 166.

**Kỹ thuật.** `type` = Pass, `pass.type` = Corner. Lật để mọi quả đá từ phía y = 0: `ny = 80 − end_y` nếu `y` > 40, không thì `ny = end_y`. Dừng ở dòng đầu tiên thoả. Phép lệch như BQ1, cần thêm ≥ 20 quả.

| Vùng | Điều kiện | Tỉ trọng | xG mỗi quả ±95% (15 giây sau) |
|---|---|---|---|
| ngắn | `ny` < 18 | 14,4% | 0,023 ±0,003 |
| ngoài vòng cấm | `end_x` < 102 | 2,9% | 0,024 ±0,007 |
| cột gần | `ny` < 36 | 33,5% | 0,028 ±0,002 |
| trước khung thành | `ny` ≤ 44 | 34,9% | 0,038 ±0,002 |
| cột xa | còn lại | 14,2% | 0,034 ±0,004 |

## BQ5. Ai là đầu mối tấn công của đối thủ, nhận bóng ở đâu?

**Quyết định.** Kèm riêng ai, và chặn ở khu nào. Đây là vai trò trong lối đá, không phải xếp hạng hay dở.

**Một thước duy nhất:** cầu thủ **có mặt** trong một đợt tấn công nếu chạm bóng trong 15 giây trước cú sút cuối của đợt ấy (tính cả người sút).

**Trả lời: ba cái tên, bấm vào thì ra từng pha và khu nhận bóng.**

| Đối thủ | Đá chính | Có mặt trong số đợt tấn công của đội | Mỗi 90 phút | Trong trận |
|---|---|---|---|---|
| Leicester | Riyad Mahrez | 53% ±6 (95 đợt) | 4,5 ±1,0 | 4 trên 8 |
| | Jamie Vardy | 50% ±7 (96 đợt) | 4,1 ±1,0 | 5 trên 8 |
| | Danny Drinkwater | 40% ±7 (72 đợt) | 3,5 ±0,7 | 3 trên 8 |
| Manchester United | Juan Mata | 45% ±8 (94 đợt) | 3,9 ±0,8 | 2 trên 3 |
| | Anthony Martial | 48% ±6 (80 đợt) | 3,6 ±0,8 | 2 trên 3 |
| | Jesse Lingard | 34% ±14 (37 đợt) | 3,2 ±1,3 | 2 trên 3 |

- **Leicester có hai đầu mối, Mahrez và Vardy.** Khoảng tin cậy chồng nhau, nên không tách được ai hơn ai. Trong trận, Marc Albrighton mới có mặt nhiều nhất (6 trên 8).
- **Khu nhận bóng:** Mahrez và Vardy nhận bóng ở nơi người cùng vị trí hay nhận, không có khu nào để chặn riêng. Martial thì có: 34% số lần nhận ở cánh trái, 35 m cuối; người cùng vị trí 17%.

**Đáng giá.** Người đứng đầu danh sách có mặt trong 61% số đợt của đội, người bất kỳ 48% (tính cả đợt, không chỉ 15 giây cuối). Với khoảng 7 đợt mỗi trận, đó là thêm 0,9 đợt.

**Độ tin cậy** (nửa để kiểm, 1.172 đội-trận). Chấm bằng: ai có mặt trong nhiều đợt nhất ở trận ấy, tính cả đợt (thước chấm đặt trước).

| Cách chọn | Người đầu danh sách đứng đầu đội | Người đầu danh sách thuộc ba người đứng đầu | Ba tên có người đứng đầu đội |
|---|---|---|---|
| **BQ5** | 23,5% | 66,7% | 55,7% |
| Cú sút + kiến tạo sút mỗi 90 phút | 22,4% | 65,9% | 55,1% |
| Chỉ nhìn vị trí thi đấu | 19,0% | 60,7% | 49,7% |
| BQ5 khi chưa có đội hình ra sân | 15,9% | 43,3% | 38,4% |
| Số bàn; số đường chuyền | 15,1%; 13,9% | 58,2%; 54,3% | 47,3%; 34,6% |
| Ngẫu nhiên | 10,3% | 42,7% | 30,9% |

- Đạt cả bốn tiêu chuẩn đặt trước (hơn ngẫu nhiên, hơn số đường chuyền, hơn số bàn, thuộc ba người đứng đầu ≥ 50%).
- **Chưa hơn cách đếm cú sút và kiến tạo sút:** chênh 1,1 điểm [−0,6; 3,0]. Chấm bằng thước 15 giây cuối thì hai cách là 25,5% và 26,3%.
- Hơn cách chỉ nhìn vị trí: 4,5 điểm [2,2; 6,7].
- Vì vậy lý do dùng BQ5 **không phải độ chính xác**, mà là mỗi con số mở ra được các pha cụ thể và khu nhận bóng.
- Khu nhận bóng: 32% đội-trận có khu lệch rõ; đúng 41,5%, đối chứng 30,3%, hơn 6,2 tới 16,0 điểm. r nửa mùa 0,33, xáo trộn dưới 0,21.

**Giới hạn.**

- Ba trên bốn trận, người đầu danh sách **không** đứng đầu. Luôn hiện ba tên.
- Cần đội hình ra sân, có khoảng một giờ trước trận. Trước đó thì kém hẳn: trước trận Manchester United, đứng đầu là Wayne Rooney (61%), người không ra sân.
- Đo sự có mặt, không đo công lao. Phần trăm tính trên các trận người ấy có ra sân. Toạ độ là chỗ nhận bóng, không phải chỗ đứng.
- Không biết kèm riêng có làm đội ấy yếu đi không. Chưa kiểm ở giải khác.

**Biểu đồ, hai bước.**

1. **Chọn tên:** thanh ngang, 5 người, phần trăm đợt tấn công có mặt, có vạch khoảng 95%. Tiêu đề: "Mahrez và Vardy là hai đầu mối của Leicester".
2. **Bấm vào một tên mới hiện** bản đồ nhiệt của người ấy: nửa sân tấn công, lưới từ `evidence_grid.csv`, màu theo số lần nhận bóng; viền đậm khu lệch rõ. Kèm danh sách trận và pha.

Loại bỏ: tô màu theo chênh lệch từng ô nhỏ (khoảng 100 lần nhận trên 96 ô, toàn nhiễu); mạng lưới đường chuyền.

**Bằng chứng.** Mỗi lần có mặt và mỗi lần nhận bóng một dòng, kèm cú sút cuối đợt; lọc `late` = true. Mahrez: 95 đợt, 104 lần nhận; nhiều nhất ở trận gặp Swansea City, 2015-12-05.

**Kỹ thuật.**

- Đợt tấn công: một `(match_id, possession)` có cú sút của `possession_team`, `play_pattern` không phải From Corner, From Free Kick.
- Có mặt: ≥ 1 Pass, Carry, Dribble hoặc Shot với t trong [t cú sút cuối − 15.000, t cú sút cuối].
- Xếp hạng theo số đợt có mặt / phút trên sân × 90. Phút: từ 0 hoặc lúc vào thay, tới lúc bị thay, thẻ đỏ, hoặc 90; phút = `(period − 1)·45 + min(t / 60.000, 45)`.
- Đủ điều kiện: không phải thủ môn, ≥ 5 trận và ≥ 450 phút trước ngày đấu, có trong đội hình ra sân.
- Khu nhận bóng: Ball Receipt* thành công trong các đợt người ấy có mặt. 15 ô: ba dải (`x` < 60; 60–80; ≥ 80) × năm làn. Mức chung là người **cùng vị trí** ở đội khác, cân theo các vị trí người ấy đã đá. Cần 5 trận, 20 lần nhận, z ≥ 2.

## Các đối thủ còn lại của City

Mỗi dòng chỉ dùng dữ liệu trước ngày đấu (`bq_opponents.csv`). Ô để trống là "Giữ cân, đừng dồn". Phần trăm: tỉ trọng của đối thủ / mức chung.

| Ngày | Đối thủ | BQ1, làn | BQ4, phạt góc | BQ5, ba đầu mối đá chính |
|---|---|---|---|---|
| 2016-02-06 | Leicester City |  |  | Mahrez, Vardy, Drinkwater |
| 2016-02-14 | Tottenham Hotspur |  | **Nghiêng nhẹ**: ngắn 21% / 12% | Eriksen, Kane, Son |
| 2016-03-02 | Liverpool | **Dồn người**: giữa cánh phải và trung lộ 20% / 14% |  | Firmino, Lallana, Henderson |
| 2016-03-05 | Aston Villa |  |  | Veretout, Gueye, Ayew |
| 2016-03-12 | Norwich City |  | **Dồn người**: cột xa 29% / 15% | Hoolahan, Redmond, Howson |
| 2016-03-20 | Manchester United | **Dồn người**: cánh trái 39% / 27% | **Dồn người**: ngắn 25% / 12% | Mata, Martial, Lingard |
| 2016-04-02 | AFC Bournemouth |  |  | King, Ritchie, O'Kane |
| 2016-04-09 | West Bromwich Albion |  |  | Berahino, Rondón, Sessègnon |
| 2016-04-16 | Chelsea |  |  | Fàbregas, Pedro, Willian |
| 2016-04-19 | Newcastle United | **Dồn người**: cánh phải 40% / 28% |  | Townsend, Sissoko, Pérez |
| 2016-04-23 | Stoke City |  |  | Arnautović, Imbula, Diouf |
| 2016-05-01 | Southampton |  | **Nghiêng nhẹ**: trước khung thành 47% / 34% | Tadić, Mané, Long |
| 2016-05-08 | Arsenal | **Dồn người**: trung lộ 19% / 14% |  | Sánchez, Ramsey, Iwobi |
| 2016-05-15 | Swansea City |  |  | Montero, Routledge, Rangel |

7 trên 14 trận là "Giữ cân" ở cả hai câu; 5 trận có ít nhất một "Dồn người".

## Dẫn ngược về trận: bảng `bq_evidence`

Một dòng = một sự kiện góp vào một BQ. Bảng không gắn với trận sắp đấu: khi hỏi thì lọc `match_date` < ngày đấu và `team` = đối thủ.

| Cột | Nghĩa |
|---|---|
| `bq`, `team`, `match_id`, `match_date`, `opponent` | câu hỏi; đội thực hiện hành động; trận |
| `period`, `clock`, `event_id`, `event_type` | hiệp; phút:giây; id gốc của StatsBomb; loại sự kiện |
| `player`, `x`, `y`, `end_x`, `end_y` | cầu thủ; toạ độ theo hướng tấn công của `team` |
| `part` | ô của câu trả lời: làn, vùng, phút, khu nhận bóng, hoặc "tham gia 15 giây cuối" |
| `late` | chỉ BQ5: cầu thủ có mặt trong 15 giây cuối của đợt. Màn hình luôn lọc true |
| `note`, `shot_event_id`, `shot_xg` | kết quả; cú sút liên quan |

- Khoá: (`bq`, `event_id`, `part`). BQ3 lọc theo trận và phút thay vì theo ngày.
- Lọc theo `part`, nhóm theo `match_id` thì ra trận góp nhiều nhất; bấm vào trận thì ra từng pha.
- Bản xuất cho Leicester và Manchester United, phân biệt bằng `as_of_match`: `evidence_events.csv` (2.763 pha, BQ5 đã lọc `late`), `evidence_matches.csv` (xếp hạng trận), `evidence_grid.csv` (lưới cho BQ1 và ba đầu mối).
- `shot_xg` lặp lại khi nhiều dòng dẫn tới cùng cú sút: muốn cộng thì bỏ trùng theo `shot_event_id`.

## Câu chuyện liền mạch

1. **Trước trận, theo đội.** Leicester không lệch về làn nào, phạt góc cũng không: giữ cân. Luật chung: càng gần khung thành họ, ép càng lợi.
2. **Trước trận, theo cầu thủ.** Mahrez và Vardy, mỗi người có mặt trong khoảng một nửa số đợt tấn công. Bấm vào từng tên để xem các pha ấy.
3. **Trong trận.** Leicester dẫn 3–0 sau 60 phút mà không có tín hiệu đỏ: City vẫn lấn sân. Hai bàn từ bóng chết, bàn còn lại do Mahrez ghi.
4. **Phút 81.** Đỏ lần đầu: Leicester lấn sân thật.
5. **Khi công cụ lên tiếng.** Sáu tuần sau, gặp Manchester United: "Dồn người" về cánh trái của họ. Nói rõ trận này được chọn để minh hoạ.
6. **Nói thẳng phần không thấy:** đá phạt biên, phản công, đầu mỗi hiệp. Rồi đưa bảng đúng, sai trên cả 1.517 trận.

## Đã thử và loại

| Câu hoặc cách làm | Kết quả | Vì sao loại | Script |
|---|---|---|---|
| Cầu thủ nào của ta đang tụt so với chính họ? | Báo 8,2% cầu thủ ở phút 60; chuyền còn 53% mức thường rồi tự về 84% | 61% số lần báo tự hết. Người bị báo không được thay nhiều hơn (21,8% so với 22,2%) | `09_bq4.py` |
| A. Đối thủ đang dồn vào làn khác kế hoạch? (5 biến thể) | Còn lệch 15 phút sau: 56,0%; không báo 50,0%; xáo trộn 44,3% | Dưới mức 65% đặt trước; cú sút không tăng rõ | `11_bq4_candidates.py` |
| B. Pressing của ta còn ăn không? (4 biến thể) | Còn lệch 64,6%; không báo 50,0%; xáo trộn 52,0% | Dưới mức 65%. Bản "đối thủ thoát ép" đạt (66,8%) nhưng luật không chọn, và không cho thấy nên thôi ép | `11_bq4_candidates.py` |
| BQ6. Nên ép ai khi đối thủ triển khai bóng? (3 biến thể) | Người được chỉ chuyền hỏng hơn kỳ vọng 15% [4; 27] | So với đồng đội: +13 điểm [−0,4; 25,5], **trượt sát**. Mỗi trận chỉ khoảng 3 đường bị ép ở người ấy, thêm chừng 0,1 đường hỏng | `14_players.py` |
| three-sixty cho BQ2 | 0,03% khung thấy tới phần sân cần xem | Không đo được người ở lại phía sau | `07_bq2.py` |
| Tracking SkillCorner cho câu xuống sức | 15 phút cuối: quãng đường 89%, chạy nhanh 75% của 15 phút đầu | Khác giải, khác mùa. Chỉ dùng làm tải streaming | `09_bq4.py` |

Tên file `bq4_*` trong `results/eda/` thuộc các câu đã loại. BQ4 hiện tại dùng `bq_setpiece_*`.

## Đối chiếu khi cài bằng Spark

| Số phải khớp | Giá trị | File |
|---|---|---|
| Sự kiện; trận | 13.911.986; 3.961 | `profile_total.csv` |
| Dòng sửa timestamp; trận lệch tỷ số | 576; 0 | `quality.csv` |
| BQ1, lượt vào vòng cấm, năm làn | 10.068; 5.307; 5.184; 5.163; 10.173 | `bq1_lane_value.csv` |
| BQ1, Premier League theo trận | từng dòng | `bq1_entries_pl.csv` |
| BQ2, đường chuyền x < 30, bốn giải | 45.335 bị ép; 113.490 không | `bq2_band.csv` |
| BQ2, đường chuyền x < 20 | 22.748 bị ép; 58.970 không | `bq2_metres.csv` |
| BQ2, trận tâm điểm | 8 dòng | `bq2_focus_actual.csv` |
| BQ3, `e` của City ở trận tâm điểm | −0,61296 đường chuyền mỗi phút | `bq3_baseline_pl.csv` |
| BQ3, từng phút trận tâm điểm; hai trận ví dụ | 180 dòng; 360 dòng | `bq3_focus_timeline.csv`; `bq3_examples.csv` |
| BQ4, phạt góc theo vùng (ngắn, gần, giữa, xa, ngoài) | 2.229; 5.190; 5.405; 2.202; 449 | `bq_setpiece_zone_value.csv` |
| BQ5, số đợt tấn công có cú sút ở bốn giải | 21.587 | – |
| BQ5, từng cầu thủ trước hai trận ví dụ | từng dòng | `bq5_pre_match.csv` |
| BQ1, BQ4, BQ5 cho 14 đối thủ của City | từng dòng | `bq_opponents.csv`; `bq5_city_fixtures.csv` |
| Số dòng `bq_evidence`, BQ1 tới BQ5 | 35.895; 45.335; 316.412; 15.475; 252.860 | `evidence_counts.csv` |
| Trong đó BQ5 có `late` = true | 183.241 | `evidence_counts.csv` |

Các số chính đã được một bản tính độc lập từ JSON gốc xác nhận. Bản ấy gộp vị trí thi đấu thô hơn nên cách "chỉ nhìn vị trí" của BQ5 ra 19,7% thay vì 19,0%.
