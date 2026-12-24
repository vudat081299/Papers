# `llm-foundations/` — luật riêng của khoá

Luật chung (ngôn ngữ, lớp đọc, kit, glossary, kiểm): `../CLAUDE.md`. File này chỉ ghi thứ riêng của khoá.

## Người đọc

- Lớp đầu của mỗi chương (hero, TL;DR, phần mở đầu mỗi mục): học sinh THCS / THPT hiểu được — chỉ cần cộng trừ nhân chia, số âm,
  phần trăm, đồ thị hàm số đơn giản.
- Lớp sâu (khối gập Deep dive, popup, bảng): kỹ sư ôn lại và triển khai được — công thức đầy đủ, số liệu bài báo, chi phí, biến thể.
- Mục tiêu đầu ra từng chương: `content/outline.md`, mục 1. Chương phải giúp người đọc làm được đúng điều ấy.

## Thứ tự và nội dung

- Thứ tự, slug, tên chương: `content/outline.md`, mục 3. `course.js` phải khớp; đổi một bên thì đổi bên kia.
- Sao (★) là mức ưu tiên học để hiểu LLM, không phải độ quan trọng với cả ngành AI; trang khoá ghi rõ câu này.
- Mỗi con số trong chương truy được về một dòng của `content/sources.md`. Số tính lại thì có script trong `tools/`.
- Nguồn sự thật của chữ: `data/*.json`. `content/` chỉ giữ dàn ý, nguồn số, glossary và biên bản đối chiếu
  (xem `content/README.md`); không chứa chữ của trang.

## Khung một chương

- Chép chương mẫu: khung `chapters/06-transformer.html` + nội dung `data/06-transformer.json` (khuôn trống: `../templates/chapter.*`).
  Giữ nguyên thanh trên, cột trái, mục lục, pager, chân trang.
- Thứ tự: Hero → TL;DR → các mục dễ → khó (nhãn Basics / Deeper / Expert) → Paper → Self-check → pager.
- Mỗi chương có ít nhất một hình tương tác `.k-viz` cho ý trung tâm, và ít nhất hai câu Self-check.
- Thẻ bài báo `.k-paper`: năm, tên gốc (link bản chính thức: arXiv, NeurIPS, Nature, OpenAI), tác giả, đóng góp trong một câu.
- JS của chương chỉ vẽ hình và dựng điều khiển, đặt trong `KIT_READY`, dùng `Kit.viz`. Không thư viện ngoài. Không chữ giải thích trong JS.

## File dữ liệu

- `course.js` dựng cột trái của mọi trang khoá (`aside[data-k-page="course"]`); trang mới của khoá có thẻ ấy, link ngoài các chương thì thêm vào `links`.
- `course.js`: `ready: false` cho chương chưa dựng xong.
- `glossary.js` là file sinh: sửa `content/glossary.md` (tên tiếng Việt, alias ở bảng `VI` / `EXTRA` trong `tools/build-glossary.cjs`)
  rồi chạy `node tools/build-glossary.cjs`. Không sửa tay `glossary.js`.
- `link` của thuật ngữ = `chapters/NN-slug.html#<id>`. Đổi `id` của section / h3 trong `data/NN-slug.json` thì sửa link trong
  `content/glossary.md` rồi build lại glossary.

## Chapter page recipe

Chương mẫu: `chapters/06-transformer.html` (khung) + `data/06-transformer.json` (chữ) + `js/ch06-*.js` (hình).

File của chương NN:
- `chapters/NN-slug.html`: chỉ khung. `<head>` (title, description), thanh trên, cột trái, `<article class="k-article" data-k-content="../data/NN-slug.json">`
  chứa đúng `nav.k-pager[data-k-pager]`, mục lục, chân trang, `<script src="../js/chNN-….js">` cuối `<body>`.
- `data/NN-slug.json`: mọi chữ. Định dạng `../common/ui/CONTENT-SCHEMA.md`.
- `js/chNN-<viz-id>.js`: một hình một file; logic + nhãn điều khiển, không chữ giải thích.
- CSS riêng `css/chNN.css` chỉ khi kit không làm được và không đáng thành component.

Sửa chữ: mở `data/NN-slug.json` (`grep -n '"id"' data/NN-slug.json` để tìm mục). Sửa hình: mở `js/chNN-*.js`. Sửa khung: HTML.

Nội dung → khối JSON:

