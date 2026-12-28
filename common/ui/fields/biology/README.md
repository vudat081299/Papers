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

### Cell diagram — `img/animal-cell.svg`, `img/plant-cell.svg` <!-- #cell -->

Demo: [kits/biology.html#cell](../../kits/biology.html#cell)

Hai hình tế bào vẽ sẵn, dùng với [Labelled diagram](../../README.md#labelled) của bộ chung. Màu theo token nên đúng ở cả hai theme.

```html
<figure class="k-viz k-labelled">
  <script type="application/json">
  { "src": "../common/ui/fields/biology/img/animal-cell.svg", "ratio": 1.4, "alt": "Animal cell cut open",
    "points": [{ "x": 44.5, "y": 44, "label": "Nucleus", "text": "Chứa DNA." }] }
  </script>
</figure>
```

- Toạ độ các bào quan: chép từ mẫu ở trang demo.

### Punnett square — `css/punnett.css`, `js/punnett.js` <!-- #punnett -->

Demo: [kits/biology.html#punnett](../../kits/biology.html#punnett)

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
| `colors` | kiểu hình → màu (token hoặc màu CSS). Kiểu hình là tên màu thì phải khai, để ô không trái với tên |

- Hai gene coi như phân li độc lập. Bên có `Y` của cặp XY (`"X^B Y"`) hay `W` của cặp ZW (`"Z^B W"`) chỉ chọn được kiểu gene có nó.

### Pedigree chart — `css/pedigree.css`, `js/pedigree.js` <!-- #pedigree -->

Demo: [kits/biology.html#pedigree](../../kits/biology.html#pedigree)

Phả hệ theo ký hiệu chuẩn: vuông nam, tròn nữ, tô kín mắc bệnh, chấm giữa mang gene, gạch chéo đã mất, vạch đôi hôn phối cận huyết, mũi tên người được khám đầu tiên.

```html
<figure class="k-viz k-bio-pedigree">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Pedigree chart</span>One family</h3></header>
  <script type="application/json">
  { "inheritance": "autosomal recessive",
    "generations": [["M", "F"], ["F", "M*>", { "sex": "F", "name": "Aunt" }]],
    "families": [{ "parents": ["I-1", "I-2"], "children": ["II-1", "II-2", "II-3"] }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `generations` | mỗi thế hệ một mảng, trái sang phải. Mã người đếm theo hàng: `II-3` |
| người, dạng chuỗi | `"M"`, `"F"`, `"U"`, thêm `*` mắc bệnh, `+` mang gene, `/` đã mất, `>` người được khám đầu tiên |
| người, dạng object | `sex`, `affected`, `carrier`, `dead`, `proband`, `name`, `text` |
| `families[]` | `parents` (hai mã), `children`, `related: true` cho vạch đôi |
| `inheritance` | `autosomal recessive`, `autosomal dominant`, `X-linked recessive`, `X-linked dominant`: có thì hiện nút `Genotypes`. Kiểu khác thì bỏ trường này |
| `allele` | chữ của allele trội, mặc định `A` |

- Kiểu gene suy từ chính phả hệ, coi như gene biểu hiện đủ và không có đột biến mới; chưa chắc thì ghi `?`. Phả hệ trái với `inheritance` thì hình báo lỗi.
- Đặt vợ chồng cạnh nhau trong hàng. Rộng hơn khung thì cuộn ngang.

### Sequence viewer — `css/sequence.css`, `js/sequence.js` <!-- #sequence -->

Demo: [kits/biology.html#sequence](../../kits/biology.html#sequence)

DNA, mRNA, amino acid thẳng hàng theo codon; so một đột biến với bản gốc.

```html
<figure class="k-viz k-bio-sequence">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Sequence viewer</span>One base changed</h3></header>
  <script type="application/json">
  { "variants": [{ "label": "Original", "dna": "ATGGAATAA" }, { "label": "Mutant", "dna": "ATGGTATAA" }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `dna` | một trình tự: mạch mã hoá, viết 5′ → 3′, `T` hay `U` đều nhận |
| `variants[]` | nhiều trình tự `{label, dna}`; mục đầu là bản gốc, chỗ khác nó được đánh dấu và gọi tên (silent, missense, nonsense, start-loss, stop-loss, lệch khung đọc). Mất hoặc thêm một đoạn liền nhau thì có vạch và chữ `−T`, `+T` ở đúng chỗ |
| `start` | base đầu tiên của khung đọc, mặc định 1 |
| `numbering` | số của codon đầu, mặc định 1; đặt 0 khi đếm theo protein đã cắt Met |

### Codon table — `css/codons.css`, `js/codons.js` <!-- #codons -->

Demo: [kits/biology.html#codons](../../kits/biology.html#codons)

Bảng mã di truyền chuẩn (NCBI table 1). Dữ liệu có thể là `{}`.

```html
<figure class="k-viz k-bio-codons">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Codon table</span>Standard code</h3></header>
  <script type="application/json">{ "select": "AUG" }</script>
</figure>
```

| Field | Effect |
|---|---|
| `select` | codon chọn sẵn |
| `dna` | `true`: viết T thay cho U |

### Phylogenetic tree — `css/phylo.css`, `js/phylo.js` <!-- #phylo -->

Demo: [kits/biology.html#phylo](../../kits/biology.html#phylo)

Cây từ chuỗi Newick; bấm hai loài thì sáng đường tới tổ tiên chung gần nhất.

```html
<figure class="k-viz k-bio-phylo">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Phylogenetic tree</span>Great apes</h3></header>
  <script type="application/json">
  { "newick": "(((Human,Chimpanzee),Gorilla),Orangutan);",
    "species": { "Human": { "latin": "Homo sapiens" } } }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `newick` | cây; dấu cách trong tên viết bằng `_`. Mọi nhánh có độ dài (`Human:3.5`) thì vẽ theo tỉ lệ: ngọn thẳng hàng thì có trục đếm ngược, ngọn lệch nhau (số thay thế) thì chỉ có thước |
| `species` | tên → `latin`, `text` |
| `traits[]` | `{on, label}`: đặc điểm xuất hiện trên nhánh dẫn tới nút hay loài `on`; hiện thành số trên nhánh |
| `scale` | tên trục hoặc thước, ví dụ `Million years ago`, `Substitutions per site` |

### Life cycle — `css/cycle.css`, `js/cycle.js` <!-- #cycle -->

Demo: [kits/biology.html#cycle](../../kits/biology.html#cycle)

```html
<figure class="k-viz k-bio-cycle">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Life cycle</span>A frog</h3></header>
  <script type="application/json">
  { "stages": [{ "name": "Egg", "text": "Đẻ dưới nước." }, { "name": "Tadpole", "next": "Metamorphosis" }, { "name": "Adult" }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `stages[]` | ba đến tám giai đoạn, theo chiều kim đồng hồ: `name`, `text` |
| `stages[].ploidy` | `2n` hoặc `n`: màu của cung |
| `stages[].next` | chuyện xảy ra trên đường tới giai đoạn sau |

### Food web — `css/foodweb.css`, `js/foodweb.js` <!-- #foodweb -->

Demo: [kits/biology.html#foodweb](../../kits/biology.html#foodweb)

```html
<figure class="k-viz k-bio-foodweb">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Food web</span>A meadow</h3></header>
  <script type="application/json">
  { "levels": [{ "name": "Producers", "species": ["Grass", "Clover"] }, { "name": "Herbivores", "species": ["Rabbit"] }, { "name": "Predators", "species": ["Fox"] }],
    "eats": { "Rabbit": ["Grass", "Clover"], "Fox": ["Rabbit"] } }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `levels[]` | các bậc, từ dưới lên: `name`, `species` (chuỗi, hoặc `{name, text}`) |
| `eats` | kẻ ăn → danh sách thức ăn. Mũi tên vẽ từ thức ăn tới kẻ ăn |

### Species card — `css/taxa.css`, `js/taxa.js` <!-- #taxa -->

Demo: [kits/biology.html#taxa](../../kits/biology.html#taxa)

Một loài: thẻ thông tin. Hai, ba loài: so bậc phân loại, bậc chung vắt qua các cột.

```html
<figure class="k-viz k-bio-taxa">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Species card</span>House cat</h3></header>
  <script type="application/json">
  { "species": [{ "name": "Cat", "latin": "Felis catus", "taxa": ["Animalia", "Chordata", "Mammalia", "Carnivora", "Felidae", "Felis", "F. catus"] }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `species[].taxa` | bảy bậc từ Kingdom tới Species, đủ số mục với `ranks` |
| `species[].status` | hạng IUCN: `LC`, `NT`, `VU`, `EN`, `CR`, `EW`, `EX`; ngoài thang: `DD`, `NE` |
| `species[].image`, `alt`, `facts` | ảnh; các dòng `[nhãn, chữ]` |
| `ranks` | đổi bộ bậc, ví dụ thêm `Domain` |
| `notes` | tên bậc → lời giải thích |

- Đặt loài gần nhau cạnh nhau: chỉ các cột liền nhau mới gộp ô.
