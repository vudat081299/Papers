# Repo Papers — luật chung

Site tĩnh trên GitHub Pages (`https://vudat081299.github.io/Papers/`): một trang chủ trỏ tới các page tự học và vài app nhỏ.

Ba luật gốc:

1. Mọi UI lấy từ UI Kit `common/ui/`. **Đọc `common/ui/CLAUDE.md` trước khi dựng hoặc sửa giao diện.**
2. Content tách khỏi code: chữ ở JSON, khung ở HTML, hành vi ở JS.
3. Làm thẳng trên `main`; mỗi commit là một bản site chạy được.

## Bản đồ

| Đường dẫn | Loại | Là gì |
|---|---|---|
| `index.html` + `data/collection.js` | trang chủ | danh mục page theo mục, tìm kiếm, phím tắt |
| `common/ui/` | UI Kit | thư viện dùng chung, đứng riêng được: component, khuôn trang, trang mẫu, công cụ. Bắt đầu ở `common/ui/CLAUDE.md` |
| `llm-foundations/` | page nhiều file | khoá LLM Foundations; luật riêng ở `llm-foundations/CLAUDE.md` |
| `pages/` | bộ sưu tập | page một file HTML (khung) + `pages/data/<tên>.json` (nội dung), JS ở `pages/js/` |
| `step-planner/` | app độc lập | Data Science Step Planner; luật riêng ở `step-planner/CLAUDE.md` |
| `md-annotate/` | app độc lập | nhận xét lên văn bản markdown, gom thành prompt; luật riêng ở `md-annotate/CLAUDE.md` |
| `masters-degree/` | trang độc lập | 8 project cao học (môn học, đồ án, luận văn, lịch học); luật riêng ở `CLAUDE.md` trong từng thư mục con |
| `web-builder/` | CSS độc lập | chỉ `web-builder.css`, ba trang của `masters-degree/` link vào |
| `tools/` | công cụ của repo | `check.cjs` kiểm trên trình duyệt mọi trang vừa đổi; `lint.json` cấu hình `common/ui/tools/lint.cjs` |
| `.claude/` | hook | `hooks/guard-git.cjs`: xem mục Kiểm |
| `404.html` | chuyển hướng | đưa địa chỉ cũ của kit (`kit.html`, `kits/…`) sang `common/ui/` |

Thư mục mới ở gốc thì thêm một dòng ở đây.

## Mỗi file md để làm gì

Mỗi file một việc. Điều file khác đã ghi thì trỏ tới, đừng chép lại. Thêm hay bỏ một file md thì sửa bảng này.

| File | Để làm gì |
|---|---|
| **Gốc repo** | |
| `CLAUDE.md` | bản đồ, luật chung, việc nào mở file nào |
| `README.md` | giới thiệu cho người mới: là gì, chạy ở máy, deploy |
| `DECISIONS.md` | quyết định có đánh đổi, và khi nào xem lại |
| `HANDOFF.md` | việc dở của cả repo |
| **UI Kit, `common/ui/`** | |
| `CLAUDE.md` | luật giao diện, hình, ngôn ngữ, nội dung |
| `CATALOG.md` | chọn component; bảng sinh tự động |
| `PAGE-GUIDE.md` | các bước dựng một trang, một hình |
| `COMPONENT-GUIDE.md` | các bước thêm, sửa component và bộ ngành |
| `CONTENT-SCHEMA.md` | tra cú pháp file nội dung JSON |
| `README.md` | cách gắn kit; tra HTML, thuộc tính, hàm của từng component |
| `fields/CLAUDE.md` | luật riêng của bộ ngành |
| `fields/<ngành>/README.md` | tra component của một ngành |
| `demo/markdown-demo.md` | dữ liệu mẫu cho component Markdown, không phải tài liệu |
| **Khoá LLM, `llm-foundations/`** | |
| `README.md`, `CLAUDE.md`, `HANDOFF.md` | cấu trúc và cách chạy; luật riêng; việc dở |
| `content/outline.md` | mục tiêu, thứ tự chương, ký hiệu chung |
| `content/sources.md` | nguồn của từng con số trong khoá |
| `content/glossary.md` | thuật ngữ; nguồn sinh `glossary.js` |
| `content/verify/<bài báo>.md` | bằng chứng đối chiếu chương với bài báo gốc |
| **Phần độc lập** | có bộ file md riêng, xem `CLAUDE.md` của từng thư mục |

