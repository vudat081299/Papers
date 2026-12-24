# `common/ui/` — UI kit dùng chung

Mọi page của repo, ở bất kỳ độ sâu nào, dùng chung bộ này. Không build. Thư viện, font ngoài chỉ nạp qua `Kit.lib` / `Kit.font` (mục External libraries).
Mẫu chạy thật của từng component: [`kit.html`](../../kit.html) ở gốc repo. Khuôn một chương: [`templates/chapter.html`](../../templates/chapter.html).

## Gắn vào một trang

```html
<!-- trong <head>; đường dẫn tương đối tới gốc repo (llm-foundations/chapters/ → ../../) -->
<link rel="stylesheet" href="../../common/ui/kit.css">
<script src="../../common/ui/kit.js"></script>
```

- Hai dòng là đủ. `kit.js` tự định vị (`document.currentScript.src`) rồi nạp mọi thứ khác tương đối với chính nó.
- Đặt `kit.js` trong `<head>`, không `defer`: file nhỏ, chỉ áp theme đã lưu rồi chờ DOM. Có `defer` vẫn chạy, chỉ có thể chớp màu
  khi người dùng đã chọn theme khác hệ điều hành.
- Không dùng đường dẫn tuyệt đối `/…`: site chạy dưới `/Papers/` trên GitHub Pages.
- Chạy ở máy: `python3 -m http.server` ở gốc repo, mở `http://localhost:8000/`. Trang có `data-k-content` (nội dung ở JSON) cần HTTP;
  trang không có thì `file://` cũng chạy (module là script thường).

## Cây file

| Đường dẫn | Việc |
|---|---|
| `kit.css` | file vào: chỉ có `@import`, thứ tự là cascade |
| `kit.js` | file vào: tự định vị, áp theme, nạp `js/core/*` |
| `css/tokens/` | `colors.css` (sáng, tối), `typography.css`, `spacing.css` (khoảng, bo, cao, khổ), `motion.css` |
| `css/base/` | `reset.css`, `elements.css` (chữ trong `.k-article`), `layout.css` (khung trang, cột đọc) |
| `css/components/<tên>.css` | một component một file; component có JS thì JS cùng tên ở `js/components/<tên>.js` (riêng `matrix.css` đi với `js/viz/matrix.js`) |
| `css/utilities/utilities.css` | lớp một việc, luật in |
| `css/utilities/reserve.css` | giữ chỗ cho phần JS dựng muộn (mount `data-k-content`, `data-k-roadmap`, `data-k-hub` trống) để trang không nhảy (CLS); khung HTML không cần `<style>` |
| `js/core/` | `dom.js`, `input-mode.js` (chuột / chạm hay bàn phím, cho vòng focus), `base-url.js`, `libs.js` (thư viện, font ngoài: registry + `Kit.lib`), `events.js`, `storage.js`, `anchor.js` (giữ đích `#neo` khi trang còn lớn thêm), `loader.js` (bản đồ markup → module) |
| `js/components/` | module giao diện, nạp khi trang có markup tương ứng |
| `js/viz/` | `Kit.viz`: helper vẽ hình tương tác, nạp khi trang có `.k-viz` |
| `glossary/` | `core.js` (cơ chế), `common-terms.js` (thuật ngữ chung) |
| `CONTENT-SCHEMA.md` | định dạng file nội dung JSON (mọi loại khối, cú pháp chữ trong dòng) |
| `demo/` | `content-demo.json` cho mục Content của `kit.html`; `viz-demo.js`, `viz-gallery.js` (JS của các hình mẫu trong `kit.html`) |

## Bộ nạp: markup → module

`js/core/loader.js` giữ `MANIFEST`. Lúc DOM sẵn sàng, nó quét trang và chỉ nạp module có selector khớp, theo đúng thứ tự dòng.

| Module | Nạp khi trang có | File |
|---|---|---|
| content | `[data-k-content]` — chạy **trước** khi quét: tải JSON, dựng nội dung, rồi mới quét các dòng dưới | `js/components/content.js` |
| code-block | `.k-codeblock` | `js/components/code-block.js` |
| specimen | `.k-specimen` — trước mọi component khác, để chép HTML khi chưa ai dựng gì | `js/components/code-block.js`, `js/components/specimen.js` |
| section-index | `[data-k-index]` | `js/components/section-index.js` |
| theme | luôn | `js/components/theme.js` |
| glossary | `.term`, `[data-term]`, `[data-k-glossary-list]` | `glossary/core.js`, `glossary/common-terms.js` |
| math | `.k-formula`, `.k-math`, `[data-k-math]`, hoặc chữ có `$…$`, `\(…\)`, `\[…\]` | `js/components/math.js` |
| modal | `dialog.k-modal`, `[data-k-open]`, `[data-k-toc]` | `js/components/modal.js` |
| gallery | `[data-k-gallery]` | `js/components/gallery-thumbs.js`, `js/components/gallery.js` |
| nav | `.k-nav` | `js/components/nav.js` |
| scroll-progress | `.k-progress`, `.k-fab`, `[data-k-toc]` | `js/components/scroll-progress.js` |
| toc | `[data-k-toc]` | `js/components/toc.js` |
| tooltip | `.term`, `[data-term]`, `[data-tip]` | `js/components/tooltip.js` |
| expand | `details.k-details`, `details.k-reveal`, `[data-k-expand-all]` | `js/components/expand.js` |
| dropdown | `select`, `[data-k-menu]`, `.k-viz`, `[data-k-viz]` (hình hay tự dựng `<select>`) | `js/components/dropdown.js` |
| range | `input.k-range` | `js/components/range.js` |
| tabs | `.k-tabs` | `js/components/tabs.js` |
| toggle | `[data-k-toggle]` | `js/components/toggle.js` |
| token-sheet | `[data-k-tokens]` | `js/components/token-sheet.js` |
| table-sheet | `table.k-table`, `table[data-k-sort]`, `table[data-k-filter]` | `js/components/table-sheet.js` |
| scroll-hint | `.k-table`, `.k-formula`, `.k-viz`, `[data-k-scroll-x]`, hoặc trang có TeX | `js/components/scroll-hint.js` |
| glossary-list | `[data-k-glossary-list]` | `js/components/glossary-list.js` |
| stepper | `.k-stepper` | `js/components/stepper.js` |
| quiz | `.k-quiz` | `js/components/quiz.js` |
| badge | `.k-stars`, `[data-k-readtime]` | `js/components/badge.js` |
| card-grid | `[data-k-roadmap]`, `[data-k-collection]` | `js/components/card-grid.js` |
| hub | `[data-k-hub]` | `js/components/hub.js` |
| pager | `[data-k-pager]` | `js/components/pager.js` |
| viz | `.k-viz`, `[data-k-viz]` | `js/viz/*.js` |

Trang dựng markup bằng JS sau khi tải (nên bộ quét không thấy) thì ép nạp: `window.KIT_NEEDS = ['viz', 'tabs']` trước `kit.js`,
hoặc `Kit.use('tabs')` (trả Promise).

Thêm module: viết `js/components/<tên>.js` gọi `Kit.define('<tên>', Kit => ({ init() {…}, …api }))`, thêm CSS cùng tên,
thêm một dòng `@import` vào `kit.css` và một dòng vào `MANIFEST`, thêm một mục vào `kit.html`.

## JS của trang

```html
<script>
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    // chạy sau khi mọi module của trang đã init; đặt trước hay sau kit.js đều được
  });
</script>
```

API chung (`js/core/`): `Kit.$`, `Kit.$$`, `Kit.h(tag, attrs, children)`, `Kit.slug`, `Kit.uid`, `Kit.clamp`, `Kit.icon(name)`,
`Kit.url(rel)`, `Kit.root`, `Kit.loadScript`, `Kit.loadCss`, `Kit.isCurrent(href)`, `Kit.on(name, fn)`, `Kit.emit(name, detail)`,
`Kit.store.get/set/remove`, `Kit.define`, `Kit.use`, `Kit.ready`, `Kit.lib(name)`, `Kit.libs`, `Kit.font(name)`.

`Kit.anchor.settle()` canh lại đích `#neo` (gọi sau khi tự chèn nội dung lớn phía trên đích lúc tải).

Sự kiện (`Kit.on`): `theme {dark}`, `step {index, total, el}`, `tabs {index, el}`, `modal {open, el}`, `menu {value, item, menu}`, `content-ready {mount, data}`,
`mount {root}`, `gallery {open, id, view}`, `ready {modules}`.

