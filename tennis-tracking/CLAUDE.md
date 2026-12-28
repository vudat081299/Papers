# `tennis-tracking/` — luật riêng

Code của sản phẩm mô tả ở `pages/tennis-tracking.html`: app Watch, app iPhone, phần phân tích và dạy model. Luật chung: `../CLAUDE.md`.

- `docs/SPEC.md` là hợp đồng chung: định dạng file, hằng số, API, fixture. Đổi ở đó trước, rồi sửa cả Swift lẫn Python trong cùng commit.
- Tư duy, hình, EDA nằm ở trang trên: trỏ tới, không chép vào thư mục này.
- Hằng số chỉ nằm ở `app/TennisCore/Sources/TennisCore/Config.swift` và `analysis/tennis_tracking/config.py`, cùng tên, cùng giá trị.
- Phép tính nằm ở `TennisCore`; `Watch/` và `Phone/` chỉ có giao diện và phần gọi thư viện của Apple.
- `app/Shared/` biên dịch thẳng vào cả hai app: log, máy, chữ và cách viết số dùng chung. Chữ hai app cùng nói chỉ viết ở `Shared/Text/`.
- Lỗi của hệ thống ghi vào `Log`; người chơi đọc câu tiếng Việt, không hiện `localizedDescription`.
- `TennisCore` chỉ import Foundation, để build và test được trên Linux.
- Đổi thuật toán: trong `analysis/` chạy `python -m tennis_tracking fixtures`, rồi chạy test của cả hai bên.
- Không bịa số đo. Số từ dữ liệu dựng sẵn phải ghi là dựng sẵn.
- Không đưa video, bản ghi cảm biến, dữ liệu tải về vào repo.
- Chữ trong app: tiếng Việt cho người chơi đọc, trừ Start, Stop, Mark. Comment trong code: tiếng Anh, chỉ khi cần nói vì sao.
- `app/PhoneTests/` là test của app iPhone; file mới đụng thư viện Apple thì thêm bản giả ở `app/PhoneTests/Linux/Stubs/`.
- Thay model trong app: chạy lệnh `reference` (`analysis/README.md`) để sinh lại `fixtures/model.json`; test trong app so với file ấy.
- Đổi `app/`: xem kết quả workflow Tennis Tracking trên GitHub sau khi push; chỉ ở đó mới có Xcode và máy giả lập.
- `Watch/App/Rehearsal.swift`: cảm biến giả, chỉ biên dịch cho máy giả lập; đừng để nó lọt vào bản cho máy thật.
- Kiểm: `bash tennis-tracking/tools/check.sh`.