Thư mục page nhiều file bắt buộc có đủ ba file `README.md`, `CLAUDE.md`, `HANDOFF.md`. Page một file không cần file nào.

Cách viết:

- Mỗi dòng một ý, câu ngắn, nói thẳng việc phải làm hoặc không được làm.
- Chỉ ghi điều đang đúng: không nhật ký, không ngày tháng, không kể việc đã xong. "Vì sao" tối đa một câu.
- `CLAUDE.md` chỉ ghi luật, tối đa 200 dòng. Các bước làm và bảng tra để ở file khác.
- `HANDOFF.md` chỉ có bốn mục `ĐANG LÀM`, `CHƯA LÀM`, `NỢ`, `CHỜ CHỦ TRANG`. Hết việc thì để trống mục.
- Lựa chọn có đánh đổi thì ghi vào `DECISIONS.md` ở gốc, không tạo file này ở thư mục khác.

## Bắt đầu một việc

Lệnh chạy từ gốc repo. `check <trang>` là `node tools/check.cjs <trang>`; `lint` là `node common/ui/tools/lint.cjs`.

| Việc | Mở | Xong thì kiểm |
|---|---|---|
| Thêm page một file | mục Page mới; các bước: `common/ui/PAGE-GUIDE.md` | `check <trang>` |
| Thêm page nhiều file | mục Page mới; mẫu: `llm-foundations/` | `check <trang>` |
| Sửa chữ một trang | `grep -rn '<đoạn chữ>' pages/data llm-foundations/data`, rồi đọc quanh dòng ấy; file JSON dài, đừng đọc cả file | `lint` |
| Thêm, sửa hình tương tác | `common/ui/PAGE-GUIDE.md`, mục Một hình; JS ở `pages/js/`, `llm-foundations/js/` | `check <trang>` |
| Sửa khung, thanh trên | file `.html` của trang; `grep -n '#shell' common/ui/README.md` | `check <trang>` |
| Tìm component theo nhu cầu | `grep -in '<từ khoá>' common/ui/CATALOG.md` | |
| HTML mẫu, API của component | `grep -n 'template id="<id>"' -A40 common/ui/kit.html`; `grep -n '#<neo>' common/ui/README.md` | |
| Cú pháp khối JSON | `grep -n '#<type>' common/ui/CONTENT-SCHEMA.md` | `lint` |
| Thêm, sửa component, bộ ngành | `common/ui/COMPONENT-GUIDE.md` | mục Xong khi của file ấy |
| Thêm chương khoá LLM | `llm-foundations/CLAUDE.md`, mục Khung một chương | `check <chương>` |
| Thêm thuật ngữ | chung: `common/ui/glossary/common-terms.js`; một page: `pages/js/<tên>-glossary.js`; khoá LLM: `llm-foundations/CLAUDE.md`, mục File dữ liệu | `lint` |
| Đổi màu, cỡ, token | `common/ui/css/tokens/`; `grep -n '#brand' common/ui/README.md` | `node tools/check.cjs --full` (chạy nền) |
| Thêm thư viện, font ngoài | `common/ui/js/core/libs.js`; `grep -n '#libs' common/ui/README.md` | `check <trang>` |
| Thêm, giấu, đổi mục ở trang chủ | ghi chú đầu file `data/collection.js` | `check index.html` |
| Sửa một bài Probability & Statistics | chữ: `grep -n '"id": "<id bài>"' -A120 pages/data/probability-statistics.json`; mô phỏng: `pages/js/probability-statistics-labs.js`; dựng bài: `pages/js/probability-statistics.js` | `python3 pages/tools/verify-probability-statistics.py` |
| Sửa số, công thức một trang | phép tính của page một file: `pages/tools/verify-<tên>.py`; khoá LLM: `llm-foundations/tools/numbers/chNN.py`. Sửa cả hai bên cho khớp | `check --quick <trang>` (tự chạy script ấy) |
| Sửa app, trang độc lập | mục Phần độc lập; `CLAUDE.md` của thư mục | mục Phần độc lập |
| Hook báo lỗi | mỗi dòng báo ghi chỗ sai, cách sửa, mục phải đọc: mở đúng mục ấy | `node common/ui/tools/lint.cjs --changed` |
| Chụp, đo giao diện | `python3 -m http.server 8000`, rồi `node common/ui/tools/check-ui.cjs shot <trang> <out.png>`; phép đo khác: đầu file ấy | mở ảnh ra xem |

