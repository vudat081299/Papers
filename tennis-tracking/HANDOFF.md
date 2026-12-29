# HANDOFF — việc dở của tennis-tracking/

Điều chưa kiểm được và giới hạn đã biết: `docs/REPORT.md`.

## ĐANG LÀM

## CHƯA LÀM

- App iPhone chưa có tám câu hỏi, đường chạy từng pha và cẳng tay 3D như trang web. Muốn có thì viết `tennis-dashboard-insight.js` lần nữa bằng Swift (`DECISIONS.md`, mục 15).

## NỢ

## CHỜ CHỦ TRANG

Mở máy chủ Supabase và điền hai file cấu hình, theo `backend/README.md`. Chưa làm thì đăng nhập, đồng bộ và đưa cú lên web chưa chạy; mọi thứ khác vẫn chạy.

Thử trên iPhone và Watch thật, theo thứ tự:

1. Cài app theo mục Cài app của `README.md`.
2. Ở nhà: Watch ghi 15 phút, tắt màn hình, gửi sang iPhone. Xem số mẫu và khoảng trống app báo.
   - Lần mở đầu, Watch xin quyền ghi buổi tập và đọc nhịp tim. Máy đã cho quyền từ bản cũ cũng phải được hỏi lần nữa.
   - Mở Xem trực tiếp trên iPhone: Start từ iPhone, vung vài cú, mang Watch ra xa 10 giây rồi quay lại, Stop. Xem đường vẽ có mượt, cú hiện chậm bao lâu, buổi có đủ mẫu không. Lúc xem trực tiếp Watch chưa gửi file: đóng màn thì file phải tới ngay. Mở iPhone khi Watch đã ghi sẵn một mình, thử lại.
   - Đo độ trễ lên web: đăng nhập trên iPhone và trên trang web, mở Xem trực tiếp, vung 20 cú, có lúc vung liền tay không nghỉ. Quay phim cả người vung lẫn màn hình web để đếm giây; phải trong 3 giây.
   - Cùng lúc đọc các dòng `live speed`, `live name` trong `log.txt` của buổi hoặc trong app Console trên Mac (`cloud`): mỗi cú có số giây từ đỉnh vung tới lúc gửi và tới lúc máy chủ nhận. Số này gồm cả độ lệch giờ giữa Watch và iPhone.
   - Từ chối đọc nhịp tim rồi ghi: mọi thứ khác phải như thường.
3. Trên sân, phép thử quyết định: đeo ở tay cầm vợt, đánh 10 cú thuận rồi 10 cú trái. Đếm riêng ba loại lỗi: sót cú, “chưa rõ loại”, gọi sai.
   - Đúng từ 18 trên 20: đi tiếp.
   - Đúng 11 tới 17: đánh thêm 20 thuận, 20 trái, rồi tính gộp cả 60 cú. 20 cú quá ít để kết luận.
   - Đúng tới 10, hoặc thuận và trái đổi chỗ cho nhau: dừng. Xem lại tay cầm vợt, tay đeo Watch trong Cài đặt trước, rồi mới nghi model.
4. Một buổi 20 phút có quay, vỗ tay đầu, giữa, cuối. Đứng yên vài giây đúng giữa vạch cuối sân rồi xem chỗ đứng trên bản đồ: lệch bao nhiêu, về phía nào.
5. Kiểm việc chấm kết quả từ video: một người đứng cạnh sân ghi kết quả thật của 100 cú thuận tay. Hôm sau bạn chấm 100 cú ấy từ video. Đi tiếp khi “Không rõ” dưới 10%, khớp với người đứng sân từ 90%, và mất dưới 10 phút. Bóng ở vạch xa chỉ cỡ hai điểm ảnh, nên đây là chỗ dễ hỏng nhất. Phép thử này làm được bằng app Camera, chưa cần cài app.
6. Những chỗ máy giả lập không thử được: có cuộc gọi đến khi đang quay; Watch ghi 90 phút, tắt màn hình; đóng hẳn app iPhone khi Watch đang gửi; phân tích một buổi 90 phút mất bao lâu, máy nóng tới đâu.
   - Bật “Chỉ giữ đoạn có bóng” và quay 20 phút, một máy khác quay cả buổi để đối chiếu, một lần đeo Watch, một lần không. Đếm số cú bị bỏ mất. Xem hình và tiếng còn khớp sau chỗ bỏ, máy nóng tới đâu. Thử cả lúc có cuộc gọi đến. Chưa thử xong thì đừng dùng cho buổi không quay lại được.
   - Quay một buổi không cần Watch: xem đoạn có bóng, xuất một đoạn và cả buổi, rồi bỏ các lúc nghỉ.
   - Bấm giờ từ lúc Stop tới lúc Watch báo “đã nhận đủ”, rồi tới lúc iPhone phân tích xong.
   - “Xuất cho máy tính” nhiều buổi, gửi sang máy tính, thả vào Tennis Dashboard.
7. Đạt thì thử thêm khoảng 8 người, ít nhất 2 người thuận trái. Sửa nhãn cú gọi sai, nhất là vô-lê và cú cắt, rồi dạy thêm theo `analysis/README.md`.
8. Chấm kết quả từng cú thuận tay. Câu “tôi hỏng khi nào” cần 240 cú dùng được trong ít nhất bốn buổi, và thường phải tới 480 cú mới thấy khác biệt. Trừ cú không rõ kết quả, không rõ chỗ đứng, để đủ 240 cú phải chấm chừng 600 cú ở nửa sân gần máy; cú ở nửa sân xa không tính. Buổi nào chấm chưa tới 80% số cú thì không được tính.
