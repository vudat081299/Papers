# Báo cáo: đã làm gì, tin được tới đâu

## Kết quả

| Đầu ra | Ở đâu | Trạng thái |
|---|---|---|
| Trang web: tư duy, 14 hình tương tác, EDA | [Tennis Tracking](https://vudat081299.github.io/Papers/pages/tennis-tracking.html) | chạy, đã kiểm trên trình duyệt |
| App iPhone (P1–P19) | `app/Phone/` | build được bằng Xcode, test đạt trên iPhone giả lập, chưa mở từng màn hình; **chưa chạy trên iPhone thật** |
| App Watch (W1–W6) | `app/Watch/` | build được bằng Xcode, chưa mở trên Watch giả lập; **chưa chạy trên Watch thật** |
| Lõi tính toán Swift | `app/TennisCore/` | test đạt trên Linux và macOS |
| Phân tích, EDA, báo cáo BQ1–BQ8, dạy model, xuất Core ML | `analysis/` | chạy từ đầu tới cuối |
| Hai model loại cú: tay cầm vợt, tay kia | `app/Phone/Resources/`, mỗi file 208 KB | dạy trên cú thật của 20 người; **chưa thử trên Apple Watch** |
| Spec, đáp án chung | `docs/SPEC.md`, `fixtures/` | xong |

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

## Hệ thống chạy thế nào

1. Watch ghi chuyển động cổ tay 100 lần mỗi giây, lưu từng đoạn 60 giây, gửi sang iPhone. Chỉ cho xoá khi iPhone báo đã nhận đủ.
2. iPhone quay video, ghi giờ của từng khung hình.
3. Sau buổi: khớp giờ hai máy bằng tiếng vỗ tay, tìm đỉnh vung, gọi tên cú, tìm chỗ đứng trên sân.
4. Bạn xem lại từng cú, bấm Vào, Lưới, Ngoài hoặc Không rõ.
5. App trả lời câu hỏi, kèm số cú. Chưa đủ dữ liệu thì nói “chưa rõ”. Câu “tôi hỏng khi nào” chỉ tính ở mốc 240, 480, 960 cú, để không kết luận sai do xem lại nhiều lần.

Khi máy đoán sai thì sửa được: đặt giờ khớp bằng tay, đổi tay cầm vợt của một buổi, chỉ lại người chơi, sửa loại cú, thêm hoặc bỏ cú.

Mọi việc chạy trên máy của bạn, không cần mạng, không gửi video đi đâu.

## Đã kiểm

| Kiểm gì | Kết quả |
|---|---|
| Python: test tự động | 163 đạt, 1 bỏ qua ở mỗi máy (Linux không chạy được Core ML, máy Mac thử không có ffmpeg) |
| Lõi Swift, trên Linux và macOS | 85 đạt |
| Phần không có giao diện của app iPhone, trên Linux, camera và WatchConnectivity là bản giả | 63 đạt |
| Hai app build bằng Xcode 16.4 cho máy thật, không ký | được, không lỗi |
| Test của app iPhone trên iPhone giả lập | 46 đạt, 1 bỏ qua; đo trước đợt sửa cuối |
| Hai model Core ML trong app so với PyTorch | cùng đáp án trên 12 đoạn, mỗi model |
| Swift và Python viết riêng theo cùng spec, cùng ra đáp án trong `fixtures/` | khớp cả 12 file |
| Hằng số hai bên | 74 cái khớp |
| Cả chuỗi Python: dựng phiên → phân tích → báo cáo → EDA → dạy → xuất Core ML | chạy hết |
| Trang web: 1280 và 390, sáng và tối, bấm mọi nút; số trong hình tính lại bằng `pages/tools/verify-tennis-tracking.py` | sạch |
| Một buổi thật của Silent Impact, đổi sang đúng định dạng file của Watch, đồng hồ xoay lệch, chạy qua `analyse` | gọi đúng 157 / 158 cú; bản lật sang tay trái 154 / 158 |
| Như trên nhưng cố tình khai nhầm tay, hoặc sai dấu gia tốc | còn 15 và 5 / 158, đúng như mong đợi |

Hai dòng cuối của bảng kiểm đường ống, không phải điểm của model: người trong buổi ấy đã nằm trong tập dạy.

## Lỗi tìm ra khi soi lại, đã sửa

Soi từ nhiều góc: thống kê, dạy model, app iOS và Watch, sản phẩm, đầu tư. Những lỗi đáng kể nhất:

| Lỗi | Hậu quả nếu để vậy |
|---|---|
| Thử nghiệm cũ / mới bỏ sót cú người chơi tự thêm | có thể đảo ngược kết luận |
| Một nhóm hỏng 100% mà vẫn ghi “chưa thấy khác biệt” | bỏ lỡ khác biệt rõ nhất |
| Luật “buổi khác thường” quá dễ | đánh đều vẫn bị báo khoảng 30% số buổi; luật mới 2–4% (mô phỏng) |
| Ghép nhầm hai lần vỗ tay | giờ lệch hàng chục phút mà không báo |
| Xem kết quả thử nghiệm khi chưa xong | dễ thấy “có tác dụng” do may rủi |
| Chạm 8 điểm vạch sân dồn về phía xa | vị trí lệch hàng mét; app nay bắt buộc 2 điểm trên vạch gần máy |
| Một dòng khiến app iPhone không build được | không cài được app |
| Ghép video khi iPhone còn đang quay; dọn nhầm bản đang ghi trên Watch | mất bản ghi |
| Dạy bằng gia tốc bỏ trọng lực, trong khi dữ liệu còn cả trọng lực | điểm vẫn đẹp, ra Apple Watch thì gọi sai |
| Gia tốc của Apple Watch ngược dấu với bộ dữ liệu | cú thuận bị gọi thành cú trái |
| Người thuận trái chưa được lật gương trong app | như trên |
| Cách chấm đầu tiên gộp cú cắt sẵn với cú thật | giấu mất chỗ yếu ở vô lê |
| File model trùng tên với file Swift Xcode tự sinh | app không build được khi có model |
| Khớp giờ hỏng thì giấu luôn mọi cú | không xem được buổi ấy |
| Đeo Watch ở tay không cầm vợt thì mọi cú đều “chưa rõ” | app vô dụng với phần đông người có đồng hồ |
| Tính lại “tôi hỏng khi nào” sau mỗi buổi | khoảng 20% người chơi thấy một kết luận sai |
| Buổi chỉ ghi kết quả vài cú vẫn được tính | cú hỏng dễ nhớ hơn nên kết quả lệch |
| Vô-lê gọi tên quá dễ | đếm gần gấp đôi số vô-lê thật |
| Stop sớm, hoặc Stop trên tay rồi iPhone lại gọi Watch chạy tiếp | Watch ghi mãi, hoặc ghi ngoài ý người chơi |
| Watch gửi thêm dữ liệu sau khi đã phân tích xong | phần cú sau bị bỏ qua mà không báo |
| Phân tích lại bằng model khác thì cú đổi mã | mất nhãn và kết quả đã ghi |

## Chưa kiểm được

- **Chưa ai chạy app trên iPhone và Watch thật.** Máy giả lập không có camera, không có cảm biến, không nối Watch với iPhone được như ngoài sân.
- Watch ghi 15 phút liền khi tắt màn hình có đủ 99% số mẫu không; pin tụt bao nhiêu.
- iPhone quay hai giờ: nhiệt, dung lượng, tiếng và hình có lệch dần không; cuộc gọi đến giữa lúc quay.
- Stop trên iPhone có tới Watch khi màn hình Watch tắt không; file có về đủ khi app iPhone đang đóng không.
- Độ đúng khi tìm người trên sân thật; độ đúng khi tìm cú, gọi tên cú bằng Apple Watch.
- Người chơi có chịu ghi kết quả từng cú không. Không ghi thì không có câu trả lời nào về cú hỏng.

## Việc của bạn, theo thứ tự

1. Cài app theo mục Cài app của `README.md`.
2. Ở nhà: Watch ghi 15 phút, tắt màn hình, gửi sang iPhone. Xem số mẫu và khoảng trống app báo.
3. Trên sân, phép thử quyết định: đeo ở tay cầm vợt, đánh 10 cú thuận rồi 10 cú trái. **Đúng từ 18 trên 20 thì đi tiếp.** Dưới mức ấy thì dừng, gửi thư mục phiên ra máy tính xem; model chưa hợp Apple Watch.
4. Một buổi 20 phút có quay, vỗ tay đầu, giữa, cuối. Xem chỗ đứng trên bản đồ có đúng không.
5. Đạt thì thử thêm khoảng 8 người, ít nhất 2 người thuận trái. Sửa nhãn cú gọi sai, nhất là vô-lê và cú cắt, rồi dạy thêm theo `analysis/README.md`.
6. Ghi kết quả từng cú thuận tay. Câu “tôi hỏng khi nào” cần 240 cú dùng được. Trừ cú không rõ kết quả, không rõ chỗ đứng, thực tế phải ghi chừng 600 cú. Buổi nào ghi chưa tới 80% số cú thì không được tính.

## Nguồn dữ liệu

- Số và hình trên trang: Silent Impact (CC BY 4.0), CalTennis (CC BY-NC 4.0), ML4SCS, đã đo khi làm trang.
- Model: Silent Impact, Park và cộng sự, UIST 2024, [doi 10.1145/3654777.3676403](https://doi.org/10.1145/3654777.3676403), CC BY 4.0. Tín hiệu đã được cắt đoạn, đổi đơn vị, lấy mẫu lại. App ghi nguồn này ở màn Cài đặt.
- Trong thư mục này không có dữ liệu của họ, chỉ có model.
