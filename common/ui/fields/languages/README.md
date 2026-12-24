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
