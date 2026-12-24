# Biology

Component đặc thù cho trang dạy sinh học. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/biology/kit.css">
<script src="../common/ui/fields/biology/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "bio-punnett", …}`.
- Đổi màu: [Recolouring figures](../../README.md#recolour).

## Components <!-- #components -->

### Punnett square — `css/punnett.css`, `js/punnett.js` <!-- #punnett -->

Demo: [kits/biology.html#punnett](../../../../kits/biology.html#punnett)

Dùng cho phép lai một hoặc hai gene: chọn kiểu gene bố mẹ, ra bảng tổ hợp và hai tỉ lệ.

```html
<figure class="k-viz k-bio-punnett">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Punnett square</span>ABO blood group</h3></header>
  <script type="application/json">
  { "parents": ["I^A i", "I^B i"], "parentLabels": ["Mother", "Father"],
    "traits": [{ "name": "Blood group", "phenotypes": {
      "I^A I^A": "A", "I^A i": "A", "I^B I^B": "B", "I^B i": "B", "I^A I^B": "AB", "i i": "O" } }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `parents` | hai kiểu gene. Allele một chữ viết liền: `"AaBb"`; allele có chỉ số viết cách: `"I^A i"`, `"X^B Y"` |
| `traits[]` | mỗi gene một mục, đúng thứ tự gene. Trội hoàn toàn: `dominant`, `recessive`; trội không hoàn toàn: thêm `heterozygous` |
| `traits[].phenotypes` | kiểu gene → kiểu hình, khi có nhiều allele hoặc gene nằm trên X |
| `parentLabels` | tên hai bên |
| `colors` | kiểu hình → màu (token hoặc màu CSS) |

- Hai gene coi như phân li độc lập. Có allele `Y` thì bên ấy chỉ chọn được kiểu gene có `Y`.
