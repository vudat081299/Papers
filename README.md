# Papers

Trang tự học AI, data science, giải thích lại cho dễ hiểu: học sinh phổ thông đọc lớp đầu là hiểu, người đã biết kéo xuống,
mở khối gập, mở popup để đọc chi tiết. Có hình tương tác, công thức, bảng tra.

Live: <https://vudat081299.github.io/Papers/>

## Cấu trúc

- `index.html`, `data/collection.js`: trang chủ và danh mục page.
- `llm-foundations/`, `pages/`: các page học. `step-planner/`, `md-annotate/`, `masters-degree/`: app và trang độc lập.
- `common/ui/`: UI Kit dùng chung, chép riêng ra dùng được ([README](common/ui/README.md), [trang mẫu](https://vudat081299.github.io/Papers/common/ui/kit.html)).

Bản đồ, luật và cách thêm, sửa page (bảng Bắt đầu một việc): [CLAUDE.md](CLAUDE.md). Quyết định có đánh đổi: [DECISIONS.md](DECISIONS.md). Việc dở: [HANDOFF.md](HANDOFF.md).

## Chạy ở máy

```bash
python3 -m http.server 8000        # ở gốc repo, rồi mở http://localhost:8000/
node common/ui/tools/lint.cjs      # vài giây, không cần server: cú pháp, link, content tách khỏi code, glossary
node tools/check.cjs               # kiểm mọi trang bị ảnh hưởng bởi phần chưa push; tự mở server
node tools/check.cjs --all --quick # mọi trang, mọi script kiểm
node common/ui/tools/smoke.cjs               # (server đang chạy) đo mọi trang: lỗi console, request ra host không khai báo, tràn ngang
```

- Mọi công cụ dùng trình duyệt đọc `BASE` (mặc định `http://127.0.0.1:8000/`, tự thêm `/` cuối), ví dụ `BASE=http://127.0.0.1:8150 node common/ui/tools/smoke.cjs`.
- `smoke.cjs`: `--timeout <ms>` hoặc `TIMEOUT=<ms>` (mặc định 60000) cho mỗi lần mở trang. Mỗi trang chạy 6 lần (sáng / tối × 320 / 390 / 1280),
  cả repo mất vài phút: đặt timeout của shell dư ra.
- `smoke.cjs` chỉ cho request ra ngoài tới host khai báo trong `common/ui/js/core/libs.js`; host khác là lỗi.
  Trang độc lập (`step-planner/`, `md-annotate/`, `masters-degree/`; CDN riêng) không bị kiểm mục này.
- Cần Node + Playwright (Chromium); `lint.cjs` chỉ cần Node.

Không có bước build. Chữ của trang nằm ở file JSON nên phải mở qua HTTP; `file://` chỉ hiện hướng dẫn.

## Deploy

GitHub Pages phục vụ thẳng nhánh, không build: Settings → Pages → Source = *Deploy from a branch*, chọn nhánh
`main` và thư mục `/ (root)`.
File `.nojekyll` ở gốc để Pages không chạy Jekyll. Mọi đường dẫn là tương đối, nên site chạy đúng dưới `/Papers/`.
