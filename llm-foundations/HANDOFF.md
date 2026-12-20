# Việc dở — `llm-foundations/`

## ĐANG LÀM

- (trống)

## CHƯA LÀM

- Rà blind-box cả 10 chương: giao diện, nội dung, UX, logic từng hình tương tác (đã dựng xong và đối chiếu bài báo).
- Tách nội dung ra `data/*.json` cho chương 01–05, 07–10, `index.html`, `glossary.html` (chương 06 đã xong; cách làm: `CLAUDE.md`,
  mục "Chapter page recipe" → "Tách chương HTML cũ ra JSON"). Chạy thử bộ chuyển đổi trên mọi trang này: chữ khớp 100% với bản cũ;
  khối `el` còn lại (đúng nhưng dài, xem có nên gọn không): 05 (`div.k-tokens`), 08 (một bảng `table[data-k]`), 10 (link nút
  "Back to Roadmap"), `index.html` (nhiều `el`: lưới bài báo), `glossary.html`. Hình có `div.k-viz__dock` (01) hoặc
  `k-viz__body` chứa điều khiển (02, 05, 07, 08, 09): bộ chuyển đổi đưa chúng vào JS (`Kit.viz.ui`), kiểm lại dock trên điện thoại.
- `tools/`: script tính lại các con số của từng chương (đối chiếu `content/sources.md`).

## NỢ

- Chương 09: câu thêm trong callout ví von ("khách" trong RLHF phần lớn là mô hình) không có trong `content/chapters/09-*.md` — xác nhận hoặc bỏ.
- Chương 09: LoRA, PPO là thẻ đọc thêm, chưa có popup Paper notes.
- Chương 01: chưa có thẻ bài báo; dòng thời gian bối cảnh ghi "chưa đối chiếu".
- Chương 02: đồ thị backprop rộng tối thiểu 720px, cuộn ngang trên điện thoại.
- Kit chưa có: điểm kéo được trên mặt phẳng 2-D (ch05 embedding space), nền canvas 2-D (ch01 XOR), hàng token theo thời gian (ch10). Đang viết tại chỗ trong `js/`.

## CHỜ CHỦ TRANG

- (trống)
