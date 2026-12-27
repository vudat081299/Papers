# HANDOFF — việc dở của tennis-tracking/

Làm xong mục nào thì xoá mục ấy.

## ĐANG LÀM

## CHƯA LÀM

- Dạy model loại cú trên cú thật, so Core ML với PyTorch trên macOS (`pytest` chạy ca bị bỏ qua).
- Thử bộ nhập CSV với file thật của Silent Impact, ML4SCS.

## NỢ

- Test Swift của `app/PhoneTests/Linux/` dùng bản giả của thư viện Apple: đạt không có nghĩa là chạy đúng trên máy.
- Khoá máy hoặc rời app khi đang quay: iOS có thể dừng bộ nén, `finishWriting` có thể hỏng; đoạn 10 giây cuối là phần có thể mất. Phải thử trên máy.
- Gửi từ Watch khi app iPhone đang đóng: file có thể chờ tới khi mở app.
- Một cụm vỗ tay mỗi máy mà là hai lần vỗ khác nhau, cùng nhịp: giờ lệch đúng bằng khoảng cách hai lần vỗ. Phiên được ghi `unverified`, câu trả lời có cảnh báo, nhưng máy không tự phát hiện được.

## CHỜ CHỦ TRANG

- Build bằng Xcode, chạy trên iPhone và Watch thật; các bước ở `docs/REPORT.md`, mục Việc của bạn.
