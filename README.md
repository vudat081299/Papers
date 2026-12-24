# Papers

Đọc các bài báo nền tảng rồi giải thích lại cho dễ hiểu: học sinh phổ thông đọc lớp đầu là hiểu, người đã biết kéo xuống,
mở khối gập, mở popup để đọc chi tiết. Có hình tương tác, công thức, bảng tra.

Live: <https://vudat081299.github.io/Papers/>

## Cấu trúc

| Đường dẫn | Là gì |
|---|---|
| `index.html` | trang chủ: mỗi page một hàng, xếp theo khu và mục, hai chế độ xem, tìm kiếm, phím tắt; dựng từ `data/collection.js` |
| `data/collection.js` | danh mục page (`window.HUB`) |
| `llm-foundations/` | khoá *LLM Foundations*: hiểu LLM từ một nơ-ron tới RLHF (page nhiều file, có bộ tài liệu riêng) |
| `step-planner/` | app độc lập: lập kế hoạch dự án theo bước (có bộ tài liệu riêng) |
| `md-annotate/` | app độc lập: nhận xét lên văn bản markdown, gom thành prompt (có bộ tài liệu riêng) |
| `masters-degree/` | trang độc lập của chương trình cao học: ghi chép môn, đồ án, luận văn, lịch học |
| `web-builder/` | `web-builder.css`, CSS mà ba trang của `masters-degree/` dùng |
| `pages/` | page một file HTML (`probability-statistics.html`: xác suất thống kê, trang độc lập); chữ ở `pages/data/<tên>.json` |
| `common/ui/` | UI kit dùng chung: CSS, JS, glossary, helper vẽ hình — tài liệu: [`common/ui/README.md`](common/ui/README.md) |
| `kit.html` | trang mẫu sống của mọi component |
| `kits/` | trang mẫu của từng bộ UI theo ngành (`common/ui/fields/<ngành>/`) |
| `templates/` | khuôn: `page.html` (page một file), `chapter.html` (chương), `chapter.json` (chữ), `viz.js` (JS một hình), `field.html` (trang ngành) |
| `tools/` | `check.cjs` (kiểm mọi thứ vừa đổi), `smoke.cjs` (đo trang), `check-ui.cjs` (chụp, đo độ đứng yên), `ui-audit.cjs` (tìm UI ngoài kit), `kit-catalog.cjs` (sinh bảng component), `snapshot-text.cjs` + `compare-snapshots.cjs` (so chữ trước / sau), `html-to-content.cjs` (tách trang HTML cũ ra JSON) |

Luật cho người và agent sửa repo: [CLAUDE.md](CLAUDE.md). Việc dở: [HANDOFF.md](HANDOFF.md).

## Chạy ở máy

```bash
python3 -m http.server 8000        # ở gốc repo, rồi mở http://localhost:8000/
node tools/check.cjs               # kiểm mọi trang bị ảnh hưởng bởi phần chưa push; tự mở server
node tools/check.cjs --all --quick # mọi trang, mọi script kiểm
node tools/check-ui.cjs shot 'kits/biology.html#punnett' /tmp/x.png --sheet   # (server đang chạy) chụp; phép đo khác: đầu file
node tools/ui-audit.cjs            # (server đang chạy) nút, ô tích, ô nhập, bảng không lấy từ kit, bo góc hay chiều cao ngoài thang
node tools/smoke.cjs               # (server đang chạy) đo mọi trang: lỗi console, request ra host không khai báo, tràn ngang
node tools/smoke.cjs llm-foundations/index.html --timeout 120000   # vài trang; chờ mỗi lần mở trang tối đa 120 s
node tools/snapshot-text.cjs /tmp/snap-a                           # chụp chữ mọi trang (trước khi đổi cấu trúc)
node tools/compare-snapshots.cjs /tmp/snap-a /tmp/snap-b           # so hai lần chụp
```

- Mọi công cụ dùng trình duyệt đọc `BASE` (mặc định `http://127.0.0.1:8000/`, tự thêm `/` cuối), ví dụ `BASE=http://127.0.0.1:8150 node tools/smoke.cjs`.
- `smoke.cjs`: `--timeout <ms>` hoặc `TIMEOUT=<ms>` (mặc định 60000) cho mỗi lần mở trang. Mỗi trang chạy 6 lần (sáng / tối × 320 / 390 / 1280),
  cả repo mất vài phút: đặt timeout của shell / CI dư ra.
- `smoke.cjs` chỉ cho request ra ngoài tới host khai báo trong `common/ui/js/core/libs.js`; host khác là lỗi.
  Trang độc lập (`step-planner/`, `md-annotate/`, `masters-degree/`, `pages/probability-statistics.html`; CDN riêng) không bị kiểm mục này.
- Cần Node + Playwright (Chromium). `node llm-foundations/tools/check-glossary.cjs` không cần trình duyệt.

Không có bước build. Chữ của trang nằm ở file JSON nên phải mở qua HTTP; `file://` chỉ hiện hướng dẫn.

## Thêm một page

- Một file HTML: chép `templates/page.html`, làm theo ghi chú đầu file. Chữ ở `pages/data/<tên-tiếng-anh>.json` (định dạng `common/ui/CONTENT-SCHEMA.md`).
- Nhiều file: thư mục riêng ở gốc (như `llm-foundations/`), có `README.md`, `CLAUDE.md`, `HANDOFF.md` riêng.
- Rồi thêm một mục vào `pages` của `data/collection.js` (đầu file ghi các trường): `section` để vào đúng mục, `key` là phím mở nhanh (tuỳ chọn, không trùng).

Thêm một chương cho khoá LLM: xem [`llm-foundations/README.md`](llm-foundations/README.md).

## Deploy

GitHub Pages phục vụ thẳng nhánh, không build: Settings → Pages → Source = *Deploy from a branch*, chọn nhánh
`main` và thư mục `/ (root)`.
File `.nojekyll` ở gốc để Pages không chạy Jekyll. Mọi đường dẫn là tương đối, nên site chạy đúng dưới `/Papers/`.
