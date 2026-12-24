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
| `ipa` | `"/…/"`, hoặc `[["UK", "/…/", "en-GB"], …]`. Có dấu `ˈ` và dấu chấm giữa các âm tiết thì tự vẽ chấm trọng âm |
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
| `lines[]`, `\|` | dòng thơ; `\|` ngắt nhịp, ngắt chân thơ |
| `*`, `-` | thơ trọng âm: `*` trước âm tiết nhấn, `-` giữa hai âm tiết của một từ: `"Shall *I \| com-*pare"` |
| `rhyme` | chữ vần cuối dòng: `"ABAB"` |
| `form` | `"luc-bat"`: tự kiểm số tiếng, bằng trắc ở tiếng 2, 4, 6, 8, tự nối vần |
| `rhymes` | thể khác: `[[[1, 7], [2, 7]]]` = tiếng 7 dòng 1 vần với tiếng 7 dòng 2 |
| `mode` | `"tone"` hoặc `"stress"`; mặc định theo `lang` |

- Tên chân (iamb, trochee, spondee…), tên nhịp tính từ dấu `*`; chân khác chân nền được tô là chân thay thế.
- Kiểm lục bát không xét âm có thật sự vần hay không, chỉ nối đúng vị trí.
