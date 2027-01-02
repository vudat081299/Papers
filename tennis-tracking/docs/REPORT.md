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
- **Người thấp nhất.** Tay cầm vợt: thuận tay 71% (58 cú), trái tay 79% (48 cú). Tay kia: thuận tay 26% (53 cú), người kế 45% (31 cú); trái tay 86% (22 cú).
- “Tìm ra 99.6%” là so với những cú tác giả đã đánh dấu. Họ tìm cú bằng một bộ dò rồi mới gán nhãn, nên cú mà bộ dò ấy sót thì không ai biết.
- **Vô-lê và cú cắt hay lẫn nhau.** 433 cú khác (cắt, bỏ nhỏ, bóng bổng) không có nhãn rõ nên không nằm trong bảng. Xấu nhất, tính mọi cú ấy là gọi sai, thì “gọi tên này thì đúng” ở tay cầm vợt còn 83% thuận tay, 69% trái tay, 65% vô-lê thuận, 56% vô-lê trái. F1 cả chuỗi, tính chung mọi loại, từ 0.90 còn 0.74; ở tay kia từ 0.78 còn 0.67.
- App chỉ gọi vô-lê khi chắc từ 85%; loại khác từ 60%. Để 60% cho vô-lê thì app đếm khoảng 1.5 lần số vô-lê thật.
- Mức 85%, bước quét và ngưỡng 0.5 của tay kia được chọn trên chính những buổi này, nên điểm có thể nhỉnh hơn thực tế một chút.
- Trên cú cắt sẵn, model tay cầm vợt đạt F1 0.989; model tay kia đúng 88.5%, bài báo gốc 88.2%. Cú cắt sẵn dễ hơn nhiều, đừng dùng để đoán ngoài sân.
- Cảm biến của họ là Xsens DOT, không phải Apple Watch. Trên trang, một model cũ hơn thử với bản ghi Apple Watch của 4 người chỉ đạt F1 0.80 thuận tay, 0.88 trái tay, 0.36 giao bóng (đều là giao tay thấp). Model này **chưa thử trên Apple Watch**; hãy coi khoảng cách ấy là rủi ro lớn nhất.
- Mười người trong buổi đánh thật đều thuận phải. Người thuận trái mới chấm trên cú cắt sẵn.
- **Vung nhẹ thì kém hẳn.** Nhân nhỏ tốc độ xoay và lực (×0.8 / ×0.7; ×0.7 / ×0.6; ×0.6 / ×0.5) thì F1 cả chuỗi từ 0.90 còn 0.87; 0.80; 0.61. Đây là tín hiệu biến đổi, không phải người đánh nhẹ thật. Vì sao không dạy thêm với cú nhỏ đi: `DECISIONS.md`, mục 18.

Cú nào model không chắc, app ghi “chưa rõ loại” và bạn tự gán. Những nhãn ấy dạy thêm được cho model.

## Mặt nào của Watch đi trước

Luật đơn giản, app chưa dùng: mặt lưng đi trước là thuận tay, màn hình đi trước là trái tay. Thử trên các cú có nhãn trong 368 phút của Silent Impact, lúc chạm bóng tìm quanh nhãn có sẵn:

| Loại cú | Số cú | Mặt lưng đi trước | Màn hình đi trước |
|---|---|---|---|
| Thuận tay | 880 | 878 | 2 |
| Trái tay | 344 | 2 | 342 |
| Vô-lê thuận | 82 | 81 | 1 |
| Vô-lê trái | 67 | 31 | 36 |
| Giao bóng, đập | 453 | 453 | 0 |

- Đừng so thẳng với bảng của model: model phải tự tìm cú, chọn trong năm loại và loại bỏ thứ không phải cú đánh; luật này được cho sẵn cả ba.
- Chạy lại: `python examples/watch_face_rule.py Detection_Dominant.pkl` trong `analysis/`.

## Khai nhầm tay

Khai nhầm cả tay cầm vợt lẫn tay đeo thì F1 cả chuỗi còn khoảng 0.2. Chỉ khai nhầm tay cầm vợt thì app dùng model của tay kia: còn 0.06, ba phần tư số cú app báo mang tên sai. App xét các cú có hợp với tay đã khai không (`SPEC.md`, “Khai nhầm tay”) rồi hỏi, không tự đổi.

