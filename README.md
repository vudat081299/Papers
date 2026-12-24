# Papers

Trang tự học AI, data science, giải thích lại cho dễ hiểu: học sinh phổ thông đọc lớp đầu là hiểu, người đã biết kéo xuống,
mở khối gập, mở popup để đọc chi tiết. Có hình tương tác, công thức, bảng tra.

Live: <https://vudat081299.github.io/Papers/>

## Cấu trúc

- `index.html`, `data/collection.js`: trang chủ và danh mục page.
- `llm-foundations/`, `pages/`: các page học. `step-planner/`, `md-annotate/`, `masters-degree/`: app và trang độc lập.
- `common/ui/`: UI Kit dùng chung, chép riêng ra dùng được ([README](common/ui/README.md), [trang mẫu](https://vudat081299.github.io/Papers/common/ui/kit.html)).

Bản đồ đầy đủ và luật cho người và agent sửa repo: [CLAUDE.md](CLAUDE.md). Quyết định có đánh đổi: [DECISIONS.md](DECISIONS.md). Việc dở: [HANDOFF.md](HANDOFF.md).

## Chạy ở máy

```bash
python3 -m http.server 8000        # ở gốc repo, rồi mở http://localhost:8000/
node common/ui/tools/lint.cjs      # vài giây, không cần server: cú pháp, link, content tách khỏi code, glossary
node tools/check.cjs               # kiểm mọi trang bị ảnh hưởng bởi phần chưa push; tự mở server
node tools/check.cjs --all --quick # mọi trang, mọi script kiểm
node common/ui/tools/check-ui.cjs shot 'common/ui/kits/biology.html#punnett' /tmp/x.png --sheet   # (server đang chạy) chụp; phép đo khác: đầu file
node common/ui/tools/ui-audit.cjs            # (server đang chạy) nút, ô tích, ô nhập, bảng không lấy từ kit, bo góc hay chiều cao ngoài thang
node common/ui/tools/smoke.cjs               # (server đang chạy) đo mọi trang: lỗi console, request ra host không khai báo, tràn ngang
node common/ui/tools/smoke.cjs llm-foundations/index.html --timeout 120000   # vài trang; chờ mỗi lần mở trang tối đa 120 s
node common/ui/tools/snapshot-text.cjs /tmp/snap-a                           # chụp chữ mọi trang (trước khi đổi cấu trúc)
node common/ui/tools/compare-snapshots.cjs /tmp/snap-a /tmp/snap-b           # so hai lần chụp
```

- Mọi công cụ dùng trình duyệt đọc `BASE` (mặc định `http://127.0.0.1:8000/`, tự thêm `/` cuối), ví dụ `BASE=http://127.0.0.1:8150 node common/ui/tools/smoke.cjs`.
- `smoke.cjs`: `--timeout <ms>` hoặc `TIMEOUT=<ms>` (mặc định 60000) cho mỗi lần mở trang. Mỗi trang chạy 6 lần (sáng / tối × 320 / 390 / 1280),
  cả repo mất vài phút: đặt timeout của shell dư ra.
- `smoke.cjs` chỉ cho request ra ngoài tới host khai báo trong `common/ui/js/core/libs.js`; host khác là lỗi.
  Trang độc lập (`step-planner/`, `md-annotate/`, `masters-degree/`, `pages/probability-statistics.html`; CDN riêng) không bị kiểm mục này.
- Cần Node + Playwright (Chromium); `lint.cjs` chỉ cần Node.

Không có bước build. Chữ của trang nằm ở file JSON nên phải mở qua HTTP; `file://` chỉ hiện hướng dẫn.

## Thêm một page

- Một file HTML: chép `common/ui/templates/page.html`, làm theo [`common/ui/PAGE-GUIDE.md`](common/ui/PAGE-GUIDE.md). Chữ ở `pages/data/<tên-tiếng-anh>.json` (định dạng `common/ui/CONTENT-SCHEMA.md`).
- Nhiều file: thư mục riêng ở gốc (như `llm-foundations/`), có `README.md`, `CLAUDE.md`, `HANDOFF.md` riêng.
- Rồi thêm một mục vào `pages` của `data/collection.js` (đầu file ghi các trường): `section` để vào đúng mục, `key` là phím mở nhanh (tuỳ chọn, không trùng).

Thêm một chương cho khoá LLM: xem [`llm-foundations/README.md`](llm-foundations/README.md).

## Deploy

GitHub Pages phục vụ thẳng nhánh, không build: Settings → Pages → Source = *Deploy from a branch*, chọn nhánh
`main` và thư mục `/ (root)`.
File `.nojekyll` ở gốc để Pages không chạy Jekyll. Mọi đường dẫn là tương đối, nên site chạy đúng dưới `/Papers/`.
