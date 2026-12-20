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
- Nội dung chữ lấy từ `content/chapters/*.md`; sửa ý thì sửa file nguồn trước, rồi HTML.

## Khung một chương

- Chép chương mẫu `chapters/06-transformer.html` (khung gốc: `../templates/chapter.html`). Giữ nguyên thanh trên, mục lục, pager, chân trang.
- Thứ tự: Hero → TL;DR → các mục dễ → khó (nhãn Basics / Deeper / Expert) → Paper → Self-check → pager.
- Mỗi chương có ít nhất một hình tương tác `.k-viz` cho ý trung tâm, và ít nhất hai câu Self-check.
- Thẻ bài báo `.k-paper`: năm, tên gốc (link bản chính thức: arXiv, NeurIPS, Nature, OpenAI), tác giả, đóng góp trong một câu.
- JS của chương chỉ vẽ hình, đặt trong `KIT_READY`, dùng `Kit.viz`. Không thư viện ngoài.

## File dữ liệu

- `course.js`: `ready: false` cho chương chưa dựng xong.
- `glossary.js` là file sinh: sửa `content/glossary.md` (tên tiếng Việt, alias ở bảng `VI` / `EXTRA` trong `tools/build-glossary.cjs`)
  rồi chạy `node tools/build-glossary.cjs`. Không sửa tay `glossary.js`.
- `link` của thuật ngữ = `chapters/NN-slug.html#<id>`, id là `{#id}` của mục chứa `[[Term]]` đầu tiên. Nên id trong HTML phải giữ đúng
  `{#id}` của file nội dung.

## Chapter page recipe

Chương mẫu: `chapters/06-transformer.html` (+ `js/ch06-*.js`). Chép nó thay vì template khi dựng chương mới; giữ khung, thay nội dung.

File:
- `chapters/NN-slug.html`; JS mỗi hình một file `js/chNN-<viz-id>.js`, nạp bằng `<script src="../js/…">` cuối `<body>`.
- CSS riêng: `css/chNN.css` chỉ khi kit không làm được và không đáng thành component. Thiếu khả năng chung thì thêm vào kit
  (`common/ui/`, xem `common/ui/README.md`), ghi README và `kit.html`.

Markdown nguồn → markup:

