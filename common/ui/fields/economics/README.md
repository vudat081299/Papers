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
- Số từ một triệu trong hình và bảng số viết gọn bốn chữ số: 12.5M, 4.2B, 1.3T; Financial statement thì luôn ghi đủ. Tiền đồng: `"currency": " ₫"` (có dấu cách ở đầu).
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
| `demand`, `supply` | giá theo lượng: `{"intercept", "slope"}` là P = intercept + slope·Q, hoặc `{"points": [[Q, P], [Q, P]]}`. Co giãn 0: hai điểm cùng Q, ví dụ `[[30, 0], [30, 100]]`. Co giãn vô hạn: `slope` bằng 0, khi ấy không có thanh dịch đường đó |
| `policy` | `{"kind": "tax" \| "subsidy" \| "ceiling" \| "floor", "amount"}` đang bật lúc mở trang |
| `policies` | chỉ hiện những nút này, ví dụ `["tax"]`; `[]`: không có nút |
| `shift` | `{"demand", "supply"}`: đường đã dịch sẵn, tính theo lượng |
| `unit`, `per`, `currency` | chữ ở trục ngang, trục đứng, ký hiệu tiền (mặc định `$`; `" EUR"` thì đứng sau số) |
| `surplus: false` | không tô vùng thặng dư |
| `max` | `[Q, P]` lớn nhất của hai trục; bỏ thì tự chọn |

- Thặng dư khi thiếu hàng tính theo giả định người trả giá cao nhất mua được trước; khi thừa hàng: người bán chi phí thấp nhất bán được trước.
- Cột Before là thị trường gốc, chưa dịch đường, chưa có chính sách.
- Không còn ai mua bán (thuế quá cao) thì giá ghi —. Cầu thẳng đứng thì thặng dư tiêu dùng là ∞.

### Production possibilities — `css/ppf.css`, `js/ppf.js` <!-- #ppf -->

