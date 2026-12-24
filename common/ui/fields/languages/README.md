# Languages

Component đặc thù cho trang dạy ngoại ngữ, ngữ văn, ngôn ngữ học. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/languages/kit.css">
<script src="../common/ui/fields/languages/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "lang-vocab", …}`.
- `lang` là mã ngôn ngữ thật của chữ (`en-GB`, `zh-CN`, `ar`): font, chiều chữ, giọng đọc đều theo nó.
- Nút loa dùng giọng có sẵn của trình duyệt. Máy không có giọng của tiếng ấy thì nút ẩn, chỗ vẫn giữ.
- Flashcard, ghép cặp, điền chỗ trống: [Exercises](../../README.md#exercise) của bộ chung.
- Cú pháp chữ, ghép gloss, dựng cây, luật thơ nằm ở `js/parse.js`. Sửa thì chạy `node common/ui/fields/languages/tools/check.cjs`.

## Components <!-- #components -->

### Vocabulary entry — `css/vocab.css`, `js/vocab.js` <!-- #vocab -->

Demo: [kits/languages.html#vocab](../../../../kits/languages.html#vocab)

Dùng cho một từ mới: phiên âm, trọng âm, các dạng, nghĩa, ví dụ, nút đọc.

```html
<figure class="k-viz k-lang-vocab">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Vocabulary entry</span>present</h3></header>
  <script type="application/json">
  { "lang": "en-GB", "word": "present", "entries": [
    { "pos": "noun", "ipa": [["UK", "/ˈprez.ənt/", "en-GB"]], "say": "a present", "forms": [["plural", "presents"]],
      "senses": [{ "mean": "món quà", "ex": "This **present** is for you.", "tr": "Món quà này dành cho bạn." }] }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `word` | từ; cách đọc phía trên chữ viết `{食\|た}べる` |
| `entries[]` | mỗi từ loại một mục; hai mục trở lên thì đứng cạnh nhau |
| `pos`, `forms` | từ loại; `[["tên dạng", "dạng"], …]` |
| `ipa` | `"/…/"`, hoặc `[["UK", "/…/", "en-GB"], …]`. Có dấu `ˈ` và dấu chấm giữa mọi âm tiết thì tự vẽ chấm trọng âm; thiếu dấu chấm thì không vẽ |
| `say` | chuỗi đưa cho giọng đọc khi đọc riêng từ ấy dễ sai: `"to record"` |
| `senses[]` | `mean` nghĩa, `ex` câu ví dụ (`**…**` in đậm), `tr` dịch câu |

### Parallel text and dialogue — `css/parallel.css`, `js/parallel.js` <!-- #parallel -->

Demo: [kits/languages.html#parallel](../../../../kits/languages.html#parallel)

Dùng cho đoạn song ngữ hoặc hội thoại: thẳng hàng từng câu, ẩn được bản dịch.

```html
<figure class="k-viz k-lang-parallel">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Parallel text</span>Asking the way</h3></header>
  <script type="application/json">
  { "lang": "zh-CN", "to": "vi", "rows": [
    { "who": "Traveller", "s": "[{火|huǒ}{车|chē}{站|zhàn}](1){远|yuǎn}{吗|ma}？", "t": "[Ga tàu](1) có xa không?" },
    { "who": "Passer-by", "s": "{不|bù}{远|yuǎn}。", "t": "Không xa." }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `rows[]` | `["câu gốc", "bản dịch"]`, hoặc `{ "who", "s", "t" }`: có `who` thì thành hội thoại |
| `[chữ](n)` | cụm số n ở câu gốc ứng với cụm số n ở bản dịch cùng hàng |
| `{chữ\|cách đọc}` | pinyin, furigana phía trên chữ; hình tự có nút Readings |
| `lang`, `to` | mã ngôn ngữ hai bên; tiếng viết từ phải sang trái tự đổi chiều |
| `labels` | tên hai cột (bản hai cột) |
| `voices` | `{ "tên người": "en-US" }`: giọng riêng từng vai |

### Annotated text — `css/annotated.css`, `js/annotated.js` <!-- #annotated -->

Demo: [kits/languages.html#annotated](../../../../kits/languages.html#annotated)

Dùng cho đoạn thơ, đoạn văn có chú giải: biện pháp tu từ, từ cổ, hình ảnh.

```html
<figure class="k-viz k-lang-annotated">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Annotated text</span>Spring</h3></header>
  <script type="application/json">
  { "lang": "vi", "start": 41, "lines": ["Cỏ non xanh tận chân trời,", "Cành lê [trắng điểm](1) một vài bông hoa."],
    "notes": [{ "kind": "Inversion", "text": "Trật tự thường: điểm trắng." }], "source": "Nguyễn Du, Truyện Kiều" }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `lines[]` | mỗi dòng thơ (hoặc đoạn văn) một chuỗi; `""` là khoảng cách giữa hai khổ |
| `[chữ](n)` | chỗ gắn với `notes[n − 1]`; một chú giải gắn được nhiều chỗ |
| `notes[]` | `kind` loại, `text` lời giải, `title` tên thay cho `kind`. Mỗi loại một màu, một kiểu gạch; từ hai loại trở lên thì có nút lọc |
| `start`, `every` | số của dòng đầu; cứ mấy dòng ghi số một lần, `0`: không ghi |
| `prose` | `true`: văn xuôi |
| `source` | tác giả, tác phẩm |

- Quá bốn loại thì màu lặp lại.
- Tư liệu lịch sử có lai lịch, câu hỏi đọc: dùng Primary source của bộ History.

### Verse scansion — `css/verse.css`, `js/verse.js` <!-- #verse -->

Demo: [kits/languages.html#verse](../../../../kits/languages.html#verse)

Dùng cho nhịp và luật thơ: trọng âm tiếng Anh, bằng trắc tiếng Việt.

```html
<figure class="k-viz k-lang-verse">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Verse scansion</span>Lục bát</h3></header>
  <script type="application/json">
  { "lang": "vi", "form": "luc-bat", "lines": ["Trăm năm | trong cõi | người ta,", "Chữ tài | chữ mệnh | khéo là | ghét nhau."] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `lines[]`, `\|` | dòng thơ; `\|` ngắt nhịp, ngắt chân thơ; `""` là khoảng cách giữa hai khổ |
| `start` | số của dòng đầu |
| `*`, `-` | thơ trọng âm: `*` trước âm tiết nhấn, `-` giữa hai âm tiết của một từ: `"Shall *I \| com-*pare"` |
| `rhyme` | chữ vần cuối dòng: `"ABAB"` |
| `form` | `"luc-bat"`: tự kiểm số tiếng, bằng trắc ở tiếng 2, 4, 6, 8, tự nối vần |
| `rhymes` | thể khác: `[[[1, 7], [2, 7]]]` = tiếng 7 dòng 1 vần với tiếng 7 dòng 2 |
| `mode` | `"tone"` (chỉ tiếng Việt) hoặc `"stress"`; mặc định theo `lang` |

- Tên chân (iamb, trochee, spondee…), tên nhịp tính từ dấu `*`; chân khác chân nền được tô là chân thay thế.
- Câu lục ngắt `3 | 3` (Mai cốt cách, | tuyết tinh thần) thì tiếng 2 được là thanh trắc.
- Kiểm lục bát không xét âm có thật sự vần hay không, chỉ nối đúng vị trí.

### Interlinear gloss — `css/gloss.css`, `js/gloss.js` <!-- #gloss -->

Demo: [kits/languages.html#gloss](../../../../kits/languages.html#gloss)

Dùng cho ví dụ ngôn ngữ học theo quy ước Leipzig.

```html
<figure class="k-viz k-lang-gloss">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Interlinear gloss</span>Turkish</h3></header>
  <script type="application/json">
  { "examples": [{ "lang": "tr", "text": "Evlerimizde kalıyorlar.", "morphemes": "ev-ler-imiz-de kal-ıyor-lar",
      "gloss": "house-PL-1PL.POSS-LOC stay-PROG-3PL", "free": "Họ đang ở trong những ngôi nhà của chúng tôi." }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `morphemes`, `gloss` | hai dòng khớp nhau từng từ, từng dấu: `-` phụ tố, `=` clitic, `~` láy. Lệch thì hình báo số thứ tự từ sai |
| `text`, `free`, `note` | câu gốc, bản dịch, ghi chú |
| `translit` | `true`: `morphemes` là phiên âm Latin |
| `abbr` | thêm ký hiệu riêng: `{ "HON": "kính ngữ" }` |

- Nghĩa của ký hiệu (NOM, ACC, 1PL…) có sẵn, bấm hình vị để xem.
- Bôi đen rồi chép thì ra đúng các dòng: câu gốc, hình vị, gloss, bản dịch.

### Syntax tree — `css/tree.css`, `js/tree.js` <!-- #tree -->

Demo: [kits/languages.html#tree](../../../../kits/languages.html#tree)

Dùng để vẽ cấu trúc câu từ ngoặc vuông.

```html
<figure class="k-viz k-lang-tree">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Syntax tree</span>Mary sings</h3></header>
  <script type="application/json">
  { "lang": "en", "tree": "[S [NP Mary] [VP [V sings] [NP a song]]]" }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `tree` | `[Nhãn con con]`; chữ không ngoặc là từ |
| `NP_1` | chỉ số dưới; lá `t_1` là dấu vết, tự có mũi tên tới nút mang chỉ số 1 ở bên trái |
| `[NP^ …]` | mái tam giác. Cụm có nhãn kết thúc bằng P chứa nhiều từ thì tự có mái; từ ghép `[N học sinh]` thì không |
| `trees[]` | nhiều cây: `{ "label", "tree", "text" }`, có nút chuyển |
| `align` | `true`: mọi từ nằm một hàng |
| `names` | tên đầy đủ của nhãn riêng: `{ "FP": "Focus phrase" }` |

### Paradigm table — `css/paradigm.css`, `js/paradigm.js` <!-- #paradigm -->

Demo: [kits/languages.html#paradigm](../../../../kits/languages.html#paradigm)

Dùng cho bảng chia động từ, biến cách.

```html
<figure class="k-viz k-lang-paradigm">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Paradigm table</span>Spanish present</h3></header>
  <script type="application/json">
  { "lang": "es", "tables": [{ "label": "Present", "cols": ["hablar", "dormir"],
      "rows": [["yo", "habl|o", "d*ue*rm|o"], ["nosotros", "habl|amos", "dorm|imos"]] }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `tables[]` | mỗi thì, mỗi loại một bảng: `label`, `cols`, `rows` (ô đầu là tên hàng), `corner`, `note` |
| `\|` | đứng trước đuôi: đuôi được tô |
| `*…*` | chỗ bất quy tắc |
| `""` | ô không có dạng |
| `headLang` | ngôn ngữ của tên hàng, tên cột; mặc định như `lang` |

- Các ô trùng dạng tự tìm khi bấm. Chữ trong bảng bôi đen, chép được.

### Tone contours — `css/tones.css`, `js/tones.js` <!-- #tones -->

Demo: [kits/languages.html#tones](../../../../kits/languages.html#tones)

Dùng cho thanh điệu: đường cao độ trên thang Chao năm bậc.

```html
<figure class="k-viz k-lang-tones">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Tone contours</span>Two tones</h3></header>
  <script type="application/json">
  { "lang": "zh-CN", "tones": [
    { "name": "Tone 1", "syllable": "mā", "word": "妈", "gloss": "mẹ", "contour": "55" },
    { "name": "Tone 3", "syllable": "mǎ", "word": "马", "gloss": "ngựa", "contour": "214" }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `contour` | chữ số 1–5, 5 cao nhất. `ˀ` giữa hai số: thanh hầu tắc; `ʔ` ở cuối: âm bị ngắt. Danh sách `["35", "214"]`: nhiều âm tiết |
| `syllable`, `word`, `gloss`, `text` | chữ dưới ô, chữ viết gốc, nghĩa, mô tả |
| `say` | chuỗi đưa cho giọng đọc, mặc định là `word` |
| `compare` | tên thanh chọn sẵn |