`Kit.mount(root)`: chèn thêm HTML sau khi trang tải (popup, `<template>`) thì gọi hàm này lúc `root` đã hiện; kit nạp module còn thiếu, dựng
component trong `root`, rồi phát `mount`. `Kit.prepare(root)`: chỉ nạp sẵn module mà `root` sẽ cần.

## External libraries (`Kit.lib`)

- Registry duy nhất: `js/core/libs.js`. `LIBS`: thư viện CDN (version ghim, `css` / `js` kèm SRI `integrity`, `globals` phải có sau khi nạp).
  `FONTS`: font ngoài (`provider: 'google'`, `family` theo tham số `css2`).
- Page và component không ghi URL ngoài. Cần thư viện mới: thêm mục vào `LIBS`, tính SRI bằng
  `curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A`.
- `Kit.lib('katex')` → Promise: nạp css + js một lần (js theo thứ tự, `crossorigin="anonymous"`), xong khi mọi `globals` có mặt.
  Script ngoài là `async`: CDN chậm không giữ các module kit lại; thứ tự giữa các file của một thư viện giữ bằng chuỗi promise.
  Lỗi mạng / sai SRI / thiếu global: `console.error` một dòng và reject; component tự lùi (KaTeX: giữ nguyên TeX, hiện `.k-callout--warn`).
  Promise lỗi không được nhớ: gọi lại `Kit.lib(name)` thì nạp lại.
- `Kit.libs`: registry chỉ đọc. `Kit.font('<tên>')`: chèn `preconnect` + stylesheet một lần; font lỗi thì dùng font dự phòng của token.
- Đang khai báo: `katex` 0.19.1 (jsDelivr, gồm `contrib/auto-render`; font KaTeX tự tải theo `katex.min.css`); font `be-vietnam-pro`, `space-grotesk`, `jetbrains-mono`.
- Trang muốn dùng font ngoài: `<html data-k-font="be-vietnam-pro space-grotesk">`. Kit nạp ngay từ `<head>`, token `--sans`, `--display`, `--mono` đổi theo
  (`css/tokens/typography.css`). Hiện chỉ trang chủ dùng.
- `tools/smoke.cjs` `require` file này: request ra host không có trong registry là lỗi.

## Nội dung từ JSON — `content.js`

```html
<article class="k-article" data-k-content="../data/06-transformer.json"><nav class="k-pager" data-k-pager></nav></article>
```
Kit tải file, dựng khối vào đầu mount, phát `k:content-ready`, rồi mới nạp / init mọi module khác và chạy `KIT_READY`. Lỗi tải hoặc
`file://`: khung đỏ "Content not loaded". Định dạng, mọi loại khối: [`CONTENT-SCHEMA.md`](CONTENT-SCHEMA.md).
`Kit.content.inline(str)` → fragment từ chữ trong dòng; `Kit.content.blocks(list)` → fragment từ mảng khối; `Kit.content.render(data, mount)`.

## Component

Class có tiền tố `k-`. Ngoại lệ: `.term`. Chữ trên nút, nhãn, tiêu đề popup: tiếng Anh.

### Trạng thái chọn và vòng focus — `reset.css`, `js/core/input-mode.js`

- Đang chọn (`aria-pressed`, `aria-selected`, `.is-on`, `.is-hl`, `.is-from`…): đổi màu viền sẵn có và nền. Một đường viền duy nhất: không thêm
  `outline`, không thêm `box-shadow: 0 0 0 Npx`, không khung bọc quanh khung. Chọn cả hàng thì một khung quanh cả hàng, không viền từng ô.
- Vòng focus: chỉ hiện khi dùng bàn phím, một vòng `--ring-w` màu `--ring`, cách mép `--ring-gap`. Luật nằm một chỗ ở `reset.css`;
  component không tự viết `:focus`, `:focus-visible`. Chỗ chật (ô sát nhau, danh sách cuộn) đặt `--ring-gap` trên phần tử.
- Bấm chuột hoặc chạm: `<html>` mang `.k-pointer`, không có vòng nào, kể cả khi JS vẽ lại hình rồi `focus()` lại. Ô nhập đang gõ thì viền đậm lên.
- Vừa chọn vừa focus bằng phím: đọc ra đúng hai tín hiệu (viền chọn, vòng focus).
- SVG: Chrome tự vẽ outline cho phần tử SVG có `tabindex` ngay cả khi bấm chuột; `:focus { outline: none }` của kit đã tắt. Phần tử SVG muốn vòng bo góc:
  thêm con trực tiếp `rect.k-svg-ring` (mẫu ở `viz/arcs.js`), không thì dùng outline chung.

### Khung trang — `layout.css`, `nav.css`, `theme-toggle.css`, `scroll-progress.css`, `toc.css`, `footer.css`

```html
<a class="k-skip" href="#main">Skip to content</a>
<header class="k-nav">
  <nav class="k-nav__in" aria-label="Primary">
    <a class="k-brand" href="…"><span class="k-brand__mark" aria-hidden="true"></span><span>Papers</span><span class="k-brand__sub">/ Page</span></a>
    <ul class="k-nav__links"><li><a class="k-nav__link" href="…">Roadmap</a></li>
      <li><button class="k-nav__link" type="button" data-k-nav-toggle>Chapters …</button></li></ul>
    <span class="k-nav__spacer"></span>
    <button class="k-icbtn k-icbtn--ghost k-theme" type="button" data-k-theme aria-label="Toggle light / dark theme">…</button>
    <button class="k-icbtn k-icbtn--ghost k-nav__menu-btn" type="button" data-k-nav-toggle aria-label="Menu">…</button>
  </nav>
  <div class="k-nav__panel" hidden><div class="k-nav__panel-in">
    <ul class="k-nav__panel-links">…link lặp lại cho điện thoại…</ul>
    <ol class="k-nav__chapters" data-k-chapters></ol>
  </div></div>
  <div class="k-progress" aria-hidden="true"><span class="k-progress__bar"></span></div>
</header>
<div class="k-page">
  <main class="k-main" id="main"><article class="k-article">…</article></main>
  <aside class="k-toc" data-k-toc></aside>
</div>
<footer class="k-footer"><div class="k-footer__in">…</div></footer>
```

- `data-k-theme`: nút theme. Khoá `localStorage['hub-theme']` (chung cho mọi page). Chưa chọn thì theo hệ
  điều hành. `Kit.theme.isDark()`, `set('dark'|'light'|null)`, `toggle()`. Kit đặt tên cố định "Dark theme" và `aria-pressed` = đang tối.
- `nav.k-nav__in[aria-label=Primary]`: landmark điều hướng chính (trang cũ dùng `div.k-nav__in` thì kit tự gắn `role=navigation`).
- `data-k-nav-toggle`: mở / đóng `.k-nav__panel`. ≤ 760px: link ngang ẩn, nút Menu hiện; trang có mục lục thì bảng Menu có thêm nút
  `On this page`. `[data-k-chapters]` điền từ `window.COURSE`. Màn cảm ứng: mọi link của thanh trên, bảng Menu cao ≥ 44px.
- `.k-progress`: vạch tiến độ đọc 2px (`--k-progress` 0–1 trên `<html>`), chỉ ≥ 1100px.
- Mở trang bằng `#neo`: `core/anchor.js` canh lại đích (dưới thanh trên) khi trang còn cao thêm (KaTeX, viz, font) trong 4 giây
  đầu, dừng khi người đọc tự cuộn. Độ lệch đặt một chỗ: `html { scroll-padding-top }`; đừng thêm `scroll-margin-top`.
- `[data-k-toc]`: mục lục từ h2/h3 của `.k-article`; `data-k-toc="h2"` chỉ lấy h2. Bỏ qua tiêu đề có class, tiêu đề trong component,
  và `[data-k-toc-skip]`. `data-toc="Nhãn ngắn"` trên tiêu đề để đổi chữ trong mục lục. Trang có khối gập thì có thêm nút Expand all.
  Mục đang đọc: đo phần tử link nhảy tới (section khi link trỏ id của `section.k-section`, không thì tiêu đề).
  < 1100px: vòng % đã đọc `.k-fab` (kit tự thêm) nằm trong thanh trên, trước nút Menu — không che nội dung, popup phủ lên nó;
  bấm mở mục lục trong tấm đáy. Trang không có `.k-nav`: vòng nổi góc phải dưới.
