# Calculus

Component đặc thù cho trang dạy giải tích. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/calculus/kit.css">
<script src="../common/ui/fields/calculus/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "calc-limit", …}`.
- Đổi màu: [Recolouring figures](../../README.md#recolour).
- Hàm viết bằng chữ, như gõ trên máy tính bỏ túi. Người xem sửa được ngay trên hình; `"editable": false` thì ẩn ô nhập.
- Đạo hàm, giới hạn, cực trị được tính trên cây biểu thức nên ra dạng đúng (phân số, căn, π, e, ln). Không có dạng đúng thì ghi `≈`.
- Sửa `js/expr.js`, `js/analysis.js`, `js/steps.js` thì chạy `node common/ui/fields/calculus/tools/check.cjs` (so với sympy, scipy, mpmath). Sinh lại đáp án: `python3 common/ui/fields/calculus/tools/oracle.py`.

## Writing functions <!-- #expressions -->

Áp cho mọi trường nhận biểu thức.

| Syntax | Effect |
|---|---|
| `2x`, `x(x+1)`, `3sin(x)` | nhân không cần dấu. `1/2x` là ½·x; muốn x ở mẫu thì viết `1/(2x)` |
| `x^2`, `x²`, `e^(-x)`, `e^-x` | luỹ thừa. `-x^2` là −(x²), `x^2^3` là x^(2³). `^` chỉ lấy một số, một chữ hoặc một ngoặc: `e^2x` là e²·x; muốn cả 2x ở mũ thì viết `e^(2x)` |
| `1.5` hoặc `1,5` | số thập phân. Trong hàm hai tham số, ngăn bằng `;` |
| `sqrt(x)`, `√x`, `cbrt(x)`, `root(3; x)` | căn |
| `abs(x)`, `|x|` | trị tuyệt đối |
| `ln(x)`, `log(x)`, `log_2(x)` | cơ số e, 10, 2 |
| `sin 2x`, `sin x/2`, `sqrt 2x` | không có ngoặc: sin nhận cả tích liền sau, sin(2x), và dừng ở dấu /, (sin x)/2; căn chỉ nhận một số hoặc một chữ, (√2)·x |
| `sin x`, `sin^2(x)`, `tan`, `cot`, `arcsin`, `arccos`, `arctan`, `sinh`, `cosh`, `tanh` | lượng giác tính bằng radian |
| `pi`, `π`, `e` | hằng số |
| `x^2 if x < 1; 3 - x if x >= 1` | hàm cho bằng nhiều công thức; nhánh cuối viết được `otherwise` |

- Số ở trường cận, tâm, miền cũng là biểu thức: `"pi/2"`, `"sqrt(2)"`. Vô cực: `"inf"`, `"-inf"`.
- Gõ sai: hình giữ nguyên, dưới ô nhập ghi vị trí và ký tự sai.
- Đồ thị không nối nét qua điểm gián đoạn. Vòng rỗng là giới hạn không đạt, chấm đặc là giá trị của hàm.

## Components <!-- #components -->

### Limit — `css/limit.css`, `js/limit.js` <!-- #limit -->

Demo: [kits/calculus.html#limit](../../../../kits/calculus.html#limit)

Dùng cho giới hạn hai phía, tính liên tục, định nghĩa ε–δ, giới hạn vô cực và ở vô cực.

```html
<figure class="k-viz k-calc-limit">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Limit</span>sin x over x</h3></header>
  <script type="application/json">
  { "f": "sin(x)/x", "at": 0, "x": ["-2pi", "2pi"], "epsilon": 0.2 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `f` | hàm của x |
| `at` | điểm a, hoặc `"inf"`, `"-inf"`; mặc định 0 |
| `x`, `y` | khung nhìn `[từ, đến]`; bỏ trống thì hình tự chọn |
| `epsilon` | ε lúc đầu. Giới hạn vô cực thì là mức M |

- δ là khoảng lớn nhất trong khung mà mọi x khác a trong đó cho \|f(x) − L\| < ε. Hai phía khác nhau thì ε đo quanh giới hạn phải.
- Tại vô cực, δ đổi thành mốc N.

### Linked graphs — `css/graphs.css`, `js/graphs.js` <!-- #graphs -->

Demo: [kits/calculus.html#graphs](../../../../kits/calculus.html#graphs)

Dùng khi cần nối đồ thị của hàm với đạo hàm hoặc nguyên hàm; định nghĩa đạo hàm bằng cát tuyến; định lý cơ bản của giải tích.

```html
<figure class="k-viz k-calc-graphs">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Linked graphs</span>A cubic</h3></header>
  <script type="application/json">
  { "f": "x^3 - 3x", "rows": ["f", "f'", "f''"], "x": [-2.3, 2.3], "at": -1.5 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `rows` | 1–3 hàng, theo thứ tự `"F"`, `"f"`, `"f'"`, `"f''"`, `"f'''"`; mặc định f, f′, f″ |
| `x` | khoảng x chung; mặc định `[-3, 3]` |
| `at` | vị trí con trỏ lúc đầu |
| `from` | cận dưới của F(x) = ∫ f(t) dt |
| `h` | thêm cát tuyến qua x và x + h, cùng đồ thị của tỉ số ở hàng f′ |

### Variation table — `css/variation.css`, `js/variation.js` <!-- #variation -->

Demo: [kits/calculus.html#variation](../../../../kits/calculus.html#variation)

Dùng cho khảo sát hàm số, tìm giá trị lớn nhất và nhỏ nhất trên một khoảng.

```html
<figure class="k-viz k-calc-variation">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Variation table</span>A break and two asymptotes</h3></header>
  <script type="application/json">
  { "f": "(x^2 - 3x + 3)/(x - 1)", "concavity": true }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `domain` | `"[0, 3]"`, `"(0, +inf)"` hoặc `[0, 3]` (hai đầu đóng); bỏ trống là mọi x |
| `concavity` | `true`: thêm hàng f″ và điểm uốn |
| `hide` | `["signs", "arrows", "graph"]`: che dấu, mũi tên, đồ thị lúc đầu, cho bài tập. Che dấu hoặc mũi tên thì phần tóm tắt cực trị cũng che |
| `extrema` | `"any"`: tính cả cực trị ở chỗ hàm không liên tục; mặc định `"continuous"` |
| `notation` | `"y"`: ghi y, y′ thay cho f(x), f′(x) |
| `x`, `y` | khung nhìn của đồ thị |

- Hai vạch đứng: không xác định tại đó. Ô gạch chéo: ngoài miền xác định.
- Cực trị theo sách giáo khoa lớp 12: hàm liên tục trên một khoảng chứa điểm ấy và f tại đó lớn hơn (nhỏ hơn) mọi giá trị sát hai bên; không cần có đạo hàm. Đầu mút không tính là cực trị.
- `"extrema": "any"` bỏ điều kiện liên tục, như nhiều sách giải tích đại học.
- Hàm đổi chiều vô số lần (sin, cos) thì phải có `domain`.
- Điểm uốn chỉ tính ở chỗ đồ thị có tiếp tuyến; góc nhọn không phải điểm uốn.

### Riemann sums — `css/riemann.css`, `js/riemann.js` <!-- #riemann -->

Demo: [kits/calculus.html#riemann](../../../../kits/calculus.html#riemann)

Dùng cho định nghĩa tích phân và so sánh các cách tính gần đúng.

```html
<figure class="k-viz k-calc-riemann">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Riemann sums</span>Midpoint rule</h3></header>
  <script type="application/json">
  { "f": "x^2 - 1", "from": 0, "to": 2, "n": 8, "method": "mid", "errors": true }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `from`, `to` | hai cận hữu hạn |
| `n`, `max` | số khoảng lúc đầu và lớn nhất (mặc định 6, 60; tối đa 200) |
| `method` | `left`, `right`, `mid`, `trap`, `simpson`. Simpson cần n chẵn, n lẻ thì dùng n + 1 |
| `errors` | `true`: thêm đồ thị cỡ sai số theo n của cả năm cách |

- Tích phân phân kỳ hoặc f không xác định tại điểm lấy mẫu: hình nói rõ, không cho ra số.

### Taylor polynomial — `css/taylor.css`, `js/taylor.js` <!-- #taylor -->

Demo: [kits/calculus.html#taylor](../../../../kits/calculus.html#taylor)

Dùng cho đa thức Taylor, Maclaurin, sai số và bán kính hội tụ.

```html
<figure class="k-viz k-calc-taylor">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Taylor polynomial</span>ln x around 1</h3></header>
  <script type="application/json">
  { "f": "ln(x)", "center": 1, "degree": 6, "x": [0.02, 3], "at": 2.4 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `center` | tâm a; mặc định 0 |
| `degree`, `max` | bậc lúc đầu và lớn nhất (mặc định 3, 12; tối đa 20) |
| `at` | x đang xem sai số |

- Bán kính là khoảng cách từ a tới điểm kỳ dị gần nhất trên mặt phẳng phức. Không giải được điểm ấy thì hình ước lượng từ hệ số và ghi `≈`.

### Solid of revolution — `css/revolve.css`, `js/revolve.js` <!-- #revolve -->

Demo: [kits/calculus.html#revolve](../../../../kits/calculus.html#revolve)

Dùng cho thể tích khối tròn xoay bằng đĩa, vòng, vỏ trụ.

```html
<figure class="k-viz k-calc-revolve">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Solid of revolution</span>Around y = −1</h3></header>
  <script type="application/json">
  { "f": "x", "g": "x^2", "from": 0, "to": 1, "axis": "y = -1", "slices": 6 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `f`, `g` | hai đường biên của miền; `g` mặc định 0 |
| `axis` | `"x"`, `"y"`, `"y = -1"`, `"x = 5"`. Trục ngang cắt thành đĩa hoặc vòng, trục đứng cắt thành vỏ trụ |
| `slices`, `max` | số lát lúc đầu và lớn nhất (mặc định 8, 24) |
| `sweep` | góc đã quay, độ; mặc định 300 để thấy bên trong |

- Trục đứng không được cắt ngang miền. Khối quá dài so với bán kính thì được co theo chiều trục, số liệu không đổi.

### Slope field — `css/slope.css`, `js/slope.js` <!-- #slope -->

Demo: [kits/calculus.html#slope](../../../../kits/calculus.html#slope)

Dùng cho phương trình vi phân cấp một y′ = f(x, y) và các phương pháp số.

```html
<figure class="k-viz k-calc-slope">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Slope field</span>y′ = x − y</h3></header>
  <script type="application/json">
  { "f": "x - y", "start": [[-2, 1], [-2, -2.5]], "h": 0.5, "method": "euler" }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `f` | vế phải, theo `x` và `y` |
| `x`, `y` | khung nhìn; mặc định `[-3, 3]` |
| `start` | 1–4 điểm đầu, kéo được trên hình |
| `h`, `method` | bước và cách tính: `euler`, `rk4`, `none` |
| `solution` | nghiệm đúng qua điểm đầu thứ nhất, theo x. Hình tự kiểm; sai thì báo |

### Contour map — `css/contour.css`, `js/contour.js` <!-- #contour -->

Demo: [kits/calculus.html#contour](../../../../kits/calculus.html#contour)

Dùng cho hàm hai biến: đường mức, gradient, đạo hàm theo hướng, điểm tới hạn, cực trị có điều kiện.

```html
<figure class="k-viz k-calc-contour">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Contour map</span>Lagrange multipliers</h3></header>
  <script type="application/json">
  { "f": "x y", "constraint": "x^2 + y^2 = 4", "at": [-1, 0.5] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `x`, `y` | khung nhìn; mặc định `[-3, 3]` |
| `at` | điểm đang xem, kéo được |
| `direction` | hướng của vector đơn vị u, độ |
| `levels` | số đường mức gần đúng (3–24) |
| `constraint` | đường điều kiện, một đẳng thức. Ngôi sao: điểm Lagrange |
| `surface`, `critical` | `false`: bỏ mặt 3D, bỏ điểm tới hạn |

- Hai trục cùng đơn vị khi khung không quá dài, nên gradient vuông góc với đường mức ngay trên hình.
- Nhỏ nhất, lớn nhất trên đường điều kiện chỉ xét trong khung nhìn.

### Worked steps — `css/steps.css`, `js/steps.js` <!-- #steps -->

Demo: [kits/calculus.html#steps](../../../../kits/calculus.html#steps)

Dùng khi cần lời giải mở dần, mỗi dòng gọi tên quy tắc.

```html
<figure class="k-viz k-calc-steps">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Worked steps</span>Product and chain rules</h3></header>
  <script type="application/json">
  { "derivative": "x^2 sin(3x)" }
  </script>
</figure>
```

Lời giải tự viết, có tự kiểm đáp số:

```json
{ "lines": [
    { "tex": "\\int x e^{x}\\,dx" },
    { "tex": "=x e^{x}-\\int e^{x}\\,dx", "rule": "Integration by parts", "why": "Chọn u = x." },
    { "tex": "=(x-1)\\,e^{x}+C", "rule": "Known integral" }],
  "check": { "integrand": "x e^x", "answer": "(x - 1) e^x" } }
```

| Field | Effect |
|---|---|
| `derivative` | hàm cần đạo hàm; các bước tự lập. Chưa nhận hàm cho bằng nhiều công thức |
| `lines[]` | `{tex, rule, why}`: công thức TeX, tên quy tắc, một câu giải thích |
| `check` | `{integrand, answer}` hoặc `{f, derivative}`: hình đạo hàm lại rồi so ở nhiều điểm; không khớp thì báo |
| `open` | số bước hiện sẵn; mặc định 1 |

## Adding a component <!-- #adding -->

- `js/<tên>.js`, `css/<tên>.css`, tên trong danh sách của `kit.js`, một dòng `@import` ở `kit.css`.
- Hình thu nhỏ trong `js/thumbs.js`, một ô ở `kits/calculus.html`, một mục trong file này.
- Phần dùng chung (`Kit.calc`: ô nhập, trục, đường cong, khung 3D) ở `js/base.js`; phần tính ở `js/expr.js`, `js/analysis.js`.
