# Việc dở — gốc repo

## ĐANG LÀM

- (trống)

## CHƯA LÀM

- Tách nội dung khỏi code cho các page còn lại (luật: `CLAUDE.md`, mục "Nội dung tách khỏi code"; đã xong: chương 06, `templates/chapter.*`):
  chương 01–05, 07–10, `llm-foundations/index.html`, `llm-foundations/glossary.html` (xem `llm-foundations/HANDOFF.md`), trang chủ `index.html`.
  `kit.html` là trang mẫu của kit (chữ = tài liệu markup), giữ dạng HTML.
- `pages/` chưa có trang nào; trang một file đầu tiên thì thêm mục vào `data/collection.js`.

## NỢ

- Thời gian đọc (`data-k-readtime`) đếm chữ lúc nạp, trước khi viz JS dựng nút / readout, nên trang đã tách JSON ra số thấp hơn 1–3 phút.
- `common/ui/js/components/math.js` ghi `\$` cho dấu đô-la thường, nhưng auto-render của KaTeX để lại dấu `\`; trong JSON thì `\$` đã đúng
  (renderer bọc `span.k-nomath`). Trang HTML viết tay chưa dùng `\$` nên chưa lộ lỗi.
- `tools/smoke.cjs` chưa chạy trong CI; hiện chỉ chạy tay.
- `kit.html` link `common/ui/README.md`: GitHub Pages trả file `.md` dạng chữ thô.

## CHỜ CHỦ TRANG

- Bật GitHub Pages cho repo (Settings → Pages → Deploy from a branch, thư mục `/ (root)`), rồi kiểm `https://vudat081299.github.io/Papers/`.
  Không bật được từ máy dựng trang (API Pages bị chặn).