Đo trên 21 buổi của 10 người, mỗi buổi chấm bằng ba model chưa gặp người ấy, nên mỗi dòng có 63 lượt:

| Thật ra | Đã khai | App hỏi |
|---|---|---|
| Watch ở tay cầm vợt | đúng | 0 / 63 |
| Watch ở tay kia | đúng | 0 / 63 |
| Watch ở tay cầm vợt | ngược cả hai tay | 61 / 63 |
| Watch ở tay cầm vợt | chỉ nhầm tay cầm vợt | 60 / 63 |
| Watch ở tay kia | Watch ở tay cầm vợt | 58 / 63, trong đó 3 lần hỏi sai kiểu |

- Các mốc được chọn trên chính những buổi này, nên ngoài sân sẽ kém hơn.
- **Người vung nhẹ dễ bị hỏi oan:** tín hiệu ×0.6 / ×0.5 thì 11 / 63 lượt khai đúng vẫn bị hỏi; ×0.7 / ×0.6 thì 1 / 63.
- Dưới 100 đỉnh, chừng 10 phút đánh, app chưa xét được Watch ở tay nào.
- Watch ở tay kia mà khai ngược cả hai tay thì app không nhận ra.
- Chưa thử với Apple Watch, với người thuận trái trong buổi đánh thật.

## Dò vạch sân

Kéo vạch chạm lệch về vạch sơn, và xét vạch cũ còn khớp không (`SPEC.md`, “Dò vạch sân”). Đo bằng bản numpy trên 504 khung hình thật của CalTennis: một khu sân, chừng 8 sân cứng, iPhone ống kính 1×. Điểm dưới đây chấm trên 109 khung, 55 chỗ đặt máy, 4 sân không dùng khi chọn ngưỡng. Chỗ bắt đầu bị làm lệch là mô phỏng trên ảnh thật. “Sai” là lệch từ 0.3 m trở lên, ở đâu đó quanh vạch cuối.

| Việc | Số ca | Kết quả |
|---|---|---|
| Kéo vạch, trong giới hạn cho phép | 1,303 | đúng 99.2%; chắc 90.6%; sai mà vẫn chắc: 0 |
| Xét vạch cũ, app nói “khớp” | 290 | 5 lần sai (1.7%), cả năm lệch 0.30–0.35 m |

Bắt đầu từ bốn giao điểm xa nhau nhất thấy trong hình, bản numpy, 110 khung thật để riêng, 1×; chỗ lệch là mô phỏng:

| Bốn điểm lệch | Đúng | Chắc | Sai mà vẫn chắc |
|---|---|---|---|
| 5 điểm ảnh | 98% | 92% | 0 / 110 |
| 10 điểm ảnh | 96% | 90% | 0 / 110 |
| 20 điểm ảnh | 85% | 78% | 0 / 110 |

Bốn điểm đặt nhầm giao điểm (biên đơn thay biên đôi, nhầm vạch phía xa), lệch thêm 5 điểm ảnh, 40 khung thật để riêng: 170 ca, kéo về đúng 87, không chắc 82, sai mà vẫn chắc 1 (0.39 m, hai góc gần cùng nhầm). Ca không chắc thì app dùng đúng vạch người chơi kéo, nên chấm đặt nhầm vạch chỉ có mắt người thấy.

