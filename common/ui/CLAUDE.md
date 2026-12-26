# common/ui — luật của UI Kit

Kit đứng riêng được: chép cả thư mục sang repo khác là dùng (`README.md`, mục Setup). File này chỉ ghi luật; việc khác mở đúng file:

| Cần | Đọc |
|---|---|
| Chọn component | `CATALOG.md`: `grep -in '<từ khoá>' common/ui/CATALOG.md` |
| Dựng một trang, vẽ một hình | `PAGE-GUIDE.md` |
| Thêm, sửa component của kit, thêm bộ ngành | `COMPONENT-GUIDE.md` |
| Cú pháp khối của file nội dung | `CONTENT-SCHEMA.md`: `grep -n '#<type>' common/ui/CONTENT-SCHEMA.md` |
| HTML, thuộc tính, hàm JS của một component | `README.md`: `grep -n '#<neo>' common/ui/README.md` rồi đọc từ dòng ấy, đừng đọc cả file |
| Luật riêng của bộ ngành | `fields/CLAUDE.md` |

Lệnh trong tài liệu của kit chạy từ gốc repo.

## Nguyên tắc

- Tìm ở `CATALOG.md` trước khi viết UI. Có thì dùng, gần đúng thì thêm tuỳ chọn, không có thì thêm vào kit. Đừng viết component riêng trong một page.
- Trang mới luôn gắn kit và tách content khỏi code. Không có ngoại lệ.
- Người đọc thấy phần đơn giản trước, chi tiết sau.

## Content tách khỏi code

| File | Chứa | Không chứa |
|---|---|---|
| JSON trong `data/` của page | mọi chữ: đoạn văn, tiêu đề, bảng, quiz, lời của hình | HTML |
| HTML | khung: `<head>`, thanh trên, chỗ gắn `data-k-content`, mục lục, chân trang, `<script>` | chữ nội dung, `<style>` |
| JS | hành vi: vẽ hình, tính số, nhãn của nút, thanh trượt, readout | lời giải thích |

- Lời đổi theo trạng thái của hình: đặt ở trường `texts` của khối `viz`, JS lấy bằng `Kit.viz.ui.text(fig, key)`.
- Khối không khớp component nào thì dùng khối `el`; mẫu lặp lại thì thêm loại khối vào kit.
- `node common/ui/tools/lint.cjs` kiểm các luật này.

## Giao diện

- Màu, cỡ, bo góc, khoảng cách: chỉ dùng token (`css/tokens/`), không mã màu thô.
- Một vai trò một kiểu: nút, chip, ô đánh dấu, bảng… luôn lấy của kit, kể cả bên trong component khác.
- Vạch chỉ ở một hoặc hai cạnh thì góc vuông; viền đủ bốn cạnh thì bo góc. Chú thích, thanh nút không có nội dung thì không vẽ khung.
- Không tràn ngang ở 320 / 390 / 1280px, sáng và tối. Bảng, công thức rộng thì cuộn ngang trong khung.
- Trang không nhảy lúc tải: phần JS dựng muộn phải giữ chỗ (`css/utilities/reserve.css`).
- Bấm nút, đổi lựa chọn, mở code: khung giữ nguyên chiều cao, nút không rời khỏi con trỏ.
- Truy cập: đủ tương phản, có vòng focus, vùng chạm ≥ 44px trên màn cảm ứng, SVG có `role="img"` và `aria-label`.
- CSS riêng của page (hiếm) ở file `css/` của page.
- Gắn hai file kit bằng đường dẫn tương đối, `kit.js` trong `<head>`, không `defer`. Không đường dẫn tuyệt đối `/…`.
- Thư viện, font ngoài: khai báo ở `js/core/libs.js` (ghim version, có SRI khi được), nạp bằng `Kit.lib` / `Kit.font`. Nạp hỏng thì trang vẫn phải đọc được.
- Không build, không framework, không ES module.

## Hình

- Mỗi hình một màu điểm, chỉ cho thứ đang nói tới; phần còn lại dùng thang ngọc và xám.
- Chuẩn về màu, nét, độ chi tiết: hình mini trong `kit.html`. Hình mở ra phải khớp hình mini của nó.
- Mọi con số trong hình tính thật, và hình làm đúng điều lời văn hứa.
- Hình ở giá trị mặc định chiếm ít nhất nửa khung, và vẫn vừa khung ở giá trị lớn nhất của thanh trượt.
- Nhãn không đè nhau, không đè nét. Trên điện thoại chữ SVG ≥ 11px thật, điều khiển vẫn thấy được khi kéo.
- Hình có dòng chảy, hướng đi, trạng thái thì nên chuyển động. Chuyển động phải nói một điều của nội dung, không đẩy phần tử khác.
- Trang trí chỉ chạy khi rê chuột; mô phỏng dài chỉ chạy khi bấm Play. Tôn trọng `prefers-reduced-motion`: tắt chuyển động thì hình vẫn đủ nghĩa.
- Cách làm từng điều: `PAGE-GUIDE.md`, mục Một hình.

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

## Glossary

- Thuật ngữ chung: `glossary/common-terms.js`. Thuật ngữ riêng ở glossary của page, thắng khi trùng.
- Mọi `.term` phải có mục trong glossary; thiếu thì kit gạch đỏ khi chạy ở máy. Khuôn một mục: `README.md`, mục Glossary.
