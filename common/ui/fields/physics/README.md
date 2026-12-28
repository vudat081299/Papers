# Physics

Component đặc thù cho trang dạy vật lý. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/physics/kit.css">
<script src="../common/ui/fields/physics/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "phys-forces", …}`.
- Đổi màu: [Recolouring figures](../../README.md#recolour).
- Mọi số trong hình được tính từ dữ liệu bằng `js/calc.js`. Sửa file ấy thì chạy `node common/ui/fields/physics/tools/check.cjs` (so với số tính tay).

## Sliders and symbols <!-- #sliders -->

Áp cho mọi component dưới đây.

```json
{ "mass": 4, "incline": { "value": 25, "min": 0, "max": 60, "step": 1, "label": "Slope" } }
```

| Syntax | Effect |
|---|---|
| `{"value", "min", "max"}` thay cho một số | số ấy có thanh trượt; `step`, `label`, `unit` tuỳ chọn |
| `{"value"}` không có `max` | số thường, không thanh trượt |
| `"T_1"` trong tên, ký hiệu | chữ T nghiêng, số 1 ở chân |

- Trục và tỉ lệ được chọn cho cả miền của thanh trượt, nên kéo thì hình đổi còn trục đứng yên. Đặt `min`, `max` vừa đủ để hình không bé.
- Góc tính bằng độ, ngược chiều kim đồng hồ từ trục x. `g` mặc định 9.8 m/s².

## Components <!-- #components -->

### Free-body diagram — `css/forces.css`, `js/forces.js` <!-- #forces -->

Demo: [kits/physics.html#forces](../../kits/physics.html#forces)

Dùng khi cần chỉ ra mọi lực lên một vật, thành phần theo hai trục và hợp lực; mặt phẳng ngang, mặt nghiêng, vật treo.

```html
<figure class="k-viz k-phys-forces">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Free-body diagram</span>Pulling a crate</h3></header>
  <script type="application/json">
  { "mass": 10, "forces": [
      { "kind": "weight" }, { "kind": "normal" },
      { "name": "Pull", "symbol": "F", "magnitude": { "value": 50, "min": 0, "max": 80 }, "angle": 37 },
      { "kind": "friction", "static": 0.4, "kinetic": 0.25 }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `mass`, `g` | kg, m/s² |
| `incline` | góc mặt nghiêng. Trục x song song mặt đỡ, chỉ lên dốc |
| `forces[]` | `{name, symbol, magnitude, angle}`: N, độ so với trục x của hình |
| `magnitude: "?"` | lực chưa biết, giải từ điều kiện cân bằng; tối đa hai lực. Có `normal` thì một lực, cân bằng dọc mặt đỡ. Không dùng cùng `friction` |
| `kind: "weight"` | trọng lực `mg`, luôn thẳng đứng xuống |
| `kind: "normal"` | phản lực vuông góc, vừa đủ để vật không xuyên mặt |
| `kind: "friction"` | `static`, `kinetic` (hoặc một `mu`): vật đang yên thì ma sát nghỉ cân bằng tới `static` × N, vượt quá thì trượt với `kinetic` × N. Thiếu một hệ số thì lấy hệ số kia |
| `moving` (của friction) | `1` hoặc `-1`: vật đang trượt theo +x hoặc −x, dùng ngay `kinetic` |
| `body` | `block`, `ball`, `point` |
| `surface` | `false`: không vẽ mặt đỡ |
| `select`, `components` | lực đang chọn lúc đầu (từ 0); `false`: tắt thành phần |

### Motion graphs — `css/motion.css`, `js/motion.js` <!-- #motion -->

Demo: [kits/physics.html#motion](../../kits/physics.html#motion)

Dùng cho chuyển động thẳng theo từng đoạn, rơi tự do, bài toán đuổi kịp.

```html
<figure class="k-viz k-phys-motion">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Motion graphs</span>A ball thrown upward</h3></header>
  <script type="application/json">
  { "v0": 14.7, "axis": "height (m)", "segments": [{ "a": -9.8, "duration": 3 }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `x0`, `v0` | vị trí, vận tốc lúc đầu |
| `segments[]` | `{a, duration}`: gia tốc không đổi. `{v, duration}`: đi đều với vận tốc ấy (đồ thị v–t có thể nhảy bậc) |
| `bodies[]` | hai vật, mỗi vật `{name, x0, v0, segments}`: hai màu, chỗ gặp nhau có vòng tròn |
| `unit`, `axis` | đơn vị dài (mặc định `m`); tên trục đường đi |
| `time` | thời điểm lúc mở |

- Đoạn đen trên x–t là tiếp tuyến (độ dốc = v). Vùng tô dưới v–t là độ dời từ lúc 0 (hai vật: của vật thứ nhất).
- Vật hết đoạn trước vật kia thì đi tiếp với vận tốc cuối.

### Projectile motion — `css/projectile.css`, `js/projectile.js` <!-- #projectile -->

Demo: [kits/physics.html#projectile](../../kits/physics.html#projectile)

Dùng cho ném xiên, ném ngang, so các góc ném. Không có lực cản.

```html
<figure class="k-viz k-phys-projectile">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Projectile motion</span>Off a cliff</h3></header>
  <script type="application/json">
  { "speed": { "value": 10, "min": 2, "max": 15 }, "angle": 0, "height": 20 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `speed`, `angle` | m/s, độ so với phương ngang |
| `height` | độ cao chỗ ném, m |
| `g` | đổi thiên thể, ví dụ `1.62` cho Mặt Trăng |
| `compare` | các góc vẽ mờ để so, tối đa 5 |
| `target` | `{x, y, name}`: đích; số dưới hình cho biết bay cao hay thấp hơn đích |

- Hai trục cùng tỉ lệ nên góc trên hình là góc thật. Các chấm cách đều nhau về thời gian.

### Energy bars — `css/energy.css`, `js/energy.js` <!-- #energy -->

Demo: [kits/physics.html#energy](../../kits/physics.html#energy)

Dùng cho bảo toàn cơ năng, ma sát sinh nhiệt, câu hỏi "có qua được đỉnh không".

```html
<figure class="k-viz k-phys-energy">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Energy bars</span>Ski run</h3></header>
  <script type="application/json">
  { "mass": 70, "track": [[0, 30], [40, 8], [60, 12], [90, 0]], "friction": { "value": 40, "min": 0, "max": 120 } }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `mass`, `v0`, `g` | kg, tốc độ lúc đầu m/s, m/s² |
| `track` | các điểm `[x, độ cao]` theo mét, x tăng dần; đường cong đi qua đúng các điểm và không vọt quá chúng. Độ cao không âm: lấy mốc 0 ở điểm thấp nhất |
| `friction` | lực ma sát trượt có độ lớn không đổi, N. Nhiệt = ma sát × quãng đường |
| `tmax` | dừng tính sau bấy nhiêu giây (mặc định 20) |

- Thế năng lấy mốc ở độ cao 0. Vật là chất điểm bám đường, không lăn.
- Vạch đứt trên đường trượt: độ cao tối đa còn lên được với cơ năng hiện có.

### Circuit diagram — `css/circuit.css`, `js/circuit.js` <!-- #circuit -->

Demo: [kits/physics.html#circuit](../../kits/physics.html#circuit)

Dùng cho mạch một chiều nối tiếp, song song. Ký hiệu theo IEC 60617.

```html
<figure class="k-viz k-phys-circuit">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Circuit diagram</span>Two lamps in parallel</h3></header>
  <script type="application/json">
  { "battery": { "emf": 6, "internal": 0.5 },
    "circuit": [{ "type": "ammeter" }, { "parallel": [
      { "type": "lamp", "R": 10 },
      [{ "type": "switch", "closed": true }, { "type": "lamp", "R": 10 }]] }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `battery` | `emf` (V); `internal`: điện trở trong (Ω), vẽ trong khung đứt cùng pin; ô số khi ấy là `External resistance`, không gồm nó |
| `circuit` | danh sách phần tử nối tiếp, từ cực + tới cực − |
| `{"parallel": […]}` | các nhánh; nhánh là một phần tử hoặc mảng phần tử nối tiếp. Lồng nhau được |
| `{"name": "R_1", "R": 4}` | điện trở (Ω) |
| `type` | `lamp` (cần `R`), `switch` (`closed`), `ammeter`, `voltmeter` |

- Bấm khoá để đóng, mở. Bấm phần tử để tô hàng của nó trong bảng.
- Mũi tên chỉ chiều dòng quy ước; `Play` cho chấm chạy, nhanh theo dòng. Quầng sáng của bóng tỉ lệ với công suất. `Potential` tô dây theo điện thế, lấy cực − làm 0 V.
- Ampe kế, dây nối: 0 Ω. Vôn kế: điện trở vô cùng lớn; đặt nó như một nhánh song song với phần tử cần đo. Bóng đèn có điện trở không đổi.
- Không vẽ được mạch cầu, mạch nhiều pin.

### Field lines — `css/field.css`, `js/field.js` <!-- #field -->

Demo: [kits/physics.html#field](../../kits/physics.html#field)

Dùng cho điện trường của một tới sáu điện tích điểm trong chân không.

```html
<figure class="k-viz k-phys-field">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Field lines</span>Three charges</h3></header>
  <script type="application/json">
  { "charges": [{ "q": 1, "x": -3, "y": -1 }, { "q": 1, "x": 3, "y": -1 }, { "q": -2, "x": 0, "y": 1.5 }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `charges[]` | `q` (nC), `x`, `y` (cm), gốc ở giữa hình; kéo được bằng chuột, ngón tay, phím mũi tên |
| `probe` | `{x, y}`: điểm đo lúc đầu |
| `width` | bề rộng vùng nhìn, cm (mặc định 12) |
| `lines` | số đường sức của điện tích nhỏ nhất (mặc định 12, màn hẹp 8); điện tích lớn gấp mấy thì nhiều đường gấp bấy nhiêu, cả đường ra lẫn đường vào; nhiều nhất 72 |
| `potential` | `false`: tắt đường đẳng thế lúc mở |

- Trường tính trong không gian ba chiều, vẽ mặt cắt chứa các điện tích. V = 0 ở vô cực. Hai đường đẳng thế liền nhau cách nhau cùng một hiệu điện thế, ghi ở chú giải: chỗ sát nhau là chỗ trường mạnh. Bước này tự chọn theo điện tích lớn nhất và bề rộng khung; sát điện tích thì không vẽ nữa. Đường đậm là V = 0.
- Độ dài mũi tên ở điểm đo nén theo thang log; độ lớn thật đọc ở số dưới hình.

### Ray diagram — `css/rays.css`, `js/rays.js` <!-- #rays -->

Demo: [kits/physics.html#rays](../../kits/physics.html#rays)

Dùng cho ảnh qua thấu kính mỏng, gương cầu.

```html
<figure class="k-viz k-phys-rays">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Ray diagram</span>Shaving mirror</h3></header>
  <script type="application/json">
  { "type": "concave-mirror", "focal": 30, "object": { "value": 18, "min": 10, "max": 90 }, "height": 8 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `type` | `converging-lens`, `diverging-lens`, `concave-mirror`, `convex-mirror` |
| `focal` | độ lớn tiêu cự, luôn dương; dấu do `type` quyết định. F ở −f, F′ ở +f: thấu kính phân kì có F′ cùng phía với vật |
| `object` | khoảng cách vật; viết dạng thanh trượt thì kéo được vật ngay trên hình |
| `height`, `unit` | chiều cao vật; đơn vị dài (mặc định `cm`) |

- Quy ước dấu: vật thật, ảnh thật dương; ảnh ảo âm; `1/f = 1/d + 1/dᵢ`, `m = −dᵢ/d`, m âm là ảnh ngược chiều.
- Trục dọc phóng to hơn trục ngang cho dễ thấy; tia vẫn thẳng, chỗ cắt vẫn đúng. Tia gãy ở mặt phẳng kính (đỉnh gương) theo phép gần trục.

### Wave — `css/wave.css`, `js/wave.js` <!-- #wave -->

Demo: [kits/physics.html#wave](../../kits/physics.html#wave)

Dùng cho bước sóng và chu kỳ, giao thoa, sóng dừng, phách.

```html
<figure class="k-viz k-phys-wave">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Wave</span>Out of step</h3></header>
  <script type="application/json">
  { "speed": 4, "waves": [
      { "amplitude": 2, "frequency": 1 },
      { "amplitude": 2, "frequency": 1, "phase": { "value": 90, "min": 0, "max": 360, "step": 5 } }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `waves[]` | một tới ba sóng: `amplitude`, `wavelength`, `frequency` (Hz), `phase` (độ), `direction` (`1` sang phải, `-1` sang trái), `name` |
| `speed` | tốc độ chung của môi trường; có nó thì mỗi sóng chỉ cần `frequency` hoặc `wavelength` |
| `length`, `duration` | bề dài trục x, trục t (mặc định 3 bước sóng, 4 chu kỳ) |
| `point`, `time` | điểm theo dõi, thời điểm lúc mở |
| `envelope` | `true`: hiện biên độ tổng hợp tại mỗi x và các nút (vòng tròn); chỉ có khi mọi sóng cùng tần số |
| `unit`, `yUnit` | mặc định `m`, `cm` |
