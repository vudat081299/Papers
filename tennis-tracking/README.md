# Tennis Tracking

Apple Watch ghi cổ tay, iPhone quay video; sau buổi tập iPhone ghép hai nguồn, tìm từng cú, và trả lời câu hỏi như “tôi hỏng thuận tay khi nào?”.
Tư duy, hình và EDA: [trang Tennis Tracking](https://vudat081299.github.io/Papers/pages/tennis-tracking.html). Thư mục này là code.

| Thư mục | Là gì |
|---|---|
| `app/TennisCore/` | mọi phép tính của app, Swift thuần, chạy được trên Linux |
| `app/Watch/`, `app/Phone/` | hai app SwiftUI |
| `app/project.yml` | mô tả project Xcode cho XcodeGen |
| `analysis/` | đọc phiên, EDA, báo cáo, dạy model, xuất Core ML (Python) |
| `fixtures/` | đáp án chung; Swift và Python phải ra cùng số |
| `docs/SPEC.md` | định dạng file, hằng số, thuật toán, API |
| `docs/REPORT.md` | đã làm gì, đã kiểm gì, chưa kiểm gì |

## Cài app

Cần Mac có Xcode 16 trở lên, iPhone iOS 17, Apple Watch watchOS 10.

```bash
brew install xcodegen
```

Đổi tên định danh app sang tên của bạn, chỉ làm một lần. Thay `ten-cua-ban` bằng chữ thường, không dấu:

```bash
cd tennis-tracking/app && sed -i '' 's/com\.example\.tennistracking/com.ten-cua-ban.tennistracking/g' project.yml
```

```bash
xcodegen && open TennisTracking.xcodeproj
```

Trong Xcode:

1. Chọn từng target, mục Signing & Capabilities, chọn Team của bạn. Để khỏi chọn lại sau mỗi lần `xcodegen`, điền mã Team vào `DEVELOPMENT_TEAM` trong `project.yml`.
2. Bấm Cmd-U để chạy test.
3. Cắm iPhone, chọn scheme TennisTracking, bấm Run. App Watch cài kèm; nếu chưa thấy, mở app Watch trên iPhone và bấm Install.

## Một buổi tập

1. Đặt iPhone cao, thấy cả sân; app chỉ chỗ đặt.
2. Bấm Start trên iPhone, Watch tự ghi theo. Vỗ tay ba lần trước ống kính: nhịp ngắn, rồi nhịp dài.
3. Chơi. Nghỉ hoặc đổi sân thì vỗ lại; cuối buổi vỗ lần cuối rồi Stop.
4. Mở app Watch cạnh iPhone tới khi báo “đã nhận đủ”.
5. Trên iPhone: chạm giao điểm vạch sân, chạy phân tích, rồi xem lại và ghi kết quả từng cú.

## Phân tích trên máy tính

Xem `analysis/README.md`. Model loại cú có sẵn ở `app/Phone/Resources/StrokeClassifier.mlpackage`; điểm và giới hạn của nó ở `docs/REPORT.md`. Muốn dạy lại, hoặc dạy thêm bằng cú của bạn: thay file ấy rồi chạy lại `xcodegen`. Bỏ file ấy đi, app vẫn tìm ra từng cú nhưng ghi “chưa rõ loại”.

Model dạy từ [Silent Impact](https://github.com/jyp0802/Silent-Impact) (Park và cộng sự, UIST 2024), giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tín hiệu đã được cắt đoạn, đổi đơn vị và lấy mẫu lại.

## Kiểm

```bash
bash tennis-tracking/tools/check.sh
```
