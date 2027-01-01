# common/ui — luật của UI Kit

Kit đứng riêng được: chép cả thư mục sang repo khác là dùng (`README.md`, mục Setup).
Luật ở đây áp cho code của kit và giao diện của trang gắn kit. Cách tổ chức trang, cách viết nội dung do repo chứa kit quy định.

| Cần | Đọc |
|---|---|
| Tìm component, cả bộ chung lẫn bộ ngành | `node common/ui/tools/kit-catalog.cjs --find '<từ khoá>'`, tiếng Việt hoặc tiếng Anh, có dấu hay không đều được; bảng đủ: `CATALOG.md` |
| Vẽ một hình: chọn loại hình, làm chuyển động, kiểm | `FIGURE-GUIDE.md` |
| Thêm, sửa component của kit, thêm bộ ngành | `COMPONENT-GUIDE.md` |
| Cú pháp khối của file nội dung | `CONTENT-SCHEMA.md`: `grep -n '#<type>' common/ui/CONTENT-SCHEMA.md` |
| HTML, thuộc tính, hàm JS của một component | `README.md`: `grep -n '#<neo>' common/ui/README.md` rồi đọc hết mục ấy, đừng đọc cả file |
| Lệnh kiểm | `grep -n '#tools' common/ui/README.md` |
| Luật riêng của bộ ngành | `fields/CLAUDE.md` |

Lệnh trong tài liệu của kit chạy từ gốc repo.

## Nguyên tắc

- Tìm component có sẵn trước khi viết UI. Có thì dùng. Gần đúng thì thêm tuỳ chọn cho component ấy.
- Không có, mà trang khác cũng dùng được: thêm component mới vào kit, đừng viết riêng trong trang.
- Không có, và chỉ một trang cần: ghép từ class, token của kit; thiếu nữa mới viết CSS riêng của trang.

## Giao diện

- Màu, cỡ, bo góc, khoảng cách: chỉ dùng token (`css/tokens/`), không mã màu thô.
- Một vai trò một kiểu: nút, chip, ô đánh dấu, bảng… luôn lấy của kit, kể cả bên trong component khác.
- Khối có viền đủ bốn cạnh thì bo góc; chỉ có vạch ở một hoặc hai cạnh thì để góc vuông.
- Chú thích hoặc thanh nút đang trống thì không vẽ khung.
- Không tràn ngang ở 320 / 390 / 1280px, sáng và tối. Bảng, công thức rộng thì cuộn ngang trong khung.
- Trang không nhảy lúc tải: phần JS dựng muộn phải giữ chỗ (`css/utilities/reserve.css`).
- Bấm nút, đổi lựa chọn, mở code: khung giữ nguyên chiều cao, nút không rời khỏi con trỏ.
- Vùng chạm ≥ 44px trên màn cảm ứng. SVG có `role="img"` và `aria-label`.
- Gắn hai file kit bằng đường dẫn tương đối, `kit.js` trong `<head>`, không `defer`. Không đường dẫn tuyệt đối `/…`.
- Thư viện, font ngoài: khai báo ở `js/core/libs.js` (ghim version, có SRI khi được), nạp bằng `Kit.lib` / `Kit.font`. Nạp hỏng thì trang vẫn phải đọc được.
- Không build, không framework, không ES module.

## Hình

- Mỗi hình chỉ một màu điểm (màu nhấn), dành cho thứ đang nói tới. Phần còn lại dùng thang xanh ngọc và xám.
- Màu luôn đi kèm chữ, dấu hoặc nét; không phân biệt chỉ bằng màu.
- Chuẩn về màu, nét, độ chi tiết: các hình thu nhỏ trong `kit.html`. Hình thật phải giống hình thu nhỏ của nó.
- Mọi con số trong hình tính thật, và hình làm đúng điều lời văn hứa.
- Hình ở giá trị mặc định chiếm ít nhất nửa khung, và vẫn vừa khung ở giá trị lớn nhất của thanh trượt.
- Trên điện thoại chữ SVG ≥ 11px thật, điều khiển vẫn thấy được khi kéo.
- Chỉ cho chuyển động khi chính sự vận động là điều phải thấy; so sánh trạng thái thì đặt cạnh nhau hoặc để vết.
- Không gì tự chạy khi mở trang: mô phỏng chờ bấm Play, chuyển động trang trí chờ rê chuột. Chuyển động không đẩy phần tử khác.
- Ngoại lệ duy nhất: nét đứt của sơ đồ `uml-*` chảy theo chiều gửi, vì chiều ấy là điều phải thấy.
- Máy đặt `prefers-reduced-motion` thì vẫn xem được mọi kết quả của hình.
- Bấm nút sang trạng thái khác thì trạng thái cũ còn vết, hoặc vật chạy sang chỗ mới.
- Tiêu đề, caption, chú giải đúng ở mọi trạng thái của hình.
- Thanh, cột bắt đầu từ 0.
- Cách làm từng điều: `FIGURE-GUIDE.md`.

## Glossary

- Thuật ngữ chung: `glossary/common-terms.js`. Thuật ngữ riêng: file glossary của page. Trùng khoá thì lấy bản của page.
- Mọi `.term` phải có mục trong glossary; thiếu thì kit gạch đỏ khi chạy ở máy. Khuôn một mục: `README.md`, mục Glossary.