- `.k-section--group`: nhóm mục lớn của trang dài, vạch đậm trên h2; mục con dùng h3.
- `.k-page--wide`: bỏ cột đọc hẹp. `.k-wrap`: khổ rộng cho trang không có mục lục.

### Chữ — `elements.css`

Trong `.k-article`: h2–h4, p, ul/ol, code, pre, blockquote theo kiểu sẵn (độ ưu tiên thấp bằng `:where`, class component luôn thắng).
Thêm: `.k-lead`, `.k-muted`, `.k-label` (nhãn mono chữ hoa), `dl.k-defs` (thuật ngữ — nghĩa).

### Mục và độ sâu — `layout.css`, `badge.css`

```html
<section class="k-section" id="slug">
  <div class="k-section__head"><span class="k-level k-level--1">Basics</span><h2>Tiêu đề</h2></div>
  …
</section>
```
`k-level--1` Basics, `--2` Deeper, `--3` Expert.

### Hero — `hero.css`

`header.k-hero` > `p.k-eyebrow`, `h1` (tên tiếng Anh, `lang="en"`; trang đã có h1 thì dùng `p.k-hero__title`), `p.k-hero__vi`, `p.k-hero__lead`, `div.k-meta`
(`span.k-stars[data-stars]`, `span[data-k-readtime]`, `span.k-meta__sep`), `div.k-hero__actions`.

### TL;DR và callout — `callout.css`

- `aside.k-tldr` > `span.k-tldr__label`, `p.k-tldr__big`, `ul`.
- `div.k-callout.k-callout--{note|tip|warn|danger|analogy|deep}` > `p.k-callout__title` (tiếng Anh: Note, Tip, Pitfall, Mistake,
  Analogy, Deep dive) + nội dung.

### So sánh, luồng — `compare.css`, `flow.css`

- `div.k-compare` > hai, ba khối; `.k-compare__good` / `.k-compare__bad` tô viền. Ba khối: 3 cột, hoặc 1 cột khi hẹp.
- `ol.k-flow` > `li` > `b` tên bước (đứng đầu) + chữ. `li.is-on` tô bước đang nói.
- `.k-flow--arrows`: có mũi tên (hai cột thì có mũi tên chéo sang hàng dưới). `.k-flow--plain`: không đánh số (mốc năm, danh sách không theo thứ tự). `.k-flow--pairs`: hai cột, cho bốn bước chữ dài.

### Thuật ngữ — `term-tooltip.css`, `tooltip.js`

```html
<span class="term" data-term="embedding">Embedding</span>   <!-- tra glossary -->
<abbr data-tip="Giải thích tự do">d_k</abbr>                  <!-- không qua glossary -->
```
Rê chuột / Tab: hiện; chạm / bấm: ghim (có nút ×); chạm ngoài, ×, hoặc Esc: ẩn. Khi ghim, thân tooltip không chặn chạm (chạm xuyên
xuống chữ bị che). Thuật ngữ nối tooltip bằng `aria-describedby`; class `.is-tip-on` khi đang hiện. Màn cảm ứng: vùng chạm của `.term`
và `abbr[data-tip]` ≥ 44px (lớp trong suốt `::after`, không đổi chiều cao dòng). Thiếu `data-term` thì tra theo chữ (khớp cả `aliases`).
Thuật ngữ không có trong glossary: `console.warn`, và gạch đỏ khi chạy ở localhost / `file://`. `Kit.tooltip.missing()`.

### Khối gập — `expand.css`, `expand.js`

- `details.k-details` > `summary` + `div.k-details__body`. `.k-details--deep` thêm nhãn Deep dive. Trong summary được đặt `.k-level`.
- `details.k-reveal` > `summary` (Show answer) + `div.k-reveal__body`.
- `button[data-k-expand-all]`: mở / đóng mọi `.k-details`. Link `#id` vào trong khối gập thì tự mở.
- `data-k-expand-skip` trên `details` (hoặc tổ tiên): nút Expand all bỏ qua khối ấy (khối không thuộc bài đọc).

### Popup — `modal.css`, `modal.js`

```html
<button class="k-btn" type="button" data-k-open="d1">Details</button>
<dialog class="k-modal" id="d1"><div class="k-modal__panel">
  <div class="k-modal__head"><h2 class="k-modal__title">Lesson details</h2></div>
  <div class="k-modal__body">…</div>
</div></dialog>
```
Dáng tự chọn: đo trước khi hiện, dưới 45% chiều cao màn thì là hộp giữa, còn lại là tấm đáy. Ép dáng: `.k-modal--center` hoặc
`data-k-modal="sheet | center"`. Popup chứa hình: thêm `.k-modal--wide`; lật nhiều nội dung mà khung đứng yên: `.k-modal--fixed`. Hàng nút không cuộn: `div.k-modal__foot` sau `.k-modal__body`.
Nút × tự thêm. `Kit.modal.open(id|el)`, `close()`, `create({title, body, center, sheet, wide, fixed, foot})`.
Esc đóng tooltip, dropdown đang mở trước, rồi mới đóng popup. Tooltip của chữ trong popup gắn vào chính popup.
Lớp mờ đóng popup chỉ khi nhấn và thả đều trên nó. `open()` lúc popup đang đóng dở thì giữ popup mở. `html { scrollbar-gutter: stable }`
(`reset.css`) giữ chỗ thanh cuộn nên khoá cuộn khi mở popup không làm trang nhảy ngang.

### Lưới hình thu nhỏ — `gallery.css`, `gallery.js`, `gallery-thumbs.js`

```html
<div data-k-gallery="diagrams">
  <template id="demo-stride" data-title="Stride and padding" data-thumb="stride" data-alias="old-id">…nội dung đầy đủ…</template>
</div>
```
- Mỗi `template` thành một ô bấm được: hình thu nhỏ + tên. 4 cột, 2 cột ở ≤ 640px. Bấm thì mở nội dung trong tấm đáy, có Previous / Next.
- Nhiều lưới cùng tên `data-k-gallery` dùng chung một tấm; Previous / Next đi qua hết.
- `#id` mở thẳng tấm; `data-alias` giữ link cũ. Nội dung chỉ dựng khi mở lần đầu, sau đó giữ trạng thái.
- `data-thumb`: tên trong `gallery-thumbs.js` (`Kit.thumbs.names()`). Tự vẽ: `<svg data-thumb viewBox="0 0 200 128">` là con đầu của template.
- Thêm hình: `T['tên'] = function () { return …; }` trong `gallery-thumbs.js`, ghép từ hàm có sẵn (`card`, `tb`, `axes`, `curve`, `cells`, `halo`…).
  Khung 200 × 128, vẽ trong 14…186 × 12…116; là bản thu nhỏ của diagram thật, không chữ (`tb` = vạch giả chữ); đường cong tính bằng công thức.
  Màu: chỉ token `--th-*`; mỗi hình là ngọc `g1`…`g5` + một màu điểm `a` (san hô; tên có trong `IRIS` thì thành chàm). Lưới .75, trục 1, đường chính 2.2.
- JS vẽ hình trong template: chạy ở `Kit.on('mount', ({root}) => …)`, không ở `KIT_READY` (lúc ấy hình chưa có trong trang).
- `Kit.gallery.open(id)`, `close()`. Mẫu: `kit.html#gallery`.

### Tabs — `tabs.css`, `tabs.js`

`div.k-tabs` > `div.k-tabs__list` > `button.k-tabs__tab` × n, rồi `div.k-tabs__panel` × n (cùng thứ tự). `data-k-tab-default="2"`.

### Bảng spreadsheet — `table-sheet.css`, `table-sheet.js`

`table.k-table[data-k-sort][data-k-filter="Placeholder…"]`. Cột số: `th.num`, `td.num` (canh phải, `tabular-nums`; cột mà mọi ô
thân là `td.num` thì kit tự thêm `.num` cho `th`). Bảng rộng hơn khung: mép còn cột mờ dần (scroll-hint, tự gắn; cũng cho công thức). `th[data-sort="none|text|num"]`,
`td[data-value]` (giá trị sắp xếp khác chữ hiện). Biến thể: `.k-table--sticky-col`, `--compact`, `--nowrap`; hàng `tr.is-hl` (đang nói tới), `tr.is-bad` (sai; vẫn ghi chữ hoặc ✗ trong ô).
Cao tối đa khung cuộn: `style="--k-sheet-max: 50vh"` trên `.k-sheet`; bảng trong `.k-details__body` không cuộn dọc trừ khi đặt biến này.
Bảng không đặt biến, dài hơn khung ≤ 120px: kit gắn `.is-fit`, hiện hết. `.k-sheet--flow`: bảng cao theo trang, tiêu đề dính dưới thanh
trên, không khung cuộn lồng (bảng hẹp). `.k-table--stack`: ≤ 640px mỗi hàng thành một thẻ, hàng tiêu đề thành dãy nút sắp xếp;
`td[data-label]` hiện nhãn nhỏ. Màn cảm ứng: nút sắp xếp có vùng chạm ≥ 44px (pseudo-element).
Ô lọc: so không dấu (`đ` = `d`), không phân biệt hoa thường, mọi ký hiệu coi như dấu cách, `1,400` = `1400`; ô rỗng hiện mọi hàng;
ô chỉ có ký hiệu (`—`, `-`) thì so nguyên văn.