- Nhiều ca lấy từ cùng một khung, và chỉ có 55 chỗ đặt máy: số 0 không có nghĩa là không bao giờ sai.
- Mốc “đúng” cũng do cách kéo này tạo ra rồi soát bằng mắt. So với hiệu chuẩn của bộ dữ liệu thì lệch chừng 0.1–0.2 m.
- Khoảng 9% khung bị từ chối, sau góc sân nhiều hơn ở lưới. Khi ấy app dùng vạch người chơi kéo.
- Chưa thử: sân đất nện, sân cỏ, ống kính 0.5×, sân có vạch của môn khác, sân ở Việt Nam.
- CalTennis có giấy phép CC BY-NC 4.0 (phi thương mại). Các ngưỡng được chọn trên bộ dữ liệu này. Repo không chứa ảnh nào của nó; ảnh trong test do code vẽ.
- 0.5× mới thử trên **ảnh vẽ**, ba chỗ đặt (sau góc, sau giữa, bên hông), hình rộng 1920: bốn chấm lệch 8–11 điểm ảnh thì hút được cả ba, chỗ đứng sai nhiều nhất 0.05 m; lệch 21–27 điểm ảnh thì cả ba đều nói chưa chắc. Thử nhầm tiêu cự của ống kia thì luôn chưa chắc.
- Bản Swift cho cùng câu trả lời với bản numpy trên 42 khung thật chạy thử, và trên sáu ảnh vẽ trong `fixtures/court-lines.json`.
- Thời gian, bản release trên **Linux**, một ảnh 1920 × 1080: giữa 0.24 giây, lâu nhất 0.34 giây. Chưa đo trên iPhone.

## Đã kiểm

“Workflow” là `.github/workflows/tennis-tracking.yml`, chạy trên máy Mac của GitHub; “quick” là `tennis-tracking-quick.yml`, chạy trên Ubuntu và gồm mọi phần của `check.sh`; `check.sh` là `tennis-tracking/tools/check.sh`.

| Kiểm gì | Chạy ở đâu | Kết quả |
|---|---|---|
| Hằng số Swift và Python cùng giá trị | `check.sh` | khớp |
| Test Python | `check.sh`, workflow | đạt |
| Hai model Core ML trong app so với PyTorch | workflow (cần macOS) | cùng đáp án trên 12 đoạn, mỗi model |
| Test `TennisCore`; Swift và Python viết riêng theo cùng spec, cùng ra đáp án trong `fixtures/` | `check.sh` trên máy có Swift, workflow | đạt |
| Test app iPhone, thư viện Apple là bản giả | `check.sh` trên Linux có Swift | đạt; không có nghĩa là chạy đúng trên máy thật |
| Sinh project, build hai app bằng Xcode, test app iPhone trên máy giả lập | workflow | đạt |
| Code phân tích của app chạy thẳng trên macOS với buổi dựng sẵn có video: 24 cú trong khoảng hai phút, một nhân vật 3D | workflow (`tools/demo-video/analyse.sh`) | tìm đủ 24 / 24 cú, cả 24 cú có chỗ đứng, giờ hai máy khớp; thấy người ở 97% số khung; chỗ đứng lệch trung vị 0.28 m; tốc độ chạy lệch 0.03 m/s |
| Chính app trên iPhone giả lập phân tích buổi ấy, mất 19 phút | workflow, khi chạy bằng tay | tìm đủ 24 / 24 cú, cả 24 cú có chỗ đứng; thấy người ở 95% số khung; chỗ đứng lệch trung vị 0.27 m |
| Bấm qua từng màn hình của app iPhone trên máy giả lập, chụp từng màn; màn hình quay chỉ tới chỗ báo không có camera | workflow | đạt |
| Dựng riêng từng màn hình, từng trạng thái của app iPhone với dữ liệu dựng sẵn: nền sáng, nền tối, chữ rất to. Hình camera ở đây là ảnh, không phải camera | workflow (`app/PhoneTests/Gallery/`) | dựng đủ, không màn nào treo; đẹp hay không thì người xem |
| 34 trạng thái của app Watch trên chiếc nhỏ nhất và lớn nhất, 17 trạng thái với chữ rất to | workflow | hiện đủ, không văng |
| App Watch trên máy giả lập ghi một buổi ngắn, hơn một phút, bằng cảm biến giả; `tools/check-recording.py` kiểm đủ mẫu, đúng CRC, không có khoảng trống | workflow | đạt: 7016 mẫu trong 70 giây, không mất mẫu nào |
| File xuất cho Tennis Dashboard: Swift và Python cùng ra đáp án trong `fixtures/web-export.json`; trang so với số tính lại riêng từ file mẫu | workflow, `check.sh`, `pages/tools/verify-tennis-dashboard.py` | đạt với dữ liệu dựng sẵn; chưa thử file từ iPhone thật, chưa thử Safari |
| Đường cổ tay và lúc giật quanh mỗi cú, trên 21 buổi thật của Silent Impact, 10 người, 2,257 cú, hạ xuống 100 Hz | chạy tay | có đường ở 99.7% số cú, thấy cú giật ở 98.4%; 92% số cú nằm trong nhóm có đa số cùng nhãn (`docs/SPEC.md`, mục 4 và 7). Swift, Python và JS cùng đáp án trong `fixtures/wrist.json`, `fixtures/groups.json`. Chưa thử với Apple Watch: ngưỡng cú giật phải xem lại đầu tiên |
| Cả chuỗi Python: dựng phiên → phân tích → báo cáo → EDA → dạy → xuất Core ML | chạy tay | chạy hết |
| Một buổi thật của Silent Impact, đổi sang đúng định dạng file của Watch, đồng hồ xoay lệch, chạy qua `analyse` | chạy tay | gọi đúng 157 / 158 cú; bản lật sang tay trái 154 / 158 |
| Như trên nhưng cố tình khai nhầm tay, hoặc sai dấu gia tốc | chạy tay | còn 15 và 5 / 158, đúng như mong đợi |
| Vừa quay vừa giảm hình lúc nghỉ, bỏ lúc nghỉ sau buổi, xuất các đoạn thành video, quay bị ngắt giữa chừng: phim dựng sẵn 100–140 giây qua bộ nén và bộ ghi thật của Apple | workflow (`app/PhoneTests/Device/`) | đạt, cả bản bỏ hẳn lúc nghỉ lẫn bản giảm hình: đúng đoạn cần giữ, giờ từng hình không đổi, tiếng bóng đúng chỗ trong 0.05 giây. Máy giả lập, 10 hình mỗi giây; chưa thử camera thật 60 hình mỗi giây |
| Máy chủ: mỗi người chỉ chạm được dòng của mình, giới hạn dung lượng cả khi sửa dòng, xoá tài khoản sạch | quick, chạy tay, `backend/test/run.py`, với phần đăng nhập và REST thật của Supabase trên máy này | đạt; chưa thử trên dự án Supabase thật |
| Cú lên web: 40 cú từ một iPhone giả tới trang đang mở, tính từ lúc đánh | chạy tay | nửa số cú trong 1.64 giây, chậm nhất 1.87 giây; mỗi lượt mạng chậm thêm 200 ms thì 1.88 và 2.21 giây. Đoạn Watch tới iPhone (0.6 giây) và chờ đỉnh cú (0.8 giây) là số giả định, chưa đo |

