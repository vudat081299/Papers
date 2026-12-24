# Repo Papers — luật chung

Site tĩnh trên GitHub Pages (`https://vudat081299.github.io/Papers/`): một trang chủ trỏ tới nhiều page, mỗi page giải thích một
chủ đề dựa trên bài báo gốc. File này chỉ ghi luật áp cho mọi page. Luật riêng của một page nằm ở `CLAUDE.md` trong thư mục của nó.

## Bản đồ

| Đường dẫn | Loại | Là gì |
|---|---|---|
| `index.html` + `data/collection.js` | trang chủ | danh mục page theo mục, tìm kiếm, phím tắt; thêm page thì thêm mục vào `collection.js` |
| `llm-foundations/` | page nhiều file | khoá LLM Foundations; luật riêng ở `llm-foundations/CLAUDE.md` |
| `step-planner/` | app độc lập | Data Science Step Planner; luật riêng ở `step-planner/CLAUDE.md` |
| `md-annotate/` | app độc lập | nhận xét lên văn bản markdown, gom thành prompt; luật riêng ở `md-annotate/CLAUDE.md` |
| `masters-degree/` | trang độc lập | 8 project cao học (môn học, đồ án, luận văn, lịch học); luật riêng ở `CLAUDE.md` trong từng thư mục con |
| `web-builder/` | CSS độc lập | chỉ `web-builder.css`, ba trang của `masters-degree/` link vào |
| `pages/` | bộ sưu tập | page một file HTML (khung) + `pages/data/<tên>.json` (nội dung), không cần tài liệu riêng; riêng `probability-statistics` là trang độc lập |
| `common/ui/` | kit | UI dùng chung; luật thiết kế, chuyển động ở `common/ui/CLAUDE.md`; API ở `common/ui/README.md`; định dạng nội dung ở `common/ui/CONTENT-SCHEMA.md` |
| `kits/` | trang mẫu | `kits/<ngành>.html`: mẫu của bộ UI theo ngành (`common/ui/fields/<ngành>/`); xem `common/ui/README.md`, mục Field kits |
| `kit.html` | trang mẫu | mỗi component một mục, bản chạy + HTML để chép |
| `kit-reference.html` | trang API | đọc `common/ui/README.md` và `CONTENT-SCHEMA.md` lúc chạy; sửa chữ thì sửa file `.md` |
| `templates/` | khuôn | `page.html` (page một file), `chapter.html` (chương LLM), `chapter.json` (nội dung của cả hai), `viz.js` (JS một hình), `field.html` (trang ngành) |
| `tools/` | công cụ | `check.cjs` kiểm mọi thứ vừa đổi; `smoke.cjs` đo trang; `check-ui.cjs` chụp, đo tấm, CLS, kéo, khe; `ui-audit.cjs` tìm UI ngoài kit; `kit-catalog.cjs` sinh bảng component; `snapshot-text.cjs` + `compare-snapshots.cjs` so chữ trước / sau; `html-to-content.cjs` tách nội dung trang cũ ra JSON |

Thư mục mới ở gốc thì thêm một dòng ở đây.

## Bắt đầu một việc

| Việc | Chép từ | Đọc |
|---|---|---|
| Page mới một file | `templates/page.html`, `chapter.json`, `viz.js` | mục Page mới; bảng chọn component ở `common/ui/CLAUDE.md`; cú pháp khối ở `common/ui/CONTENT-SCHEMA.md` |
| Thêm, sửa component chung | component gần nhất trong bảng | `common/ui/CLAUDE.md` |
| Thêm bộ ngành, component ngành | `templates/field.html`, `common/ui/fields/biology/` | `common/ui/fields/CLAUDE.md` |

- Trước khi vẽ hình hoặc thêm bất cứ UI nào: đọc `common/ui/CLAUDE.md`, chọn component có sẵn trong bảng của nó. Không đọc cả `common/ui/README.md`: tìm mục theo số neo.
- Kiểm: `node tools/check.cjs` (tự suy ra trang từ git, tự mở server).

## Page mới

- Một file HTML: `pages/<tên-tiếng-anh>.html` + nội dung ở `pages/data/<tên-tiếng-anh>.json`. JS của hình và glossary riêng (nếu có) ở `pages/js/<tên>-….js`.
  Không cần `README` / `CLAUDE` / `HANDOFF`.