### Công thức — `formula.css`, `math.js`

TeX thẳng trong chữ: `$x$`, `$$…$$`, `\(…\)`, `\[…\]`; `\$` cho dấu đô-la thường; bỏ qua trong `code`, `pre`, `.k-nomath`.
Macro: `\R`, `\E`, `\softmax`. Khung:
`div.k-formula` > `p.k-label.k-formula__label`, `div.k-formula__tex`, `dl.k-formula__legend` (dt ký hiệu, dd nghĩa), `p.k-formula__say`.
`Kit.math.render(el)` sau khi chèn chữ mới; `Kit.math.tex(src, el, display)`; `Kit.math.ready`.
KaTeX nạp qua `Kit.lib('katex')`; nạp hỏng thì giữ nguyên TeX và hiện một `.k-callout--warn` đầu bài.

### Visualization — `figure-viz.css`, `controls.css`

```html
<figure class="k-viz" id="viz-x">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Interactive</span>Tên</h3>
    <div class="k-btns"><button class="k-btn k-btn--sm" type="button">Play</button></div></header>
  <div class="k-viz__stage" data-stage></div>
  <div class="k-controls"><label class="k-control"><span class="k-control__label">Learning rate <output></output></span>
    <input class="k-range" type="range" min="0" max="1" step="0.01" value="0.1"></label></div>
  <dl class="k-readouts"><div><dt>Loss</dt><dd data-k="loss">—</dd></div></dl>
  <figcaption class="k-viz__caption">Đọc hình thế nào.</figcaption>
</figure>
```
Thêm: `p.k-viz__goal` (câu mục tiêu, ngay dưới head: `<b>Goal.</b> …`), `.k-viz__panels` > `.k-viz__panel` (> `p.k-label`) xếp nhiều
bảng / hình nhỏ thành lưới (`style="--k-panel-min: 160px"`), `.k-viz__stage--flush`, `.k-viz__body`, `ul.k-legend` > `li` > `span.k-swatch(--line|--dot)` với `style="--c: var(--c2)"`,
`div.k-tokens` > `span.k-token` (`style="--c: var(--c3)"`, `<small>` id; `.k-token--unknown`: viền đứt màu danger cho `[UNK]` / OOV).
`.k-btns` đặt thẳng trong `figure.k-viz` (ngoài head) có lề và vạch trên như các khối khác.
Phần không đang nói tới: `.is-dim` (độ mờ = token `--dim`, chữ mờ vẫn ≥ 3:1 ở cả hai theme; đừng tự đặt `opacity` thấp hơn).

**Điều khiển do JS dựng — `js/viz/ui.js`.** Trang có nội dung ở JSON: khối `viz` chỉ chứa lời (tên, goal, caption, Text version);
nút, thanh trượt, readout là nhãn của code nên JS của hình dựng, ở đầu hàm `KIT_READY`, trước mọi `fig.querySelector`:
```js
V.ui(fig, {
  head: V.ui.btns([{ label: 'Causal mask', act: 'mask', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
  ui: [V.ui.controls([V.ui.range({ label: 'Multiply Q by c', output: '×1.00', min: 0.25, max: 8, step: 0.25, value: 1, attrs: { 'data-qscale': '' } })]),
       V.ui.readouts([['row', 'Selected row'], ['sum', 'Row sum']])]
});
```
Mỗi slot thay vào `<template data-k-slot="tên">` do khối `viz` để sẵn (`head` cuối header, `ui` sau stage; thêm chỗ bằng `layout`).
Phần tử: Node, hoặc h-literal `['label.k-control', {attrs}, 'chữ', ['output', '1.0']]`. Sau khi chèn, kit chạy lại trợ năng và dock.

**Điện thoại (≤ 760px), tự động — `js/viz/mobile.js`:**
- `.k-controls` (và `.k-readouts` ngay sau nó) dính đáy màn khi hình còn trong tầm nhìn: kéo thanh trượt mà vẫn thấy hình. Kit tự
  gắn `.is-docked` khi figure có đúng một `.k-controls` con trực tiếp đang hiện, cao ≤ 40% màn (readouts dính kèm nếu tổng vẫn ≤ 40%).
  Tắt: `data-k-dock="off"`. Bố cục khác: bọc phần phải luôn thấy trong `div.k-viz__dock` (con trực tiếp của figure, luôn dính).
  `.k-viz--controls-top`: đưa `.k-controls` lên trên sân khấu. `.k-viz` dùng `overflow: clip` (không phải hidden) để sticky chạy.
- Nút Reset (`act: 'reset'`) nằm góc phải đầu hình, ngang nhãn nhỏ; các nút khác ở hàng dưới tiêu đề.
- Trong `.k-viz__dock`, `.k-controls` có từ 2 ô tự chia 2 cột.
- Chữ đổi theo trạng thái (readout, chú giải, ghi chú): gọi `V.hold` để hình không đổi chiều cao khi kéo.
- Chữ SVG không bé hơn 11px: xem `V.minFont` ở bảng Kit.viz.

### Sơ đồ kiến trúc — `arch.css` (chỉ CSS)

```html
<div class="k-arch"><div class="k-arch__col"><p class="k-arch__title">Decoder</p>
  <div class="k-arch__box" style="--c: var(--c1)"><b>Attention</b><span>ghi chú</span><span class="k-arch__shape">(n, d)</span></div>
  <span class="k-arch__arrow" aria-hidden="true"></span>
  <div class="k-arch__group" data-repeat="× N">
    <div class="k-arch__res" data-label="residual">…khối…<div class="k-arch__add" aria-label="add residual"></div></div>
  </div>
</div></div>
```
`.k-arch__res`: đường tắt rẽ khỏi trục phía trên khối đầu rồi vào `.k-arch__add`, dù nút ấy đứng cuối (pre-LN) hay giữa (post-LN); chữ dọc căn giữa đường.
Hai bên có ray rộng bằng nhau nên mọi mũi tên thẳng một trục. Không có `data-label` thì ray hẹp lại.
`.k-arch--cols`: nhiều cột cạnh nhau (encoder | decoder), tự xếp dọc trên điện thoại. `.k-arch__box--io`: ô vào / ra (viền đứt).
Trạng thái do JS trang đặt: `.is-on` (đang nói tới), `.is-dim` (mờ). Mẫu đồng bộ với stepper: `kit.html#demo-arch`.

### Nút — `button.css` (chỉ CSS)

```html
<button class="k-btn k-btn--primary" type="button">Run</button>
<button class="k-icbtn k-icbtn--ghost" type="button" aria-label="Reset">…svg…</button>
<div class="k-btn-group" role="group" aria-label="Precision">
  <button class="k-btn k-btn--sm" type="button" aria-pressed="true">FP16</button><button class="k-btn k-btn--sm" type="button" aria-pressed="false">INT8</button>
</div>
```
- `.k-btn`: chữ, kèm icon `<svg aria-hidden="true">` được. `.k-icbtn`: chỉ icon, bắt buộc `aria-label`.
- Biến thể: mặc định (= `--secondary`, viền), `--primary`, `--ghost`, `--danger` (thêm `--primary` để nền đỏ). `.k-icbtn`: `--ghost`, `--danger`.
- Cỡ: mặc định 40px, `--sm` 32px; màn cảm ứng luôn ≥ 44px. `.k-btn--block`: rộng hết hàng.
- Trạng thái: `disabled` (thẻ `<a>`: `aria-disabled="true"`), `.k-btn[aria-pressed=true]` nút bật / tắt (trang tự đổi giá trị),
  `aria-busy="true"` + `disabled` hiện vòng quay. `.k-icbtn[aria-pressed]` không đổi dáng (nút theme dùng nó).
