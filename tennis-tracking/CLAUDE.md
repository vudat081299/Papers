# `tennis-tracking/` — luật riêng

Code của sản phẩm mô tả ở `pages/tennis-tracking.html`: app Watch, app iPhone, phần phân tích và dạy model. Luật chung: `../CLAUDE.md`.

- `docs/SPEC.md` là hợp đồng chung: định dạng file, hằng số, API, fixture. Đổi ở đó trước, rồi sửa cả Swift lẫn Python trong cùng commit.
- `pages/tennis-system-design.html` phải luôn đúng với hệ thống: đổi luồng, use case, tin giữa hai máy, bảng BE, quyền hay file của buổi thì sửa `pages/data/tennis-system-design.json` và `tennis-system-design-contract.json` trong cùng commit. Máy chỉ so được tên cột, kiểu, con số (`tools/check.sh web`); lời và hình thì tự đọc lại.
- Tư duy, hình, EDA nằm ở trang trên: trỏ tới, không chép vào thư mục này.
- Hằng số chỉ nằm ở `app/TennisCore/Sources/TennisCore/Config.swift` và `analysis/tennis_tracking/config.py`, cùng tên, cùng giá trị. Ngưỡng chỉ app dùng thì nằm cạnh luật dùng nó.
- Phép tính nằm ở `TennisCore`; `Watch/` và `Phone/` chỉ có giao diện và phần gọi thư viện của Apple.
- `Phone/`: `App` dựng mọi thứ, `Features/<luồng>` có màn hình và model của nó, `Analysis` phân tích, `Data` là nơi duy nhất chạm đĩa và nối với Watch. Chỉ gọi theo chiều `Features → Analysis → Data → TennisCore`; feature này chỉ mở màn hình của feature kia. `Analysis` và `Data` không có View.
- Hai feature trở lên cùng dùng thì để ở `Features/Common`: `Clip` (xem video), `Film` (ghi, chép phim), `Lines` (vạch sân, chỗ đặt máy). Component giao diện thì để ở `Phone/Design`; Watch cũng dùng mới để ở `Shared/Design`.
- `Watch/`: `App`, `Services` (cảm biến, buổi tập, liên lạc), `Views`.
- `*View` chỉ vẽ. Nạp, tính, ghi nằm ở model của luồng ấy: `*Model`, hoặc tên của việc (`OutcomeWalk`, `ClockMatch`). Luật thuần là danh từ (`CaptureSafety`, `WearerPolicy`).
- Sửa file mà phân tích đang dùng thì gọi qua `AnalysisCenter.whilePaused`. Bước kế tiếp của phân tích chỉ quyết ở `NextStep`.
- Màn hình có video: gắn `.plays(_:on:)`, đừng tự mở hay đóng `ClipPlayer`.
- `app/Shared/` biên dịch thẳng vào cả hai app: log, máy, chữ và cách viết số dùng chung. Chữ hai app cùng nói chỉ viết ở `Shared/Text/`.
- Lỗi của hệ thống ghi vào `Log`; người chơi đọc câu tiếng Việt, không hiện `localizedDescription`.
- `TennisCore` chỉ import Foundation, để build và test được trên Linux.
- Đổi thuật toán: trong `analysis/` chạy `python -m tennis_tracking fixtures`, rồi chạy test của cả hai bên.
- Không bịa số đo. Số từ dữ liệu dựng sẵn phải ghi là dựng sẵn.
- Không đưa video, bản ghi cảm biến, dữ liệu tải về vào repo.
- Chữ trong app: tiếng Việt cho người chơi đọc, trừ Start, Stop, Mark. Comment trong code: tiếng Anh, chỉ ở chỗ khó hiểu hoặc cần nói vì sao, thường một dòng.
- Mỗi file, mỗi kiểu một việc; luật thuần tách khỏi phần gọi thư viện của Apple hay trình duyệt. Chọn cách đơn giản nhất đủ dùng: không thêm lớp, protocol, tuỳ chọn cho việc chưa có.
- `app/PhoneTests/` là test của app iPhone; file mới đụng thư viện Apple thì thêm bản giả ở `app/PhoneTests/Linux/Stubs/`.
- Thay model trong app: chạy lệnh `reference` (`analysis/README.md`) để sinh lại `fixtures/model.json`; test trong app so với file ấy.
- Màn hình, trạng thái mới của app iPhone: thêm trang vào `app/PhoneTests/Gallery/`; workflow chụp mọi trang ở nền sáng, tối và chữ rất to.
- Màu, khoảng cách, cỡ chữ, nút lấy từ `app/Shared/Design/` và `app/Phone/Design/`; không viết màu, số lẻ trong màn hình.
- Vẽ một thứ: tra bảng Component ở `docs/DESIGN.md` trước. Màn thứ hai cần cùng một thứ thì gom thành component, thêm dòng vào bảng ấy và vào `tools/check-design.py`.
- Vẽ hay sửa màn hình: đọc `docs/DESIGN.md` trước. App có bảng màu riêng (`Palette`), không theo màu của web.
- Đổi màu, đổi cách vẽ thì sửa cả hai máy bấm thử trên trang: `pages/css/tennis-tracking.css`, `pages/js/tennis-tracking-{device,phone,watch}.js`.
- Đổi `app/`: xem kết quả workflow Tennis Tracking trên GitHub sau khi push; chỉ ở đó mới có Xcode và máy giả lập.
- `Watch/App/Rehearsal*.swift`: cảm biến giả và màn hình dựng sẵn để chụp ảnh, chỉ biên dịch cho máy giả lập; đừng để nó lọt vào bản cho máy thật. `Phone/Features/Live/LiveRehearsal.swift` cũng vậy: mở app với `-rehearse-live` thì màn xem trực tiếp chạy bằng Watch giả.
- Thêm màn hình, trạng thái cho Watch thì thêm vào `RehearsalScene` và danh sách `scenes` của workflow.
- Kiểm: `bash tennis-tracking/tools/check.sh`.
