# Papers

Đọc các bài báo nền tảng rồi giải thích lại cho dễ hiểu: học sinh phổ thông đọc lớp đầu là hiểu, người đã biết kéo xuống,
mở khối gập, mở popup để đọc chi tiết. Có hình tương tác, công thức, bảng tra.

Live: <https://vudat081299.github.io/Papers/>

## Cấu trúc

| Đường dẫn | Là gì |
|---|---|
| `index.html` | trang chủ: thẻ các page, dựng từ `data/collection.js` |
| `data/collection.js` | danh mục page (`window.HUB`) |
| `llm-foundations/` | khoá *LLM Foundations*: hiểu LLM từ một nơ-ron tới RLHF (page nhiều file, có bộ tài liệu riêng) |
| `pages/` | chỗ cho page một file HTML (chưa có) |
| `common/ui/` | UI kit dùng chung: CSS, JS, glossary, helper vẽ hình — tài liệu: [`common/ui/README.md`](common/ui/README.md) |
| `common/vendor/` | thư viện ngoài chép vào repo (KaTeX) |
| `kit.html` | trang mẫu sống của mọi component |
| `templates/` | khuôn trang (`chapter.html`) |
| `tools/` | công cụ kiểm (`smoke.cjs`) |

Luật cho người và agent sửa repo: [CLAUDE.md](CLAUDE.md). Việc dở: [HANDOFF.md](HANDOFF.md).

## Chạy ở máy

```bash
python3 -m http.server 8000        # ở gốc repo, rồi mở http://localhost:8000/
node tools/smoke.cjs               # (server đang chạy) đo mọi trang: lỗi console, request ra ngoài, tràn ngang
```

Không có bước build. Mở thẳng file bằng `file://` cũng chạy, nhưng hãy kiểm qua HTTP trước khi commit.

## Thêm một page

- Một file HTML: `pages/<tên-tiếng-anh>.html`, gắn kit bằng `../common/ui/kit.css` và `../common/ui/kit.js`.
- Nhiều file: thư mục riêng ở gốc (như `llm-foundations/`), có `README.md`, `CLAUDE.md`, `HANDOFF.md` riêng.
- Rồi thêm một mục vào `data/collection.js` để có thẻ ở trang chủ.

Thêm một chương cho khoá LLM: xem [`llm-foundations/README.md`](llm-foundations/README.md).

## Deploy

GitHub Pages phục vụ thẳng nhánh, không build: Settings → Pages → Source = *Deploy from a branch*, chọn nhánh và thư mục `/ (root)`.
File `.nojekyll` ở gốc để Pages không chạy Jekyll. Mọi đường dẫn là tương đối, nên site chạy đúng dưới `/Papers/`.