- `.k-btns`: hàng nút có khoảng cách. `.k-btn-group[role=group][aria-label]`: nút dính liền; các nút có `aria-pressed` thì thành nhóm chọn một (dạng viên).
- Nhóm chọn một tự xuống dòng ở ≤ 760px. `.k-btn-group--wrap`: xuống dòng ở mọi bề rộng. `.k-btn-group--pairs`: hai nút một hàng ở ≤ 480px.
- Chọn một trong vài: `.k-btn-group`. Bật / tắt độc lập: `.k-btn[aria-pressed]` đứng riêng. Đừng dùng nút rời cho nhóm chọn một.
- `data-k-toggle` trên nút hoặc trên `.k-btn-group`: kit tự đổi `aria-pressed` và phát `k:toggle {el, value, pressed}` (`toggle.js`).
  Hình tự đổi `aria-pressed` bằng JS riêng thì đừng gắn.

### Dropdown — `dropdown.css`, `dropdown.js`

Ô chọn: mọi `<select>` của trang tự thành dropdown của kit (nút `role=combobox` + danh sách nổi `role=listbox`); `<select>` vẫn trong DOM, ẩn.
```html
<label class="k-control"><span class="k-control__label">Precision</span>
  <select class="k-select" name="precision" data-k-dropdown="search">
    <optgroup label="Float"><option value="2" selected>FP16</option></optgroup>
    <option value="1" data-hint="1 byte per weight">INT8</option><option value="0.5" disabled>INT4</option>
  </select></label>
```
- Mặc định bật, không cần thuộc tính. Giữ ô gốc của trình duyệt: `data-k-dropdown="off"` trên `<select>` hoặc phần tử bọc nó.
  Kit cũng bỏ qua `multiple` và `size > 1`.
- Select chèn sau khi tải (hình `V.ui`, nội dung JS): tự gắn trong cùng microtask (MutationObserver), không nhảy trang.
  Loader nạp module khi trang có `select`, `[data-k-menu]` hoặc `.k-viz`; trang khác tự dựng select bằng JS thì `KIT_NEEDS = ['dropdown']`.
- Thuộc tính trên `<select>`: `data-k-dropdown="search"` (ô lọc; chữ gợi ý ở `data-k-search="Filter…"`), `data-k-size="sm"` (nút 32px),
  `data-placeholder`. Trên `<option>`: `disabled`, `data-hint` (dòng phụ), `title`. `<optgroup label>` thành nhóm có tiêu đề.
- Sự kiện: chọn mục thì kit đặt `option.selected` (đúng mục dù trùng `value`), `<select>` phát `input` + `change`; form vẫn gửi `name=value`.
- Nút tự khớp với `<select>` khi JS gán `.value`, `.selectedIndex`, `option.selected` (kit bọc setter ở prototype), thêm / bớt / sửa `<option>`,
  đổi `disabled` / `hidden` / `label`, `form.reset()`. Không phát sự kiện, giống select gốc.
  Đường khác (vd. `option.defaultSelected` rồi reset tay): gọi `Kit.dropdown.sync(select)`.
- Tên đọc màn hình: `aria-label` của select, hoặc `.k-control__label` / `<label>` của nó. Bấm `<label>` bọc ngoài thì mở danh sách.
- Phím (nút `role=combobox`): ↓ ↑ Home End hoặc gõ chữ mở; khi mở: ↓ ↑ Home End PageUp PageDown, gõ chữ nhảy tới mục, Enter / Space chọn,
  Esc đóng không đổi, Tab chọn mục đang trỏ rồi đi tiếp. Có ô lọc thì focus vào ô lọc, ↓ ↑ Enter vẫn chạy.
  Bấm tiêu đề nhóm, thanh cuộn hay lề danh sách không lấy focus, phím vẫn chạy.
- Trong `<dialog>` đang mở (`.k-modal`): danh sách gắn vào chính dialog, vẫn chọn được bằng chuột / chạm.

Menu hành động (WAI-ARIA menu button):
```html
<div class="k-menu">
  <button class="k-btn" type="button" data-k-menu>Actions …chev…</button>
  <div class="k-menu__list">
    <button class="k-menu__item" type="button" data-value="copy">Copy link</button>
    <a class="k-menu__item" href="…">Open</a>
    <button class="k-menu__item" type="button" disabled>Archive</button>
    <hr class="k-menu__sep"><p class="k-menu__group">Danger zone</p>
    <button class="k-menu__item k-menu__item--danger" type="button" data-value="delete">Delete</button>
  </div>
</div>
```
- Kit gắn `role=menu` / `menuitem`, `aria-haspopup`, `aria-expanded`, `aria-controls`. Mục `disabled` bị bỏ qua khi đi phím.
- Chọn mục: `.k-menu` phát `k-menu` (bubbles, `detail {value, item}`; `value` = `data-value` hoặc chữ của mục) và `Kit.on('menu', …)`.
- Phím: ↓ / Enter / Space mở ở mục đầu, ↑ mở ở mục cuối; khi mở: ↓ ↑ (vòng), Home End, gõ chữ, Enter / Space chạy, Esc đóng về nút, Tab đóng.

Chung: danh sách nổi ở lớp trên cùng (popover), canh dưới nút, gần đáy màn (hoặc bàn phím ảo) thì lật lên; bấm ra ngoài đóng;
bấm lại nút mở thì chỉ đóng; cuộn thì đi theo nút (nút khuất thì đóng); đổi bề ngang cửa sổ thì đóng, đổi chiều cao thì đặt lại chỗ.
Mục và ô lọc cao ≥ 44px trên màn cảm ứng.
API: `Kit.dropdown.init(root)` (quét lại; thường không cần), `enhance(select)`, `sync(select)`, `menu(trigger)`, `close()`.

### Ô nhập — `controls.css`, `range.css`, `range.js`

`.k-input`, `.k-select`, `.k-range`; lưới `.k-controls` > `label.k-control` > `span.k-control__label` (+ `output`) và ô.
- `.k-controls` có lề và vạch trên để nằm dưới hình; đứng riêng ngoài hình: thêm `.k-controls--bare`.
- Số cột tự theo bề rộng: `style="--k-control-min: 140px"` đổi bề rộng nhỏ nhất của ô (mặc định 200px). Cố định cột: `.k-controls--2`, `.k-controls--3`.
- `span.k-control__hint` sau ô: gợi ý hoặc lời báo lỗi. Ô sai: `aria-invalid="true"`. `textarea.k-input`: ô nhiều dòng.
- `<select class="k-select">` thành dropdown của kit (mục Dropdown); `data-k-dropdown="off"` giữ ô gốc, khi đó `.k-select` tạo dáng (cao 40px như dropdown).
- Viền ô nhập, ô chọn, ô đánh dấu, ô ma trận: token `--line-strong` (≥ 3:1 với nền, WCAG 1.4.11). Nút phụ, lựa chọn quiz: `--line-btn`, nhẹ hơn.
  `--line`, `--line-2` chỉ cho vạch chia và viền khối.
- Thanh trượt nối bằng `V.bind` (mọi hình): `V.bind` tô phần đã kéo, ghi `<output>`, đặt `aria-valuetext`, đánh dấu `data-k-bound`.
- Thanh trượt chưa nối: `range.js` làm việc ấy khi kéo (chuột, chạm, phím): số theo số chữ số thập phân của `step`,
  đơn vị ở `data-k-unit="…"`; ghi vào `<output>` trong cùng `.k-control` nếu có. Trang tự lo số: `data-k-range="off"`.
  Thanh trượt chèn sau khi tải: tô lần đầu bằng `Kit.range.sync(input)` hoặc `Kit.range.init(root)`.
  Nhãn có `<output>` thì `<output>` thành control của nhãn: `range.js` đặt `aria-label` cho thanh trượt (chữ nhãn trừ số) và
  `aria-live="off"` cho `<output>` (số đã đọc qua `aria-valuetext`). Trong `.k-viz` việc này do `viz/mobile.js`.

### Ô đánh dấu, chọn một, công tắc — `choice.css` (chỉ CSS)

- `label.k-choice` > `input[type=checkbox|radio]` + `span` (`small`: dòng phụ). Công tắc: thêm `role="switch"` vào checkbox.
- Nhiều lựa chọn: `fieldset.k-choices` > `legend` + các `label`; `.k-choices--row`: một hàng.

### Khối code — `code-block.css`, `code-block.js`

