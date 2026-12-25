# Repo Papers — luật chung

Site tĩnh trên GitHub Pages (`https://vudat081299.github.io/Papers/`): một trang chủ trỏ tới nhiều page tự học (AI, data science, môn cao học) và vài app nhỏ.
File này là bản đồ và luật làm việc. Luật riêng của một phần nằm ở `CLAUDE.md` trong thư mục của nó.

**Trước khi dựng hoặc sửa giao diện của bất kỳ trang nào: đọc `common/ui/CLAUDE.md`.** Mọi UI lấy từ UI Kit ấy; content luôn tách khỏi code.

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
| `DECISIONS.md` | quyết định | lựa chọn có đánh đổi |
| `404.html` | chuyển hướng | đưa địa chỉ cũ của kit (`kit.html`, `kits/…`) sang `common/ui/` |

Thư mục mới ở gốc thì thêm một dòng ở đây.

## Bắt đầu một việc

Lệnh chạy từ gốc repo. `check <trang>` là `node tools/check.cjs <trang>`; `lint` là `node common/ui/tools/lint.cjs`.

| Việc | Mở | Xong thì kiểm |
|---|---|---|
| Thêm page một file | mục Page mới; các bước: `common/ui/PAGE-GUIDE.md` | `check <trang>` |
| Thêm page nhiều file | mục Page mới và Bộ tài liệu của một thư mục; mẫu: `llm-foundations/` | `check <trang>` |
| Sửa chữ một trang | `grep -rn '<đoạn chữ>' pages/data llm-foundations/data` | `lint` |
| Thêm, sửa hình tương tác | `common/ui/PAGE-GUIDE.md`, mục Một hình; JS ở `pages/js/`, `llm-foundations/js/` | `check <trang>` |
| Sửa khung, thanh trên | file `.html` của trang; `grep -n '#shell' common/ui/README.md` | `check <trang>` |
| Tìm component theo nhu cầu | `grep -in '<từ khoá>' common/ui/CATALOG.md` | |
| HTML mẫu, API của component | `grep -n 'template id="<id>"' -A40 common/ui/kit.html`; `grep -n '#<neo>' common/ui/README.md` | |
| Cú pháp khối JSON | `grep -n '#<type>' common/ui/CONTENT-SCHEMA.md` | `lint` |
| Thêm, sửa component chung | `common/ui/CLAUDE.md`, mục Thêm hoặc sửa component chung | cuối mục ấy |
| Thêm bộ ngành, component ngành | `common/ui/fields/CLAUDE.md` | `check common/ui/kits/<ngành>.html` |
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

- Các bước, khuôn: `common/ui/PAGE-GUIDE.md`.
- Một file HTML: `pages/<tên-tiếng-anh>.html` + nội dung ở `pages/data/<tên-tiếng-anh>.json`. JS của hình và glossary riêng (nếu có) ở `pages/js/<tên>-….js`.
  Không cần `README` / `CLAUDE` / `HANDOFF`.
- Nhiều file (chương, data, tools, content): thư mục riêng ở gốc, bắt buộc có `README.md`, `CLAUDE.md`, `HANDOFF.md`.
- Mọi page có một mục trong `data/collection.js`: trong `pages`, có `section`; hoặc trong `hold` (danh sách ẩn, bấm `?` mới hiện) khi chủ trang muốn giấu;
  `key` tuỳ chọn, không trùng, không đổi phím cũ. Số đếm tự tính, đừng ghi tay.
- Tên file, thư mục: tiếng Anh, chữ thường, nối bằng `-`.

## Phần độc lập (step-planner, md-annotate, masters-degree, web-builder)

- Các app, trang có CSS, JS riêng, không dùng kit. Sửa trực tiếp tại đây; luật ở `CLAUDE.md` trong thư mục của chúng.
- Chúng có trước kit. Trang mới, kể cả trong các thư mục này, dùng kit; đừng thêm trang vào `standalone` của `tools/lint.json`.
- Không áp luật kit, nội dung JSON theo `CONTENT-SCHEMA.md`, luật `libs.js` / `Kit.lib`. `DECISIONS.md`, `HISTORY.md` đang có thì giữ, dùng theo
  `CLAUDE.md` của thư mục.