Buổi dựng sẵn chỉ có một người, nền sạch, máy đứng yên, cảm biến do máy tính sinh ra: nó cho biết các khâu nối đúng với nhau, không cho biết app đúng bao nhiêu trên sân thật.

Hai dòng về một buổi thật của Silent Impact (khai đúng, và cố tình khai nhầm) kiểm đường ống, không phải điểm của model: người trong buổi ấy đã nằm trong tập dạy.

## Chưa kiểm được

- Kéo hình iPhone trên sân nhỏ, số hình đang lưu lúc quay: mới kiểm luật bằng test, chưa thử bằng ngón tay và camera thật.
- Kéo bốn chấm, kể cả chấm ngoài hình: chưa thử bằng ngón tay trên máy thật, chưa thử ngoài sân.
- Dò vạch sân trong app: chưa chạy với camera thật. Trên Linux chỉ thử với ảnh vẽ bằng code; bước đổi khung hình sang ảnh xám và góc nhìn camera báo chưa chạy lần nào.
- **App đã cài lên iPhone và Watch thật, nhưng chưa buổi nào ngoài sân được kiểm số đo.** Máy giả lập không có camera, không có cảm biến thật, không nối Watch với iPhone được như ngoài sân.
- Watch ghi 15 phút liền khi tắt màn hình có đủ 99% số mẫu không; pin tụt bao nhiêu.
- Tạm dừng rồi quay tiếp: bao lâu thì có hình lại, nét có giữ nguyên không, pin và nhiệt đỡ bao nhiêu trong 120 phút.
- Ghép nhiều đoạn phim quay bằng camera thật. Trên Linux mới kiểm bằng phim giả, có tắt app sau từng thao tác file.
- Quãng đường theo Watch: chưa biết buổi tập tennis có đưa số không, và lệch bao nhiêu trên sân. Năng lượng và 220 trừ tuổi là ước tính.
- iPhone quay hai giờ: nhiệt, dung lượng, tiếng và hình có lệch dần không; cuộc gọi đến giữa lúc quay.
- Stop trên iPhone có tới Watch khi màn hình Watch tắt không; file có về đủ khi app iPhone đang đóng không.
- Chỗ đứng có lệch đều không: trên video dựng, khung người của Apple kéo xuống dưới bàn chân, nên chỗ đứng lệch khoảng 0.2 m về phía máy quay. App không bù, vì chưa biết người thật có vậy không.
- Độ đúng khi tìm người trên sân thật; độ đúng khi tìm cú, gọi tên cú bằng Apple Watch.
- Cú vung thật mất bao lâu để lên web, qua Bluetooth, mạng và máy chủ thật.
- Quay tiết kiệm trên iPhone thật: đỡ pin và dung lượng bao nhiêu, máy nóng, hình rớt, đổi số hình giữa lúc quay có mất khung không. Camera chậm thì bộ nén có dùng ít dung lượng hơn không cũng chưa biết, vì nó nhắm một số bit mỗi giây.
- Nhận tiếng bóng bằng bộ phân loại của Apple, nhận đường bóng bay: đúng tới đâu, chưa đo. Mọi ngưỡng là số đoán.
- Người chơi có chịu chấm kết quả từng cú không. Không chấm thì không có câu trả lời nào về cú hỏng.
- Mới kiểm kiểu, chưa chạy: Start khi camera đang bị chiếm, Stop khi đang khởi động, Stop khi app vừa bị đóng, nối lại buổi tập sau khi app Watch tắt.

