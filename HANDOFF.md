# Việc dở — gốc repo

## ĐANG LÀM

## CHƯA LÀM

- `pages/finance-econ-rulebook.html`: số hiện hành cần làm mới định kỳ; `verify-finance-econ-rulebook.py` giữ chúng nhất quán. Thuế nhà đất và thuế quan Mỹ: xem lại đầu 2027.
- UI Kit, `V.lab` kèm `V.player`: khung hình kéo thử chung (thanh trượt, số đọc ra, Play, Pause, Reset). Bảy trang đang tự viết: `REL.lab`, `PSY_LAB`, `FER_LAB`, `LIE_LAB` (gần cùng một chữ ký, lấy làm gốc), `CHEM`, `HC`, `BRIEF`, ở `pages/js/*-shared.js`, `*-core.js`. Phần Play lấy từ `P.play` ở `common/ui/fields/physics/js/base.js`.
- UI Kit, sơ đồ ô và mũi tên từ JSON: chuyển `hist-causes` lên bộ chung và xoá bản cũ; thêm chữ trên cạnh, tới 8 mục một tầng, dạng vòng.
- UI Kit, `chart`: vẽ được khoảng tin cậy, đặt được `max` cho trục.
- UI Kit, bộ statistics: component kéo ngưỡng, thấy confusion matrix, precision, recall, ROC cùng đổi. Phải vẽ thay được `lab-sdt` ở `pages/psychology.html` và `viz-threshold` ở `pages/tennis-tracking.html`.
- Trang nhiều hình (Jazz, Cryptography, Finance) vẽ hết mọi hình lúc mở nên tải nặng: hình ở xa màn thì vẽ khi sắp cuộn tới; `V.hold`, `V.innerW` gom phép đo trước rồi mới ghi.
- UI Kit, khối `viz` nằm ngay màn đầu làm trang nhảy lúc tải (0.08 ở 1280, tới 0.19 ở 390): `--k-reserve` chưa có tác dụng với hình do JS vẽ.

## NỢ

- Repo chưa có file LICENSE. Vài hình ở `pages/tennis-tracking.html` dùng dữ liệu CalTennis, giấy phép phi thương mại.
- `masters-degree/data-management-visualization/mock-exam.html` chưa có link về trang chủ của repo.

## CHỜ CHỦ TRANG

- `pages/jazz-piano-theory.html`: bản rà nội dung của chủ trang (một artifact, không nằm trong repo) chưa đối chiếu hết.
- `pages/hidden-curriculum.html`:
  - Rút bảo hiểm xã hội một lần: thêm vào 1.5, 4.1, hay bỏ qua?
  - Phần 9 (Unwritten conventions) ít giúp được người đọc: gộp hay cắt mục nào?
  - Chưa có cách xử lý khi bị nói xấu ở công sở; nếu thêm thì gộp vào 6.4.
- `pages/excel-to-table.html`: CSV xuất ra giữ nguyên ô bắt đầu bằng `=`, Excel sẽ coi là công thức. Giữ hay chặn?
- Đường dây Ngày Mai và Ngôi nhà Bình yên ở Psychology, Hidden Curriculum: gọi thử để xác nhận số và giờ trực.