## Page mới

- Một file: `pages/<tên>.html` + nội dung ở `pages/data/<tên>.json`. JS của hình và glossary riêng (nếu có): `pages/js/<tên>-….js`.
- Nhiều file (chương, data, tools): thư mục riêng ở gốc, đủ ba file tài liệu, một dòng ở Bản đồ.
- Tên file, thư mục: tiếng Anh, chữ thường, nối bằng `-`.
- Mọi page có một mục trong `data/collection.js`: trong `pages`, có `section`; hoặc trong `hold` khi muốn giấu (bấm `?` mới hiện).
- `key` (phím tắt) không trùng, không đổi phím cũ. Số đếm tự tính, đừng ghi tay.
- Các bước, khuôn: `common/ui/PAGE-GUIDE.md`.

## Phần độc lập (step-planner, md-annotate, masters-degree, web-builder)

- Có trước kit, dùng CSS, JS, link CDN riêng. Không áp luật kit và luật content JSON; làm theo `CLAUDE.md` trong thư mục của chúng.
- Trang mới, kể cả trong các thư mục này, vẫn dùng kit; đừng thêm trang vào `standalone` của `tools/lint.json`.
- Không đổi khoá `localStorage` của chúng: người dùng đang có dữ liệu.
- `DECISIONS.md`, `HISTORY.md` đang có thì giữ.
- Mỗi app, mỗi trang có mục trong `data/collection.js` và link về trang chủ này.
- `web-builder/web-builder.css` dùng chung cho ba trang của `masters-degree/`: sửa thì xem cả ba.
- `LEARNING-LOG.md` của `masters-degree/data-science-roadmap/` là nhật ký riêng: đừng đưa vào repo.
- Kiểm: `tools/check.sh` của thư mục (nếu có), rồi `node common/ui/tools/smoke.cjs <trang>`.

## Kiểm

Tự động, mỗi khi agent `git commit`, `git push`: hook chạy `lint.cjs --changed`, khoảng một giây.

- Xét code mới hoặc vừa đổi so với `origin/main`: cú pháp, link, content tách khỏi code, glossary, `data/collection.js`, page mới đúng chỗ.
- Có lỗi thì chặn. Mỗi dòng báo ghi chỗ sai, cách sửa, mục phải đọc. Sửa rồi commit lại, đừng đi vòng.
- File nháp chưa `git add` không chặn, trừ khi cùng lệnh còn làm việc khác ngoài `git`.

Tự chạy, khi đổi giao diện, hình, JS:

- `node tools/check.cjs --quick`: lỗi console, tràn ngang, nhảy trang ở các trang bị ảnh hưởng. Bỏ `--quick`: đo thêm dáng. `--list`: xem sẽ chạy gì.
- Đụng `common/ui/`: mất vài phút, chạy nền. Đổi thứ mọi hình đều dùng (`js/viz/`, token): thêm `--full`.
- Trước khi báo xong: làm đủ mục Xong khi của `common/ui/PAGE-GUIDE.md`.

## Git

- Bắt đầu: `git fetch origin main && git checkout main && git pull --ff-only`. Phiên cloud hay mở sẵn ở một nhánh `claude/…` cũ hơn `main`.
- Mọi phiên commit và push thẳng `main`. Không nhánh phụ, không worktree.
- Yêu cầu nhiều phần: mỗi phần một commit.
- Push bị từ chối vì `main` có commit mới: `git pull --no-rebase` rồi push lại.
- Đã push thì đừng amend. Force-push phải hỏi chủ repo. Hook giữ hai luật này.
- Repo public: không ghi tên người thật, nơi làm việc, thông tin riêng, kể cả trong commit message.