- Nhiều file (chương, data, tools, content): thư mục riêng ở gốc, bắt buộc có `README.md`, `CLAUDE.md`, `HANDOFF.md`.
- Mọi page có một mục trong `data/collection.js`: trong `pages`, có `section`; hoặc trong `hold` (danh sách ẩn, bấm `?` mới hiện) khi chủ trang muốn giấu; `key` tuỳ chọn, không trùng, không đổi phím cũ. Số đếm tự tính, đừng ghi tay.
- Tên file, thư mục: tiếng Anh, chữ thường, nối bằng `-`.

## Nội dung tách khỏi code

- Chữ của mọi page (đoạn văn, tiêu đề, bảng, quiz, callout, thẻ bài báo, lời giải thích của hình) nằm ở file JSON trong thư mục
  `data/` của page đó: `<page>/data/<tên>.json`; page một file: `pages/data/<tên>.json`. Định dạng: `common/ui/CONTENT-SCHEMA.md`.
- HTML chỉ là khung: `<head>` (title, description), thanh trên, mount `data-k-content="…json"`, mục lục, pager, chân trang, `<script>`.
  Không viết chữ nội dung trong HTML.
- JS chỉ là hành vi: vẽ hình, tính số, nhãn của nút / thanh trượt / readout (dựng bằng `Kit.viz.ui`). Lời giải thích không nằm trong JS;
  lời đổi theo trạng thái của hình đặt ở trường `texts` của khối `viz`, JS lấy bằng `Kit.viz.ui.text(fig, key)`.
- Sửa chữ: chỉ mở file JSON. Sửa giao diện, hành vi: chỉ mở HTML / CSS / JS, không cần đọc JSON.
- Kit dựng nội dung (`common/ui/js/components/content.js`) trước mọi component khác; viz JS chạy trong `KIT_READY` nên luôn thấy chỗ gắn hình.
- Trang nội dung cần HTTP (`python3 -m http.server` hoặc GitHub Pages); `file://` không tải được JSON.
- Chữ trong JSON không có HTML: dùng cú pháp trong dòng của `CONTENT-SCHEMA.md` (`**đậm**`, `[[Term]]`, `$TeX$`, `[chữ](url)`…).
  Khối không khớp component nào thì dùng khối `el`; mẫu lặp lại thì thêm loại khối vào kit.
- Đổi cấu trúc mà không đổi chữ (tách nội dung, đổi khối, sửa renderer): chụp `node tools/snapshot-text.cjs <dir> <trang>` trước và sau,
  `node tools/compare-snapshots.cjs <trước> <sau>` phải sạch (chỉ khác khoảng trắng; thời gian đọc là ghi chú).

## Phần độc lập (step-planner, md-annotate, masters-degree, web-builder, pages/probability-statistics)

- Các app, trang có CSS, JS riêng, không dùng kit. Sửa trực tiếp tại đây; luật ở `CLAUDE.md` trong thư mục của chúng.
- Không áp luật kit, nội dung JSON theo `CONTENT-SCHEMA.md`, luật `libs.js` / `Kit.lib`. `DECISIONS.md`, `HISTORY.md` đang có thì giữ, dùng theo
  `CLAUDE.md` của thư mục.
- Sửa thư mục nào thì chạy `tools/check.sh` của thư mục ấy (nếu có) rồi `node tools/smoke.cjs <trang>`. Không có hook hay CI chạy hộ.
- Sửa `pages/probability-statistics.html` hoặc `pages/data/probability-statistics.json`: chạy `python3 pages/tools/verify-probability-statistics.py`.
- `web-builder/web-builder.css`: ba trang của `masters-degree/` dùng chung; sửa thì xem cả ba.
- `LEARNING-LOG.md` của `masters-degree/data-science-roadmap/` là nhật ký riêng, `.gitignore` chặn: đừng đưa vào repo.
- Chúng giữ link CDN riêng: `md-annotate` tải marked, DOMPurify từ cdnjs và font từ Google Fonts; `step-planner` tải font từ Google Fonts;
  `masters-degree`, `pages/probability-statistics.html` tải font từ Google Fonts, KaTeX từ jsDelivr.
- Mỗi app, mỗi trang của `masters-degree/` có mục trong `data/collection.js`; link về trang chủ của chúng trỏ về trang chủ này.
- Không đổi khoá `localStorage` của chúng: người dùng đang có dữ liệu.

## Bộ tài liệu của một thư mục

