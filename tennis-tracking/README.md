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

Cần Mac có Xcode 15 trở lên, iPhone iOS 17, Apple Watch watchOS 10.

```bash
brew install xcodegen
```

```bash
cd tennis-tracking/app && xcodegen && open TennisTracking.xcodeproj
```

Trong Xcode: chọn target, mục Signing & Capabilities, chọn Team của bạn; cắm iPhone rồi Run. App Watch cài kèm.

## Một buổi tập

1. Đặt iPhone cao, thấy cả sân; app chỉ chỗ đặt.
2. Bấm Start trên iPhone, Watch tự ghi theo. Vỗ tay ba lần trước ống kính: nhịp ngắn, rồi nhịp dài.
3. Chơi. Nghỉ hoặc đổi sân thì vỗ lại; cuối buổi vỗ lần cuối rồi Stop.
4. Mở app Watch cạnh iPhone tới khi báo “đã nhận đủ”.
5. Trên iPhone: chạm giao điểm vạch sân, chạy phân tích, rồi xem lại và ghi kết quả từng cú.

## Phân tích trên máy tính

Xem `analysis/README.md`.

## Kiểm

```bash
bash tennis-tracking/tools/check.sh
```
