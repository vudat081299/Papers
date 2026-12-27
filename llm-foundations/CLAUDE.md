# `llm-foundations/` — luật riêng của khoá

Dựng, sửa trang: skill `build-page` (`../.claude/skills/build-page/SKILL.md`). Git, tài liệu: `../CLAUDE.md`. File này chỉ ghi thứ riêng của khoá.

## Người đọc

- Lớp đầu của mỗi chương (hero, TL;DR, phần mở đầu mỗi mục): học sinh THCS / THPT hiểu được — chỉ cần cộng trừ nhân chia, số âm,
  phần trăm, đồ thị hàm số đơn giản; chưa cần đạo hàm hay ma trận.
- Lớp sâu (khối gập Deep dive, popup, bảng): kỹ sư ôn lại và triển khai được — công thức đầy đủ, số liệu bài báo, chi phí, biến thể.
- Mục tiêu đầu ra từng chương: `content/outline.md`, mục 1 và 7. Chương phải giúp người đọc làm được đúng điều ấy.

## Thứ tự và nội dung

- Thứ tự, slug, tên chương: `content/outline.md`, mục 3. `course.js` phải khớp; đổi một bên thì đổi bên kia.
- Nghĩa và mức của sao (★): `content/outline.md`, mục 2. Trang khoá phải ghi rõ nghĩa ấy.
- Mỗi con số trong chương phải có một dòng nguồn ở `content/sources.md`.
- Thêm, đổi một số: sửa phép tính hoặc mục `GIVEN` ở `tools/numbers/chNN.py` và dòng ở `sources.md`, rồi chạy `python3 llm-foundations/tools/verify-numbers.py NN`.
- Script ấy chỉ đọc `data/`, nên phải tự grep số cũ trong `js/`, `content/`. `sources.md` viết lẫn dấu chấm và dấu phẩy thập phân (`0.2`, `0{,}076`, `1,4T`): grep cả các dạng.

## Khung một chương

- File: `chapters/NN-slug.html`, `data/NN-slug.json`, `js/chNN-<viz-id>.js`.
- Mẫu nội dung: `data/06-transformer.json`. Giữ nguyên thanh trên, mục lục, pager, chân trang của chương được chép.
- Mỗi chương có ít nhất một hình tương tác `.k-viz` cho ý trung tâm.
- JS của chương không dùng thư viện ngoài.

## File dữ liệu

- `course.js`: `ready: false` cho chương chưa dựng xong.
- `glossary.js` là file sinh: sửa `content/glossary.md` (tên tiếng Việt, alias ở bảng `VI` / `EXTRA` trong `tools/build-glossary.cjs`)
  rồi chạy `node llm-foundations/tools/build-glossary.cjs`. Không sửa tay `glossary.js`.
- Đổi `id` của section / h3 trong `data/NN-slug.json` thì chạy lại lệnh trên, để link trong glossary trỏ đúng mục.

## Xong một chương

- `course.js`: `ready: true`.
- Cập nhật `HANDOFF.md`.
