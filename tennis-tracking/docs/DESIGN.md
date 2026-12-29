# Thiết kế hai app

Bản vẽ chủ trang đã chốt: `design/iphone.jpg`, `design/watch.jpg`. Số trong đó là minh hoạ. File này ghi mỗi màn trả lời câu hỏi nào và luật chung khi vẽ.

## Câu hỏi gốc

“Tôi hay hỏng cú trong tình huống nào, và đổi gì thì hỏng ít đi?” Màn nào không giúp trả lời câu này, hoặc không giúp có đủ dữ liệu để trả lời, thì không nên có.

| Màn iPhone | Câu hỏi của màn |
|---|---|
| Buổi chơi | Buổi vừa rồi ra sao, giờ làm gì? Kéo xuống: buổi này có khác thường không? |
| Đang phân tích | Vừa chơi xong, giờ chờ gì? |
| Một buổi | Tôi đánh gì, hỏng ở đâu? Kéo xuống: lúc nào, chỗ nào, vung ra sao? |
| Một cú | Cú này khác cú hay gặp chỗ nào? |
| Chấm kết quả | Cú này vào hay hỏng? |
| Trả lời | Tôi hay hỏng khi nào? Chưa đủ cú: còn thiếu gì mới biết? |
| Tài khoản | Số liệu của tôi đã lên web chưa, và tôi gửi những gì? |
| Tập | Lượt này đánh cách nào? Xong: đổi cách đánh có đỡ hỏng không? |
| Chuẩn bị quay, đang quay | Máy đã đặt đúng chưa? Hai máy có đang ghi không? |

Watch lo ghi đủ dữ liệu, không trả lời: không có tỷ lệ hỏng, chỗ đứng, kết quả thử giữa chừng.

## Luật chung

- Một màn một câu trả lời, to nhất màn. Một nút chính.
- iPhone: đỉnh màn xanh rất đậm chứa câu trả lời hoặc hình chính, dưới là trang xám ấm. Dùng `HeroPage`, `PagePart`; không xếp thẻ có viền.
- Không nền trắng tinh, không nền hay nút xanh lá vừa. Nút chính xanh rất đậm; trên nền tối thì trắng.
- San hô là cú hỏng, xanh ngọc là cú vào, hổ phách là cảnh báo, vàng bóng tennis là cú đã Mark, đỏ chỉ dùng cho việc quay.
- Màu không bao giờ là dấu hiệu duy nhất: hỏng có dấu ×, sọc, hoặc khe hở.
- Vòng buổi chơi (`SessionRing`) là hình chung của hai máy: mỗi vạch một phút, đầu san hô là cú hỏng đã chấm.
- Chữ: chín cỡ của hệ thống, đậm 500, 600, 700. Chữ phụ không mờ hơn `Palette.faint`.
- “Chấm” là ghi vào, ngoài, lưới. “Ghi” chỉ dùng cho việc Watch, iPhone đang thu.
- Không nói nguyên nhân khi chỉ thấy hai điều đi cùng nhau. Chưa đủ cú thì không hiện số ước lượng.
- Nền tối và chữ rất to phải dùng được ở mọi màn; iPhone nhỏ nhất là 375 × 667.
