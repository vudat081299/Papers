# HANDOFF — việc dở của tennis-tracking/

Điều chưa kiểm được và giới hạn đã biết: `docs/REPORT.md`.

## ĐANG LÀM

## CHƯA LÀM

## NỢ

## CHỜ CHỦ TRANG

Thử trên iPhone và Watch thật, theo thứ tự:

1. Cài app theo mục Cài app của `README.md`.
2. Ở nhà: Watch ghi 15 phút, tắt màn hình, gửi sang iPhone. Xem số mẫu và khoảng trống app báo.
3. Trên sân, phép thử quyết định: đeo ở tay cầm vợt, đánh 10 cú thuận rồi 10 cú trái. Đếm riêng ba loại lỗi: sót cú, “chưa rõ loại”, gọi sai.
   - Đúng từ 18 trên 20: đi tiếp.
   - Đúng 11 tới 17: đánh thêm 20 thuận, 20 trái, rồi tính gộp cả 60 cú. 20 cú quá ít để kết luận.
   - Đúng tới 10, hoặc thuận và trái đổi chỗ cho nhau: dừng. Xem lại tay cầm vợt, tay đeo Watch trong Cài đặt trước, rồi mới nghi model.
4. Một buổi 20 phút có quay, vỗ tay đầu, giữa, cuối. Đứng yên vài giây đúng giữa vạch cuối sân rồi xem chỗ đứng trên bản đồ: lệch bao nhiêu, về phía nào.
5. Kiểm việc chấm kết quả từ video: một người đứng cạnh sân ghi kết quả thật của 100 cú thuận tay. Hôm sau bạn chấm 100 cú ấy từ video. Đi tiếp khi “Không rõ” dưới 10%, khớp với người đứng sân từ 90%, và mất dưới 10 phút. Bóng ở vạch xa chỉ cỡ hai điểm ảnh, nên đây là chỗ dễ hỏng nhất. Phép thử này làm được bằng app Camera, chưa cần cài app.
6. Những chỗ máy giả lập không thử được: có cuộc gọi đến khi đang quay; Watch ghi 90 phút, tắt màn hình; đóng hẳn app iPhone khi Watch đang gửi; phân tích một buổi 90 phút mất bao lâu, máy nóng tới đâu.
   - Bấm giờ từ lúc Stop tới lúc Watch báo “đã nhận đủ”, rồi tới lúc iPhone phân tích xong.
   - “Xuất cho máy tính” nhiều buổi, gửi sang máy tính, thả vào Tennis Dashboard.
7. Đạt thì thử thêm khoảng 8 người, ít nhất 2 người thuận trái. Sửa nhãn cú gọi sai, nhất là vô-lê và cú cắt, rồi dạy thêm theo `analysis/README.md`.
8. Chấm kết quả từng cú thuận tay. Câu “tôi hỏng khi nào” cần 240 cú dùng được trong ít nhất bốn buổi, và thường phải tới 480 cú mới thấy khác biệt. Trừ cú không rõ kết quả, không rõ chỗ đứng, để đủ 240 cú phải chấm chừng 600 cú ở nửa sân gần máy; cú ở nửa sân xa không tính. Buổi nào chấm chưa tới 80% số cú thì không được tính.

Con số trên trang web khác với luật của app, chờ chủ trang cho sửa (`pages/data/tennis-tracking.json`):

- Thời gian xử lý giảm còn “khoảng 8 phút”: tính lại ra chừng 20 phút (3.4 giờ × 9.6%).
- “Xa hơn 1.8 m sau 0.5 giây là người khác”: app dùng 2.4 m.
- “Năm buổi trước” để so một buổi lạ: app cần 10.
- “Ít nhất ba buổi” cho câu cuối buổi: app cần 4.
- “240 cú: 83%; 100 cú: 49%”: tính cả việc mỗi buổi một khác thì 240 cú trong 4 buổi chỉ thấy 12%, 480 cú trong 8 buổi 82%.
- “Khoảng 240 cú là đủ”: thường cần chừng 480 cú trong 8 buổi.
- Khoảng tin cậy 95%: app chặt hơn, vì xem ở nhiều mốc.
