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
| `"T_1"` trong tên, ký hiệu | chữ T nghiêng, số 1 ở chân |

- Trục và tỉ lệ được chọn cho cả miền của thanh trượt, nên kéo thì hình đổi còn trục đứng yên. Đặt `min`, `max` vừa đủ để hình không bé.
- Góc tính bằng độ, ngược chiều kim đồng hồ từ trục x. `g` mặc định 9.8 m/s².

## Components <!-- #components -->

### Free-body diagram — `css/forces.css`, `js/forces.js` <!-- #forces -->

Demo: [kits/physics.html#forces](../../../../kits/physics.html#forces)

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
| `magnitude: "?"` | lực chưa biết, giải từ điều kiện cân bằng; tối đa hai lực |
| `kind: "weight"` | trọng lực `mg`, luôn thẳng đứng xuống |
| `kind: "normal"` | phản lực vuông góc, vừa đủ để vật không xuyên mặt |
| `kind: "friction"` | `static`, `kinetic` (hoặc một `mu`): vật đang yên thì ma sát nghỉ cân bằng tới `static` × N, vượt quá thì trượt với `kinetic` × N |
| `moving` (của friction) | `1` hoặc `-1`: vật đang trượt theo +x hoặc −x, dùng ngay `kinetic` |
| `body` | `block`, `ball`, `point` |
| `surface` | `false`: không vẽ mặt đỡ |
| `select`, `components` | lực đang chọn lúc đầu (từ 0); `false`: tắt thành phần |
