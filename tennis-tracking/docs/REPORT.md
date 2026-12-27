# Báo cáo: tin được tới đâu

Điểm của hai model, đã kiểm gì, chưa kiểm gì. Việc còn phải làm: `../HANDOFF.md`.

## Model loại cú tốt tới đâu

Dạy từ Silent Impact: 20 người, 5,860 cú cắt sẵn, và 368 phút đánh thật của 10 người trong số đó. Mọi điểm dưới đây chấm trên người model chưa gặp, trong buổi đánh thật: tự tìm cú rồi gọi tên.

**Watch ở tay cầm vợt** (`StrokeClassifier`):

| Loại cú | Số cú | Nhận ra được | Gọi tên này thì đúng | F1 | Khoảng 95% của F1 |
|---|---|---|---|---|---|
| Thuận tay | 880 | 96% | 95% | 0.96 | 0.93–0.98 |
| Trái tay | 344 | 95% | 95% | 0.95 | 0.92–0.97 |
| Giao bóng, đập | 453 | 99% | 96% | 0.97 | 0.91–0.99 |
| Vô-lê thuận | 82 | 67% | 82% | 0.74 | 0.55–0.88 |
| Vô-lê trái | 67 | 57% | 84% | 0.68 | 0.40–0.78 |

Tìm ra 99.6% số cú có nhãn; 91% thứ app báo là cú thật.

**Watch ở tay kia** (`StrokeClassifierOtherWrist`). Trong khảo sát 40 người chơi của bài báo gốc, ai có đồng hồ cũng đeo ở tay không cầm vợt, nên trường hợp này quan trọng:

| Loại cú | Nhận ra được | Gọi tên này thì đúng | F1 | Khoảng 95% của F1 |
|---|---|---|---|---|
| Thuận tay | 81% | 92% | 0.86 | 0.77–0.90 |
| Trái tay | 94% | 94% | 0.94 | 0.91–0.96 |
| Giao bóng, đập | 85% | 91% | 0.88 | 0.82–0.91 |
| Vô-lê | không gọi tên | | | |

Tìm ra 88% số cú (khoảng 80–93%); 90% thứ app báo là cú thật. Không có tốc độ vung. Vài người rất khó: hai trong 20 người chỉ đúng 55% và 63% trên cú cắt sẵn, người khác 83–99%.

Đọc các số này thế nào:

- Khoảng 95% lấy bằng cách bốc lại theo người. Chỉ có 10 người, một người chiếm một phần ba số cú, nên khoảng rộng.
- “Tìm ra 99.6%” là so với những cú tác giả đã đánh dấu. Họ tìm cú bằng một bộ dò rồi mới gán nhãn, nên cú mà bộ dò ấy sót thì không ai biết.
- **Vô-lê và cú cắt hay lẫn nhau.** 433 cú khác (cắt, bỏ nhỏ, bóng bổng) không có nhãn rõ nên không nằm trong bảng. Xấu nhất, tính mọi cú ấy là gọi sai, thì “gọi tên này thì đúng” ở tay cầm vợt còn 83% thuận tay, 69% trái tay, 65% vô-lê thuận, 56% vô-lê trái.
- App chỉ gọi vô-lê khi chắc từ 85%; loại khác từ 60%. Để 60% cho vô-lê thì app đếm gần gấp đôi số vô-lê thật.
- Mức 85%, bước quét và ngưỡng 0.5 của tay kia được chọn trên chính những buổi này, nên điểm có thể nhỉnh hơn thực tế một chút.
- Trên cú cắt sẵn, model tay cầm vợt đạt F1 0.989; model tay kia đúng 88.5%, bài báo gốc 88.2%. Cú cắt sẵn dễ hơn nhiều, đừng dùng để đoán ngoài sân.
- Cảm biến của họ là Xsens DOT, không phải Apple Watch. Trên trang, một model cũ hơn thử với bản ghi Apple Watch của 4 người chỉ đạt F1 0.80 thuận tay, 0.88 trái tay, 0.36 giao bóng (đều là giao tay thấp). Model này **chưa thử trên Apple Watch**; hãy coi khoảng cách ấy là rủi ro lớn nhất.
- Mười người trong buổi đánh thật đều thuận phải. Người thuận trái mới chấm trên cú cắt sẵn.

Cú nào model không chắc, app ghi “chưa rõ loại” và bạn tự gán. Những nhãn ấy dạy thêm được cho model.

## Đã kiểm

“Workflow” là `.github/workflows/tennis-tracking.yml`, chạy trên máy Mac của GitHub; `check.sh` là `tennis-tracking/tools/check.sh`.

