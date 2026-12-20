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

- Chép `../templates/chapter.html`. Giữ nguyên thanh trên, mục lục, pager, chân trang.
- Thứ tự: Hero → TL;DR → các mục dễ → khó (nhãn Basics / Deeper / Expert) → Paper → Self-check → pager.
- Mỗi chương có ít nhất một hình tương tác `.k-viz` cho ý trung tâm, và ít nhất hai câu Self-check.
- Thẻ bài báo `.k-paper`: năm, tên gốc (link bản chính thức: arXiv, NeurIPS, Nature, OpenAI), tác giả, đóng góp trong một câu.
- JS của chương chỉ vẽ hình, đặt trong `KIT_READY`, dùng `Kit.viz`. Không thư viện ngoài.

## File dữ liệu

- `course.js`: `ready: false` cho chương chưa dựng xong.
- `glossary.js`: khoá chữ thường nối `-`; `link` tính từ thư mục này (`chapters/06-transformer.html#…`).
