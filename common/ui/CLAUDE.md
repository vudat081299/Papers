# common/ui — luật của bộ UI Kit

Luật chung của repo: `CLAUDE.md` ở gốc. API từng component: `README.md` cùng thư mục. File này chỉ ghi luật thiết kế khi thêm hoặc sửa component, hình.

## Dáng chuẩn

- Hình mini trong `kit.html` là chuẩn về màu, nét, độ chi tiết. Hình mở ra phải khớp hình mini của nó, đẹp ngang nhau.
- Mỗi hình một màu điểm, chỉ cho thứ đang nói tới; phần còn lại dùng thang ngọc và xám.
- Một vai trò một kiểu: ô đánh dấu, nút, chip, bảng… luôn dùng component có sẵn, kể cả bên trong component khác.

## Chuyển động

- Nên kết hợp hình SVG với chuyển động của web. Kết hợp thế nào thì tự chọn theo hình: CSS, JS, Web Animations, hay cả ba; đẹp, mượt, đúng nghĩa là được.
- Hình nào có dòng chảy, hướng đi, trạng thái thì nên có chuyển động.
- Có sẵn trong kit, dùng lại khi hợp:
  - Dòng chảy: nét đứt trôi theo chiều vẽ (`stroke-dashoffset`), class `k-dash-flow`; trong hình mini là `k-th-flow`.
  - Điểm đang nói tới: quầng nở nhẹ khi rê chuột (`transform: scale`), class `k-halo`; trong hình mini là `k-th-halo`.
  - Đổi trạng thái: `transition` cho `transform`, `opacity`, `d`, `width`, để phần tử trượt tới chỗ mới thay vì nhảy.
  - Số tính lại từng khung hình, mô phỏng: `V.tween`, `V.loop`.
- Chuyển động phải nói một điều của nội dung: chiều dữ liệu đi, điểm đang chọn, cái gì vừa đổi. Vạch trục, vạch tham chiếu đứng yên.
- Trang trí chỉ chạy khi rê chuột, chậm và nhẹ. Mô phỏng dài thì chỉ chạy khi bấm Play.
- Thời lượng và nhịp lấy từ `css/tokens/motion.css` (`--dur`, `--ease`). Vòng lặp nét đứt: quãng trôi chia hết cho chu kỳ nét để không giật.
- `transform` trên phần tử SVG cần `transform-box: fill-box` và `transform-origin`.
- Tôn trọng `prefers-reduced-motion`; tắt chuyển động thì hình vẫn đủ nghĩa.
- Chuyển động không làm đổi chiều cao khung hay đẩy phần tử khác.

## Khung và điểm ảnh

- Bấm nút, đổi lựa chọn, mở code: tấm chi tiết giữ nguyên chiều cao, nút không rời khỏi con trỏ.
- Ô, đoạn, vạch lặp đều: bước và khe là số nguyên điểm ảnh thật (`Math.floor(v * devicePixelRatio) / devicePixelRatio`), khe ≥ 2px, phần dư để ở lề.
  Khe lẻ điểm ảnh sẽ hiện chỗ to chỗ nhỏ.
- Chú thích, thanh nút không có nội dung thì không vẽ khung.