## Giới hạn đã biết

Mọi số trong mục này đo trên cảnh dựng sẵn bằng máy tính, chưa phải trên sân thật.

Theo dõi người chơi (36 buổi dựng, mỗi buổi 160 giây, cứ 5 giây một cú):

- Đánh đơn, hoặc bạn tập một mình: không cú nào gán nhầm người, app không hỏi câu nào.
- Có người thứ hai cùng nửa sân: app để trống vị trí và hỏi, thay vì lặng lẽ theo nhầm người. Trả lời đúng rồi thì còn nhầm 10 trên 805 cú khi đánh đôi, 2 trên 799 cú khi hai người hay đi cắt nhau.
- Đổi lại là nhiều câu hỏi: đánh đôi khoảng 4 câu mỗi buổi dựng, cắt nhau liên tục khoảng 8 câu. Không trả lời thì cú ở những đoạn ấy không có vị trí.
- Người thứ hai mà app chưa thấy, hoặc mấy giây rồi không thấy, hiện ra gần bạn đúng lúc bạn bị che thì app có thể theo nhầm mà không hỏi; chạm “Đây không phải tôi” để sửa.
- Thêm nhiễu kiểu bộ tìm người của Apple (khung cụt, khung đôi, mất người tới 1.5 giây): đánh đơn vẫn không nhầm người, khoảng một câu hỏi thừa mỗi 6 buổi dựng; có người thứ hai thì nhầm khoảng 2% số cú.
- App chỉ thấy khung người, không nhận ra mặt hay áo; hai người đổi chỗ khi cả hai ra khỏi hình thì chỉ có bạn phân biệt được.

Khớp giờ:

- Vỗ tay trái với chuỗi cú thì bị bỏ. Vỗ tay không có gì để đối chiếu (chưa đủ 20 cú, hoặc bản ghi cũ không có giờ Unix) vẫn có thể ghép nhầm hai lần vỗ khác nhau; phiên ấy là `unverified` và câu trả lời có cảnh báo.
- Máy bắn bóng đều nhịp thì chuỗi cú không nói được gì, cần vỗ tay. Micro không nghe được cú của bạn mà lại thiếu vỗ tay thì phải khớp bằng tay.
- Một cụm vỗ tay lệch dưới 0.25 s so với chuỗi cú vẫn được nhận, nên giờ có thể lệch tới khoảng 0.3 s.
- Gió giật mạnh vẫn che tiếng vỗ: nghe ra 40% số cụm, gió vừa 68–80%, gió nhẹ 85–100%.

