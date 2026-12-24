# `llm-foundations/` — luật riêng của khoá

Luật chung (ngôn ngữ, lớp đọc, giao diện, glossary, kiểm): `../common/ui/CLAUDE.md`; git, tài liệu: `../CLAUDE.md`. File này chỉ ghi thứ riêng của khoá.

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

- Cách dựng, bảng khối, việc phải kiểm: `../common/ui/PAGE-GUIDE.md`. Dưới đây chỉ là phần riêng của khoá.
- File: `chapters/NN-slug.html`, `data/NN-slug.json`, `js/chNN-<viz-id>.js`. Eyebrow của `hero`: `["Chapter NN", "<part title>"]`.
- Chép chương mẫu: khung `chapters/06-transformer.html` + nội dung `data/06-transformer.json` (khuôn trống: `../common/ui/templates/chapter.*`).
  Giữ nguyên thanh trên, mục lục, pager, chân trang.
- Thứ tự: Hero → TL;DR → các mục dễ → khó (nhãn Basics / Deeper / Expert) → Paper → Self-check → pager.
- Mỗi chương có ít nhất một hình tương tác `.k-viz` cho ý trung tâm, và ít nhất hai câu Self-check.
- Thẻ bài báo `.k-paper`: năm, tên gốc (link bản chính thức: arXiv, NeurIPS, Nature, OpenAI), tác giả, đóng góp trong một câu.
- JS của chương chỉ vẽ hình và dựng điều khiển, đặt trong `KIT_READY`, dùng `Kit.viz`. Không thư viện ngoài. Không chữ giải thích trong JS.

## File dữ liệu

- `course.js`: `ready: false` cho chương chưa dựng xong.
- `glossary.js` là file sinh: sửa `content/glossary.md` (tên tiếng Việt, alias ở bảng `VI` / `EXTRA` trong `tools/build-glossary.cjs`)
  rồi chạy `node tools/build-glossary.cjs`. Không sửa tay `glossary.js`.
- `link` của thuật ngữ = `chapters/NN-slug.html#<id>`. Đổi `id` của section / h3 trong `data/NN-slug.json` thì sửa link trong
  `content/glossary.md` rồi build lại glossary.

## Xong một chương

- `course.js`: `ready: true`. Sửa glossary thì chạy `node llm-foundations/tools/build-glossary.cjs`.
- Cập nhật `HANDOFF.md`.
