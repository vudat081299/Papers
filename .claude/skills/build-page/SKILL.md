---
name: build-page
description: >-
  Luật và các bước dựng, sửa một trang web trong repo Papers (build or edit a page).
  Dùng khi thêm page, thêm chương, sửa chữ, sửa số, thêm hoặc sửa hình tương tác, thêm thuật ngữ, sửa khung, thanh trên
  của trang trong pages/, llm-foundations/, english/, cooking/, hoặc tạo thư mục page mới
  (add a page, add a chapter, edit content or JSON, interactive figure, glossary term, page shell).
  Không dùng cho trang cũ của step-planner/, md-annotate/, masters-degree/, cho code app ở tennis-tracking/,
  hay khi sửa component của UI Kit ở common/ui/.
---

# Dựng, sửa một trang

Lệnh chạy và đường dẫn tính từ gốc repo.

## Việc nào đọc gì

| Việc | Đọc thêm | Xong thì kiểm |
|---|---|---|
| Sửa chữ | chỗ cần sửa: `grep -rn '<vài chữ liền nhau>' */data --include='*.json'`, tránh chữ đậm, thuật ngữ, công thức vì JSON có ký hiệu chen vào | `node common/ui/tools/lint.cjs` |
| Thêm một khối: bảng, quiz, callout… | chọn khối: `node common/ui/tools/kit-catalog.cjs --find '<từ khoá Việt hoặc Anh>'`, rồi xem cột Khối JSON ở `common/ui/CATALOG.md`; cách viết: `grep -n '#<type>' common/ui/CONTENT-SCHEMA.md` | `node tools/check.cjs <trang>` |
| Sửa số, công thức | page một file: sửa trang, sửa cả `pages/tools/verify-<tên>.py` nếu có | `node tools/check.cjs --quick <trang>` |
| Thêm, sửa công thức nấu ăn | `cooking/CLAUDE.md` | `node tools/check.cjs cooking/<trang>.html` |
| Thêm thuật ngữ | cách viết một mục: `grep -n '#glossary' common/ui/README.md`; đặt ở đâu: mục Thuật ngữ | `node common/ui/tools/lint.cjs` |
| Thêm, sửa hình tương tác | `common/ui/CLAUDE.md`, `common/ui/FIGURE-GUIDE.md` | mục Xong khi |
| Sửa khung: thanh trên, mục lục, chân trang | `common/ui/CLAUDE.md`; `grep -n '#shell' common/ui/README.md`; đổi ở mọi trang thì đổi cả `common/ui/templates/` | mục Xong khi |
| Thêm page, thêm chương | `common/ui/CLAUDE.md`, `chapter-outline.md` cạnh file này; khối và hình: như các dòng trên | mục Xong khi |

## Content tách khỏi code

Áp cho mọi trang mới, không có ngoại lệ.

| File | Chứa | Không chứa |
|---|---|---|
| JSON trong `data/` | mọi chữ: đoạn văn, tiêu đề, bảng, quiz, lời của hình | HTML |
| HTML | khung: `<head>`, thanh trên, chỗ gắn `data-k-content`, mục lục, chân trang, `<script>` | chữ nội dung, `<style>` |
| JS | hành vi: vẽ hình, tính số, nhãn của nút và thanh trượt, số đọc ra | lời giải thích |

- Lời đổi theo trạng thái của hình: viết ở trường `texts` của khối `viz`, JS lấy bằng `Kit.viz.ui.text(fig, key)`.
- Không có khối nào hợp, và chỉ trang này cần: dùng khối `el` với class của kit. Trang khác cũng dùng được thì thêm loại khối vào kit.

## Ngôn ngữ trên trang