Lọc đoạn có bóng bằng tiếng lúc đang quay (tiếng sân dựng sẵn, 6 trận 15 phút mỗi mức; máy sau vạch cuối 8 m, người kia xa thêm 24 m; mức nền, bước chân, sức đánh là giả định):

| Tiếng nền | Mất cú khi cần to hơn nền 8 lần | Mất cú khi cần 5 lần (đang dùng) | Lúc nghỉ bị giữ, 8 lần → 5 lần |
|---|---|---|---|
| 45 dBA | 0% | 0% | 17% → 34% |
| 50 dBA | 0.4% | 0% | 4% → 9% |
| 55 dBA | 2.1% | 0.8% | 0% → 1% |
| 60 dBA | 8.8% | 5.3% | 0% → 0% |
| 65 dBA | 28% | 17% | 0% → 0% |
| ve kêu 70 dBA | 87% | 73% | 0% → 0% |

- Cú mất trước hết là cú lẻ của người ở xa: giao hỏng, giao ăn điểm. Trong chuỗi, nghe được cú của người gần là đủ giữ cả chuỗi.
- Các số trên đo khi nghe là tiếng gắt nào cũng nhận, chưa qua bộ phân loại. Sân yên thì lọc ít tác dụng: gió, bước chân, nói chuyện, nhặt bóng, sân bên giữ lại khoảng 50–90% lúc nghỉ.
- Có Watch ở tay cầm vợt thì giờ các nhịp vung cũng giữ đoạn phim. Mô phỏng với ngưỡng 8 lần, coi như Watch thấy 98% cú của người gần: mất cú ở nền 65 dBA từ 28% còn 6%, ve kêu 70 dBA từ 87% còn 7%. Chưa mô phỏng lại với code đang dùng.
- Không có Watch mà sân rất ồn hay có ve kêu thì đừng bật tiết kiệm: quay hết, vì cú mất lúc quay là mất hẳn.

Vị trí và tốc độ:

- Nửa sân xa không đo được tốc độ chạy: khung người rung 3 điểm ảnh đã làm người đứng yên bị xếp là đang chạy ở khoảng một phần ba số cú. Cú ở đó không vào câu “hỏng khi đang chạy”.
- Nới nhiễu đo theo khoảng cách sửa được chuyện ấy trên cảnh dựng, nhưng phải biết khung người thật rung bao nhiêu điểm ảnh rồi mới dùng.
- Máy bị xê dịch sau khi chạm vạch sân: app tự nhận ra bằng cảm biến và so ảnh, rồi để trống chỗ đứng tới khi đánh dấu lại (`docs/SPEC.md`, mục Máy bị xê dịch). Mọi ngưỡng là giả định; mới thử bằng chuyển động và phép biến đổi dựng sẵn, chưa thử Vision và cảm biến trên máy thật. Dời dưới 8 điểm ảnh (0.3 độ ở 1×, tới 0.6 độ ở 0.5×) thì app không báo là đã dời, và chỗ đứng gần máy có thể lệch tới chừng 0.5 m.
- Chạm vạch, mô phỏng: chạm lệch 60 điểm ảnh làm chỗ đứng sai trên 1 m thì app còn để lọt tới 15%, lệch 30 điểm ảnh để lọt tới một nửa (`docs/SPEC.md`, mục Chỗ đặt máy); phần ấy phải nhìn vạch vàng có trùng vạch thật không.

Thống kê:

- Thói quen của bạn mỗi buổi một khác, nên phải có nhiều buổi. Khi tỷ lệ hỏng tăng từ khoảng 20% lên 40% lúc chạy: 240 cú trong 4 buổi chỉ thấy ra 34% số lần, 480 cú trong 8 buổi 82%, 960 cú trong 16 buổi gần như luôn; nói “đủ chắc” thì 0, 12 và 72%.
- Đổi bài tập giữa buổi thì câu “cuối buổi có hỏng nhiều hơn không” sai, và app không phát hiện được. Câu trả lời có nhắc.

Bóng:

- Cú bóng gần vạch cuối sân bên kia chỉ lệch khoảng 1 pixel, nên app không tự phân biệt trong hay ngoài; người chơi phải bấm.
