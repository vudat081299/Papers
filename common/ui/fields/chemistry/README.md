# Chemistry

Component đặc thù cho trang dạy hoá học. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/chemistry/kit.css">
<script src="../common/ui/fields/chemistry/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "chem-periodic", …}`.
- Đổi màu: [Recolouring figures](../../README.md#recolour).
- Sửa dữ liệu, phần tính hoặc ví dụ thì chạy `node common/ui/fields/chemistry/tools/check.cjs` ở gốc repo: không cần trình duyệt, thoát mã 1 khi sai.

## Writing formulas <!-- #formulas -->

Mọi trường nhận công thức đọc cùng một cách viết:

| Text | Shows |
|---|---|
| `H2SO4`, `Ca(OH)2` | chỉ số dưới tự thêm |
| `SO4^2-`, `Fe^3+`, `NH4^+` | điện tích sau dấu `^` |
| `CuSO4.5H2O` | nước kết tinh, dấu `.` thành `·` |
| `NaCl(aq)` | trạng thái: `s`, `l`, `g`, `aq` |
| `e^-` | electron |
| `CH2=CH2`, `C6H5-NO2` | liên kết viết rõ |
| `AgCl↓`, `CO2↑` | kết tủa, khí thoát ra |

## Components <!-- #components -->

### Periodic table — `css/periodic.css`, `js/periodic.js` <!-- #periodic -->

Demo: [kits/chemistry.html#periodic](../../../../kits/chemistry.html#periodic)

Dùng để tra một nguyên tố, chỉ ra một họ, hoặc cho thấy một tính chất biến đổi theo chu kì và nhóm.

```html
<figure class="k-viz k-chem-periodic">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Periodic table</span>Elements in this lesson</h3></header>
  <script type="application/json">
  { "groups": [1, 2, 13, 14, 15, 16, 17, 18], "periods": [1, 2, 3], "colorBy": "en",
    "highlight": ["C", "H", "O", "N"], "notes": { "O": "Độ âm điện 3.44, chỉ sau F." } }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `colorBy` | `family` (mặc định), `en` độ âm điện, `ie` năng lượng ion hoá thứ nhất, `radius` bán kính cộng hoá trị |
| `select` | nguyên tố chọn sẵn |
| `highlight` | chỉ các nguyên tố này rõ, phần còn lại mờ |
| `groups`, `periods` | bản rút gọn: chỉ các nhóm, chu kì này. Tới 9 nhóm thì ô to hơn, có tên |
| `notes` | ký hiệu → một câu, hiện dưới bảng khi chọn nguyên tố ấy |

- Mũi tên đi giữa các ô. Màn hẹp thì bảng cuộn ngang; bản rút gọn 8 nhóm vừa màn điện thoại.
- Số liệu và nguồn: đầu file `js/elements.js`. Từ Rf (104) trở đi chưa có số đo độ âm điện, năng lượng ion hoá, bán kính.

### Molecule — `css/molecule.css`, `js/molecule.js`, `js/smiles.js` <!-- #molecule -->

Demo: [kits/chemistry.html#molecule](../../../../kits/chemistry.html#molecule)

Dùng cho công thức cấu tạo: chỉ nhóm chức, đếm electron, so đồng phân, cấu hình R/S và cis/trans.

```html
<figure class="k-viz k-chem-molecule">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Molecule</span>Acetic acid</h3></header>
  <script type="application/json">
  { "name": "Acetic acid", "smiles": "CC(=O)O",
    "groups": [{ "atoms": [1, 2, 3], "label": "Carboxylic acid", "text": "Nhường H⁺ từ nhóm OH." }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `smiles` | phân tử, viết bằng SMILES. Vòng thơm, điện tích `[NH4+]`, nêm / gạch `@` `@@`, cis / trans `/` `\` |
| `atoms`, `bonds` | thay `smiles` khi cần tự đặt chỗ: `["C", x, y, điện tích?, số H?]`, `[i, j, bậc?, "wedge" hoặc "hash"?]` |
| `molecules` | nhiều phân tử trong một hình, mỗi mục có `name` và `smiles`, chọn bằng danh sách |
| `view` | `skeletal` (mặc định) hoặc `lewis`; phân tử không có liên kết C–C chỉ vẽ Lewis |
| `groups` | nhóm chức: `atoms`, `label`, `text`. Số nguyên tử đếm từ 0 theo thứ tự trong SMILES, không kể H |
| `numbers` | `true`: hiện số nguyên tử, dùng lúc soạn `groups` |
| `rotate`, `flip` | xoay (độ), soi gương hình vẽ; cấu hình lập thể giữ nguyên |
| `formula` | đổi cách viết công thức phân tử, ví dụ `CH3COOH` thay cho `C2H4O2` |

- Trong JSON, `\` của SMILES viết thành `\\`.
- Nguồn SMILES: PubChem, mục Isomeric SMILES. Chép nguyên vào là vẽ được.
- Hệ vòng không trải phẳng được (camphor, norbornane, porphyrin, trans trong vòng): hình báo lỗi, dùng `atoms` và `bonds`. Lewis chỉ vẽ khi phân tử có không quá 30 nguyên tử kể cả H.

### Reaction equation — `css/equation.css`, `js/equation.js` <!-- #equation -->

Demo: [kits/chemistry.html#equation](../../../../kits/chemistry.html#equation)

Dùng khi dạy cân bằng phương trình hoặc cần chỉ ra khối lượng, điện tích được bảo toàn.

```html
<figure class="k-viz k-chem-equation">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Reaction equation</span>Burning methane</h3></header>
  <script type="application/json">
  { "equation": "CH4(g) + O2(g) -> CO2(g) + H2O(l)" }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `equation` | hai vế nối bằng `->`, `=` hoặc `<=>`; giữa các chất là `+` có dấu cách hai bên. Cách viết chất: [Writing formulas](#formulas) |
| hệ số trong `equation` | `2 H2 + O2 -> 2 H2O`: hệ số lúc mở trang; không viết là 1 |
| `conditions` | chữ nhỏ trên mũi tên: xúc tác, nhiệt độ |
| `equations` | nhiều phương trình trong một hình, mỗi mục có `name`, chọn bằng danh sách |

- Hệ số đúng do kit tự giải (nút Balance), kể cả phương trình ion: có điện tích thì bảng thêm hàng Charge.
- Phương trình sai công thức, không cân bằng được: hình báo lỗi. Phương trình có nhiều lời giải (ví dụ H2O2 với KMnO4): viết sẵn hệ số đúng.

### Electron configuration — `css/electrons.css`, `js/electrons.js` <!-- #electrons -->

Demo: [kits/chemistry.html#electrons](../../../../kits/chemistry.html#electrons)

Dùng khi giảng thứ tự điền electron, electron độc thân, ngoại lệ, ion của kim loại chuyển tiếp.

```html
<figure class="k-viz k-chem-electrons">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Electron configuration</span>Copper</h3></header>
  <script type="application/json">
  { "element": "Cu", "range": [19, 36] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `element` | nguyên tố lúc mở; thanh trượt chạy qua `range` |
| `range` | `[Z đầu, Z cuối]`, mặc định `[1, 36]`. Có phân lớp f thì hình cuộn ngang trên điện thoại |
| `species` | thay thanh trượt bằng nút chọn: `["Cu", "Cu^+", "Cu^2+"]` |
| `notes` | nguyên tố hoặc ion → một câu, thay lời giải thích tự sinh |

- Cấu hình nguyên tử lấy theo NIST, không suy từ quy tắc; nguyên tố lệch quy tắc n + ℓ thì hình tự nói lệch ở đâu.
- Cấu hình ion do kit suy ra: ion dương mất electron ở n lớn nhất trước. Đúng với ion thường gặp ở phổ thông.
- Từ Z = 104 trở đi là cấu hình dự đoán.

### Energy profile — `css/energy.css`, `js/energy.js` <!-- #energy -->

Demo: [kits/chemistry.html#energy](../../../../kits/chemistry.html#energy)

Dùng cho Ea, ΔH, vai trò của xúc tác, bước quyết định tốc độ.

```html
<figure class="k-viz k-chem-energy">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Energy profile</span>An endothermic reaction</h3></header>
  <script type="application/json">
  { "paths": [{ "label": "Direct", "points": [{ "e": 0, "label": "A" }, 95, { "e": 40, "label": "B" }] }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `paths` | một tới ba đường, mỗi đường có `label`, `points` |
| `points` | xen kẽ đáy, đỉnh, đáy: chất đầu, trạng thái chuyển tiếp, (chất trung gian, trạng thái chuyển tiếp,) sản phẩm. Mỗi điểm là một số, hoặc `{ "e", "label", "text" }` |
| `unit` | mặc định `kJ/mol` |
| `temperature` | `[thấp, cao]` của thanh nhiệt độ, tính bằng K; chỉ có khi từ hai đường |

- Các đường phải chung mức đầu, mức cuối: xúc tác không đổi ΔH. Sai thì hình báo lỗi.
- Ea lấy theo bước khó nhất của chiều đang xem. Tỉ số tốc độ là exp(ΔEa / RT), coi hệ số A bằng nhau; có khi `unit` là `kJ/mol`, `J/mol`, `kcal/mol` hoặc `eV`.
- Số liệu H₂O₂ trong ví dụ: Ea 76 kJ/mol khi không xúc tác, 57 kJ/mol khi có I⁻ ([Univ. of Iowa, Chem 1120](https://pressbooks.uiowa.edu/chem1120/)); ΔH = −98 kJ/mol H₂O₂.

### Titration curve — `css/titration.css`, `js/titration.js` <!-- #titration -->

Demo: [kits/chemistry.html#titration](../../../../kits/chemistry.html#titration)

Dùng cho chuẩn độ axit – bazơ, vùng đệm, cách chọn chỉ thị.

```html
<figure class="k-viz k-chem-titration">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Titration curve</span>Strong acid, strong base</h3></header>
  <script type="application/json">
  { "analyte": { "name": "HCl", "c": 0.1, "v": 20 }, "titrant": { "name": "NaOH", "c": 0.1 } }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `analyte` | chất trong bình: `name`, `c` (mol/L), `v` (mL), `pKa` hoặc `pKb`. Nhiều nấc: danh sách. Bỏ cả hai: chất mạnh |
| `analyte.kind` | `acid` (mặc định) hoặc `base`; có `pKb` thì tự hiểu là bazơ |
| `titrant` | chất trên buret, luôn là chất mạnh: `name`, `c` |
| `indicators` | tên có sẵn, hoặc `{ "name", "range": [thấp, cao], "acid", "base" }` |
| `max` | thể tích cuối trục, mL |

- Có sẵn: thymol blue (1.2–2.8), methyl orange (3.1–4.4), bromocresol green (3.8–5.4), methyl red (4.4–6.2), litmus (5.0–8.0), bromothymol blue (6.0–7.6),
  phenol red (6.8–8.4), phenolphthalein (8.2–10.0), thymolphthalein (9.3–10.5). Các sổ tay lệch nhau khoảng 0.2; cần đúng theo sách của lớp thì tự ghi `range`.
- Màu chỉ thị: `red`, `orange`, `yellow`, `green`, `blue`, `violet`, `pink`, `colourless`. Đây là màu thật nên không đổi theo bảng màu.
- pH giải từ cân bằng điện tích ở 25 °C, Kw = 10⁻¹⁴, không tính hệ số hoạt độ.
- Chỉ thị "Suitable": khoảng đổi màu cách điểm tương đương không quá 0.5% và rộng không quá 4% thể tích tương đương.

### Hazard label — `css/hazard.css`, `js/hazard.js`, `js/ghs.js` <!-- #hazard -->

Demo: [kits/chemistry.html#hazard](../../../../kits/chemistry.html#hazard)

Dùng ở đầu bài thực hành, cạnh hoá chất học sinh sẽ cầm; hoặc làm bảng tra chín hình đồ.

```html
<figure class="k-viz k-chem-hazard">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Hazard label</span>Sodium hydroxide</h3></header>
  <script type="application/json">
  { "name": "Sodium hydroxide", "formula": "NaOH", "cas": "1310-73-2", "signal": "Danger", "hazards": ["H290", "H314"], "precautions": ["P280", "P305+P351+P338"] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `name`, `formula`, `cas` | dòng đầu của nhãn |
| `signal` | `Danger` hoặc `Warning`. Bỏ trống thì suy từ mã H; trái với mã H thì hình báo lỗi |
| `hazards`, `precautions` | mã H, EUH, P; chữ tự thêm, mã P gộp lạ thì ghép từ các mã lẻ. Câu khác chuẩn hoặc cần ghi rõ cơ quan, đường phơi nhiễm: `{ "code": "H370", "text": "…" }` |
| `pictograms` | bỏ trống thì suy từ mã H; `"all"`: bảng tra chín hình đồ |
| `substances` | nhiều nhãn trong một hình, mỗi mục là một nhãn; `short` là tên trên nút |

- Phân loại khác nhau theo nồng độ và nhà cung cấp: chép đúng mục 2 của SDS đi kèm chai, đừng chép ví dụ ở đây.
- Hình đồ theo thứ tự ưu tiên ở [điều 26 CLP](https://reachonline.eu/clp/en/title-iii-chapter-1-article-26.html): ví dụ có GHS06 thì không còn GHS07.
- Viền đỏ, ký hiệu đen, nền trắng là chuẩn, giữ nguyên ở theme tối.

### Phase diagram — `css/phase.css`, `js/phase.js` <!-- #phase -->

Demo: [kits/chemistry.html#phase](../../../../kits/chemistry.html#phase)

Dùng để giải thích điểm sôi đổi theo áp suất, sự thăng hoa, điểm ba, điểm tới hạn.

```html
<figure class="k-viz k-chem-phase">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Phase diagram</span>Water</h3></header>
  <script type="application/json">
  { "substance": "water", "at": [100, 50000], "points": [{ "label": "Room", "at": [25, 101325], "text": "Nước lỏng." }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `substance` | có sẵn `water`, `carbon dioxide` |
| `at` | điểm lúc mở: `[°C, Pa]`, mặc định 25 °C, 1 atm |
| `points` | nút nhảy tới một điều kiện: `label`, `at`, `text` |
| `triple`, `critical` | chất khác: `[K, Pa]` |
| `sublimation`, `melting`, `vapour` | chất khác: danh sách `[K, Pa]` tăng dần, không kể điểm ba và điểm tới hạn |
| `range` | chất khác: `{ "T": [°C, °C], "P": [Pa, Pa] }`; ghi đè được cho chất có sẵn |

- Nguồn: nước theo IAPWS-95 và [IAPWS R14-08(2011)](https://iapws.org/relguide/MeltSub.html); CO₂ theo Span & Wagner (1996).
- Nước vẽ tới 200 MPa: trên mức ấy băng đổi sang dạng khác băng Ih, hình không có.