- `README.md`: là gì, cấu trúc, cách chạy, cách thêm nội dung.
- `CLAUDE.md`: luật đang áp dụng. Không nhật ký, không ngày tháng. Tối đa 200 dòng.
- `HANDOFF.md`: việc dở, chỉ bốn mục `ĐANG LÀM`, `CHƯA LÀM`, `NỢ`, `CHỜ CHỦ TRANG`. Hết việc thì để trống mục, đừng kể lại việc đã xong.
- Không tạo `DECISIONS.md` mới. Luật cần giữ thì ghi thẳng vào `CLAUDE.md` của đúng thư mục.

## Viết tài liệu

- Mỗi dòng một ý, câu ngắn, nói thẳng việc phải làm hoặc không được làm.
- Chỉ ghi luật đang áp dụng, lệnh chạy, đường dẫn. "Vì sao" tối đa một câu, chỉ khi thiếu nó người đọc sẽ làm sai.
- Điều file khác đã ghi thì trỏ tới, đừng chép lại.

## Ngôn ngữ trên trang

- Chữ điều hướng bằng tiếng Anh: `<title>`, thanh trên, mục lục, nút, nhãn, tiêu đề popup, tiêu đề cột bảng tra.
- Tiêu đề trong nội dung bằng tiếng Anh, sentence case: section, h3, h4 (cả trong popup, tab), `summary` khối gập, tiêu đề cột bảng, nhãn callout.
- Tiêu đề và nhãn `toc` nói cùng một thứ: giống nhau, hoặc `toc` là bản ngắn của tiêu đề.
- Thân trang tiếng Việt.
- Tên khái niệm giữ nguyên tiếng Anh (Embedding, Self-Attention, Learning Rate…), bọc `[[Term]]` trong JSON (thành `<span class="term" data-term="…">`) để có
  tooltip giải thích tiếng Việt. Lần đầu khái niệm xuất hiện trong một mục thì bọc; không cần bọc mọi lần.
- Chữ tiếng Anh trong thân trang tiếng Việt mang `lang="en"` khi là cụm dài (tên bài báo, tiêu đề tiếng Anh).
- Khái niệm đã có trong glossary thì viết đúng tên tiếng Anh ở mọi chỗ: neuron, vector, token, weight, parameter, layer… (không "nơ-ron", "véc-tơ").
- Số: dấu chấm thập phân, dấu phẩy ngăn hàng nghìn (0.823, 617,558,016) — trong chữ, bảng, quiz, hình, glossary.
- Không để lọt ghi chú quy trình ("chưa kiểm PDF"…). Nguồn ngoài bài báo chính: ghi chú "Nguồn" cho người đọc.

## Nội dung: đơn giản trước, chi tiết sau

- Thứ người đọc thấy đầu tiên phải đơn giản mà đủ: hero một câu, TL;DR đọc xong là nắm ý chính.
- Đi từ dễ tới khó. Chi tiết sâu nằm ngay sau ý nó mở rộng, trong `details.k-details`, popup `.k-modal`, hoặc bảng `.k-table`.
- Phần mở đầu của mỗi mục đọc được bởi học sinh phổ thông; công thức, chứng minh, số liệu bài báo để ở lớp sâu cho người đã biết.
- Ý nào visualize được thì visualize. Mọi con số trong hình tương tác phải tính thật, và hình làm đúng điều lời văn hứa.
- Kiến thức, số liệu, công thức: tự tra bài báo gốc và làm cho đúng; ghi nguồn. Không bịa số.
- Không câu độn, không câu tự khen trang, không câu nói với người đặt trang.

## Giao diện

- Chỉ dùng component của `common/ui/`. Thiếu component thì thêm vào kit, làm đủ các bước ở `common/ui/CLAUDE.md`, mục "Thêm hoặc sửa component chung";
  đừng viết riêng trong một page. Khung HTML không có `<style>`; CSS riêng (hiếm) ở file `css/` của page, chỉ dùng token.
  Giữ chỗ chống nhảy trang (CLS) cho phần JS dựng muộn: `common/ui/css/utilities/reserve.css`.
- Component chỉ một ngành cần thì vào `common/ui/fields/<ngành>/`, không vào `kit.css` / `MANIFEST`; nhiều ngành dùng được thì thuộc bộ chung (`kit.html`).
  Trang ngành (`kits/`) không lặp lại thứ bộ chung đã có: nút, thẻ, bảng, sidebar, mục lục.