- `div.k-codeblock[data-label="Python"] > pre > code`: thanh trên có nhãn và nút Copy. Đoạn không cần chép: `<pre><code>` trần.
- `Kit.codeBlock.create({label, text})` → Node; `Kit.codeBlock.copyButton(() => text)` → nút Copy.

### Trang tài liệu của kit — `specimen`, `token-sheet`, `section-index`

- `div.k-specimen[data-files][data-label] > markup`: bản chạy, thanh có tên file, nút HTML, nút Copy. `--plain`: không khung (mẫu đã là thẻ lớn).
  `data-snippet="off"`: bỏ phần HTML. Thuộc tính `data-demo-*` và phần tử `data-demo-only` không vào đoạn chép.
  `data-with="a.js b.js"`: file dữ liệu / JS mà mẫu cần, thành `<script src>` ở cuối đoạn chép.
- `div[data-k-tokens="--bg --ink"][data-kind="color|size|space|radius"]`: mẫu và giá trị thật của token.
- `nav[data-k-index][aria-label]`: mục lục nhóm, dựng từ `section.k-section--group` (h2) và các `section[id]` con (h3).
- `kit.html` chỉ dùng component của kit: không `<style>`, không class riêng. Thiếu gì thì thêm vào kit.

### Stepper — `stepper.css`, `stepper.js`

`div.k-stepper[aria-label]` > `ol.k-stepper__steps` > `li.k-stepper__step` (h4 + nội dung). Kit thêm vạch tiến độ, Previous / Show all /
Next, phím ← → (tắt khi Show all). Show all là nút bật / tắt: nhãn cố định, trạng thái ở `aria-pressed`. Nút đang focus bị khoá
(Next ở bước cuối) thì focus sang nút kia. Đồng bộ hình: `Kit.on('step', d => { if (d.el.id === 'my-stepper') draw(d.index); })`. `Kit.stepper.go(el, i)`.
Trong `figure.k-viz`: stepper phẳng, thành một hàng của khung hình (không viền riêng); mẫu: `kit.html#demo-arch`.
Khối bước giữ chỗ theo bước cao nhất: luôn luôn trong `.k-viz`; ngoài `.k-viz` chỉ khi các bước lệch nhau ≤ 96px.

### Thẻ bài báo — `paper-card.css`

`div.k-papers` > `article.k-paper` > `div.k-paper__year` (`<small>` hội nghị) + `div` > `h3.k-paper__title > a[target=_blank]`,
`p.k-paper__authors`, `p.k-paper__gist`, `div.k-paper__tags > span.k-chip`.

### Huy hiệu — `badge.css`, `badge.js`

`span.k-stars[data-stars="4"]` (`data-label` đổi chữ đọc màn hình), `.k-level`, `.k-chip` (`--accent`, `--outline`), `kbd.k-kbd`,
`span[data-k-readtime]` (giá trị là selector thì đếm khối tổ tiên gần nhất khớp nó, mặc định cả `.k-article`).

### Tự kiểm — `quiz.css`, `quiz.js`

`div.k-quiz` > `p.k-quiz__q`, `ul.k-quiz__opts > li > button.k-quiz__opt` (đáp án đúng có `data-correct`), `div.k-quiz__explain`.
Trong `button.k-quiz__opt` viết chữ và `$…$` thẳng, không cần bọc `span`: nút là khối thường nên chữ lẫn công thức xuống dòng tự nhiên.
Trả lời xong các lựa chọn bị khoá, focus sang dòng kết quả `.k-quiz__verdict` (`tabindex=-1`) đầu phần giải thích.

### Lưới thẻ, chuyển chương — `card-grid.css`, `card-grid.js`, `pager.css`, `pager.js`

- `div[data-k-roadmap]`: lộ trình từ `window.COURSE`. `div[data-k-collection]`: thẻ page từ `window.HUB`;
  `data-k-collection="<mục>"` chỉ lấy page có `section` bằng mục đó, để trống thì lấy hết.
- `nav.k-pager[data-k-pager]`: để trống, kit điền Previous / Next (chương đầu: ← Course; chương cuối: Finish → về trang khoá). Viết tay: `a.k-pager__prev`, `a.k-pager__next` > `span` + `b`.

### Trang chủ — `hub.css`, `hub.js`

```html
<div data-k-hub><header class="k-hub__hero"><h1>…<em>…</em></h1></header></div>   <!-- cả danh mục, từ window.HUB; đầu trang tuỳ chọn -->
<div class="k-hub__search" data-k-hub-search></div>   <!-- chỗ đặt ô tìm trong .k-nav__in; thiếu thì ô tìm nằm đầu khối -->
<div data-k-hub data-k-hub-keys="off"></div>          <!-- không bắt phím của trang -->
```
- Bố cục: khu (`zones`) → mục (`sections`) → môn (`subject`) → mỗi page một hàng (phím trái, tên và chữ phải). Khu đầu nằm trong khung xanh.
  Mỗi mục là một `section` có đúng `id` của mục, có số thứ tự và số page (tự tính). Mục có `subject` rộng hai cột, một môn không bị cắt đôi.
- Theo bề rộng của chính khối: < 640px một cột; từ 640px hàng xếp hai cột trong mỗi mục; từ 900px các mục đứng cạnh nhau (tối đa ba cột);
  từ 1040px khu có môn học cũng vậy. Mục lục: < 900px là thanh viên dính dưới thanh trên, tô mục đang xem; từ 900px chia cột theo khu ở đầu trang.
- Chế độ xem: Simple (mặc định) là một dòng tên + `hint`, ẩn mô tả khu và mục; mô tả page hiện bên cạnh hàng khi rê chuột hoặc focus bàn phím.
  Detailed ghi mô tả dưới tên. Lưu ở `localStorage['papers-view']`. Màn cảm ứng không có khung mô tả, đọc mô tả bằng Detailed.
  Đổi chế độ giữa trang: hàng đang đọc đứng yên. Thiếu chỗ cho tên + hint trên một dòng thì hint xuống dưới, đổi cả trang cùng lúc (mốc ở `hub.css`).
- Hình của page (`art`) nằm dưới hàng, bấm cũng mở page; rê vào hàng hoặc hình thì cung vẽ lại từ token đang hỏi. Cung hiện dần qua mask (`.k-hub__pen`):
  đừng đặt dash thẳng lên `.k-hub__arc`, vì `non-scaling-stroke` làm dash lặp lại khi svg phóng to.
- Tìm: không phân biệt hoa thường và dấu (đ = d), mọi từ phải khớp, trên title, desc, tags, kind, khu, section, subject, `keywords`.
  Từ dưới 3 chữ cái phải khớp nguyên một từ; không có kết quả thì nới thành đầu từ. Xếp hạng: title, rồi tags / kind / môn / mục, rồi desc, rồi `keywords`.
  Chương của khoá (`course`) chỉ có trong kết quả tìm.
- Phím: `/`, Ctrl / ⌘ + K vào ô tìm; ↑ ↓ chọn, Enter mở; Esc xoá rồi rời ô; `key` mở page; `v` đổi chế độ xem; `?` mở bảng phím tắt.
  Không chạy khi đang gõ, giữ Ctrl / ⌘ / Alt, bộ gõ đang ghép chữ, phím lặp, hoặc có `<dialog>` đang mở.
- Page có `section` lạ hoặc thiếu vào mục "Other" cuối trang; phím trùng thì mục sau mất phím. Cả hai báo ở console.

## Dữ liệu của page

### Glossary

Hai tầng: base (`glossary/common-terms.js`, chung cả repo) và page (của từng page). Page thắng khi trùng khoá.

```js
// <page>/glossary.js — nạp bằng <script src="…/glossary.js"></script>, trước hay sau kit.js đều được
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'kv-cache': {
    en: 'KV Cache',                         // tên hiển thị, tiếng Anh
    vi: 'Bộ nhớ đệm Key–Value',             // tên tiếng Việt (tuỳ chọn)
    short: 'Một, hai câu ai cũng hiểu.',    // chữ thường; được dùng $TeX$
    more: 'Ý sâu hơn cho người đã biết.',   // tuỳ chọn
    link: 'chapters/10-inference-efficiency.html#kv-cache',  // tuỳ chọn, tính từ COURSE.root (không có COURSE: gốc repo)
    aliases: ['KV caching']                 // chữ khác cùng trỏ về mục này
  }
});
```
- Khoá: chữ thường, nối `-` (kit chuẩn hoá bằng `Kit.slug`, bỏ phần trong ngoặc).
- Chỉ trường tên kết thúc `_html` (`short_html`, `more_html`) được đưa vào `innerHTML`.
- Sau khi kit sẵn sàng có thể gọi `Kit.glossary.add({...})`. Tra: `Kit.glossary.get(key)`, `all()`.

