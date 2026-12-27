# Repo Papers — luật chung

Site tĩnh trên GitHub Pages (`https://vudat081299.github.io/Papers/`): một trang chủ trỏ tới các page tự học và vài app nhỏ.

Ba luật gốc:

1. Mọi UI lấy từ UI Kit `common/ui/`. **Đọc `common/ui/CLAUDE.md` trước khi dựng hoặc sửa giao diện.**
2. Content tách khỏi code: chữ ở JSON, khung ở HTML, hành vi ở JS. Chi tiết: mục Content tách khỏi code.
3. Làm thẳng trên `main`; mỗi commit là một bản site chạy được.

## Bản đồ

| Đường dẫn | Loại | Là gì |
|---|---|---|
| `index.html` + `data/collection.js` | trang chủ | danh mục page theo mục, tìm kiếm, phím tắt |
| `common/ui/` | UI Kit | thư viện dùng chung, đứng riêng được: component, khuôn trang, trang mẫu, công cụ. Bắt đầu ở `common/ui/CLAUDE.md` |
| `llm-foundations/` | page nhiều file | khoá LLM Foundations; luật riêng ở `llm-foundations/CLAUDE.md` |
| `english/` | page nhiều file | khoá tiếng Anh học thuật và Sentence bank; luật riêng ở `english/CLAUDE.md` |
| `cooking/` | page nhiều file | 205 công thức món Việt, Hàn, Âu, bánh và một trang kiến thức bếp; luật riêng ở `cooking/CLAUDE.md` |
| `pages/` | bộ sưu tập | page một file HTML (khung) + `pages/data/<tên>.json` (nội dung), JS ở `pages/js/` |
| `step-planner/` | app độc lập | Data Science Step Planner; luật riêng ở `step-planner/CLAUDE.md` |
| `md-annotate/` | app độc lập | nhận xét lên văn bản markdown, gom thành prompt; luật riêng ở `md-annotate/CLAUDE.md` |
| `tennis-tracking/` | app Watch, iPhone và phân tích | code của `pages/tennis-tracking.html`: Swift, Python, đáp án chung; luật riêng ở `tennis-tracking/CLAUDE.md` |
| `masters-degree/` | trang độc lập | 8 project cao học (môn học, đồ án, luận văn, lịch học); luật riêng ở `CLAUDE.md` trong từng thư mục con |
| `web-builder/` | CSS độc lập | chỉ `web-builder.css`, ba trang của `masters-degree/` link vào |
| `tools/` | công cụ của repo | `check.cjs` kiểm trên trình duyệt mọi trang vừa đổi; `lint.json` cấu hình `common/ui/tools/lint.cjs` |
| `.github/workflows/` | máy Mac của GitHub | `tennis-tracking.yml`: build hai app bằng Xcode, chạy test, so Core ML mỗi khi `tennis-tracking/` đổi |
| `.claude/` | hook | `hooks/guard-git.cjs`: xem mục Kiểm |
| `404.html` | chuyển hướng | đưa địa chỉ cũ của kit (`kit.html`, `kits/…`) sang `common/ui/` |

Thư mục mới ở gốc thì thêm một dòng ở đây.

## Mỗi file md để làm gì

Mỗi file một việc. Điều file khác đã ghi thì trỏ tới, đừng chép lại. Thêm hay bỏ một file md thì sửa bảng này.

| File | Để làm gì |
|---|---|
| **Gốc repo** | |
| `CLAUDE.md` | bản đồ, luật chung, cách viết một trang, việc nào mở file nào |
| `README.md` | giới thiệu cho người mới: là gì, chạy ở máy, deploy |
| `DECISIONS.md` | quyết định có đánh đổi, và khi nào xem lại |
| `HANDOFF.md` | việc dở của cả repo |
| **UI Kit, `common/ui/`** | |
| `CLAUDE.md` | luật giao diện, hình |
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
| **Khoá tiếng Anh, `english/`** | |
| `README.md`, `CLAUDE.md`, `HANDOFF.md` | cấu trúc và cách chạy; luật riêng; việc dở |
| `content/sentences.md` | bộ câu Việt – Anh; nguồn sinh `data/sentences.json` |
| **Trang bếp, `cooking/`** | |
| `README.md`, `CLAUDE.md`, `HANDOFF.md` | cấu trúc và cách chạy; luật riêng; việc dở |
| **Code Tennis Tracking, `tennis-tracking/`** | |
| `README.md`, `CLAUDE.md`, `HANDOFF.md` | cấu trúc, cài app, một buổi tập; luật riêng; việc dở |
| `docs/SPEC.md` | hợp đồng chung: định dạng file, hằng số, thuật toán, API |
| `docs/REPORT.md` | đã làm gì, đã kiểm gì, chưa kiểm gì |
| `analysis/README.md` | cách chạy phần phân tích, dạy model |
| **Phần độc lập** | có bộ file md riêng, xem `CLAUDE.md` của từng thư mục |

