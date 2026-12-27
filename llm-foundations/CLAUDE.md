# `llm-foundations/` — luật riêng của khoá

Luật giao diện: `../common/ui/CLAUDE.md`. Ngôn ngữ, nội dung, content tách khỏi code, git, tài liệu: `../CLAUDE.md`. File này chỉ ghi thứ riêng của khoá.

## Người đọc

- Lớp đầu của mỗi chương (hero, TL;DR, phần mở đầu mỗi mục): học sinh THCS / THPT hiểu được — chỉ cần cộng trừ nhân chia, số âm,
  phần trăm, đồ thị hàm số đơn giản.
- Lớp sâu (khối gập Deep dive, popup, bảng): kỹ sư ôn lại và triển khai được — công thức đầy đủ, số liệu bài báo, chi phí, biến thể.
- Mục tiêu đầu ra từng chương: `content/outline.md`, mục 1 và 7. Chương phải giúp người đọc làm được đúng điều ấy.

## Thứ tự và nội dung

- Thứ tự, slug, tên chương: `content/outline.md`, mục 3. `course.js` phải khớp; đổi một bên thì đổi bên kia.
- Sao (★) là mức ưu tiên học để hiểu LLM, không phải độ quan trọng với cả ngành AI; trang khoá ghi rõ câu này.
- Mỗi con số trong chương truy được về một dòng của `content/sources.md`.
- Thêm, đổi một số: sửa phép tính hoặc mục `GIVEN` ở `tools/numbers/chNN.py` và dòng ở `sources.md`, rồi chạy `python3 llm-foundations/tools/verify-numbers.py NN`.
- Script chỉ đọc `data/`: grep thêm số ấy trong `js/`, `content/`. `sources.md` viết dấu phẩy thập phân (`0{,}076`, `1,4T`).
- Chữ của trang chỉ ở `data/*.json`; `content/` là tư liệu, không chứa chữ của trang.

## Khung một chương

- Cách dựng, bảng khối, việc phải kiểm: `../common/ui/PAGE-GUIDE.md`. Dưới đây chỉ là phần riêng của khoá.
- File: `chapters/NN-slug.html`, `data/NN-slug.json`, `js/chNN-<viz-id>.js`. Eyebrow của `hero`: `["Chapter NN", "<part title>"]`.
- Chép khuôn `../common/ui/templates/chapter.*`; mẫu nội dung: `data/06-transformer.json`. Giữ nguyên thanh trên, mục lục, pager, chân trang.
- Thứ tự mục: theo bảng ở `PAGE-GUIDE.md`, mục Phần nào dùng khối nào.
- Mỗi chương có ít nhất một hình tương tác `.k-viz` cho ý trung tâm.
- JS của chương không dùng thư viện ngoài.

## File dữ liệu

- `course.js`: `ready: false` cho chương chưa dựng xong.
- `glossary.js` là file sinh: sửa `content/glossary.md` (tên tiếng Việt, alias ở bảng `VI` / `EXTRA` trong `tools/build-glossary.cjs`)
  rồi chạy `node llm-foundations/tools/build-glossary.cjs`. Không sửa tay `glossary.js`.
- Đổi `id` của section / h3 trong `data/NN-slug.json` thì build lại glossary: link tự tính.

## Xong một chương

- `course.js`: `ready: true`.
- Cập nhật `HANDOFF.md`.
