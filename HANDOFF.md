# Việc dở — gốc repo

## ĐANG LÀM

- (trống)

## CHƯA LÀM

- `pages/` chưa có trang nào; trang một file đầu tiên thì thêm mục vào `data/collection.js`.

## NỢ

- `common/ui/js/components/math.js` ghi `\$` cho dấu đô-la thường, nhưng auto-render của KaTeX để lại dấu `\`; trong JSON thì `\$` đã đúng
  (renderer bọc `span.k-nomath`). Trang HTML viết tay chưa dùng `\$` nên chưa lộ lỗi.
- `tools/smoke.cjs` chưa chạy trong CI; hiện chỉ chạy tay.
- `kit.html` link `common/ui/README.md`: GitHub Pages trả file `.md` dạng chữ thô.
- `templates/chapter.html` (khuôn trống, rất ngắn) có CLS ≈ 0.1–0.15 khi kit xong vì chỗ giữ 2400px của `css/utilities/reserve.css` bị bỏ;
  chương thật dài hơn nên không bị (CLS ≤ 0.05).
- `masters-degree/` mang theo lỗi có sẵn ở repo nguồn (sửa ở nguồn rồi chép lại): `social-housing-chatbot-project.html` tràn ngang 65px ở 320px;
  `business-analytics.html` có cảnh báo KaTeX vì chữ tiếng Việt trong công thức. `tools/smoke.cjs` đỏ ở hai trang này.

## CHỜ CHỦ TRANG

- Bật GitHub Pages: Settings → Pages → Source = *Deploy from a branch* → nhánh `claude/eloquent-heisenberg-d5el8g`, thư mục `/ (root)`;
  rồi kiểm `https://vudat081299.github.io/Papers/`. Không bật được từ máy dựng trang (API Pages bị chặn).
- `step-planner/` và `md-annotate/` chép nguyên từ `vudat081299.github.io`: giữ hay bỏ `DECISIONS.md` của chúng.