| Phần | Khối |
|---|---|
| tên, tên Việt, câu dẫn, sao, bài báo | `hero`: eyebrow `["Chapter NN", "<part title>"]`, `title` = nav_title, `vi`, `lead` (câu hỏi + chương trả lời bằng gì), `meta` |
| TL;DR + ví von | `tldr` (`big` một câu + 3 `items`), ngay sau là `callout` `kind: "analogy"`, `title: "Analogy"`, có câu "Chỗ ví von không khớp" |
| mục dễ (L1) | `section` `id: "intuition"`, `level: 1`; mục con `h3` có `id` + `toc` |
| tính tay nhiều bước | `tabs` một tab một bước; bảng tĩnh `table` `sheet: true`, `variants: ["compact"]` |
| hình | `viz` ngay sau đoạn nó minh hoạ (xem dưới) |
| cơ chế (L2) | `section` `id: "mechanism"`, `level: 2`; bước → `stepper` (`title` `N · English`); công thức → `formula` (`legend`, `say` "Đọc thành lời: …") |
| chi tiết (L3) | `section` `id: "deep-dive"`, `level: 3`; mỗi ý → `details` `deep: true` |
| hiểu lầm | `section` `id: "pitfalls"`; mỗi ý một `callout` `kind: "warn"`, `title: "Pitfall · \"<hiểu lầm bằng tiếng Việt>\""` |
| bài báo | `papers` (năm, venue, tên gốc + link chính thức, đủ tác giả, gist một câu, chip, `notes`) + `modal` (Problem / Key idea / Results / Why it matters for LLMs) |
| bảng dữ liệu | `table` `sort: true` (thêm `filter` khi > 4 hàng), không `sheet`; cột số trong `num`, ô số có `value` (số chấm); hàng nhấn `hl: true` |
| tự kiểm | `quiz` ≥ 2 câu; 3–4 lựa chọn, sai lấy từ lỗi hay gặp; `explain` nói cả vì sao phương án sai là sai |
| kết nối | `flow` `arrows: true`: Previous · This chapter (`on: true`) · Next · Later, link sang chương |
| thuật ngữ | `[[Term]]` / `[[key\|chữ]]` lần đầu mỗi mục (hero, TL;DR, mỗi section, caption viz, mỗi details); không trong code, công thức, nút, tiêu đề |

Mọi tiêu đề (section, h3, h4, `summary`, cột bảng, callout) và `toc`: tiếng Anh, luật ở `../CLAUDE.md`, mục Ngôn ngữ. Chỉ `vi` của hero, thân bài,
câu quiz và câu hiểu lầm trong ngoặc kép là tiếng Việt. Nhãn nút / readout / tab: tiếng Anh.
Mục có ở nhiều chương dùng đúng một tên: `How it works, step by step` (toc `How it works`), `Deep dive`, `Common misconceptions` (toc `Misconceptions`),
`Paper` / `Papers`, `Data tables`, `Self-check`, `Connections`. Mục có `toc` `Intuition` thì tiêu đề là `Intuition: …`.

Một hình:
- JSON, khối `viz`: `id: "viz-<id>"`, `title` (English), `label` (`Interactive`, hoặc `Interactive · illustrative numbers` khi số đặt tay),
  `goal` (câu goal), `caption` (cách dùng + `**Để ý:**` câu notice + giới hạn), `alt` (Text version), `body` (stepper trong hình nếu có).
- JS: `KIT_READY.push(function (Kit) {…})`, tìm figure theo id, câu đầu là `V.ui(fig, {head: …, ui: …})` dựng nút / thanh trượt /
  readout (`../common/ui/README.md`, mục Visualization), rồi mới `fig.querySelector(...)`. Chỉ dùng `Kit.viz`, màu từ token.
  Số mặc định phải ra đúng các số "Kiểm" trong spec. Stepper trong hình đồng bộ bằng `Kit.on('step', …)`.

Tách trang HTML cũ ra JSON (mọi trang của khoá đã tách; cách làm khi có trang HTML cũ mới):
1. Server ở gốc repo. `node tools/snapshot-text.cjs <tmp>/before llm-foundations/chapters/NN-slug.html`.
2. `node tools/html-to-content.cjs llm-foundations/chapters/NN-slug.html llm-foundations/data/NN-slug.json --shell llm-foundations/chapters/NN-slug.html --ui <tmp>/NN-ui.js`.
   Mount không phải `article.k-article` (trang gốc khoá: `div.k-article`): thêm `--mount "div.k-article"`. Đọc lại khung ghi ra trước khi giữ.
3. Mỗi hình: dán đoạn `Kit.viz.ui(fig, …)` từ `<tmp>/NN-ui.js` vào đầu hàm trong `js/chNN-<id>.js` (gọn lại bằng `V.ui.btns/range/readouts` nếu muốn).
4. Đọc JSON: khối `el` nào khớp một component thì đổi sang khối đó; xoá ghi chú HTML cũ trong khung.
5. `node tools/snapshot-text.cjs <tmp>/after …` rồi `node tools/compare-snapshots.cjs <tmp>/before <tmp>/after` phải sạch.

Xong khi:
- [ ] `compare-snapshots` sạch (khi chỉ đổi cấu trúc) hoặc chữ đổi đúng ý định.
- [ ] Từ gốc repo: `node llm-foundations/tools/build-glossary.cjs` (nếu sửa glossary), `node llm-foundations/tools/check-glossary.cjs` sạch.
- [ ] `node tools/smoke.cjs llm-foundations/chapters/NN-slug.html` (server ở gốc repo) sạch (console, tràn ngang, 320/390/1280, sáng/tối).
- [ ] Chụp 1280 và 390, sáng và tối, nhìn từng hình; bấm mọi nút, kéo mọi thanh trượt, so số với spec.
- [ ] Không còn `$` thô (KaTeX render hết), tooltip hiện khi rê / chạm.
- [ ] `course.js`: `ready: true`; `HANDOFF.md` cập nhật.
