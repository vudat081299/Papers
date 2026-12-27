# Báo cáo: đã làm gì, tin được tới đâu

## Kết quả

| Đầu ra | Ở đâu | Trạng thái |
|---|---|---|
| Trang web: tư duy, 14 hình tương tác, EDA | [Tennis Tracking](https://vudat081299.github.io/Papers/pages/tennis-tracking.html) | chạy, đã kiểm trên trình duyệt |
| App iPhone (P1–P19) | `app/Phone/` | viết xong, **chưa build bằng Xcode, chưa chạy trên máy thật** |
| App Watch (W1–W6) | `app/Watch/` | như trên |
| Lõi tính toán Swift | `app/TennisCore/` | chạy, test đạt trên Linux |
| Phân tích, EDA, báo cáo BQ1–BQ8, dạy model, xuất Core ML | `analysis/` | chạy từ đầu tới cuối trên dữ liệu dựng sẵn |
| Model loại cú | chưa có trong repo | **chưa dạy trên cú thật**: chưa có dữ liệu thật để dạy |
| Spec, đáp án chung | `docs/SPEC.md`, `fixtures/` | xong |

Không có model thì app vẫn chạy: tìm ra từng cú, ghi “chưa rõ loại”, bạn tự gán. Những nhãn ấy chính là dữ liệu để dạy model.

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
| Python: test tự động | 150 đạt, 1 bỏ qua (so Core ML với PyTorch, cần macOS) |
| Lõi Swift: test trên Linux | 75 đạt |
| Phần không có giao diện của app iPhone: test trên Linux, phần camera và WatchConnectivity là bản giả | 25 đạt |
| Swift và Python viết riêng theo cùng spec, cùng ra đáp án trong `fixtures/` | khớp cả 10 file |
| Hằng số hai bên | 68 cái khớp |
| Hai app: kiểm kiểu toàn bộ file, thư viện Apple thay bằng bản khai báo giả | không còn lỗi |
| Sinh project Xcode từ `project.yml` | được, đủ 98 file, app Watch nằm trong app iPhone |
| Cả chuỗi Python: dựng phiên → phân tích → báo cáo → EDA → dạy → xuất Core ML | chạy hết |
| Trang web: 1280 và 390, sáng và tối, bấm mọi nút; số trong hình tính lại bằng `pages/tools/verify-tennis-tracking.py` | sạch |

Model dạy trên dữ liệu dựng sẵn đạt F1 1.000. **Đừng dùng con số này**: các loại cú dựng sẵn được vẽ cho khác nhau rõ, nó chỉ chứng tỏ code chạy.

## Lỗi tìm ra khi soi lại, đã sửa

Hai lượt soi độc lập, một cho thống kê, một cho hai app. Những lỗi đáng kể nhất:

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
| Khớp giờ hỏng thì giấu luôn mọi cú | không xem được buổi ấy |

## Chưa kiểm được

- **Build bằng Xcode và chạy trên iPhone, Watch thật.** Ở đây không có Mac. Có thể còn vài lỗi biên dịch hoặc chỗ bố cục phải chỉnh.
- Watch ghi 15 phút liền khi tắt màn hình có đủ 99% số mẫu không; pin tụt bao nhiêu.
- iPhone quay hai giờ: nhiệt, dung lượng, tiếng và hình có lệch dần không.
- Độ đúng khi tìm người, tìm cú, gọi tên cú trên sân thật.
- Core ML trên máy có ra cùng kết quả với PyTorch không.

## Việc của bạn, theo thứ tự

1. Mở trên Mac theo mục Cài app của `README.md`. Bấm Cmd-U, rồi Run. Có lỗi thì chép nguyên dòng lỗi lại đây.
2. Ở nhà: Watch ghi 15 phút, tắt màn hình, gửi sang iPhone. Xem số mẫu và khoảng trống app báo.
3. Trên sân: một buổi 20 phút, vỗ tay đầu, giữa, cuối. Xem chỗ đứng trên bản đồ có đúng không.
4. Gán loại cho khoảng 5 cú mỗi loại trong mỗi buổi, vài buổi, rồi chép thư mục phiên sang Mac và dạy model theo `analysis/README.md`.
5. Ghi kết quả từng cú. Đủ khoảng 240 cú thuận tay thì app mới trả lời “tôi hỏng khi nào”.

## Nguồn dữ liệu

- Số và hình trên trang: Silent Impact (CC BY 4.0), CalTennis (CC BY-NC 4.0), ML4SCS, đã đo khi làm trang.
- Trong thư mục này không có dữ liệu của họ. Phần nhập CSV của `analysis/` chưa thử với file thật của Silent Impact hay ML4SCS.