### Course data (`window.COURSE`)

```js
window.COURSE = {
  root: new URL('.', document.currentScript.src).href,  // thư mục của khoá; mọi href tính từ đây
  home: 'index.html', title: 'LLM Foundations',
  parts: [{ id: 'learn', title: 'How networks learn', desc: '…' }],
  chapters: [{ num: '01', slug: 'neural-network', part: 'learn', href: 'chapters/01-neural-network.html',
               title: 'Neural Network', vi: 'Mạng nơ-ron', blurb: '…', stars: 5, ready: true, tags: [] }]
};
```
`ready: false`: thẻ viền đứt, không bấm được, pager bỏ qua.

### Hub data (`window.HUB`, `data/collection.js`)

```js
window.HUB = {
  root: new URL('../', document.currentScript.src).href,     // gốc repo; mọi href tính từ đây
  zones: [{ id: 'beyond-class', title: 'Beyond class', desc: '…' }],                         // khu; bỏ trống thì mọi mục chung một khu không nhãn
  sections: [{ id: 'master-thesis', zone: 'beyond-class', title: 'Master\'s Thesis', desc: '…', keywords: '…' }],   // thứ tự = thứ tự trên trang
  pages: [{ section: 'master-thesis', href: 'pages/x.html', kind: 'Guide', title: 'X', desc: '…',            // bắt buộc
            key: 'x', short: '…', hint: '…', subject: '…', tags: [], keywords: '…', course: 'x/course.js', art: {…}, ready: true }]
};
```
- `section` bỏ trống = `main` (chưa khai mục `main` thì page vào "Other"). `zone` bỏ trống hoặc lạ: mục vào khu cuối. `subject`: gom page cùng môn.
- `hint`: vài chữ cùng dòng với tên ở chế độ Simple, tối đa 22 ký tự, nói bên trong có gì. `key`: một chữ / số, không trùng, trừ `v`.
- `short`: tên trên hàng, là một phần của `title`; đứng dưới tên mục, tên môn nên không cần lặp lại chúng. Tìm kiếm và khung mô tả dùng `title`.
- `keywords` (page, section), `tags`: từ khoá ẩn cho ô tìm. `course`: file `window.COURSE` để tìm được từng chương. `ready: false`: không bấm được, không có phím.
- `art`: hình dưới hàng, mỗi mục nhiều nhất một page có. `{ kind: 'attention', tokens: […], from: <chỉ số token đang hỏi>, weights: […], caption: '…' }`
  (`caption` hiện ở chế độ Detailed); loại khác thì thêm hàm vào `ART` của `hub.js`.

## Kit.viz

Màu luôn đọc từ token, nên vẽ lại trong `V.onTheme(fn)` là đủ cho dark mode.

| File | Hàm |
|---|---|
| `theme-colors.js` | `colors()`, `series(i)`, `rgb(css)`, `mix(a, b, t)`, `seq(t)`, `div(t)`, `inkOn(bg)`, `onTheme(fn)` |
| `svg.js` | `svg(box, {w, h, label})`, `el(tag, attrs, parent)`, `text(p, x, y, s, attrs)`, `clear(n)`, `defs(svg)`, `canvas(box, {h})`, `tip(stage)`, `point(svg, e)` (toạ độ chuột → viewBox) |
| `scale.js` | `linear(domain, range)` (`.invert`, `.ticks`), `band(n, range, pad)`, `ticks(a, b, n)` |
| `scale-log.js` | `log(domain, range)` thang log10 (`.invert`, `.ticks()` các bậc 10, `.minor()` 2…9 × 10^k) |
| `axis.js` | `frame(svg, {m})`, `axes(svg, {x, y, frame, xTicks, yTicks, fmtX, fmtY, xLabel, yLabel, grid, xMinor, yMinor})`, `fmt(v, digits)`; `xMinor: true` lấy `x.minor()` |
| `format.js` | `compact(x, digits)`: 1e9 → `1B`, 3.22e10 → `32.2B`, 1.4e12 → `1.4T` |
| `plot-line.js` | `path(pts, x, y)`, `line(parent, pts, {x, y, color, width, dash, area})`, `circle(parent, cx, cy, {r, color, ring})` (chấm tròn), `fn(f, [a, b], n)` |
| `bar.js` | `bars(box, values, {labels, max, fmt, highlight})` → `{update(values)}` |
| `grouped-bars.js` | `groupedBars(parent, groups, {band, y, base, gap, rx, attrs(i, j, v)})` → `{rects, x(i, j), w}` — cột đứng, mỗi nhóm K chuỗi |
| `heatmap.js` | `heatmap(box, M, {rows, cols, min, max, diverging, values, cell, maxW, fmt, onHover, onLeave, onClick})` → `{update(M), focus(r, c)}`; ô `null` / `±Infinity` = bị che (kẻ đứt, không số); `focus(r)` khung quanh cả hàng, `focus(null)` bỏ |
| `arcs.js` | `arcs(box, tokens, {gap, h, maxW, fontSize, label})` → `{update(from, weights, {values, min}), onPick(fn)}` — cung từ token `from`, dày theo weight; số trên cung tự tránh cung khác, luôn gần cung của nó nhất |
| `matrix.js` | `matrix(box, M, {name, rows, cols, editable, step, digits, fit, onChange})` → `{get(), set(M), mark(r, c, cls)}` — bảng HTML có ngoặc, CSS ở `matrix.css`; `fit: true`: ô hẹp lại theo khung; không có `rows` thì không có cột nhãn |
| `slider-bind.js` | `bind(input, fn, {output, fmt})` → `{get, set}`, `control(parent, {label, min, max, step, value, onInput})` |
| `animate.js` | `loop(fn(dt, t), el)` → `{start, stop, toggle, running}` (có `el` thì tạm dừng khi `el` bị ẩn), `tween(from, to, ms, fn)`, `ease`, `reduced` |
| `numeric.js` | `softmax(z, T)`, `dot(a, b)` (tích vô hướng), `matvec`, `matmul`, `transpose`, `rng(seed)`, `randn(rng)`, `range`, `sum`, `argmax`, `round` |
| `marker.js` | `arrow(svg, {color, size, orient})` → `'url(#id)'` cho `marker-end` / `marker-start` |
| `clip.js` | `clip(svg, frame \| {x, y, width, height}, parent)` → `<g>` bị cắt trong vùng vẽ, gắn vào DOM lúc gọi |
| `resize.js` | `onResize(el, fn(w), {min, measure, key})` → vẽ lại khi bề rộng đổi > `min` px (mặc định 4), hoặc khi `key(w)` đổi (ví dụ `w < 520`) |
| `hold.js` | `hold(el \| [el], worst)` → `{update()}`: giữ `min-height` theo trạng thái cao nhất, tự đo lại khi đổi bề rộng và khi font nạp xong |
| `ui.js` | `ui(fig, {head, ui, …})` dựng điều khiển vào chỗ trống của khối viz; `ui.btns(list)`, `ui.range(o)` (`label`: chữ hoặc Node), `ui.controls(list)`, `ui.readouts(pairs)`, `ui.lit(h-literal)`, `ui.text(fig, key)` (lời trong trường `texts` của khối viz) |
| `mobile.js` | `minFont(svg, {px: 11, base: 11, max: 1.6})` → `{k(), update(), stop()}`: đặt `--k-fk` trên svg để chữ cỡ `base` hiện ≥ `px` px (kẹp `max`); cũng bật bằng `V.svg(box, {…, minFont: true})` hoặc `data-k-minfont` trên svg / figure. `fontK(svg)` → hệ số đang áp. `dock(figure)` (kit tự gọi; gọi lại sau khi thêm `.k-controls`), `a11y(figure)` |