| Nguồn (`content/chapters/NN-*.md`) | HTML |
|---|---|
| front-matter `nav_title`, `subtitle`, `stars`, `papers` | `header.k-hero`: eyebrow `Chapter NN · <part title>`, `h1 lang=en` = nav_title, `.k-hero__vi` = tên Việt — subtitle, `.k-stars[data-stars]` = sao cao nhất, `Paper: <tác giả>, <năm>` |
| `> Câu hỏi của bài` | `.k-hero__lead`: câu hỏi + một câu nói chương trả lời bằng gì |
| `## TL;DR` | `aside.k-tldr`: `.k-tldr__big` một câu bản chất + `ul` 3 ý; ví dụ đời thường → `.k-callout--analogy` ngay sau, có câu "Chỗ ví von không khớp" |
| `## Trực giác` (L1) | `section.k-section#intuition`, `k-level--1 Basics`; mỗi `### … {#id}` → `h3 id=… data-toc="English"`. Dài thì tách thành 2 `section` (h2 mới, id tiếng Anh), giữ id của h3 |
| bảng số ví dụ, tính tay nhiều bước | `.k-tabs` một tab một bước; bảng tĩnh `div.k-sheet > div.k-sheet__scroll > table.k-table.k-table--compact` |
| ```` ```viz ```` | `figure.k-viz#viz-<id>` đặt ngay sau đoạn văn nó minh hoạ (xem dưới) |
| `## Cách hoạt động` (L2) + ```` ```steps ```` | `section#mechanism`, `k-level--2 Deeper`; steps → `.k-stepper` (h4 `N · English` + câu Việt); mỗi công thức display → `.k-formula` |
| "Đọc là: …" sau công thức | `dl.k-formula__legend` (ký hiệu → nghĩa) + `p.k-formula__say` "Đọc thành lời: …" |
| `## Chi tiết … {#deep-dive}` (L3) | `section#deep-dive`, `k-level--3 Expert`; mỗi đoạn in đậm đầu dòng → một `details.k-details.k-details--deep`; bảng trong đó: `k-table--compact` |
| `## Lưu ý` | `section#pitfalls`, mỗi hiểu lầm một `.k-callout--warn`, tiêu đề `Lưu ý · "<hiểu lầm>"`; không gập |
| `## Bài báo gốc` | `.k-paper` (năm + hội nghị, tên gốc link, đủ tác giả, gist một câu, chip, nút `Paper notes`) + `dialog.k-modal` chứa Vấn đề / Ý tưởng / Kết quả / Vì sao quan trọng |
| `## Bảng dữ liệu` | `table.k-table[data-k-sort]` (thêm `data-k-filter` khi > 4 hàng), không bọc `.k-sheet`; cột số `th.num` + `td.num data-value="<số chấm>"`; dòng nhấn `tr.is-hl` |
| `## Tự kiểm tra` | trắc nghiệm → `.k-quiz`; câu tự luận đổi thành 3–4 lựa chọn, đáp án sai lấy từ lỗi hay gặp; `.k-quiz__explain` giải thích cả vì sao phương án sai là sai |
| `## Kết nối` | `ol.k-flow.k-flow--arrows`: Trước · Chương này (`li.is-on`) · Tiếp theo · Về sau, link sang chương |
| `[[Term]]`, `[[Term\|chữ]]` | `<span class="term" data-term="<slug>">chữ</span>`; lần đầu mỗi mục (hero, TL;DR, mỗi h2, caption viz, mỗi details); không trong code, công thức, nút, tiêu đề |
| `$…$`, `$$…$$` | giữ nguyên; `<` trong TeX viết `&lt;`; công thức dài hơn ~60 ký tự tách dòng bằng `aligned` |

Tiêu đề: `h2` tiếng Việt + `data-toc="English"` (mục lục là điều hướng nên tiếng Anh). Paper / Self-check / nhãn nút, readout, tab: tiếng Anh.

Một hình `.k-viz`:
- `header.k-viz__head` (`h3.k-viz__title data-k-toc-skip` có `span.k-label Interactive`; nút toggle `aria-pressed`, nút Reset),
  `p.k-viz__goal` (`<b>Goal.</b>` + câu goal của spec), `.k-viz__stage[data-stage]`, `.k-controls`, `dl.k-readouts` (`dd[data-k=…]`),
  `figcaption.k-viz__caption` (cách dùng + `<b>Để ý:</b>` câu notice + constraints) + `details.k-details` "Text version" = alt của spec.
- JS: `KIT_READY.push(function (Kit) {…})`, tìm figure theo id, chỉ dùng `Kit.viz` (matrix, heatmap, arcs, bars, groupedBars, line, log, clip, arrow, onResize, bind…),
  màu từ token. Số mặc định phải ra đúng các số "Kiểm" trong spec. Stepper trong hình: đặt trong `.k-viz__body` trước stage,
  đồng bộ bằng `Kit.on('step', …)`.
- Số đặt tay để minh hoạ: ghi rõ trong goal và label (`Interactive · illustrative numbers`).

Xong khi:
- [ ] Từ gốc repo: `node llm-foundations/tools/build-glossary.cjs` (nếu sửa glossary), `node llm-foundations/tools/check-glossary.cjs` sạch.
- [ ] `node tools/smoke.cjs llm-foundations/chapters/NN-slug.html` (server ở gốc repo) sạch (console, tràn ngang, 320/390/1280, sáng/tối).
- [ ] Chụp 1280 và 390, sáng và tối, nhìn từng hình; bấm mọi nút, kéo mọi thanh trượt, so số với spec.
- [ ] Không còn `$` thô (KaTeX render hết), tooltip hiện khi rê / chạm.
- [ ] `course.js`: `ready: true`; `HANDOFF.md` cập nhật.