- Trang song ngữ (`html[data-k-langs]`, README của kit, mục Language switch): mỗi bản viết trọn một ngôn ngữ, các luật dưới đây không áp; nội dung ở `pages/data/<tên>-en.json`, `<tên>-vi.json`.
- Thanh trên của trang song ngữ luôn tiếng Anh, không đổi theo nút ngôn ngữ: `<header class="k-nav" lang="en">`, không dùng `data-k-in`, `data-k-in-vi` trong đó.
- Tiếng Anh: `<title>`, thanh trên, mục lục, nút, nhãn, tiêu đề mọi cấp, tiêu đề cột bảng, tiêu đề popup.
- Tiêu đề tiếng Anh viết sentence case: chỉ hoa chữ đầu và tên riêng.
- Trang tóm tắt sách: tiêu đề trong bài và mục lục viết tiếng Việt, vì mỗi tiêu đề là một luận điểm; tên sách giữ nguyên gốc.
- Tiếng Việt: thân trang.
- Nhãn của thanh trượt, ô chọn và số đọc ra (readout) được viết tiếng Việt khi nói về tình huống trong bài. Mẫu: `pages/probability-statistics.html`.
- `toc` (chữ trong mục lục) giống tiêu đề, hoặc là bản ngắn của tiêu đề.
- Tên khái niệm giữ tiếng Anh ở mọi chỗ: neuron, vector, token, weight… (không "nơ-ron", "véc-tơ").
- Bọc `[[Term]]` để có tooltip tiếng Việt: ở lần đầu trong hero, TL;DR, mỗi section, mỗi `details`, mỗi caption của hình. Không bọc trong code, công thức, nút, tiêu đề.
- Cụm tiếng Anh dài trong thân tiếng Việt: bọc `{en|…}`.
- Số: dấu chấm thập phân, dấu phẩy ngăn hàng nghìn (0.823, 617,558,016).

## Nội dung

- Hero một câu. Đọc xong TL;DR là nắm ý chính.
- Phần mở đầu mỗi mục: học sinh phổ thông đọc được.
- Công thức, chứng minh, số liệu bài báo: đặt ngay sau ý nó mở rộng, trong khối gập (`details`), popup (`modal`) hoặc bảng.
- Ý nào vẽ được thì vẽ.
- Kiến thức, số liệu, công thức: tra bài báo gốc và ghi nguồn. Số tự đặt thì ghi "Số minh hoạ".
- Không câu độn, không tự khen trang, không nói với người đặt trang, không để lọt ghi chú làm việc như "chưa kiểm PDF".

## Thuật ngữ

- Dùng ở nhiều page: `common/ui/glossary/common-terms.js`.
- Chỉ một page dùng: `pages/js/<tên>-glossary.js`.
- Chỉ một khoá dùng: `glossary.js` của khoá. Ở `llm-foundations/` đó là file sinh, cách sửa ghi ở `CLAUDE.md` của khoá.

## Page mới

Page một file:

| Đường dẫn | Là gì |
|---|---|
| `pages/<tên>.html` | khung |
| `pages/data/<tên>.json` | nội dung; dài quá thì tách thêm `<tên>-<phần>.json` |
| `pages/js/<tên>-<hình>.js` | một hình một file, nếu có hình |
| `pages/tools/verify-<tên>.py` | tính lại các số trên trang, khi trang có số tính ra được; `tools/check.cjs` tự chạy nó |
| `pages/css/<tên>.css` | hiếm: kiểu chỉ trang này cần, kit không có |

- Page nhiều file (có chương, công cụ riêng): một thư mục ở gốc, mẫu là `llm-foundations/`. Phải có `README.md`, `CLAUDE.md`, `HANDOFF.md`, và một dòng ở mục Bản đồ của `CLAUDE.md` gốc.
- Tên file, thư mục: tiếng Anh, chữ thường, nối bằng `-`.
- Mọi page có một mục trong `data/collection.js`, cách viết ở đầu file ấy. Muốn giấu page thì để trong `hold`.

## Các bước

Cho page mới, chương mới:

1. Chép khuôn từ `common/ui/templates/`, làm theo ghi chú đầu file: `page.html` cho page, `chapter.html` cho chương của `llm-foundations/`, `chapter.json` cho nội dung. Chương của khoá khác: chép khung HTML của một chương trong khoá ấy, đổi `title`, `description`, các `<script>`.
2. Viết nội dung vào JSON theo `chapter-outline.md`; `chapter.json` chỉ là ví dụ rút gọn.
3. Vẽ hình theo `common/ui/FIGURE-GUIDE.md`.
4. Page mới: thêm mục vào `data/collection.js`. Chương mới: thêm vào `course.js` của khoá (`grep -n '#course-data' common/ui/README.md`), sửa Next ở khối `connections` của chương trước.
5. Kiểm theo mục Xong khi.

## Xong khi

- [ ] `node tools/check.cjs <trang>` không báo lỗi.
- [ ] Đã chụp trang ở 1280 và 390, sáng và tối, và mở ảnh ra xem. Lệnh chụp: bảng Bắt đầu một việc ở `CLAUDE.md` gốc.
- [ ] Không còn `$` thô; rê hoặc chạm vào thuật ngữ thì hiện nghĩa.
- [ ] Hình mới hoặc vừa sửa: đủ mục Xong khi của `common/ui/FIGURE-GUIDE.md`.