Thư mục page nhiều file bắt buộc có đủ ba file `README.md`, `CLAUDE.md`, `HANDOFF.md`. Page một file không cần file nào.

Cách viết:

- Mỗi dòng một ý, câu ngắn, nói thẳng việc phải làm hoặc không được làm.
- Chỉ ghi điều đang đúng: không nhật ký, không ngày tháng, không kể việc đã xong. "Vì sao" tối đa một câu.
- `CLAUDE.md` chỉ ghi luật, tối đa 200 dòng. Các bước làm và bảng tra để ở file khác.
- `HANDOFF.md`: đọc khi tiếp việc dở, ghi khi dừng giữa chừng. Chỉ có bốn mục `ĐANG LÀM`, `CHƯA LÀM`, `NỢ`, `CHỜ CHỦ TRANG`. Hết việc thì để trống mục.
- Lựa chọn có đánh đổi thì ghi vào `DECISIONS.md` ở gốc, không tạo file này ở thư mục khác.

## Bắt đầu một việc

Lệnh chạy từ gốc repo. `check <trang>` là `node tools/check.cjs <trang>`; `lint` là `node common/ui/tools/lint.cjs`.

| Việc | Mở | Xong thì kiểm |
|---|---|---|
| Thêm page một file | mục Page mới; các bước: `common/ui/PAGE-GUIDE.md` | `check <trang>` |
| Thêm page nhiều file | mục Page mới; mẫu: `llm-foundations/` | `check` từng chương, ghi rõ tên |
| Sửa chữ một trang | `grep -rn '<đoạn chữ>' pages/data llm-foundations/data`, rồi đọc quanh dòng ấy; file JSON dài, đừng đọc cả file | `lint` |
| Thêm, sửa hình tương tác | `common/ui/PAGE-GUIDE.md`, mục Một hình; JS ở `pages/js/`, `llm-foundations/js/` | `check <trang>` |
| Sửa khung, thanh trên | file `.html` của trang; `grep -n '#shell' common/ui/README.md` | `check <trang>` |
| Tìm component, HTML mẫu, cú pháp khối JSON | bảng đầu `common/ui/CLAUDE.md` | `lint` |
| Thêm, sửa component, bộ ngành | `common/ui/COMPONENT-GUIDE.md` | mục Xong khi của file ấy |
| Thêm chương khoá LLM | `llm-foundations/CLAUDE.md`, mục Khung một chương | `check <chương>` |
| Thêm thuật ngữ | chung: `common/ui/glossary/common-terms.js`; một page: `pages/js/<tên>-glossary.js`; khoá LLM: `llm-foundations/CLAUDE.md`, mục File dữ liệu | `lint` |
| Đổi màu, cỡ, token | `common/ui/css/tokens/`; `grep -n '#brand' common/ui/README.md` | `node tools/check.cjs --full` (chạy nền) |
| Thêm thư viện, font ngoài | `common/ui/js/core/libs.js`; `grep -n '#libs' common/ui/README.md` | `check <trang>` |
| Thêm, giấu, đổi mục ở trang chủ | ghi chú đầu file `data/collection.js` | `check index.html` |
| Sửa số, công thức một trang | page một file: sửa cả trang và phép tính ở `pages/tools/verify-<tên>.py`; khoá LLM: `llm-foundations/CLAUDE.md`, mục Thứ tự và nội dung | `check --quick <trang>` (tự chạy script ấy) |
| Sửa code app tennis | `tennis-tracking/CLAUDE.md`, `tennis-tracking/docs/SPEC.md` | `bash tennis-tracking/tools/check.sh` |
| Chụp, đo giao diện | `python3 -m http.server 8000`, rồi `node common/ui/tools/check-ui.cjs shot <trang> <out.png>`; phép đo khác: đầu file ấy | mở ảnh ra xem |

## Content tách khỏi code

Áp cho mọi trang mới, không có ngoại lệ. Cú pháp khối JSON: `common/ui/CONTENT-SCHEMA.md`.

| File | Chứa | Không chứa |
|---|---|---|
| JSON trong `data/` của page | mọi chữ: đoạn văn, tiêu đề, bảng, quiz, lời của hình | HTML |
| HTML | khung: `<head>`, thanh trên, chỗ gắn `data-k-content`, mục lục, chân trang, `<script>` | chữ nội dung, `<style>` |
| JS | hành vi: vẽ hình, tính số, nhãn của nút, thanh trượt, readout | lời giải thích |

- Lời đổi theo trạng thái của hình: đặt ở trường `texts` của khối `viz`, JS lấy bằng `Kit.viz.ui.text(fig, key)`.
- Khối không khớp component nào thì dùng khối `el`; mẫu lặp lại thì thêm loại khối vào kit.
- `node common/ui/tools/lint.cjs` kiểm các luật này.