- Sửa thư mục nào thì chạy `tools/check.sh` của thư mục ấy (nếu có) rồi `node common/ui/tools/smoke.cjs <trang>`.
- `web-builder/web-builder.css`: ba trang của `masters-degree/` dùng chung; sửa thì xem cả ba.
- `LEARNING-LOG.md` của `masters-degree/data-science-roadmap/` là nhật ký riêng, `.gitignore` chặn: đừng đưa vào repo.
- Chúng giữ link CDN riêng: `md-annotate` tải marked, DOMPurify từ cdnjs và font từ Google Fonts; `step-planner` tải font từ Google Fonts;
  `masters-degree` tải font từ Google Fonts, KaTeX từ jsDelivr.
- Mỗi app, mỗi trang của `masters-degree/` có mục trong `data/collection.js`; link về trang chủ của chúng trỏ về trang chủ này.
- Không đổi khoá `localStorage` của chúng: người dùng đang có dữ liệu.

## Bộ tài liệu của một thư mục

- `README.md`: là gì, cấu trúc, cách chạy, cách thêm nội dung.
- `CLAUDE.md`: luật đang áp dụng. Không nhật ký, không ngày tháng. Tối đa 200 dòng.
- `HANDOFF.md`: việc dở, chỉ bốn mục `ĐANG LÀM`, `CHƯA LÀM`, `NỢ`, `CHỜ CHỦ TRANG`. Hết việc thì để trống mục, đừng kể lại việc đã xong.
- Chọn giữa các phương án có đánh đổi thì ghi vào `DECISIONS.md` ở gốc, theo khuôn đầu file ấy. Luật thường ghi thẳng vào `CLAUDE.md` của đúng thư mục.
  Không tạo `DECISIONS.md` ở thư mục khác.

## Viết tài liệu

- Mỗi dòng một ý, câu ngắn, nói thẳng việc phải làm hoặc không được làm.
- Chỉ ghi luật đang áp dụng, lệnh chạy, đường dẫn. "Vì sao" tối đa một câu, chỉ khi thiếu nó người đọc sẽ làm sai.
- Điều file khác đã ghi thì trỏ tới, đừng chép lại.

## Kiểm

- Hook chạy `node common/ui/tools/lint.cjs --changed` mỗi khi agent `git commit`, `git push`: chỉ xét code mới hoặc vừa đổi so với `origin/main`, và link, thuật ngữ mà thay đổi ấy làm hỏng ở file khác.
- Hook xét đúng phần sắp commit: file nháp chưa `git add` không chặn, trừ khi cùng lệnh còn làm việc khác ngoài `git`.
- Kiểm: cú pháp, link, content và dữ liệu tách khỏi code, mục của `data/collection.js`, glossary. Page mới thêm kiến trúc: đúng chỗ, đúng tên, gắn kit, có mục trong `data/collection.js`; thư mục mới đủ ba file tài liệu và một dòng ở Bản đồ.
- Có lỗi thì chặn. Mỗi dòng báo ghi chỗ sai, cách sửa, mục phải đọc; sửa rồi commit lại, đừng đi vòng. Kiểm cả repo: bỏ `--changed`.
- Đổi giao diện, hình, JS của trang: tự chạy `node tools/check.cjs --quick` (đo trên trình duyệt các trang bị ảnh hưởng; không tham số: thêm phần đo dáng; `--list`: xem sẽ chạy gì).
  Đụng `common/ui/` thì mất vài phút: chạy nền.
- Sửa kit thì chỉ `common/ui/kit.html` và trang vừa đổi được đo dáng, trang còn lại chỉ smoke, CLS. Đổi thứ mọi hình đều dùng (`js/viz/`, token): thêm `--full`.
- Đổi giao diện, hình: trước khi báo xong làm đủ mục Xong khi của `common/ui/PAGE-GUIDE.md`.

## Git

- Mọi phiên, kể cả phiên cloud, làm trên `main`: commit và push thẳng. Không tạo nhánh phụ, không dùng worktree.
- Bắt đầu: `git fetch origin main && git checkout main && git pull --ff-only`. Phiên cloud hay mở sẵn ở một nhánh `claude/…` cũ hơn `main`.
- Push bị từ chối vì `main` có commit mới: `git pull --no-rebase` rồi push lại.
- Repo public: không ghi tên người thật, nơi làm việc, thông tin riêng — kể cả trong commit message.
- Một yêu cầu nhiều phần: mỗi phần một commit, trang chạy được ở mọi commit.
- Đã push thì đừng amend. Force-push phải hỏi chủ repo. Hook giữ hai luật này.
- File JSON nội dung dài: `grep -n '"type": "section"\|"id"' <file>` rồi đọc từng đoạn, đừng đọc cả file.
