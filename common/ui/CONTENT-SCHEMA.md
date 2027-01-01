# Định dạng nội dung (`kit-content/1`)

Chữ của một trang nằm ở file JSON; trang HTML chỉ là khung. Module `js/components/content.js` tải file, dựng markup của kit,
rồi kit mới chạy các component khác (glossary, KaTeX, mục lục, bảng, stepper, quiz, viz) và hàng đợi `KIT_READY`.

- Mẫu chạy: [`kit.html#content`](kit.html#content), file `demo/content-demo.json`. Khuôn cả một trang: `templates/chapter.json`.
- API của từng component: [`README.md`](README.md). Cả hai file đọc được thành trang ở [`kit-reference.html`](kit-reference.html).

## Setup <!-- #setup -->

```html
<article class="k-article" data-k-content="../data/06-transformer.json">
  <nav class="k-pager" data-k-pager></nav>   <!-- con có sẵn trong khung đứng SAU nội dung dựng ra -->
</article>
```

- Đường dẫn tính từ trang (như `fetch`). Khối dựng ra được chèn vào đầu phần tử mang `data-k-content`.
- Cần HTTP: `python3 -m http.server` ở gốc repo, hoặc GitHub Pages. Mở bằng `file://` thì trang hiện hướng dẫn, không có nội dung.
- Dữ liệu có cấu trúc riêng (danh sách bài, mỗi lúc hiện một bài): `data-k-content-shape="tên"` và `window.KIT_SHAPES = {tên: data => […khối]}`.
  Đổi bài: `Kit.content.blocks(khối)`, `Kit.mount(root)`, `Kit.toc.rebuild()`. JS dựng thêm phần ở đầu bài thì gắn `.k-wait` cho mount tới khi xong.
- Tải lỗi (thiếu file, JSON hỏng): trang hiện khung đỏ "Content not loaded", console có lỗi.
- Xong phát `k:content-ready {mount, data}`. Mở bằng `#neo`: kit canh lại đích sau khi dựng.
- `<title>`, `<meta name="description">` vẫn ở `<head>` của HTML (cần có trước khi JS chạy).

Trang nhiều ngôn ngữ: `data-k-content="data/x-{lang}.json"`, mỗi ngôn ngữ một file, cùng thứ tự khối, cùng `id` (README, mục Language switch).

## File format <!-- #file -->

```json
{ "format": "kit-content/1", "blocks": [ …khối… ] }
```

Một khối là **chuỗi** (= một đoạn `<p>`) hoặc **object có `type`**. Mọi khối nhận thêm `id`, `class` (thêm class), `attrs`
(thuộc tính trong danh sách trắng, xem khối `el`). "Thân" (`blocks`, `explain`, `caption`, `alt`, `body`) là mảng khối; viết một
chuỗi thì là một đoạn.

`values`, cạnh `blocks`: `{ "poll": "20 giây" }`. Viết `{{poll}}` ở bất kỳ chữ nào trong file, kể cả trong `data` của hình. Con số dùng ở nhiều chỗ thì để ở đây, đổi một lần là đủ.

## Inline syntax <!-- #inline -->

Mọi trường chữ (trừ `tex`, `code`, `raw`) đọc theo cú pháp dưới. Không có HTML: `<`, `&` là chữ thường.

| Markup | Output | Notes |
|---|---|---|
| `**đậm**` | `<b>` | |
| `*nghiêng*` | `<em>` | |
| `` `code` `` | `<code>` | bên trong không đọc cú pháp |
| `[[Embedding]]` | `<span class="term" data-term="embedding">Embedding</span>` | khoá = `Kit.slug(chữ)` |
| `[[learning-rate\|tốc độ học]]` | `data-term="learning-rate"`, chữ "tốc độ học" | khoá khác chữ thì ghi rõ |
| `[chữ](url)` | `<a href>` | `http(s)` tự thêm `target="_blank" rel="noopener"`; `javascript:` bị bỏ |
| `[](#fig-leaf)` | `<a href="#fig-leaf">` | link rỗng tới khối `figure`: kit điền "Figure 2" |
| `[^darwin]` | `<a class="k-cite" href="#darwin">` | số của một mục trong khối `refs` |
| `$x$`, `$$…$$` | giữ nguyên, KaTeX vẽ | bên trong không đọc cú pháp; viết `<` thẳng (không `&lt;`); "$5 và $6" vẫn là chữ (luật: README, mục Formula) |
| `{en\|chữ}` | `<span lang="en">` | cụm tiếng Anh dài trong thân tiếng Việt |
| `{small\|…}` `{sub\|…}` `{sup\|…}` `{kbd\|…}` `{mark\|…}` `{s\|…}` `{q\|…}` `{u\|…}` | thẻ cùng tên | |
| `{tip=Giải thích\|d_k}` | `<abbr data-tip="Giải thích">` | tooltip tự do; trong lời giải thích viết `\|`, `\}` |
| `{.k-chip.k-chip--accent\|chữ}` | `<span class="…">` | class của kit trong dòng |
| xuống dòng `\n` | `<br>` | |
| `\*` `\[` `\]` `\{` `\}` `` \` `` `\\` | ký tự thường | |
| `\$` | dấu `$` thường | không mở công thức |

Lồng được: `**[[Token]]**`, `{en|*Attention Is All You Need*}`, `[**chương 06**](06-transformer.html)`.

## Blocks <!-- #blocks -->

Mỗi mục: JSON → markup dựng ra (rút gọn).

### Text blocks <!-- #text #p #h2 #h3 #h4 #ul #ol -->

```json
"Một đoạn văn."
{"type": "p", "class": "k-lead", "text": "Đoạn có class."}
{"type": "h3", "id": "causal-mask", "toc": "Causal mask", "text": "Causal mask: no looking ahead"}
{"type": "ul", "items": ["ý 1", {"text": "ý có id", "id": "x"}, {"blocks": ["đoạn", {"type": "code", "text": "…"}]}]}
{"type": "ol", "items": ["bước 1", "bước 2"]}
{"type": "inline", "text": "chữ không bọc <p> (dùng trong el có con lẫn chữ và khối)"}
```
→ `<p>`, `<p class="k-lead">`, `<h3 id data-toc>` (`h2`, `h4` như nhau; `tocSkip: true` → `data-k-toc-skip`; `lang`), `<ul><li>`.

### `section` <!-- #section -->

Demo: [kit.html#shell](kit.html#shell)

```json
{"type": "section", "id": "intuition", "level": 1, "title": "Intuition: attention by hand", "toc": "Intuition", "blocks": [ … ]}
```
→ `section.k-section#intuition > div.k-section__head > (span.k-level.k-level--1 "Basics") + h2[data-toc]`, rồi các khối.
`level` 1/2/3 = Basics/Deeper/Expert (bỏ thì không có nhãn; `levelLabel` đổi chữ). `titleId`: id cho h2.

### `part` <!-- #part -->

Demo: [kit.html#part](kit.html#part)

Gom vài `section` của trang dài (từ 8 section trở lên) thành một phần có tên.

```json
{"type": "part", "id": "part-look", "title": "Look at the data", "desc": "Một dòng là gì, file có gì.", "blocks": [ …section… ]}
```
→ `div.k-part#id[data-title] > div.k-part__head (span.k-part__n "Part 1 of 5" + span.k-segs + p.k-part__title + p.k-part__desc)`, rồi các section.
`toc` (tuỳ chọn): tên ngắn cho mục lục khi `title` là một câu dài. `desc` xuống dòng bằng `\n` thành đoạn mới.
Số thứ tự kit tự điền. Tên phần không phải tiêu đề: h2 của section giữ nguyên cấp. Mục lục bên hiện tên phần giữa các mục.
Mục lục trong trang, đặt ngay sau TL;DR: khối [`mount`](#mount), `"name": "index"`.

### `hero` <!-- #hero -->

Demo: [kit.html#hero](kit.html#hero)

```json
{"type": "hero", "eyebrow": ["Chapter 06", "Language models"], "title": "Self-Attention & Transformer",
 "vi": "Cơ chế chú ý — …", "lead": "Câu dẫn …",
 "meta": {"stars": 5, "starsLabel": "Learning priority 5 of 5", "readtime": true, "items": ["{en|Paper: Vaswani et al., 2017}"]},
 "actions": [ …khối… ]}
```
→ `header.k-hero > p.k-eyebrow (span · span.k-meta__sep · span) + h1[lang=en] + p.k-hero__vi + p.k-hero__lead + div.k-meta
(span.k-stars[data-stars][data-label], span[data-k-readtime], span…) + div.k-hero__actions`. `titleLang` đổi `lang` của h1. `asOf`: đường dẫn file dữ liệu của [`contract`](#contract); sau `lead` có dòng nhỏ “Matches the code as of …” lấy từ `checked_at_commit`, `checked_on` của file ấy. `blocks`: hình đứng cuối hero, ví dụ `units`.

### `tldr` <!-- #tldr -->

Demo: [kit.html#tldr](kit.html#tldr)

```json
{"type": "tldr", "big": "Một câu bản chất.", "items": ["ý 1", "ý 2", "ý 3"]}
```
→ `aside.k-tldr[aria-label="TL;DR"] > span.k-tldr__label + p.k-tldr__big + ul`. `label` đổi nhãn (`"TL;DR · Part A"`),
`ariaLabel` đổi tên đọc màn hình, `blocks` thêm khối sau danh sách.

### `callout` <!-- #callout -->

Demo: [kit.html#callouts](kit.html#callouts)

Dùng cho mọi callout, cả ví von (`kind: "analogy"`).

```json
{"type": "callout", "kind": "analogy", "title": "Analogy", "blocks": ["…", "**Chỗ ví von không khớp:** …"]}
```
→ `div.k-callout.k-callout--analogy > p.k-callout__title + …`. `kind`: `note`, `tip`, `warn`, `danger`, `analogy`, `deep`.
`title` thường dùng: `Note`, `Tip`, `Pitfall`, `Mistake`, `Analogy`, `Deep dive`; nói rõ thêm thì nối bằng ` · ` (`Pitfall · …`).

### `compare`, `flow`, `defs` <!-- #compare #flow #defs -->

Demo: [kit.html#blocks](kit.html#blocks) · [kit.html#flow](kit.html#flow) · [kit.html#definitions](kit.html#definitions)

```json
{"type": "compare", "items": [{"kind": "bad", "blocks": [{"type": "h4", "text": "RNN"}, "…"]}, {"kind": "good", "blocks": ["…"]}]}
{"type": "flow", "arrows": true, "items": [{"title": "Before", "text": "[05 Tokenization](05-tokens-embeddings.html) …"}, {"title": "This chapter", "on": true, "text": "…"}]}
{"type": "defs", "items": [["Token", "mẩu chữ"], ["Vector", "dãy số"]]}
```
→ `div.k-compare > div.k-compare__bad|good`; `ol.k-flow.k-flow--arrows > li(.is-on) > b + chữ` (hoặc `blocks`); `dl.k-defs > dt + dd`.

- `compare`: hai, ba, hoặc bốn khối (xếp 2 × 2). Không có bên đúng, bên sai thì bỏ `kind`.
- `flow`, `numbered`: `true` đánh số 01, 02…; `false` không đánh. Bỏ trống: đánh số khi có `arrows` và tên bước không bắt đầu bằng số (năm, số thứ tự).
- `flow` bốn bước, có bước dài hơn 120 ký tự: không mũi tên thì kit xếp 2 × 2 (`.k-flow--pairs`); có `arrows` thì một cột, mũi tên xuống (`.k-flow--rows`). Nhiều hơn bốn bước mà chữ dài: tự đặt `class` ấy.

### `think` <!-- #think -->

Demo: [kit.html#think](kit.html#think)

```json
{"type": "think", "items": [{"kind": "ask", "text": "Điền trung bình vào ô trống nhé?"}, {"kind": "think", "text": "Trống nghĩa là **không biết**."}, {"kind": "decide", "text": "Để trống."}]}
```
→ `ol.k-think > li.k-think__ask|think|see|decide > span.k-think__label + p`. Nhãn theo `<html lang>` (Tự hỏi, Nghĩ, Thấy, Quyết); `label` đổi nhãn của một bước.

### `entry`, `slots` <!-- #entry #slots -->

Demo: [kit.html#entry](kit.html#entry)

```json
{"type": "entry", "id": "t30", "no": "30", "title": "Tri giác chọn lọc", "alt": "selective perception",
 "blocks": ["Định nghĩa."], "slots": [["Ví dụ", "…"], ["Áp dụng", ["đoạn", {"type": "ul", "items": ["…"]}]]]}
{"type": "slots", "items": [{"label": "Ý chính", "key": true, "blocks": ["…"]}, ["Lập luận", ["đoạn 1", "đoạn 2"]], ["Giới hạn", "…"]]}
```
→ `article.k-entry > header.k-entry__head (span.k-entry__no + h3#id + span.k-entry__alt) + khối… + dl.k-slots`; `dl.k-slots > div(.is-key) > dt + dd`.
`more` (tuỳ chọn): `{"summary": "Cách gỡ, cách lạm dụng", "blocks": […], "slots": […]}` → `details.k-details` ở đáy mục; để lộ định nghĩa và một ví dụ, phần còn lại vào đây.
`entry` là một mục trong loạt cùng khuôn; `level: 4` → h4; `toc`, `tocSkip` như `h3`. Ô của `slots`: chuỗi (một đoạn) hoặc mảng khối.

### `units` <!-- #units -->

Demo: [kit.html#units](kit.html#units)

```json
{"type": "units", "cols": 17, "label": "85 cột của file", "runs": [["ok", 4], ["bad", 1], ["ok", 1]],
 "groups": [{"tone": "ok", "label": "Giữ", "note": "tỷ số, đội, ngày"}, {"tone": "bad", "label": "Bỏ"}], "caption": "Mỗi ô là một cột."}
```
→ `figure.k-units > div.k-units__in > div.k-units__fit > div.k-units__grid[role=img] > i[data-tone]…` + `ul.k-units__key > li > b + span + small`, `figcaption`.
`runs`: `[tone, số ô]` theo thứ tự ô; số đếm mỗi nhóm tự cộng. `tone`: `ok`, `bad`, `warn`, `leak`, `mute`.

### `tokens` <!-- #tokens -->

Demo: [kit.html#demo-tokens](kit.html#demo-tokens)

```json
{"type": "tokens", "label": "Illustrative tokens with made-up IDs", "items": [["Hà", 1012], ["␣Nội", 2045], {"text": "␣là", "id": 87, "state": "active"}]}
```
→ `div.k-tokens[role=group][aria-label] > span.k-token[style="--c: …"] > chữ + small`.
Mục: chữ, `[chữ, id]`, hoặc `{text, id, color, state, kind}`. `color`: tên token màu (`c1`, `viz-2`); `state`: `new`, `active`, `cached`, `off`; `kind`: `plain`, `strong`, `unknown`.
Không ghi cả ba thì màu xoay vòng `c1`…`c5`. `below: true`: id nằm dưới token. Chữ của token giữ từng ký tự, không đọc cú pháp trong dòng.

### `mount` <!-- #mount -->

Chỗ gắn component kit tự dựng từ dữ liệu của trang.

```json
{"type": "mount", "name": "roadmap"}
{"type": "mount", "name": "index", "label": "Sections by part", "attrs": {"style": "--k-index-reserve: 230px; --k-index-reserve-narrow: 460px"}}
```
→ `div[data-k-roadmap]`, `nav[data-k-index][aria-label]`. `variant` là giá trị của thuộc tính (`"tiles"` → `data-k-index="tiles"`).

| `name` | Dựng ra | API |
|---|---|---|
| `roadmap` | thẻ chương từ `window.COURSE` | [`README.md`](README.md#cards) |
| `glossary-list` | bảng thuật ngữ chung của kit và của `window.GLOSSARY`; `"variant": "page"`: chỉ của `window.GLOSSARY` | [`README.md`](README.md#glossary) |
| `read-mark` | nút đánh dấu đã đọc, đặt cuối một `section`; `attrs: {"data-store": "…"}` đổi khoá lưu | [`README.md`](README.md#read-mark) |
| `index` | mục lục trong trang, đặt ngay sau TL;DR; `style`: hai chiều cao giữ chỗ (máy tính, ≤ 640px) | [`README.md`](README.md#section-index) |

### `math`, `formula` <!-- #formula #math -->

Demo: [kit.html#formula](kit.html#formula)

```json
{"type": "math", "tex": "0.140\\cdot(1,0)+0.576\\cdot(0,1)"}
{"type": "formula", "label": "Scaled dot-product attention", "tex": "\\mathrm{Attention}(Q,K,V)=…",
 "legend": [["$Q\\in\\mathbb R^{n\\times d_k}$", "mỗi hàng là query của một token"]], "say": "Đọc thành lời: …"}
```
→ `<p>$$…$$</p>`; `div.k-formula > p.k-label.k-formula__label + div.k-formula__tex($$…$$) + dl.k-formula__legend + p.k-formula__say`.
`tex`, `say` nhận một chuỗi hoặc mảng (nhiều công thức, nhiều câu trong một khung). `tex` không có `$$` bao ngoài; trong JSON mỗi `\` viết thành `\\`.

### `table` <!-- #table -->

Demo: [kit.html#sheet](kit.html#sheet)

```json
{"type": "table", "sheet": true, "variants": ["compact"], "sort": true, "filter": "Filter models…", "num": [1, 2],
 "head": ["Model", "EN-DE", "EN-FR"],
 "rows": [["GNMT + RL", {"text": "24.6", "value": "24.6"}, "39.92"],
          {"hl": true, "cells": ["**Transformer (big)**", "28.4", "41.8"]},
          {"bad": true, "cells": ["No attention ✗", "—", "—"]}],
 "caption": "Ghi chú dưới bảng."}
```
→ `div.k-sheet > div.k-sheet__scroll > table.k-table.k-table--compact[data-k-sort][data-k-filter]`.

| Field | Effect |
|---|---|
| `sheet` | bỏ thì không bọc khung sheet: bảng được bọc `div.k-tablewrap[data-k-scroll-x]` (cuộn ngang trên điện thoại, có dấu mờ báo còn nội dung). `"flow"` → `.k-sheet--flow` |
| `sheetStyle` | vd. `"--k-sheet-max: 50vh"`: khung cuộn dọc. Không đặt: bảng chỉ dài hơn khung một chút thì hiện hết, bảng trong khối gập hiện hết |
| `num` | chỉ số cột (từ 0) mang `.num` ở cả `th` và `td` |
| `variants` | `compact`, `sticky-col`, `nowrap`; `roomy`: cột đầu, cột cuối rộng ít nhất 104px trên điện thoại; `stack`: ≤ 640px mỗi hàng thành một thẻ, nhãn ô lấy từ `head` (bảng chữ từ 4 cột) |
| `head` | một hàng; nhiều hàng thì mảng các mảng |

- Ô: chuỗi, hoặc `{text | blocks, value → data-value, num (đè cột), th: true (ô tiêu đề trong tbody), colspan, rowspan, label → data-label, sort → data-sort}`.
- Ô ngắn là mã, khoảng năm, tỷ số (`BQ-1`, `2000-01`, `7–2`, tối đa 20 ký tự) tự không bẻ dòng (`.k-cell-code`).
- `mark` trên ô: tô chỗ sai trong bảng tĩnh. `bad` (sai, ✗), `warn` (đáng ngờ, !), `leak` (biết trước tương lai, »), `miss` (trống), `ok` (đúng, ✓).
  Cần bấm để xem vì sao, hoặc so trước và sau khi sửa: [`data-check`](#data-check).
- Hàng: mảng ô, hoặc `{cells, hl: true}` → `tr.is-hl` (đang nói tới), `{cells, bad: true}` → `tr.is-bad` (sai; trong ô vẫn ghi chữ hoặc ✗).

### `tree` <!-- #tree -->

Demo: [kit.html#tree](kit.html#tree)

```json
{"type": "tree", "label": "Page files", "filter": true, "items": [
  {"name": "pages", "open": true, "children": [{"name": "attention.html", "on": true, "note": "khung"}, {"name": "data", "children": ["attention.json"]}]},
  {"name": "index.html", "href": "index.html", "badge": "New", "tone": "on"}]}
```
→ `div.k-tree.k-tree--card[aria-label] > ul > li(data-open, data-on, data-badge, data-tone, data-icon) > a | chữ + small + ul`.

- Mục: chuỗi (chỉ tên), hoặc `{name, open, on, href, note, badge, tone, icon, panel → data-k-panel, children}`; có `children` là folder.
- `name` giữ từng ký tự, không đọc cú pháp trong dòng. `note` đọc cú pháp; không đặt link hay `[[Term]]`.
- `filter`, `multi`, `store`, `variants` (`compact`, `roomy`, `plain`): như `README.md`, mục File tree. `card: false`: không khung.

### `tabs`, `stepper`, `details` <!-- #tabs #stepper #details -->

Demo: [kit.html#tabs](kit.html#tabs) · [kit.html#stepper](kit.html#stepper) · [kit.html#expand](kit.html#expand)

```json
{"type": "tabs", "tabs": [{"label": "1 · Scores", "id": "scores", "blocks": ["…"]}, {"label": "2 · Softmax", "blocks": ["…"]}]}
{"type": "stepper", "id": "mech-steps", "label": "One attention layer, step by step",
 "steps": [{"title": "1 · Input", "text": "$X$ = …"}, {"title": "2 · Project", "blocks": ["…", "…"]}]}
{"type": "details", "deep": true, "summary": "Counting parameters", "blocks": [ … ]}
```
→ `div.k-tabs > div.k-tabs__list > button.k-tabs__tab…` + `div.k-tabs__panel#id…` (`default` → `data-k-tab-default`; có `id` thì link `#id` mở đúng tab);
`div.k-stepper#id[aria-label] > ol.k-stepper__steps > li.k-stepper__step > h4.k-stepper__title + …` (cấp tiêu đề tự chỉnh: một cấp dưới
tiêu đề gần nhất phía trước, ví dụ stepper ngay dưới h2 của section → h3);
`details.k-details(.k-details--deep) > summary + div.k-details__body` (`open: true` mở sẵn).

### `code` <!-- #code -->

Demo: [kit.html#codeblock](kit.html#codeblock)

```json
{"type": "code", "lang": "python", "text": "def attention(X):\n    …"}
```
→ `pre > code(.language-python)`; `text` giữ nguyên từng ký tự.

### `figure`, `before-after` <!-- #figure #before-after -->

Demo: [kit.html#figure](kit.html#figure) · [kit.html#before-after](kit.html#before-after)

```json
{"type": "figure", "id": "fig-leaf", "src": "img/leaf.svg", "width": 640, "height": 400, "alt": "Lát cắt ngang lá cây",
 "caption": "Lát cắt ngang một lá cây.", "source": "Nguồn: tên tác giả, CC BY 4.0"}
{"type": "figure", "id": "fig-oxbow", "images": [{"src": "img/a.svg", "width": 480, "height": 320, "alt": "…", "caption": "Khúc uốn"}, {"src": "img/b.svg", "width": 480, "height": 320, "alt": "…"}], "caption": "Hồ móng ngựa."}
{"type": "before-after", "before": {"label": "1950", "src": "img/a.jpg", "width": 800, "height": 450, "alt": "…"}, "after": {"label": "2020", "src": "img/b.jpg", "width": 800, "height": 450, "alt": "…"}, "caption": "…"}
```
→ `figure.k-figure > img + figcaption(+ small.k-figure__src)`; `images` → `div.k-figure__set > figure…`; `figure.k-ba[data-before][data-after] > img + img`.
Đường dẫn ảnh tính từ trang HTML. `n`: tự đặt số hình (`"off"`: không đánh). `zoom: false`: không phóng to. `start`: chỗ ban đầu của thanh kéo.

### `quote`, `refs` <!-- #quote #refs -->

Demo: [kit.html#quote](kit.html#quote) · [kit.html#footnotes](kit.html#footnotes)

```json
{"type": "quote", "lang": "en", "text": "Nguyên văn.", "vi": "Bản dịch.", "by": "Adam Smith", "work": "The Wealth of Nations", "where": "1776"}
"Ý tưởng được trình bày năm 1858[^linnean]."
{"type": "refs", "items": [["linnean", "Darwin, C., Wallace, A. (1858). …"]]}
```
→ `figure.k-quote`, `ol.k-refs > li#linnean`. `text` là mảng thì mỗi phần tử một đoạn. `variant`: `verse` (thơ, xuống dòng bằng `\n`), `pull`.
`refs` có `notes: true` → `ol.k-notes` (a, b).

### `media` <!-- #media -->

Demo: [kit.html#media](kit.html#media)

```json
{"type": "media", "src": ["media/moon.mp4", "media/moon.webm"], "poster": "media/moon.jpg", "title": "Các pha của Mặt Trăng", "caption": "…", "script": [["0:00", "Trăng mới."], ["0:03", "Trăng thượng huyền."]]}
{"type": "media", "kind": "audio", "src": "media/octave.mp3", "length": "0:06", "title": "Quãng tám", "caption": "…"}
{"type": "media", "embed": "youtube", "videoId": "0fKBhvDjuy0", "title": "Powers of Ten", "poster": "img/cover.svg", "caption": "…"}
```
→ `figure.k-media > video | audio + figcaption + ol.k-media__text`; `figure.k-media[data-k-embed]`. `script`: bản chữ, `[giờ, chữ]`.

### `papers`, `modal` <!-- #papers #modal -->

Demo: [kit.html#papers](kit.html#papers) · [kit.html#modal](kit.html#modal)

```json
{"type": "papers", "items": [{"year": 2017, "venue": "NIPS", "title": "Attention Is All You Need", "href": "https://arxiv.org/abs/1706.03762",
  "authors": "Ashish Vaswani, …", "gist": "Một câu đóng góp.", "chips": ["Transformer", {"text": "Further reading", "variant": "outline"}],
  "notes": "paper-transformer"}]}
{"type": "modal", "id": "paper-transformer", "title": "Attention Is All You Need (2017)", "blocks": [{"type": "h3", "text": "Problem"}, "…"]}
```
→
- `papers`: `div.k-papers > article.k-paper > div.k-paper__year(<small>venue) + div > h3.k-paper__title > a[target=_blank][lang=en] + p.k-paper__authors[lang=en] + p.k-paper__gist + div.k-paper__tags(span.k-chip…, button[data-k-open=notes] "Paper notes")`.
- `modal`: `dialog.k-modal#id > div.k-modal__panel > div.k-modal__head > h2.k-modal__title + div.k-modal__body`.

| Field | Effect |
|---|---|
| `notesLabel`, `lang`, `authorsLang` | đổi mặc định |
| `chapter` | link sang chương giải thích bài: `{"href": "chapters/02-learning.html", "label": "Chapter 02 →"}` hoặc chuỗi href (nhãn mặc định "Read chapter →") → `a.k-btn.k-btn--sm` cuối `k-paper__tags` |
| `center: true` (modal) | `.k-modal--center` |

### `quiz` <!-- #quiz -->

Demo: [kit.html#quiz](kit.html#quiz)

```json
{"type": "quiz", "q": "1. Với $d_k=64$, … còn bao nhiêu?", "options": ["0.25", "2", "4", "16"], "correct": 1,
 "explain": "$\\sqrt{64}=8$ … vì sao từng phương án sai là sai."}
```
→ `div.k-quiz > p.k-quiz__q + ul.k-quiz__opts > li > button.k-quiz__opt([data-correct]) + div.k-quiz__explain`.
`correct`: chỉ số (từ 0). Mảng chỉ số: câu chọn nhiều đáp án, dựng như [`multi`](#multi) (`"multi": true` ghi cũng được, không bắt buộc).

### Exercises <!-- #exercises #multi #numeric #match #order #cloze #flashcards #exercise -->

Demo: [kit.html#multi](kit.html#multi) · [kit.html#numeric](kit.html#numeric) · [kit.html#match](kit.html#match) · [kit.html#order](kit.html#order) · [kit.html#cloze](kit.html#cloze) · [kit.html#flashcards](kit.html#flashcards) · [kit.html#exercise](kit.html#exercise)

```json
{"type": "quiz", "q": "…", "options": ["Nhân", "Ribosome", "Ty thể"], "correct": [0, 2], "explain": "…"}
{"type": "numeric", "q": "…", "answer": 2, "tol": "1%", "unit": "km", "units": ["cm=0.00001", "m=0.001", "km"], "explain": "…"}
{"type": "match", "q": "…", "pairs": [["Nguyễn Du", "Truyện Kiều"], ["Nam Cao", "Chí Phèo"]], "explain": "…"}
{"type": "order", "q": "…", "from": "Sớm nhất", "to": "Muộn nhất", "items": [["Lý Thái Tổ dời đô", "1010"], ["Lê Lợi lên ngôi vua", "1428"]], "explain": "…"}
{"type": "cloze", "q": "…", "text": "Nước biển {{bốc hơi}}, lên cao thì {{ngưng tụ}}.", "bank": true, "extra": ["đông đặc"], "explain": "…"}
{"type": "flashcards", "q": "Tên bộ thẻ", "cards": [["actually", "thật ra"], ["library", "thư viện"]]}
{"type": "exercise", "title": "Earth and its seasons", "blocks": [ …các khối trên… ]}
```
→ `div.k-quiz.k-numeric[data-answer]…`, `section.k-exercise`; bảng đủ ở [`README.md`](README.md#exercise), mục Exercises.

- `match`, `order`: viết theo đáp án đúng, kit tự trộn. `order`: phần tử thứ hai hiện sau khi chấm.
- `cloze`: chữ trong `{{…}}` là đáp án, cách viết khác ngăn bằng `|`; `accents: "ignore"` bỏ qua dấu; `lang` là tiếng của câu. Không `bank` thì gõ.

### `viz` <!-- #viz -->

Hình tương tác.

```json
{"type": "viz", "id": "viz-attention-calculator", "attrs": {"data-k-minfont": ""},
 "label": "Interactive · illustrative numbers", "title": "Attention calculator: 3 tokens",
 "goal": "Thấy attention là ba bước: …",
 "body": [ {"type": "stepper", …} ],
 "caption": "Cách dùng hình. **Để ý:** điều cần nhận ra.",
 "alt": "Bản chữ của hình: các số chính."}
```
→
```html
<figure class="k-viz" id="…" data-k-minfont>
  <header class="k-viz__head"><h3 class="k-viz__title" data-k-toc-skip><span class="k-label">Interactive</span>Tên</h3>
    <template data-k-slot="head"></template></header>
  <p class="k-viz__goal"><b>Goal.</b> …</p>
  <div class="k-viz__body">…body…</div>          <!-- chỉ khi có body -->
  <div class="k-viz__stage" data-stage></div>
  <template data-k-slot="ui"></template>
  <figcaption class="k-viz__caption">…caption… <details class="k-details"><summary>Text version</summary>…alt…</details></figcaption>
</figure>
```
- JSON giữ lời của hình: tên, goal, caption (cách dùng + "Để ý"), alt (Text version), chữ trong `body` (ví dụ các bước của stepper).
- Nút, thanh trượt, ô chọn, readout: JS của hình dựng bằng `Kit.viz.ui(fig, {head: […], ui: […]})` (xem [`README.md`](README.md#visualization), mục Visualization),
  thay vào đúng chỗ `<template data-k-slot>`.
- `texts`: lời đổi theo trạng thái của hình (ghi chú dưới bảng, thông báo khi trống), `{"note-A": "chữ…"}` → `<template data-k-text="note-A">`;
  JS lấy bằng `Kit.viz.ui.text(fig, "note-A")` (DocumentFragment, đã đọc chữ trong dòng). Lời giải thích không viết trong JS.
- `label` mặc định `Interactive`. `stageClass`: class thêm cho stage (`k-viz__stage--flush`).
- `layout`: thứ tự các phần giữa goal và caption, mặc định `["body", "stage", "ui"]` (không có body: `["stage", "ui"]`). Tên khác
  `body` / `stage` là chỗ trống cho JS, ví dụ `["stage", "ui", "body", "ui2"]` → JS gọi `V.ui(fig, {ui: […], ui2: […]})`.

### `chart` <!-- #chart -->

Biểu đồ từ số liệu. Demo: [kit.html#demo-chart-bar](kit.html#demo-chart-bar)

```json
{"type": "chart", "chart": "bar", "title": "Sleep by age", "unit": "h", "highlight": "Teen",
 "columns": ["Age", "Sleep"], "rows": [["Child", 10], ["Teen", 8.6], ["Adult", 7.4]],
 "caption": "Số minh hoạ. Nguồn: …"}
```
→ `figure.k-chart[data-k-chart="bar"]`. `chart`: `bar`, `line`, `area`, `scatter`, `pie`, `donut`, `histogram`, `box`.
- `rows`: ô là số hoặc chuỗi; chuỗi giữ đúng số chữ số đã ghi (`"40.0"`). `null` là thiếu số liệu.
- Số liệu ở file: `"src": "data/ten.csv"` (tính từ trang HTML) thay cho `columns`, `rows`.
- Trường khác là thuộc tính của component viết camelCase: `xLabel`, `yLabel`, `horizontal`, `stacked`, `ref`, `log`, `trend`, `bins`…
  ([`README.md`](README.md#chart), mục Chart from data).

### `data-figure` <!-- #data-figure -->

Hình dựng từ dữ liệu: component của một ngành (`common/ui/fields/<ngành>/`) hoặc `labelled`, [`data-check`](#data-check), [`uml-*`](#uml) của bộ chung.

```json
{"type": "data-figure", "name": "bio-punnett", "label": "Punnett square", "title": "Aa × Aa",
 "data": {"parents": ["Aa", "Aa"]}, "caption": "Đọc hình thế nào."}
```
→ `figure.k-viz.k-bio-punnett` có `<script type="application/json">` chứa `data`. Nhận thêm mọi trường của `viz`.
Trang phải gắn hai file của ngành. Trường của `data`: tài liệu từng ngành, [`kit-reference.html`](kit-reference.html?field=biology).

### `data-check` <!-- #data-check -->

Bảng dữ liệu bôi đỏ cột, ô sai. Demo: [kit.html#data-check](kit.html#data-check)

```json
{"type": "data-figure", "name": "data-check", "label": "Data check", "title": "Three rows, two wrong cells",
 "data": {"columns": ["Match", {"name": "WeekDay", "mark": "bad", "why": "Thứ không khớp với ngày.", "drop": true}, {"name": "Crowd", "num": true}],
          "rows": [["Leeds – Hull", "Sat", {"v": "-5", "mark": "bad", "why": "Số người không thể âm.", "fix": "5"}]]},
 "caption": "Bấm ô đỏ để xem vì sao."}
```
Trường của `data`: [`README.md`](README.md#data-check), mục Data check. Chữ trong `data` là chữ thường, không đọc cú pháp trong dòng.

### `uml-*` <!-- #uml -->

Sơ đồ phân tích thiết kế: `uml-map`, `uml-usecase`, `uml-sequence`, `uml-activity`, `uml-decision`, `uml-state`, `uml-class`, `uml-layers`. Chọn hình nào: [`README.md`](README.md#uml), mục System diagrams.

```json
{"type": "data-figure", "name": "uml-class", "label": "Class", "title": "A book has many copies",
 "data": {"label": "Sách và bản in", "columns": [["Book"], ["Copy"]],
          "classes": {"Book": {"icon": "server", "attrs": ["PK isbn: text"]}, "Copy": {"icon": "server", "attrs": ["PK id: uuid", "FK isbn: text"]}},
          "links": [{"from": "Book", "to": "Copy", "kind": "own", "n": "1..*"}]},
 "caption": "Hình thoi đặc: chứa."}
```
Trường của `data`: mục của từng hình trong [`README.md`](README.md#uml). Chữ trong `data` là chữ thường, không đọc cú pháp trong dòng.

### `contract` <!-- #contract -->

Bảng cột, giới hạn và dòng mẫu của các cấu trúc dữ liệu, đọc từ một file JSON riêng.

```json
{"type": "data-figure", "name": "contract", "title": "Every column of a loan", "data": {"contract": "data/library-contract.json", "show": ["loan"]}}
```
Trường của `data` và của file: [`README.md`](README.md#contract), mục Data contract.

### `el` <!-- #el -->

Markup bất kỳ (lối thoát).

```json
{"type": "el", "tag": "p", "blocks": [
  {"type": "el", "tag": "a", "class": "k-btn k-btn--primary", "attrs": {"href": "../index.html"}, "text": "Back to Roadmap"}]}
```
- `tag` trong danh sách trắng: div span p section article aside header footer nav figure figcaption h1–h6 ul ol li dl dt dd table
  thead tbody tfoot tr td th caption colgroup col details summary dialog pre code b strong i em small sub sup kbd mark s u q abbr br hr
  a blockquote cite time button img.
- `attrs`: `id class lang title role dir hidden open colspan rowspan scope type href target rel datetime alt src width height start
  reversed tabindex`, mọi `data-*`, `aria-*`; `style` chỉ đặt biến CSS (`--tên: giá trị`). Thuộc tính khác bị bỏ (console báo).
- Con: `text` (chữ trong dòng) hoặc `blocks`; `raw` = chữ giữ nguyên (cho `pre`).
- Chỉ dùng khi không khối nào khớp. Mẫu lặp lại nhiều lần thì thêm khối mới vào `content.js` + mục ở file này.

## Adding a block type <!-- #new-block -->

Các bước: [`COMPONENT-GUIDE.md`](COMPONENT-GUIDE.md), mục Thêm component chung, bước 3. Hàm chỉ dùng `el()` + `fill()`, không `innerHTML`.
Nếu `common/ui/tools/html-to-content.cjs` nên nhận ra khối ấy, thêm bộ khớp vào hàm `sugar()`.
