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
- Trang mới luôn gắn kit. Không có ngoại lệ.
- Người đọc thấy phần đơn giản trước, chi tiết sau.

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

## Glossary

- Thuật ngữ chung: `glossary/common-terms.js`. Thuật ngữ riêng ở glossary của page, thắng khi trùng.
- Mọi `.term` phải có mục trong glossary; thiếu thì kit gạch đỏ khi chạy ở máy. Khuôn một mục: `README.md`, mục Glossary.
