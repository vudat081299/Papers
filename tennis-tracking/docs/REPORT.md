# Báo cáo: đã làm gì, tin được tới đâu

## Kết quả

| Đầu ra | Ở đâu | Trạng thái |
|---|---|---|
| Trang web: tư duy, 14 hình tương tác, EDA | [Tennis Tracking](https://vudat081299.github.io/Papers/pages/tennis-tracking.html) | chạy, đã kiểm trên trình duyệt |
| App iPhone (P1–P19) | `app/Phone/` | viết xong, **chưa build bằng Xcode, chưa chạy trên máy thật** |
| App Watch (W1–W6) | `app/Watch/` | như trên |
| Lõi tính toán Swift | `app/TennisCore/` | chạy, test đạt trên Linux |
| Phân tích, EDA, báo cáo BQ1–BQ8, dạy model, xuất Core ML | `analysis/` | chạy từ đầu tới cuối |
| Model loại cú | `app/Phone/Resources/StrokeClassifier.mlpackage`, 208 KB | dạy trên cú thật của 20 người; **chưa thử trên Apple Watch** |
| Spec, đáp án chung | `docs/SPEC.md`, `fixtures/` | xong |

## Model loại cú tốt tới đâu

Dạy từ Silent Impact: 5,860 cú cắt sẵn của 20 người, và 368 phút đánh thật của 10 người trong số đó. Mọi điểm dưới đây chấm trên người model chưa gặp.

**Trong buổi đánh thật**, tìm cú rồi gọi tên. Đây là con số nên tin:

| Loại cú | Số cú | Nhận ra được | Gọi tên này thì đúng | F1 |
|---|---|---|---|---|
| Thuận tay | 880 | 96% | 95% | 0.96 |
| Trái tay | 344 | 95% | 95% | 0.95 |
| Giao bóng, đập | 453 | 99% | 96% | 0.97 |
| Vô lê thuận | 82 | 78% | 75% | 0.77 |
| Vô lê trái | 67 | 70% | 73% | 0.72 |

- Tìm ra 99.6% số cú tác giả đã đánh dấu. Trong những gì app báo là cú, 91% là cú thật.
- Trên cú cắt sẵn, F1 là 0.989. Đẹp hơn nhiều vì bóng được mớm và mỗi đoạn chắc chắn có một cú. Đừng dùng số này để đoán ngoài sân.
- Xoay cảm biến ngẫu nhiên khi chấm: F1 trên mọi đoạn là 0.961, không xoay là 0.962. Đeo lệch không làm hỏng model. Bản thử đầu, không xoay khi dạy, rớt từ 0.99 xuống 0.26.
- Tách riêng giao bóng và đập thành 6 loại: đúng 92.4%, bài báo gốc 90.1%. Cách chia người khác nhau nên chỉ để thấy cùng tầm.

**Còn yếu:**

- **Vô lê và cú cắt hay lẫn nhau.** 433 cú khác (cắt, bỏ nhỏ, bóng bổng) không có nhãn rõ nên không nằm trong bảng. Xấu nhất, tính mọi cú ấy là gọi sai, thì “gọi tên này thì đúng” còn 83% thuận tay, 69% trái tay, 55% vô lê thuận, 44% vô lê trái.
- Cảm biến của họ là Xsens DOT, không phải Apple Watch. Định dạng, dấu và đơn vị đã đổi cho khớp theo tài liệu của Apple, chưa đối chiếu trên máy.
- Mười người trong buổi đánh thật đều thuận phải. Người thuận trái mới chấm trên cú cắt sẵn: ba người, F1 từ 0.97 đến 1.00.
- Hai cách dạy cú cắt đã được so trên chính những điểm này rồi mới chọn, nên điểm có thể nhỉnh hơn thực tế một chút.
- Đồng hồ phải ở tay cầm vợt. Đeo tay kia thì app ghi “chưa rõ loại”.

Cú nào model không chắc, app ghi “chưa rõ loại” và bạn tự gán. Những nhãn ấy dạy thêm được cho model.

## Hệ thống chạy thế nào

1. Watch ghi chuyển động cổ tay 100 lần mỗi giây, lưu từng đoạn 60 giây, gửi sang iPhone. Chỉ cho xoá khi iPhone báo đã nhận đủ.
2. iPhone quay video, ghi giờ của từng khung hình.
3. Sau buổi: khớp giờ hai máy bằng tiếng vỗ tay, tìm đỉnh vung, gọi tên cú, tìm chỗ đứng trên sân.
4. Bạn xem lại từng cú, bấm Vào, Lưới, Ngoài hoặc Không rõ.
5. App trả lời câu hỏi, kèm số cú. Chưa đủ dữ liệu thì nói “chưa rõ”.

Mọi việc chạy trên máy của bạn, không cần mạng, không gửi video đi đâu.

## Đã kiểm

| Kiểm gì | Kết quả |
|---|---|
| Python: test tự động | 157 đạt, 1 bỏ qua (so Core ML với PyTorch, cần macOS) |
| Lõi Swift: test trên Linux | 76 đạt |
| Phần không có giao diện của app iPhone: test trên Linux, phần camera và WatchConnectivity là bản giả | 27 đạt |
| Swift và Python viết riêng theo cùng spec, cùng ra đáp án trong `fixtures/` | khớp cả 10 file |
| Hằng số hai bên | 68 cái khớp |
| Hai app: kiểm kiểu toàn bộ file, thư viện Apple thay bằng bản khai báo giả | không còn lỗi |
| Sinh project Xcode từ `project.yml` | được, đủ 99 file Swift và model, app Watch nằm trong app iPhone |
| Cả chuỗi Python: dựng phiên → phân tích → báo cáo → EDA → dạy → xuất Core ML | chạy hết |
| Trang web: 1280 và 390, sáng và tối, bấm mọi nút; số trong hình tính lại bằng `pages/tools/verify-tennis-tracking.py` | sạch |
| Một buổi thật của Silent Impact, đổi sang đúng định dạng file của Watch, đồng hồ xoay lệch, chạy qua `analyse` | gọi đúng 157 / 158 cú; bản lật sang tay trái 154 / 158 |
| Như trên nhưng cố tình khai nhầm tay, hoặc sai dấu gia tốc | còn 15 và 5 / 158, đúng như mong đợi |

Hai dòng cuối của bảng kiểm đường ống, không phải điểm của model: người trong buổi ấy đã nằm trong tập dạy.

## Lỗi tìm ra khi soi lại, đã sửa

Ba lượt soi độc lập: thống kê, hai app, và phần dạy model. Những lỗi đáng kể nhất:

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

## Chưa kiểm được

- **Build bằng Xcode và chạy trên iPhone, Watch thật.** Ở đây không có Mac. Có thể còn vài lỗi biên dịch hoặc chỗ bố cục phải chỉnh.
- Watch ghi 15 phút liền khi tắt màn hình có đủ 99% số mẫu không; pin tụt bao nhiêu.
- iPhone quay hai giờ: nhiệt, dung lượng, tiếng và hình có lệch dần không.
- Độ đúng khi tìm người trên sân thật; độ đúng khi tìm cú, gọi tên cú bằng Apple Watch.
- Core ML trên máy có ra cùng kết quả với PyTorch không.

## Việc của bạn, theo thứ tự

1. Mở trên Mac theo mục Cài app của `README.md`. Bấm Cmd-U, rồi Run. Có lỗi thì chép nguyên dòng lỗi lại đây.
2. Ở nhà: Watch ghi 15 phút, tắt màn hình, gửi sang iPhone. Xem số mẫu và khoảng trống app báo.
3. Trên sân: một buổi 20 phút, vỗ tay đầu, giữa, cuối. Xem chỗ đứng trên bản đồ có đúng không.
4. Đánh 10 cú thuận rồi 10 cú trái, xem app gọi tên. Phần lớn bị đổi chỗ cho nhau: kiểm mục Tay cầm vợt trong Cài đặt trước; đúng tay rồi mà vẫn đổi chỗ thì báo tôi, đó là dấu của cảm biến.
5. Sửa nhãn những cú app gọi sai, nhất là vô lê và cú cắt. Được vài buổi thì chép thư mục phiên sang Mac và dạy thêm theo `analysis/README.md`.
6. Ghi kết quả từng cú. Đủ khoảng 240 cú thuận tay thì app mới trả lời “tôi hỏng khi nào”.

## Nguồn dữ liệu

- Số và hình trên trang: Silent Impact (CC BY 4.0), CalTennis (CC BY-NC 4.0), ML4SCS, đã đo khi làm trang.
- Model: Silent Impact, Park và cộng sự, UIST 2024, [doi 10.1145/3654777.3676403](https://doi.org/10.1145/3654777.3676403), CC BY 4.0. Tín hiệu đã được cắt đoạn, đổi đơn vị, lấy mẫu lại. App ghi nguồn này ở màn Cài đặt.
- Trong thư mục này không có dữ liệu của họ, chỉ có model.
