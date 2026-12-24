# Economics

Component đặc thù cho trang dạy kinh tế, tài chính cơ bản. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/economics/kit.css">
<script src="../common/ui/fields/economics/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "econ-market", …}`.
- Biểu đồ cột, đường, tròn thường: [Chart from data](../../README.md#chart) của bộ chung.
- Phần tính ở `js/calc.js`, so với số tính tay: `node common/ui/fields/economics/tools/check.cjs`. Sửa công thức thì chạy lại.
- Số tự đặt thì ghi "Số minh hoạ" ở `figcaption`; số thật thì ghi nguồn. Nội dung chỉ để dạy, không phải lời khuyên đầu tư.
- Đổi màu: [Recolouring figures](../../README.md#recolour).

## Components <!-- #components -->

### Supply and demand — `css/market.css`, `js/market.js` <!-- #market -->

Demo: [kits/economics.html#market](../../../../kits/economics.html#market)

Dùng cho cân bằng thị trường, dịch đường, thuế, trợ cấp, giá trần, giá sàn. Kéo thẳng hai đường hoặc dùng thanh trượt.

```html
<figure class="k-viz k-econ-market">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Supply and demand</span>Iced coffee</h3></header>
  <script type="application/json">
  { "demand": { "intercept": 7, "slope": -0.03 }, "supply": { "intercept": 2, "slope": 0.02 },
    "unit": "cups per day", "per": "cup", "policy": { "kind": "tax", "amount": 1 } }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `demand`, `supply` | giá theo lượng: `{"intercept", "slope"}` là P = intercept + slope·Q, hoặc `{"points": [[Q, P], [Q, P]]}` |
| `policy` | `{"kind": "tax" \| "subsidy" \| "ceiling" \| "floor", "amount"}` đang bật lúc mở trang |
| `policies` | chỉ hiện những nút này, ví dụ `["tax"]`; `[]`: không có nút |
| `shift` | `{"demand", "supply"}`: đường đã dịch sẵn, tính theo lượng |
| `unit`, `per`, `currency` | chữ ở trục ngang, trục đứng, ký hiệu tiền (mặc định `$`; `" EUR"` thì đứng sau số) |
| `surplus: false` | không tô vùng thặng dư |
| `max` | `[Q, P]` lớn nhất của hai trục; bỏ thì tự chọn |

- Thặng dư khi thiếu hàng tính theo giả định người trả giá cao nhất mua được trước; khi thừa hàng: người bán chi phí thấp nhất bán được trước.
- Cột Before là thị trường gốc, chưa dịch đường, chưa có chính sách.
