# Tennis Tracking

Apple Watch ghi cổ tay, iPhone quay video; sau buổi tập iPhone khớp giờ hai bên, tìm từng cú, và trả lời câu hỏi như “tôi hỏng thuận tay khi nào?”.
Mỗi máy dùng riêng cũng được:

| Có gì | Được gì |
|---|---|
| chỉ iPhone | tìm các đoạn có bóng bằng tiếng, xem liền mạch; chưa có từng cú |
| chỉ Watch, và iPhone để xem | từng cú, tốc độ vung, nhịp tim; xem trực tiếp trên iPhone lúc đang đánh |
| cả hai | thêm video của từng cú, chỗ đứng, tốc độ chạy, và câu “chạy thì có hỏng nhiều hơn không” |
| cảm biến khác | nhập bản ghi bằng `import-recording`, xem `analysis/README.md`; chưa nối thẳng vào app |

Tư duy, hình và EDA: [trang Tennis Tracking](https://vudat081299.github.io/Papers/pages/tennis-tracking.html). Thư mục này là code.
Sơ đồ cả hệ thống, use case, sequence, state, class, bảng dữ liệu: [trang Tennis System Design](https://vudat081299.github.io/Papers/pages/tennis-system-design.html).

| Thư mục | Là gì |
|---|---|
| `app/TennisCore/` | mọi phép tính của app, Swift thuần, chạy được trên Linux |
| `app/Watch/`, `app/Phone/` | hai app SwiftUI |
| `app/Shared/` | log, tên máy, chữ, cách viết số và ngày, màu, nút, vòng buổi chơi: biên dịch vào cả hai app |
| `app/project.yml` | mô tả project Xcode cho XcodeGen |
| `backend/` | máy chủ giữ tài khoản và số liệu của buổi: bảng, luật truy cập, cách mở, phép thử |
| `analysis/` | đọc phiên, EDA, báo cáo, dạy model, xuất Core ML (Python) |
| `fixtures/` | đáp án chung; Swift và Python phải ra cùng số |
| `docs/SPEC.md` | định dạng file, hằng số, thuật toán, API |
| `docs/DESIGN.md`, `docs/design/` | mỗi màn trả lời câu hỏi nào, luật vẽ, bản vẽ đã chốt |
| `docs/REPORT.md` | điểm của model, đã kiểm gì, chưa kiểm gì |
| `tools/` | `setup-mac.sh`: chuẩn bị máy Mac để cài app; `check.sh`: chạy các phép kiểm làm được trên máy này; `check-contract.py`: so hằng số Swift và Python; `check-contract-doc.cjs`: so trang thiết kế hệ thống (`pages/tennis-system-design.html`) với code, lệch dòng thì chạy thêm `--fix`, đã đọc và sửa contract thì `--accept`; `check-design.py`: bắt màn hình iPhone tự vẽ lại component đã có; `check-recording.py`: kiểm phiên do app Watch ghi trên máy giả lập; `why-crashed.py`: in lý do app văng trên máy giả lập; `demo-video/`: vẽ video cho phiên dựng sẵn, và chạy code phân tích của app trên máy Mac |

Luật riêng: `CLAUDE.md`. Việc dở: `HANDOFF.md`. Luật chung của repo: `../CLAUDE.md`.

## Cài app

Cần Mac có Xcode 16 trở lên, iPhone iOS 17, Apple Watch watchOS 10. Tài khoản Apple miễn phí cũng cài được; app dùng được 7 ngày rồi phải Run lại.

```bash
brew install xcodegen
```

Từ gốc repo, mỗi máy Mac chạy một lần. Lệnh này tạo project Xcode, và từ đó `git pull` tự tạo lại project khi app có thay đổi:

```bash
tennis-tracking/tools/setup-mac.sh
```

```bash
open tennis-tracking/app/TennisTracking.xcodeproj
```

Tên định danh app và mã Team nằm ở `app/App.xcconfig`. Dùng Team khác thì đổi cả hai ở đó: `APP_ID` chỉ gồm chữ không dấu, số, `-`, dấu chấm, và chưa ai dùng. Đổi `APP_ID` khi đã cài app là thành một app mới, không thấy các buổi cũ, và app trên Watch cũng phải cài lại.

Chỉnh trong Xcode, mục General hay Signing, sẽ mất ở lần tạo lại sau: sửa `project.yml` hoặc `App.xcconfig`. File `.xcodeproj` không vào git.

Làm theo đúng thứ tự:

1. Cắm iPhone vào Mac, bấm Tin cậy. Mở Window → Devices and Simulators trong Xcode, chờ thấy cả iPhone lẫn Watch.
2. Bật Developer Mode trên **cả hai máy**: Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển, rồi khởi động lại. Mục này chỉ hiện sau bước 1.
3. Đăng nhập Apple ID ở Xcode → Settings → Accounts. Mục Signing & Capabilities của từng target phải hiện đúng Team, không báo đỏ.
4. Chọn scheme TennisTracking, bấm Run. App Watch cài kèm; nếu chưa thấy, mở app Watch trên iPhone và bấm Install. Install báo lỗi thì chọn scheme TennisTrackingWatch và bấm Run thẳng lên Watch.
   - Watch có app mà iPhone vẫn báo “chưa thấy app trên Watch”: thường là app trên Watch cài từ `APP_ID` khác. Chờ Watch gửi xong các buổi, xoá app **trên Watch** (đừng xoá trên iPhone), rồi Run lại scheme TennisTracking để cài cả hai từ cùng một bản.
5. iPhone báo chưa tin nhà phát triển: Cài đặt → Cài đặt chung → Quản lý VPN & Thiết bị, chọn tên bạn rồi Tin cậy.
6. Mở app trên Watch một lần **ở nhà** và cho phép quyền. Chưa làm bước này thì ra sân bấm Start trên iPhone, Watch không tự ghi được.

Dùng tài khoản miễn phí thì bấm Run lại trước khi hết 7 ngày. Đừng xoá app để cài lại: xoá app là mất mọi buổi đã ghi.

App đã build bằng Xcode; trên máy giả lập, app iPhone phân tích được trọn một buổi dựng sẵn có video, app Watch ghi được một buổi ngắn; **đã cài lên iPhone, Watch thật, nhưng chưa buổi nào ngoài sân được kiểm số đo**. Buổi đầu hãy coi là buổi thử, theo mục CHỜ CHỦ TRANG trong `HANDOFF.md`.

## Một buổi tập

1. Đeo Watch ở tay cầm vợt là tốt nhất. Đeo tay kia vẫn dùng được, nhưng sót nhiều cú hơn, không có tốc độ vung, không phân biệt được vô-lê.
2. Đặt iPhone cao hơn đầu, đâu quanh sân cũng được miễn hình thấy nửa sân của mình. Tốt nhất là sau góc sân bên thuận tay; muốn xem động tác hơn là bóng rơi đâu thì cạnh cột lưới, cao 2–3 m, nhìn về mình. Trong app: kéo hình iPhone trên sân nhỏ tới chỗ ấy, rồi kéo vạch vàng vào nửa sân của mình; chấm nào ngoài hình thì kéo ra nền đen.
3. Bấm Start trên iPhone, Watch tự ghi theo. iPhone báo đỏ “Watch chưa ghi” thì mở app trên Watch và bấm Start ở đó. Vỗ tay ba cái trước ống kính: hai cái liền, đợi, cái nữa; Watch sáng một chấm cho mỗi cái nó cảm thấy.
4. Chơi. Cú nào muốn xem lại thì bấm Mark, hoặc chạm đâu cũng được trên mặt Watch. Nghỉ lâu thì bấm Tạm dừng trên iPhone: camera tắt hẳn cho mát máy, Watch vẫn ghi; đánh lại thì bấm Quay tiếp, trên iPhone hay trên Watch. Nghỉ hoặc đổi sân thì vỗ lại; cuối buổi vỗ lần cuối, rồi vuốt ngang trên Watch để thấy Stop; ở đó chọn dừng cả hai máy hay chỉ dừng Watch.
5. Watch gửi từng phút ngay trong lúc chơi. Sau Stop, mở trang Đồng bộ trên Watch cạnh iPhone tới khi báo “iPhone đã có đủ”. Đang dừng thì trang ấy nói vì sao; nút “Đồng bộ” chỉ gửi phần iPhone còn thiếu.
6. Trên iPhone: chỉ ra mình trong hình, rồi chấm cú thuận, trái, vô-lê: chỉ bấm cú hỏng, cuối cùng xác nhận các cú còn lại đã vào. “Vào” là bóng nảy trong sân đơn, chạm vạch cũng tính.

App trả lời câu hỏi, kèm số cú; chưa đủ dữ liệu thì nói còn thiếu gì. Câu so sánh (mất bóng ở đâu, chạy thì hỏng, cuối buổi đuối) chỉ tính lại ở mốc 240, 480, 960 cú rồi cứ thêm 960, và từ ba hay bốn buổi trở lên, để không kết luận sai do xem lại nhiều lần hay do một hôm khác thường.

Máy đoán sai thì sửa được: đặt giờ khớp bằng tay, đổi tay cầm vợt của một buổi, bấm “Đây không phải tôi” khi app bám nhầm người, sửa loại cú, thêm hoặc bỏ cú. Cú model không chắc được ghi “chưa rõ loại” để bạn tự gán; nhãn ấy dùng để dạy thêm được.

Tính năng khác:

- **Không có Watch**: ở màn chuẩn bị quay, chọn quay không cần Watch.
- **Tiết kiệm pin và dung lượng**: tắt sẵn. Bật thì máy vẫn quay liên tục, tiếng vẫn đủ, nhưng lúc sân trống và lúc nghỉ hình thưa đi; hình đã bỏ không lấy lại được. Chỉnh ở Cài đặt, Cách quay. Chưa thử trên sân.
- **30 hay 60 hình mỗi giây, tốc độ màn chập, tự tắt màn hình**: cũng ở Cài đặt, Cách quay.
- **Đang lưu bao nhiêu hình mỗi giây**: lúc quay hiện ở góc trên, cạnh số đã cài (màn đã đen thì chạm để xem); ít hơn thì có lý do.
- **Màn Watch tắt**: đang ghi thì vẫn đo, vẫn gửi, vẫn xem trực tiếp được (theo thiết kế, chưa đo trên máy thật). Chưa bấm Start thì app trên Watch ngủ, iPhone báo “Watch chưa trả lời”; bấm Start trên iPhone là gọi nó dậy.
- **Bảng nhận diện**: khi bật tiết kiệm, hiện trên màn camera app đang thấy người, nghe bóng thế nào, để chỉnh trước khi quay.
- **Xem trực tiếp**: ở trang Buổi chơi. Watch ghi, cú vừa đánh hiện trên iPhone, trễ 1–2 giây; muốn nhanh hơn thì chọn “Nhịp gửi trực tiếp” 0,2 giây trong Cài đặt. Mất sóng thì phần thiếu tới bằng file.
- **Nhịp tim**: hiện cạnh video và từng cú, khi bạn cho Watch đọc.
- **Xem lại một cú**: đường cổ tay của cú đứng trên đường mờ của các cú cùng kiểu trước đó.
- **Tài khoản**: bánh răng, Đăng nhập; không bắt buộc. Đăng nhập trên iPhone và đồng ý thì số liệu tự lên web. Watch không cần đăng nhập.

Mọi phép tính chạy trên máy của bạn, không cần mạng. Video, tiếng và mẫu cảm biến gốc không bao giờ được app gửi đi; số liệu chỉ lên máy chủ khi bạn đăng nhập và đồng ý.

## Xem trên máy tính

1. Ở trang Buổi chơi trên iPhone, bấm bánh răng rồi “Xuất cho máy tính”. App gom mọi buổi vào một file rồi mở bảng chia sẻ.
2. Gửi file sang máy tính bằng AirDrop, hoặc lưu vào Tệp.
3. Mở [Tennis Dashboard](https://vudat081299.github.io/Papers/pages/tennis-dashboard.html), thả file vào. Trang đọc file ngay trong trình duyệt, không gửi đi đâu.

Chưa có buổi nào thì bấm một trong hai bộ mẫu: cú vung thật của một người trong bộ dữ liệu công khai, hoặc một mùa 32 buổi dựng bằng máy tính. Cách tạo lại: `analysis/README.md`.

Muốn buổi tự hiện trên trang mà không cần chép file: mở máy chủ theo `backend/README.md`, rồi đăng nhập cùng tài khoản ở app và ở trang.

File chỉ có số liệu, không có video. Buổi chưa tìm xong cú thì chưa vào file. Định dạng: mục 7 của `docs/SPEC.md`.

## Phân tích trên máy tính, model

Chạy phân tích, dạy lại model: `analysis/README.md`. Hai model loại cú có sẵn ở `app/Phone/Resources/`: `StrokeClassifier` cho tay cầm vợt, `StrokeClassifierOtherWrist` cho tay kia; điểm và giới hạn ở `docs/REPORT.md`. Bỏ hai file ấy đi, app vẫn tìm ra từng cú nhưng ghi “chưa rõ loại”.

Model dạy từ [Silent Impact](https://github.com/jyp0802/Silent-Impact) (Park và cộng sự, UIST 2024, [doi 10.1145/3654777.3676403](https://doi.org/10.1145/3654777.3676403)), giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tín hiệu đã được cắt đoạn, đổi đơn vị và lấy mẫu lại; dữ liệu gốc không nằm trong repo.

## Kiểm

```bash
bash tennis-tracking/tools/check.sh                 # mọi phần máy này chạy được
bash tennis-tracking/tools/check.sh python web      # chỉ vài phần
bash tennis-tracking/tools/check.sh --strict        # bỏ phần nào cũng là lỗi
python3 tennis-tracking/backend/test/run.py <thư mục ngoài repo>   # máy chủ
```

| Phần | Kiểm gì | Cần |
|---|---|---|
| `contract` | hằng số Swift và Python | Python 3.11 |
| `design` | màn hình iPhone dùng component chung | Python 3.11 |
| `python` | `analysis/` | `pip install -e 'tennis-tracking/analysis[test]'` |
| `web` | số trên hai trang tennis | Node |
| `swift` | `TennisCore` | Swift; trên Linux đã thử với bản 6.1.3 |
| `phone` | phần tính của app iPhone | Linux có Swift; trên Mac thì Cmd-U trong Xcode |

Dòng cuối của `check.sh` nói đã kiểm mấy phần và còn phần nào chưa.

Trên GitHub, `.github/workflows/tennis-tracking-quick.yml` chạy cả sáu phần và phép kiểm máy chủ trên Ubuntu mỗi khi thư mục này hoặc các trang tennis đổi trên `main`. Thư mục này đổi, trừ file md, thì `.github/workflows/tennis-tracking.yml` chạy thêm trên máy Mac:

- Build hai app bằng Xcode, chạy test.
- Test Python, kèm so hai model Core ML với PyTorch.
- Code phân tích của app iPhone chạy trên một buổi dựng sẵn có video, rồi app mở buổi ấy trên máy giả lập và chụp từng màn hình.
- Dựng riêng từng màn hình, từng trạng thái của app iPhone (`app/PhoneTests/Gallery/`), nền sáng, nền tối và chữ rất to; chụp từng trạng thái của app Watch trên chiếc nhỏ nhất và lớn nhất.
- Khi chạy workflow bằng tay: chính app trên iPhone giả lập phân tích cả buổi ấy, mất chừng nửa giờ.
- App Watch trên máy giả lập ghi một buổi ngắn, hơn một phút, bằng cảm biến giả; `check-recording.py` kiểm file ghi ra.

Kết quả từng phép kiểm: `docs/REPORT.md`, mục Đã kiểm.
