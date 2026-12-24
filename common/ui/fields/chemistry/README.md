# Chemistry

Component đặc thù cho trang dạy hoá học. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/chemistry/kit.css">
<script src="../common/ui/fields/chemistry/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "chem-periodic", …}`.
- Đổi màu: [Recolouring figures](../../README.md#recolour).

## Writing formulas <!-- #formulas -->

Mọi trường nhận công thức đọc cùng một cách viết:

| Text | Shows |
|---|---|
| `H2SO4`, `Ca(OH)2` | chỉ số dưới tự thêm |
| `SO4^2-`, `Fe^3+`, `NH4^+` | điện tích sau dấu `^` |
| `CuSO4.5H2O` | nước kết tinh, dấu `.` thành `·` |
| `NaCl(aq)` | trạng thái: `s`, `l`, `g`, `aq` |
| `e^-` | electron |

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
| `groups`, `periods` | bản rút gọn: chỉ các nhóm, chu kì này; ô to hơn, có tên |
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
| `formula` | đổi cách viết công thức phân tử, ví dụ `NH3` thay cho `H3N` |

- Trong JSON, `\` của SMILES viết thành `\\`.
- Nguồn SMILES: PubChem, mục Isomeric SMILES. Chép nguyên vào là vẽ được.
- Vòng bắc cầu (camphor, norbornane): dùng `atoms` và `bonds`. Lewis chỉ vẽ khi phân tử có không quá 30 nguyên tử kể cả H.