| Kiểm gì | Chạy ở đâu | Kết quả |
|---|---|---|
| Hằng số Swift và Python cùng giá trị | `check.sh` | khớp |
| Test Python | `check.sh`, workflow | đạt |
| Hai model Core ML trong app so với PyTorch | workflow (cần macOS) | cùng đáp án trên 12 đoạn, mỗi model |
| Test `TennisCore`; Swift và Python viết riêng theo cùng spec, cùng ra đáp án trong `fixtures/` | `check.sh` trên máy có Swift, workflow | đạt |
| Test app iPhone, thư viện Apple là bản giả | `check.sh` trên Linux có Swift | đạt; không có nghĩa là chạy đúng trên máy thật |
| Sinh project, build hai app bằng Xcode, test app iPhone trên máy giả lập | workflow | đạt |
| Code phân tích của app chạy thẳng trên macOS với buổi dựng sẵn có video: 24 cú trong khoảng hai phút, một nhân vật 3D | workflow (`tools/demo-video/analyse.sh`) | tìm đủ 24 / 24 cú, giờ hai máy khớp; thấy người ở 97% số khung; chỗ đứng lệch trung vị 0.27 m; tốc độ chạy lệch 0.03 m/s |
| Chính app trên iPhone giả lập phân tích buổi ấy, mất 21 phút | workflow, khi chạy bằng tay | tìm đủ 24 / 24 cú; thấy người ở 95% số khung; chỗ đứng lệch trung vị 0.28 m |
| Bấm qua từng màn hình của app iPhone trên máy giả lập, chụp 23 ảnh; màn hình quay chỉ tới chỗ báo không có camera | workflow | đạt |
| App Watch trên máy giả lập ghi một buổi ngắn, hơn một phút, bằng cảm biến giả; `tools/check-recording.py` kiểm đủ mẫu, đúng CRC, không có khoảng trống | workflow | đạt: 7016 mẫu trong 70 giây, không mất mẫu nào |
| Cả chuỗi Python: dựng phiên → phân tích → báo cáo → EDA → dạy → xuất Core ML | chạy tay | chạy hết |
| Một buổi thật của Silent Impact, đổi sang đúng định dạng file của Watch, đồng hồ xoay lệch, chạy qua `analyse` | chạy tay | gọi đúng 157 / 158 cú; bản lật sang tay trái 154 / 158 |
| Như trên nhưng cố tình khai nhầm tay, hoặc sai dấu gia tốc | chạy tay | còn 15 và 5 / 158, đúng như mong đợi |

Buổi dựng sẵn chỉ có một người, nền sạch, máy đứng yên, cảm biến do máy tính sinh ra: nó cho biết các khâu nối đúng với nhau, không cho biết app đúng bao nhiêu trên sân thật.

Hai dòng cuối kiểm đường ống, không phải điểm của model: người trong buổi ấy đã nằm trong tập dạy.

## Chưa kiểm được

- **Chưa ai chạy app trên iPhone và Watch thật.** Máy giả lập không có camera, không có cảm biến thật, không nối Watch với iPhone được như ngoài sân.
- Watch ghi 15 phút liền khi tắt màn hình có đủ 99% số mẫu không; pin tụt bao nhiêu.
- iPhone quay hai giờ: nhiệt, dung lượng, tiếng và hình có lệch dần không; cuộc gọi đến giữa lúc quay.
- Stop trên iPhone có tới Watch khi màn hình Watch tắt không; file có về đủ khi app iPhone đang đóng không.
- Chỗ đứng có lệch đều không: trên video dựng, khung người của Apple kéo xuống dưới bàn chân, nên chỗ đứng lệch khoảng 0.2 m về phía máy quay. App không bù, vì chưa biết người thật có vậy không.
- Độ đúng khi tìm người trên sân thật; độ đúng khi tìm cú, gọi tên cú bằng Apple Watch.
- Người chơi có chịu ghi kết quả từng cú không. Không ghi thì không có câu trả lời nào về cú hỏng.
- Mới kiểm kiểu, chưa chạy: Start khi camera đang bị chiếm, Stop khi đang khởi động, Stop khi app vừa bị đóng, nối lại buổi tập sau khi app Watch tắt.

## Giới hạn đã biết

- Mỗi máy nghe được một cụm vỗ tay, nhưng là hai lần vỗ khác nhau, cùng nhịp: giờ lệch đúng bằng khoảng cách hai lần vỗ. Phiên được ghi `unverified`, câu trả lời có cảnh báo, nhưng máy không tự phát hiện được.
- Cú bóng gần vạch cuối sân bên kia chỉ lệch khoảng 1 pixel, nên app không tự phân biệt trong hay ngoài; người chơi phải bấm.
