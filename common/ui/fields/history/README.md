# History

Component đặc thù cho trang dạy lịch sử. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/history/kit.css">
<script src="../common/ui/fields/history/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "hist-timeline", …}`.
- Đổi màu: [Recolouring figures](../../README.md#recolour).
- So ảnh xưa và nay: dùng component so sánh hai ảnh của bộ chung, không có bản riêng ở đây.

## Dates <!-- #dates -->

Mọi component viết ngày theo cùng một cách. Phép tính ở `js/years.js` (`Kit.histYears`), tự kiểm: `node common/ui/fields/history/years.test.cjs`.

| Value | Meaning |
|---|---|
| `1428`, `"1428-04-29"`, `"1428-04"` | năm; ngày; tháng |
| `-44`, `"44 BCE"`, `"-44-03-15"` | trước Công nguyên |
| `"c. 1450"`, `"~1450"` | ước tính: hiện `c. 1450`, nét đứt |

- Không có năm 0: sau 1 BCE là 1 CE. Viết `0` là báo lỗi. Khoảng cách, tuổi, thế kỷ qua mốc ấy đã tính đúng.
- Ngày giữ nguyên lịch người viết đưa vào. Kit không đổi Julius ↔ Gregorius; ghi rõ trong caption nếu bài dùng lịch cũ.
- Điều còn tranh cãi thì nói trong `text`: ai chép gì, vì sao khác nhau.

## Components <!-- #components -->

### Timeline — `css/timeline.css`, `js/timeline.js` <!-- #timeline -->

Demo: [kits/history.html#timeline](../../kits/history.html#timeline)

Dùng khi cần thấy việc nào trước, việc nào cùng lúc ở nơi khác.

```html
<figure class="k-viz k-hist-timeline">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Timeline</span>Title</h3></header>
  <script type="application/json">
  { "lanes": [
      { "name": "Rome", "items": [
        { "title": "Punic Wars", "from": -264, "to": -146, "kind": "War", "text": "Ba cuộc chiến với Carthage." },
        { "title": "Vesuvius", "date": 79, "text": "Pompeii bị vùi lấp." } ] } ] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `lanes[].name`, `lanes[].items` | mỗi làn một vùng hoặc một chủ đề; `color` tuỳ chọn |
| `items[].date` hoặc `from` + `to` | một thời điểm (chấm) hoặc một khoảng (thanh) |
| `items[].title`, `text` | nhãn trên hình (ngắn), lời ở vùng chữ bên dưới |
| `items[].kind` | loại; có từ hai loại thì hiện nút lọc |
| `range` | khung lớn nhất, ví dụ `[-600, 300]`; bỏ trống thì vừa khít dữ liệu |
| `canChi` | `true`: thêm tên năm can chi (mốc ở tháng 1, 2 thì không ghi vì có thể thuộc năm âm lịch trước) |
| `hint` | câu gợi ý khi chưa chọn mốc nào |

- Kéo ngang, hai ngón, `Ctrl` + lăn chuột, nút − / +; dải nhỏ bên dưới là toàn cảnh (phím ← → + −).
- Measure: bấm mốc thứ nhất rồi mốc thứ hai.

### Eras side by side — `css/eras.css`, `js/eras.js` <!-- #eras -->

Demo: [kits/history.html#eras](../../kits/history.html#eras)

Dùng khi cần so triều đại, thời kỳ của nhiều vùng, hoặc các thế lực chồng lấn trong một nước.

```html
<figure class="k-viz k-hist-eras">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Eras side by side</span>Title</h3></header>
  <script type="application/json">
  { "year": 1600,
    "tracks": [
      { "name": "China", "eras": [{ "name": "Ming", "from": 1368, "to": 1644 }, { "name": "Qing", "from": 1644, "to": 1912 }] },
      { "name": "Japan", "eras": [{ "name": "Edo", "from": 1603, "to": 1868, "text": "Mạc phủ Tokugawa." }] } ] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `tracks[].name`, `tracks[].eras` | mỗi vùng một dải; đời chồng lấn tự sang hàng dưới |
| `eras[].name`, `from`, `to`, `text` | tên, năm đầu, năm cuối, lời khi bấm |
| `eras[].short` | tên ngắn khi dải hẹp; vẫn không vừa thì chỉ hiện ở lát cắt bên dưới |
| `range` | khung năm; đời dài hơn khung thì bị cắt ở mép |
| `year` | năm mở đầu của vạch |
| `hint` | câu gợi ý khi chưa bấm đời nào |

- Năm giao thời thuộc cả hai đời: đời cũ ghi `ends`, đời mới ghi `begins`.

### Historical map — `css/map.css`, `js/map.js`, `js/land.js` <!-- #map -->

Demo: [kits/history.html#map](../../kits/history.html#map)

Dùng cho chiến dịch, tuyến thương mại, sự lan truyền theo thời gian. Mọi thứ vẽ từ kinh độ, vĩ độ của bạn.

```html
<figure class="k-viz k-hist-map">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Historical map</span>Title</h3></header>
  <script type="application/json">
  { "view": [-7, 33, 20, 47],
    "stops": [
      { "date": "-218-05", "title": "Leaving New Carthage", "place": "New Carthage", "text": "…" },
      { "date": "-216-08", "title": "Cannae", "place": "Cannae", "text": "…" } ],
    "places": [
      { "name": "New Carthage", "at": [-0.98, 37.6], "date": "-218-05" },
      { "name": "Cannae", "at": [16.13, 41.3], "date": "-216-08", "kind": "battle" } ],
    "routes": [{ "name": "Hannibal", "via": ["New Carthage", [4.8, 44], [6.9, 44.9], "Cannae"] }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `view` | khung nhìn `[kinh tây, vĩ nam, kinh đông, vĩ bắc]`, độ thập phân; tây và nam là số âm |
| `stops[]` | các mốc để bấm Back / Next: `date`, `title`, `text`, `place` (địa điểm đang nói tới) |
| `years`, `year` | thay cho `stops`: thanh trượt từng năm `[từ, đến]`, năm mở đầu |
| `places[]` | `name`, `at` `[kinh, vĩ]`, `date` (trước ngày này thì mờ), `kind`: `city` / `capital` / `battle`, `text` (bấm để đọc), `side`: hướng nhãn |
| `routes[]` | `name`, `color`, `via`: tên địa điểm, `[kinh, vĩ]`, hoặc `{ "at", "date" }`. Có ngày thì tuyến dài dần theo thời gian |
| `regions[]` | `name`, `color`, `area` (một đa giác) hoặc `areas`, `from`, `to`, `label`: chỗ đặt tên |

- Nền chỉ có đường bờ biển hiện nay, giản lược từ Natural Earth 1:50m: không biên giới, bỏ đảo và hồ nhỏ. Hình tự ghi điều này.
- Bài cần nói tới một đảo hay quần đảo bị bỏ (Hoàng Sa, Trường Sa, Côn Đảo…) thì thêm vào `places`; bài không cần thì chọn `view` không trùm vùng biển ấy.
- Mọi địa điểm phải nằm trong `view`; nằm ngoài thì hình báo lỗi.
- Vùng tự cắt theo bờ biển nên đa giác vẽ thô, lấn ra biển cũng được. Ghi trong caption phạm vi vùng là ước lượng.
- Bờ biển thời xưa có thể khác hiện nay; khác nhiều thì nói trong caption.
- Khung hẹp dưới khoảng 4 độ thì đường bờ bị thô.
- Qua kinh tuyến 180 (Thái Bình Dương): ghi kinh độ tây cộng 360, ví dụ `"view": [100, -20, 270, 50]`, Acapulco `[260.1, 16.86]`. Hai điểm liền nhau của tuyến hay vùng cách quá 180 độ thì hình báo lỗi.

### Primary source — `css/source.css`, `js/source.js` <!-- #source -->

Demo: [kits/history.html#source](../../kits/history.html#source)

Dùng khi học sinh phải đọc chính tư liệu: văn bản có bản dịch, hoặc ảnh hiện vật.

```html
<figure class="k-viz k-hist-source">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Primary source</span>Title</h3></header>
  <script type="application/json">
  { "facts": [["Author", "…"], ["Date", "1010"]],
    "context": "Lúc viết, chuyện gì đang diễn ra.",
    "text": [["Chữ thường, ", { "mark": "chỗ cần giải thích", "title": "Tên chú giải", "note": "Lời giải." }, " rồi chữ thường."]],
    "questions": [{ "type": "Origin", "q": "Ai viết, viết cho ai?", "hint": "Gợi ý." }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `text` | danh sách đoạn; mỗi đoạn là chuỗi hoặc danh sách chuỗi xen `{ "mark", "title", "note" }` |
| `translation`, `labels`, `open` | bản thứ hai, cùng số chỗ đánh dấu và cùng thứ tự (chỉ cần `mark`); tên hai bản; `"original"` để mở bản gốc trước |
| `lang`, `translationLang` | mã ngôn ngữ, ví dụ `zh-Hant`, `vi`, `la` |
| `image`, `alt`, `width`, `height` | thay cho `text`: ảnh tư liệu; `alt` bắt buộc; ghi cỡ ảnh để trang không nhảy |
| `marks[]` | vùng trên ảnh: `x`, `y`, `w`, `h` theo phần trăm, `title`, `note` |
| `facts[]` | lai lịch: `[nhãn, nội dung]` |
| `context` | một, hai câu bối cảnh |
| `questions[]` | `type` (nhãn nút), `q`, `hint`; gợi ý chỉ hiện khi bấm |

- Ghi rõ bản dịch của ai. Ảnh vẽ lại thì nói là vẽ lại.

### Sources compared — `css/versions.css`, `js/versions.js` <!-- #versions -->

Demo: [kits/history.html#versions](../../kits/history.html#versions)

Dùng khi hai, ba nguồn kể khác nhau về cùng một sự kiện.

```html
<figure class="k-viz k-hist-versions">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Sources compared</span>Title</h3></header>
  <script type="application/json">
  { "event": { "title": "Lexington", "date": "1775-04-19" },
    "sources": [{ "name": "John Parker", "who": "Chỉ huy dân quân", "type": "Sworn statement", "date": "1775-04-25" }, { "name": "John Barker", "type": "Diary", "date": "1775-04-19" }],
    "points": [{ "point": "Who fired first", "verdict": "differ", "says": ["Quân Anh.", "Dân quân."], "note": "Cách cân nhắc." }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `event` | `title`, `date`; ngày dùng để tính nguồn viết sau sự kiện bao lâu |
| `sources[]` | hai hoặc ba: `name`, `who`, `type`, `date`, `color` |
| `points[].says` | đúng một mục cho mỗi nguồn: chuỗi, `{ "quote", "lang", "text" }`, hoặc `null` khi nguồn không nói tới |
| `points[].verdict` | `agree`, `differ`, `silent` (có nguồn bỏ trống) |
| `points[].note` | cách cân nhắc chỗ ấy, hiện khi bấm dòng |

- Câu trong `quote` phải đúng nguyên văn; không chắc thì thuật lại bằng `text`.

### Cause and effect — `css/causes.css`, `js/causes.js` <!-- #causes -->

Demo: [kits/history.html#causes](../../kits/history.html#causes)

Dùng khi một sự kiện có nhiều nguyên nhân, xa và gần, rồi kéo theo hệ quả.

```html
<figure class="k-viz k-hist-causes">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Cause and effect</span>Title</h3></header>
  <script type="application/json">
  { "stages": [
      { "title": "Causes", "items": [{ "id": "debt", "title": "State debt", "when": "1780s", "text": "Một, hai câu." }] },
      { "title": "Event", "event": true, "items": [{ "id": "rev", "title": "Revolution", "when": "1789", "text": "…" }] }],
    "links": [["debt", "rev"]] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `stages[]` | các chặng theo thứ tự thời gian: `title`, `items` (một đến ba), `event: true` cho chặng sự kiện chính |
| `items[]` | `id` (riêng), `title` (ngắn), `when`, `text` (hiện khi bấm) |
| `links[]` | `[id nguyên nhân, id hệ quả]`; nguyên nhân phải đứng trước. Mũi tên không có chữ: lời giải thích ghi vào `text` của mục, thêm phần tử thứ ba thì hình báo lỗi |
| `open` | `id` sáng sẵn lúc mở |

- Hai mục trong một chặng nối nhau được, nếu nằm sát nhau.
- Sơ đồ là một cách giải thích: ghi ở `figcaption` khi giới sử học còn tranh luận.

### Family tree — `css/lineage.css`, `js/lineage.js` <!-- #lineage -->

Demo: [kits/history.html#lineage](../../kits/history.html#lineage)

Dùng khi cần cho thấy ngôi vị chuyển đi trong một dòng họ: cha truyền con nối, tranh chấp, đứt dòng.

```html
<figure class="k-viz k-hist-lineage">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Succession</span>Title</h3></header>
  <script type="application/json">
  { "title": "emperor",
    "people": [
      { "id": "a", "name": "Thái Tông", "reign": [1226, 1258], "text": "Một, hai câu." },
      { "id": "b", "name": "Thánh Tông", "parent": "a", "reign": [1258, 1278] }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `people[]` | cha mẹ đứng trước con; con cùng cha xếp từ trái sang theo thứ tự trong danh sách |
| `id`, `name`, `parent` | `parent`: `id` của cha hoặc mẹ thuộc dòng họ |
| `with` | tên người cha hoặc mẹ còn lại; hai con khác `with` được gọi là `half-brother` / `half-sister`; một trong hai thiếu `with` thì ghi `brother or half-brother` |
| `female` | `true` để gọi đúng quan hệ: `daughter`, `sister`, `niece`… |
| `reign` | `[từ, đến]`; có `reign` thì có số thứ tự và nền màu. Cùng năm thì ghi tới ngày |
| `when` | chữ thay cho năm trị vì |
| `disputed` | `true`: viền đứt, vẫn tính trong thứ tự |
| `title` | chữ trên nút `Next …`; mặc định `ruler` |
| `open` | `id` chọn sẵn lúc mở |

- Quan hệ với người trị vì trước được tính từ cây: `first cousin twice removed of Elizabeth I`.
- Người ngoài dòng họ lên ngôi thì kể trong `text` của người kế tiếp.

### Figure card — `css/person.css`, `js/person.js` <!-- #person -->

Demo: [kits/history.html#person](../../kits/history.html#person)

Dùng khi giới thiệu một nhân vật: là ai, sống lúc nào, bao nhiêu tuổi ở mỗi mốc lớn.

```html
<figure class="k-viz k-hist-person">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Figure card</span>Title</h3></header>
  <script type="application/json">
  { "name": "Nguyễn Trãi", "native": "阮廌", "born": 1380, "died": 1442,
    "summary": "Một câu.",
    "phases": [{ "name": "Lê court", "from": 1428, "to": 1442 }],
    "events": [{ "title": "Passes the state examination", "date": 1400, "text": "Một, hai câu." }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `name`, `native` | tên; tên chữ hoặc tên bằng chữ gốc |
| `image`, `alt` | chân dung (khung 104 × 128); thiếu ảnh thì hiện chữ viết tắt |
| `born`, `died` | người còn sống thì bỏ `died` |
| `summary`, `facts[]` | một câu; `[nhãn, nội dung]` |
| `phases[]` | giai đoạn dưới dải đời: `name` (ngắn), `from`, `to` |
| `events[]` | `title`, `date`, `text`; tự xếp theo ngày, tự tính tuổi |
| `open` | số thứ tự mốc mở sẵn |

- Chỉ biết năm sinh thì tuổi ghi khoảng `38–39`; mốc sau khi mất ghi `22 years after death`.