Lưu ý: rect của heatmap mang `data-r` / `data-c`; điều khiển của trang đừng đặt tên `data-r`, `data-c` (bộ chọn `[data-c]` sẽ trúng ô).
Chữ, vạch trong SVG: class `k-t-muted`, `k-t-strong`, `k-t-mono`, `k-t-halo` (viền nền quanh chữ đè lên đường), `k-axis`, `k-grid`, `k-node`,
`k-edge`, `k-cell`; không ghi mã màu.
Chữ SVG trên điện thoại (≥ 11px thật):
1. Tốt nhất: vẽ lại ở bề rộng thật — `V.onResize(stage, w => draw(w))`, viewBox rộng đúng `w` (1 đơn vị = 1px), bố cục hẹp khi `w < 520`.
2. Lưới an toàn: `V.minFont(svg)` / `minFont: true` / `data-k-minfont`. CSS nhân cỡ chữ của `.k-svg text` (12), `.k-t-muted`, `.k-t-mono`,
   `.k-axis text` (11), `.k-arc-val` (12) với `--k-fk`. `.k-t-fixed`: chữ không phóng (số trong ô heatmap). Cỡ chữ inline
   (`style="font-size:13px"`) không được nhân: dùng class hoặc `calc(13px * var(--k-fk, 1))`. Bật xong thì xem ảnh 390px, dời nhãn chồng nhau
   (JS đo chữ thì nhân với `V.fontK(svg)`).

### Hình dựng sẵn trong `Kit.viz`

- Vẽ thứ có trong bảng thì gọi helper, đừng vẽ tay trong trang.
- `V.innerW(stage)` cho bề rộng viewBox; vẽ lại bằng `V.onResize`; chữ khi ấy luôn ≥ 11px (kèm `minFont: true`).
- Màu truyền vào là token CSS (`'var(--c1)'`), nên đổi theme không phải vẽ lại.
- Mọi nhãn của một hình đưa vào một lần gọi (`V.labels`, `V.scatter`, `V.graph`) thì chúng mới tránh được nhau.
- Chú giải là `V.legend` (HTML dưới hình), không vẽ chú giải trong SVG.
- Số âm in bằng "−": `V.fmt` và nhãn trục tự làm; chuỗi tự ghép thì bọc `V.minus(s)`.
- Tìm loại hình: `kit.html`, mục Visualization (lưới hình thu nhỏ); mã: `demo/viz-gallery.js`, `demo/viz-demo.js`.

| Helper | Dùng cho | File |
|---|---|---|
| `V.graph(svg, nodes, edges, {arrow, box})` | mạng neuron, computational graph, định tuyến token → expert | `graph.js` |
| `V.scatter(parent, points, {x, y, step, onMove, segs})` | chấm có tên, kéo 2-D hoặc trên trục số (`drag: 'x'`) | `scatter.js` |
| `V.labels(parent, items, {box, boxes, segs})`, `V.label(parent, x, y, text, o)` | nhãn tự tránh, kẹp trong khung | `label.js` |
| `V.segs(points, x, y, width)` | biến đường cong thành vật cản cho nhãn | `label.js` |
| `V.legend(parent, [{label, kind, color}])` | chú giải đúng nét (line, dash, dot, diamond, band, hatch…) | `legend.js` |
| `V.marker(parent, kind, cx, cy, {r, color})` | chấm ●, ○, ■, □, ◆, ★ | `marker.js` |
| `V.vector(parent, x1, y1, x2, y2, {color, from, to})` | mũi tên vector, bỏ qua khi quá ngắn | `marker.js` |
| `V.cursor(svg, {x, frame, onMove})` | vạch đọc số theo chuột, ngón tay | `cursor.js` |
| `V.region(parent, [a, b], {x, frame, hatch})` | dải nhạt, vùng ngoại suy gạch chéo | `region.js` |
| `V.refLine(parent, v, {y, frame, label})` | vạch tham chiếu | `region.js` |
| `V.boundary(parent, [a, b, c], {x, y, frame})` | đường thẳng a·x + b·y + c = 0 | `region.js` |
| `V.field(parent, f, {x, y, frame})` | nền vùng quyết định 2-D | `field.js` |
| `V.tangent(parent, f, a, {x, y, frame, slope})` | tiếp tuyến đã cắt trong khung | `tangent.js` |
| `V.windowGrid(box, M, {win, gray, onMove})` | kernel trượt trên ảnh, feature map có ô chọn | `window-grid.js` |
| `V.stride(box, {n, k, p, s})` | dải ô stride, padding | `stride.js` |
| `V.logBars(parent, values, {x0, x1, y, layers, skip})`, `V.pow10(n)`, `V.put(el, text)` | cột theo layer trên trục log; `pow10`: chữ "10⁻⁸" cho SVG; `put`: ghi readout, số mũ thành `<sup>` cho dễ đọc | `log-bars.js` |
| `V.numberLine(parent, {x, y, ticks})`, `V.mapArrows(parent, values, f, o)` | trục số, ánh xạ z → x | `map-axis.js` |
| `V.arch.box / arrow / add / res / group / col / build / mark / link` | sơ đồ khối `.k-arch` theo stepper | `arch.js` |
| `V.rank(parent, items, {onChange, perCol})` | danh sách xếp hạng ↑ ↓; `perCol: 5`: quá 5 mục thì sang cột mới ở màn rộng | `rank.js` |
| `V.clipSeg(seg, frame)`, `V.normal(x, mu, s)`, `V.innerW(el)`, `V.onFontK(svg, node, fn)` | phần tính dùng chung | `clip`, `numeric`, `resize`, `mobile` |

Đồ thị; vá trạng thái tại chỗ, node đang focus không mất focus:

```js
const g = V.graph(svg, [{ id: 'x', x: 40, y: 60, text: '2', sub: 'x', io: true, onClick: flip }, { id: 'h', x: 240, y: 60, sub: 'h' }],
  [{ from: 'x', to: 'h', weight: -1.5 }]);
g.update({ nodes: { h: { text: '3', on: true } }, edges: { 'x-h': { weight: 0.5, dim: false } } });
```

Chấm kéo được; helper không giữ toạ độ, trang sửa dữ liệu của mình rồi gọi `update`:

```js
const s = V.scatter(svg, pts, { x, y, step: 0.1, onMove: (id, px, py) => { P[id] = [px, py]; s.update(points()); } });
```

Giữ chỗ; hình vẽ lại theo bề rộng thì đăng ký `V.onResize` trước, gọi `V.hold` sau:

```js
V.hold(readouts, { pos: 'row 3, col 3 · 9 / 9' });               // theo data-k: chữ dài nhất của từng dd
V.hold(note, ['short', 'the longest sentence']);                 // phần tử chỉ có chữ
V.hold([legend, box], (snap) => { all.forEach((s) => { paint(s); snap(); }); paint(now); });   // phải vẽ thử
```

Đường cong, con trỏ, chú giải:

```js
const cur = V.cursor(svg, { x, frame: f, onMove: (v) => slider.set(v) });
cur.set(n, [{ y: y(L(n)), color: 'var(--c1)' }]);
V.legend(stage, [{ label: 'fit', kind: 'line' }, { label: 'beyond the data', kind: 'hatch', color: 'ink-3' }]);
```

Sơ đồ khối theo bước:

```js
const A = V.arch, root = A.build([A.col('Decoder', [A.box('Tokens', { io: true, step: 1 }), A.arrow(), A.res([A.box('FFN', { step: 2 }), A.arrow(), A.add(2)])])]);
stage.append(root);
Kit.on('step', (d) => { if (d.el === stepper) A.mark(root, d.index + 1); });
```

- Tên trục Y dài hoặc số trục rộng: tăng `m.l`; thiếu chỗ thì `V.axes` tự đặt tên nằm ngang phía trên (chừa `m.t` ≥ 20).
- `V.heatmap`: nhãn cột dài hơn ô thì tự nghiêng 45°. `colLabels: false`: không in nhãn cột, khi `V.arcs` ngay trên đã có hàng token.
- `V.arch.link(root, a, b, {fromAt, toAt})`: điểm neo `'top'`, `'middle'` (mặc định), `'bottom'`.
- `V.arch.link` ẩn khi các cột xếp dọc trên điện thoại: ghi quan hệ ấy cả bằng chữ trong `note`.

### Class HTML đi kèm (`css/components/viz-marks.css`)

| Class | Là gì |
|---|---|
| `.k-token.is-new` / `.is-active` / `.is-cached` / `.is-off` | token vừa tạo hoặc vừa gộp / đang tính / đọc từ cache / bị bỏ. Đang chọn: `aria-pressed` |
| `.k-prompt > p.k-prompt-line > span + span.k-prompt-line__tag` | thẻ prompt; `--test`: dòng model viết tiếp |
| `.k-rank` | do `V.rank` dựng |
| `.k-swatch--dash`, `--dotted`, `--area`, `--band`, `--hatch`, `--masked`, `--ring`, `--square`, `--box`, `--diamond`, `--star` | mẫu nét của chú giải |