Demo: [kits/economics.html#ppf](../../../../kits/economics.html#ppf)

Dùng cho chi phí cơ hội, nguồn lực để không, tăng trưởng, lợi thế so sánh. Chấm kéo được: trên đường, bên trong, hoặc ngoài tầm.

```html
<figure class="k-viz k-econ-ppf">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Production possibilities</span>Fish and coconuts</h3></header>
  <script type="application/json">
  { "goods": ["Fish", "Coconuts"], "economies": [{ "max": [40, 60], "bow": 2 }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `goods` | hai mặt hàng; mục đầu ở trục ngang |
| `units` | đơn vị ghi trong ngoặc ở hai trục |
| `economies[]` | một hoặc hai nền kinh tế. `max`: `[X, Y]` khi dồn hết cho một thứ; `bow`: 1 là đường thẳng, lớn hơn thì cong ra ngoài |
| `economies[].points` | thay cho `max`: bảng `[[x, y], …]`, nối bằng đoạn thẳng; bắt đầu ở x = 0, x tăng thì y giảm |
| `economies[].name` | tên, cần khi có hai |
| `at` | vị trí lúc mở trang, mỗi nền kinh tế một mục: `x` (nằm trên đường) hoặc `[x, y]` |
| `growth` | hai thanh trượt năng lực sản xuất; mặc định có khi chỉ một nền kinh tế |

- Hai đường thẳng thì có nút Specialise: giữ nguyên tổng mặt hàng đầu, giao nó cho nơi có chi phí cơ hội thấp hơn trước.
- Ở chỗ gãy khúc của `points`, chi phí của hai chiều khác nhau: mỗi chiều tính theo đoạn sắp đi qua.

### Cost curves — `css/costs.css`, `js/costs.js` <!-- #costs -->

Demo: [kits/economics.html#costs](../../../../kits/economics.html#costs)

Dùng cho quyết định sản lượng của một hãng: MR = MC, lãi, lỗ, đóng cửa; hãng nhận giá hoặc độc quyền.

```html
<figure class="k-viz k-econ-costs">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Cost curves</span>A small bakery</h3></header>
  <script type="application/json">
  { "cost": { "fixed": 120, "linear": 12, "quadratic": -0.9, "cubic": 0.04 }, "price": 24, "unit": "cakes per day" }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `cost` | TC = fixed + linear·Q + quadratic·Q² + cubic·Q³. MC phải tăng khi Q lớn và không âm: `quadratic`² ≤ 3 · `cubic` · `linear` |
| `price` | giá thị trường; hãng nhận giá, MR = P |
| `demand` | thay cho `price`: `{"intercept", "slope"}`, hãng độc quyền; thêm MR và tổn thất vô ích |
| `output` | sản lượng lúc mở trang; bỏ thì là sản lượng tốt nhất |
| `unit`, `currency`, `max` | như Supply and demand |

- Đáy AVC ở Q = −quadratic / (2·cubic). Muốn đường AVC chữ U thì `quadratic` âm, `cubic` dương.

### Payoff matrix — `css/payoff.css`, `js/payoff.js` <!-- #payoff -->

Demo: [kits/economics.html#payoff](../../../../kits/economics.html#payoff)

Dùng cho lý thuyết trò chơi hai người: phản ứng tốt nhất, chiến lược trội, cân bằng Nash thuần và hỗn hợp.

```html
<figure class="k-viz k-econ-payoff">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Payoff matrix</span>Two airlines</h3></header>
  <script type="application/json">
  { "players": ["Airline A", "Airline B"],
    "strategies": [["High fare", "Low fare"], ["High fare", "Low fare"]],
    "payoffs": [[[50, 50], [10, 70]], [[70, 10], [20, 20]]] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `players` | người chọn hàng, người chọn cột |
| `strategies` | hai danh sách, mỗi danh sách 2 tới 4 chiến lược: của hàng, của cột |
| `payoffs[hàng][cột]` | `[của người chọn hàng, của người chọn cột]`. Số lớn là tốt: năm tù, chi phí thì ghi số âm |
| `show` | lúc mở trang tô phản ứng tốt nhất của ai: `"none"`, `"row"`, `"col"`, `"both"` (mặc định) |

- Cân bằng, chiến lược trội do trang tự tìm từ `payoffs`; đừng ghi đáp án vào dữ liệu.
- Chiến lược trội yếu (không bao giờ kém, có lúc hơn) ghi thêm `(weakly)`.
- Cân bằng hỗn hợp chỉ tính cho bảng 2 × 2.

### Lorenz curve — `css/lorenz.css`, `js/lorenz.js` <!-- #lorenz -->

Demo: [kits/economics.html#lorenz](../../../../kits/economics.html#lorenz)

Dùng cho bất bình đẳng: phần thu nhập của nhóm nghèo nhất, hệ số Gini, thuế chia lại.

```html
<figure class="k-viz k-econ-lorenz">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Lorenz curve</span>Household income</h3></header>
  <script type="application/json">
  { "series": [{ "name": "2022", "shares": [3.0, 8.2, 14.0, 22.5, 52.1] }], "of": "income", "people": "households" }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `series[]` | một tới ba phân phối, mỗi cái có `name` |
| `series[].shares` | phần của từng nhóm bằng nhau (ngũ phân vị, thập phân vị) |
| `series[].values` | thay cho `shares`: số của từng người, từng hộ; không cần xếp sẵn. Số âm thì báo lỗi: Gini khi ấy không còn nghĩa |
| `of`, `people` | chữ ở hai trục; mặc định `income`, `households` |
| `at` | vị trí thanh kéo lúc mở trang, 0 tới 1 |
| `tax: false` | bỏ thanh trượt thuế |

- Gini tính từ nhóm luôn nhỏ hơn Gini công bố, vì chênh lệch bên trong nhóm bị bỏ qua. Ghi điều này ở `figcaption`.
- Thuế: thu cùng tỉ lệ t của mọi người rồi chia đều; Gini mới = (1 − t) × Gini cũ.

### Financial statement — `css/statement.css`, `js/statement.js` <!-- #statement -->

Demo: [kits/economics.html#statement](../../../../kits/economics.html#statement)

Dùng cho báo cáo kết quả kinh doanh, lưu chuyển tiền, bảng cân đối kế toán. Tổng tự cộng, bấm một tổng thì sáng các dòng tạo ra nó.

```html
<figure class="k-viz k-econ-statement">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Income statement</span>A bookshop</h3></header>
  <script type="application/json">
  { "periods": ["2025", "2024"], "unit": "$ thousand",
    "lines": [
      { "label": "Revenue", "values": [420, 380] },
      { "label": "Cost of goods sold", "values": [-248, -230] },
      { "total": "Gross profit" },
      { "label": "Expenses", "items": [{ "label": "Wages", "values": [-84, -78] }, { "label": "Rent", "values": [-36, -36] }] },
      { "total": "Net income" }
    ] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `periods` | tên các kỳ, kỳ mới nhất đứng đầu; nên dùng một tới ba |
| `lines[]` | báo cáo cộng dồn. Dòng thường: `label`, `values` (mỗi kỳ một số, chi phí ghi âm). Nhóm: `label`, `items`. Tổng: `{"total": "Gross profit"}`, cộng mọi dòng cùng cấp phía trên |
| `sides` | thay cho `lines`: hai nhóm của bảng cân đối; trang đối chiếu hai vế và báo khi lệch |
| `unit`, `currency`, `digits` | đơn vị ở đầu bảng, ký hiệu tiền, số chữ số lẻ (bỏ thì theo dữ liệu, tối đa 2) |
| `base` | tên dòng làm 100% khi xem theo tỉ lệ; mặc định là dòng đầu |

- Cột Change so độ lớn của kỳ đầu với kỳ thứ hai: chi phí tăng thì ghi dấu cộng; đổi dấu, hoặc tổng kỳ trước đang âm (lỗ), thì ghi `n/m`.
- Số quá dài thì bỏ thanh ở giữa và bảng cuộn ngang; nên đổi đơn vị sang nghìn, triệu, tỉ.
- Bảng dài hơn khoảng 12 dòng: đặt `style="--k-reserve: …"` trên `figure`, xem [Figures from data](../../README.md#data-figure).
- Thanh ở giữa (chỉ trên máy tính) vẽ kỳ đầu. Số bôi đen, chép được.

### Cash-flow timeline — `css/cashflow.css`, `js/cashflow.js` <!-- #cashflow -->

Demo: [kits/economics.html#cashflow](../../../../kits/economics.html#cashflow)

Dùng cho giá trị tiền theo thời gian: giá trị hiện tại, giá trị tương lai, lãi kép, NPV, IRR.

```html
<figure class="k-viz k-econ-cashflow">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Cash-flow timeline</span>Solar panels</h3></header>
  <script type="application/json">
  { "flows": [-10000, 2400, 2400, 2400, 2400, 2400, 2400], "rate": 0.08 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `flows` | tiền của kỳ 0, 1, 2…; tiền ra ghi âm; 2 tới 13 kỳ, kỳ trống ghi 0 |
| `rate` | lãi suất mỗi kỳ, dạng 0.08 |
| `at` | mốc lúc mở trang: `"start"` (hôm nay, mặc định) hoặc `"end"` |
| `compounding` | số lần nhập lãi trong một kỳ, ví dụ 12; thêm số đọc lãi suất thực |
| `period`, `currency`, `maxRate` | tên kỳ, ký hiệu tiền, mức cao nhất của thanh trượt |

- IRR chỉ hiện khi dòng tiền có đổi dấu; đổi dấu nhiều hơn một lần thì liệt kê mọi IRR tìm được, hoặc nói không có.

### Circular flow — `css/circular.css`, `js/circular.js` <!-- #circular -->

Demo: [kits/economics.html#circular](../../../../kits/economics.html#circular)

Dùng cho vòng chu chuyển kinh tế: hai khu vực tới năm khu vực, dòng tiền, dòng hàng, tiền vào so với tiền ra.

```html
<figure class="k-viz k-econ-circular">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Circular flow</span>Two sectors</h3></header>
  <script type="application/json">
  { "sectors": ["Households", "Firms"],
    "flows": [
      { "from": "Households", "to": "Firms", "label": "Spending", "value": 800 },
      { "from": "Firms", "to": "Households", "label": "Income", "value": 800 },
      { "from": "Households", "to": "Firms", "label": "Labour", "kind": "real" }
    ] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `sectors` | 2 tới 5 khu vực: tên, hoặc `{"name", "at"}` với `at` là `left`, `right`, `top`, `bottom`, `center` |
| `flows[]` | `from`, `to`, `label`; `value` nếu có số tiền |
| `flows[].kind` | `"money"` (mặc định, nét liền) hoặc `"real"`: hàng hoá, lao động (nét đứt) |
| `currency`, `unit` | ký hiệu tiền; đơn vị ghi ở đầu danh sách |

- Có cả hai loại dòng thì hiện nút chọn. Dòng không có `value` được đánh số, tên nằm ở danh sách bên cạnh.