- Mọi page gắn đúng hai file kit bằng đường dẫn tương đối, `kit.js` trong `<head>`, không `defer`. Không đường dẫn tuyệt đối `/…`.
- Màu, cỡ, bo góc, khoảng cách: chỉ dùng token (`common/ui/css/tokens/`). Không mã màu thô trong component hay page.
- Theme lần đầu theo hệ điều hành; nút theme lưu lựa chọn ở `localStorage['hub-theme']` và lựa chọn ấy thắng.
- Vạch chỉ ở một hoặc hai cạnh thì góc vuông; viền đủ bốn cạnh thì bo góc.
- Thư viện, font ngoài (CDN, Google Fonts) được dùng khi tiện và có ích. Mỗi cái khai báo một lần ở `common/ui/js/core/libs.js`:
  ghim version, có SRI `integrity` (sha384) khi provider cho phép.
- Nạp qua adapter `Kit.lib(name)` / `Kit.font(name)`. Page và component không ghi URL ngoài; thiếu thì thêm mục vào `libs.js`.
- Thư viện ngoài nạp hỏng thì trang vẫn đọc được (lùi về chữ thô, báo ở console). Cách dùng: `common/ui/README.md`, mục External libraries.
- Không build, không framework. JS thường (không ES module). Trang nội dung cần HTTP (xem "Nội dung tách khỏi code").
- Truy cập: tương phản đủ, có vòng focus, vùng chạm ≥ 44px trên màn cảm ứng, SVG có `role="img"` và `aria-label`,
  có `prefers-reduced-motion`.
- Không tràn ngang ở 320 / 390 / 1280px, sáng và tối. Bảng, công thức rộng thì cuộn ngang trong khung (kit tự thêm gợi ý mờ mép).
- Hình tương tác trên điện thoại: chữ SVG ≥ 11px thật (`V.minFont` / `data-k-minfont`, hoặc vẽ lại ở bề rộng thật); điều khiển phải thấy được
  khi kéo (kit tự dính `.k-controls` đáy màn; khối cao thì `div.k-viz__dock`). Chi tiết: `common/ui/README.md`, mục Visualization.

## Glossary

- Thuật ngữ chung mọi page: `common/ui/glossary/common-terms.js`. Thuật ngữ riêng: `<page>/glossary.js` (tầng page thắng khi trùng).
- Mỗi `.term` trên trang phải có mục trong glossary; thiếu thì kit gạch đỏ khi chạy ở máy và báo ở console.
- Khuôn một mục: `common/ui/README.md`, mục Glossary.

## Kiểm trước khi commit

- `node tools/check.cjs` phải sạch: kiểm mọi trang bị ảnh hưởng bởi phần chưa push. `--since HEAD`: chỉ phần chưa commit; `--quick`: nhanh, bỏ đo dáng;
  `--list`: xem sẽ chạy gì. Đụng `common/ui/` thì mất vài phút, quá hạn của một lệnh thường: chạy nền. Lúc đang làm dùng `--quick`.
- Sửa kit thì chỉ `kit.html` và trang vừa đổi được đo dáng, trang còn lại chỉ smoke, CLS. Đổi thứ mọi hình đều dùng (`js/viz/`, token): thêm `--full`.
- Đo riêng một thứ: phần đầu file `tools/check-ui.cjs`. Cả repo: `node tools/smoke.cjs` (`README.md`, mục Chạy ở máy).
- `node tools/ui-audit.cjs <trang>` phải sạch: nút, ô tích, ô nhập, bảng đều lấy từ kit. Khác có chủ ý thì khai báo trong `OK` ở đầu file, kèm lý do.
- Sửa kit thì mở `kit.html` và vài trang đại diện, sáng và tối, máy tính và điện thoại.
- Trang có hình tương tác: bấm thử mọi nút, kéo mọi thanh trượt, so số hiện ra với số tính tay. Chụp (`check-ui.cjs shot`) rồi mở ảnh ra xem trước khi báo xong.

## Git

- Mọi phiên, kể cả phiên cloud, làm trên `main`: commit và push thẳng. Không tạo nhánh phụ, không dùng worktree.
- Bắt đầu: `git fetch origin main && git checkout main && git pull --ff-only`. Phiên cloud hay mở sẵn ở một nhánh `claude/…` cũ hơn `main`.
- Push bị từ chối vì `main` có commit mới: `git pull --no-rebase` rồi push lại.
- Repo public: không ghi tên người thật, nơi làm việc, thông tin riêng — kể cả trong commit message.
- Một yêu cầu nhiều phần: mỗi phần một commit, trang chạy được ở mọi commit.
- Đã push thì đừng amend. Force-push phải hỏi chủ repo.
- File JSON nội dung dài: `grep -n '"type": "section"\|"id"' <file>` rồi đọc từng đoạn, đừng đọc cả file.