## Ngôn ngữ trên trang

- Tiếng Anh: `<title>`, thanh trên, mục lục, nút, nhãn, tiêu đề mọi cấp, tiêu đề cột bảng, tiêu đề popup. Tiêu đề viết sentence case.
- Trang tóm tắt sách: tiêu đề trong bài viết tiếng Việt, vì mỗi tiêu đề là một luận điểm; tên sách giữ nguyên gốc.
- Tiếng Việt: thân trang. Nhãn điều khiển, readout nói về tình huống của bài thì được viết tiếng Việt (mẫu: `pages/probability-statistics.html`).
- `toc` giống tiêu đề, hoặc là bản ngắn của tiêu đề.
- Tên khái niệm giữ tiếng Anh ở mọi chỗ: neuron, vector, token, weight… (không "nơ-ron", "véc-tơ").
- Lần đầu một khái niệm xuất hiện trong mục thì bọc `[[Term]]` để có tooltip tiếng Việt.
- Cụm tiếng Anh dài trong thân tiếng Việt mang `lang="en"`.
- Số: dấu chấm thập phân, dấu phẩy ngăn hàng nghìn (0.823, 617,558,016).

## Nội dung

- Hero một câu; đọc xong TL;DR là nắm ý chính. Phần mở đầu mỗi mục: học sinh phổ thông đọc được.
- Công thức, chứng minh, số liệu bài báo để ở lớp sâu, ngay sau ý nó mở rộng: `details.k-details`, `.k-modal`, `.k-table`.
- Ý nào vẽ được thì vẽ.
- Kiến thức, số liệu, công thức: tra bài báo gốc, ghi nguồn. Không bịa số.
- Không câu độn, không tự khen trang, không nói với người đặt trang, không để lọt ghi chú quy trình ("chưa kiểm PDF"…).

## Page mới

- Một file: `pages/<tên>.html` + nội dung ở `pages/data/<tên>.json`. JS của hình và glossary riêng (nếu có): `pages/js/<tên>-….js`.
- Nhiều file (chương, data, tools): thư mục riêng ở gốc, một dòng ở Bản đồ.
- Tên file, thư mục: tiếng Anh, chữ thường, nối bằng `-`.
- Mọi page có một mục trong `data/collection.js`: trong `pages`, có `section`; hoặc trong `hold` khi muốn giấu (bấm `?` mới hiện).
- Các bước, khuôn: `common/ui/PAGE-GUIDE.md`.

## Phần độc lập (step-planner, md-annotate, masters-degree, web-builder)

- Có trước kit, dùng CSS, JS, link CDN riêng. Không áp luật kit và luật content JSON; làm theo `CLAUDE.md` trong thư mục của chúng.
- Trang mới, kể cả trong các thư mục này, vẫn dùng kit; đừng thêm trang vào `standalone` của `tools/lint.json`.
- Không đổi khoá `localStorage` của chúng: người dùng đang có dữ liệu.
- `DECISIONS.md`, `HISTORY.md` đang có thì giữ.
- Mỗi app, mỗi trang có mục trong `data/collection.js` và link về trang chủ này.
- `web-builder/web-builder.css` dùng chung cho ba trang của `masters-degree/`: sửa thì xem cả ba.
- `LEARNING-LOG.md` của `masters-degree/data-science-roadmap/` là nhật ký riêng: đừng đưa vào repo.
- Kiểm: `node tools/check.cjs <trang>`; lệnh này tự chạy `tools/check.sh` của thư mục.

## Kiểm

- Tự động: hook chạy lint mỗi khi agent `git commit`, `git push`, và chặn nếu code mới có lỗi. Mỗi dòng báo ghi chỗ sai, cách sửa, mục phải đọc. Sửa rồi commit lại, đừng đi vòng.
- Đổi giao diện, hình, JS: chạy lệnh ở cột phải của bảng Bắt đầu một việc, rồi làm đủ mục Xong khi của `common/ui/PAGE-GUIDE.md`.
- Đang sửa dở: thêm `--quick` cho nhanh; nó không đo nhảy trang, chữ đè nhau.
- Đụng `common/ui/`: mất vài phút, chạy nền. Đổi `js/viz/` hoặc token: thêm `--full`.

## Git

- Bắt đầu: `git fetch origin main && git checkout main && git pull --ff-only`. Phiên cloud hay mở sẵn ở một nhánh `claude/…` cũ hơn `main`.
- Mọi phiên commit và push thẳng `main`. Không nhánh phụ, không worktree.
- Yêu cầu nhiều phần: mỗi phần một commit.
- Push bị từ chối vì `main` có commit mới: `git pull --no-rebase` rồi push lại.
- Đã push thì đừng amend. Force-push phải hỏi chủ repo. Hook giữ hai luật này.
- Repo public: không ghi tên người thật, nơi làm việc, thông tin riêng, kể cả trong commit message.
