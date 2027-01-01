# `common/ui/` — UI kit dùng chung

Bản tra cứu: cách gắn kit, rồi HTML, thuộc tính, hàm JS của từng component.

Dùng được ở trang nằm sâu bao nhiêu cấp cũng được. Không build. Thư viện, font ngoài chỉ nạp qua `Kit.lib` / `Kit.font` (mục External libraries).

- Đọc file này thành trang: [`kit-reference.html`](kit-reference.html) (tìm theo tên component, hàm, class).
- Mẫu chạy thật của từng component: [`kit.html`](kit.html).
- Định dạng file nội dung JSON: [`CONTENT-SCHEMA.md`](CONTENT-SCHEMA.md).
- Lệnh kiểm: mục [Tools](#tools).
- Khuôn trang: [`templates/page.html`](templates/page.html) (page một file), [`templates/chapter.html`](templates/chapter.html) (chương).

## Setup <!-- #setup -->

Demo: [kit.html#setup](kit.html#setup)

```html
<!-- trong <head>; đường dẫn tương đối tới kit, ví dụ cho trang nằm ở course/chapters/ -->
<link rel="stylesheet" href="../../common/ui/kit.css">
<script src="../../common/ui/kit.js"></script>
```

- Hai dòng là đủ. `kit.js` tự định vị (`document.currentScript.src`) rồi nạp mọi thứ khác tương đối với chính nó.
- Đặt `kit.js` trong `<head>`, không `defer`: file nhỏ, chỉ áp theme đã lưu rồi chờ DOM. Có `defer` vẫn chạy, chỉ có thể chớp màu
  khi người dùng đã chọn theme khác hệ điều hành.
- Đưa kit sang repo khác: chép nguyên thư mục này, đặt ở đâu cũng được. `kit.html`, `kits/` và công cụ trong `tools/` (cần Node, Playwright) chạy ngay. Phải sửa:
  - link về trang chủ (`../../index.html`, `../../../index.html`) trong các trang mẫu
  - tên site và đường dẫn trong `templates/`
  - `data-k-md-source` trong `kit-reference.html`
  - tên file luật trong dòng "Đọc:" của `tools/lint.cjs`: luật nội dung và cách dựng trang do repo chứa kit tự viết
  - đường `common/ui/` trong tài liệu, nếu đặt chỗ khác
  - dùng Claude Code thì chép thêm `.claude/skills/ui-kit/`; bỏ dòng trỏ tới skill `build-page`, sửa danh sách thư mục trong `description`
- Không dùng đường dẫn tuyệt đối `/…`: site có thể nằm trong một thư mục con (GitHub Pages: `/<tên repo>/`).
- Chạy ở máy: `python3 -m http.server` ở gốc repo, mở `http://localhost:8000/`. Trang có `data-k-content` (nội dung ở JSON) cần HTTP;
  trang không có thì `file://` cũng chạy (module là script thường).

## Page JavaScript <!-- #page-js -->

```html
<script>
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    // chạy sau khi mọi module của trang đã init; đặt trước hay sau kit.js đều được
  });
</script>
```

API chung, nạp cùng `kit.js` (`js/core/`):

| Group | Functions |
|---|---|
| DOM, chuỗi | `Kit.$`, `Kit.$$`, `Kit.h(tag, attrs, children)`, `Kit.slug`, `Kit.uid`, `Kit.clamp`, `Kit.icon(name)` |
| Điểm ảnh thật | `Kit.px(v)`: tròn xuống số nguyên điểm ảnh; `Kit.snap(svg, bước \| [ngang, dọc])`: thu svg chút ít để bước lặp của ô đúng số nguyên điểm ảnh; `--px` (CSS): một điểm ảnh, khe viết `round(up, 3px, var(--px))` |
| Đường dẫn, nạp file | `Kit.url(rel)` (tính từ `common/ui/`), `Kit.root` (gốc repo), `Kit.loadScript`, `Kit.loadCss`, `Kit.isCurrent(href)` |
| Sự kiện | `Kit.on(name, fn)`, `Kit.emit(name, detail)` |
| `localStorage` | `Kit.store.get/set/remove` |
| Module | `Kit.define`, `Kit.use`, `Kit.ready` |
| Thư viện, font ngoài | `Kit.lib(name)`, `Kit.libs`, `Kit.font(name)` |

Sự kiện nghe bằng `Kit.on(name, fn)`:

| Name | `detail` |
|---|---|
| `theme` | `{dark}` |
| `step` | `{index, total, el, initial}`; `initial: true` khi stepper vừa dựng, chưa ai bấm |
| `tabs` | `{index, el}` |
| `toggle` | `{el, value, pressed}` |
| `modal` | `{open, el}` |
| `menu` | `{value, item, menu}` |
| `gallery` | `{open, id, view}` |
| `data-figure` | `{el}` |
| `tree` | `{type: 'select' \| 'toggle' \| 'check', el, item, path, value, open, checked}` |
| `sidebar` | `{el, open, narrow, width}` |
| `content-ready` | `{mount, data}` |
| `markdown-ready` | `{mount}` |
| `mount` | `{root}` |
| `ready` | `{modules}` |

- `Kit.anchor.returned()`: trong `hashchange`, `true` là hash đổi vì Back, Forward; khi ấy chỉ khôi phục lựa chọn, kit tự đưa trang về chỗ đọc cũ.
- `Kit.anchor.settle()`: canh lại đích `#neo` (gọi sau khi tự chèn nội dung lớn phía trên đích lúc tải).
- `Kit.mount(root)`: chèn thêm HTML sau khi trang tải (popup, `<template>`) thì gọi hàm này lúc `root` đã hiện; kit nạp module còn thiếu,
  dựng component trong `root`, rồi phát `mount`.
- `Kit.prepare(root)`: chỉ nạp sẵn module mà `root` sẽ cần.

## Loader: markup → module <!-- #loader -->

`js/core/loader.js` giữ `MANIFEST`. Lúc DOM sẵn sàng, nó quét trang và chỉ nạp module có selector khớp, theo đúng thứ tự dòng.

| Module | Loaded when the page has | File |
|---|---|---|
| content | `[data-k-content]` — chạy **trước** khi quét: tải JSON, dựng nội dung, rồi mới quét các dòng dưới | `js/components/content.js` |
| markdown | `[data-k-markdown]` | `js/components/markdown.js` |
| code-block | `.k-codeblock` | `js/components/code-block.js` |
| specimen | `.k-specimen` — trước mọi component khác, để chép HTML khi chưa ai dựng gì | `js/components/code-block.js`, `js/components/specimen.js` |
| preview | `[data-k-preview]` | `js/components/preview.js` |
| section-index | `[data-k-index]` | `js/components/section-index.js` |
| theme | luôn | `js/components/theme.js` |
| glossary | `.term`, `[data-term]`, `[data-k-glossary-list]` | `glossary/core.js`, `glossary/common-terms.js` |
| math | `.k-formula`, `.k-math`, `[data-k-math]`, hoặc chữ có `$…$`, `\(…\)`, `\[…\]` | `js/components/math.js` |
| modal | `dialog.k-modal`, `[data-k-open]`, `[data-k-toc]` | `js/components/modal.js` |
| gallery | `[data-k-gallery]` | `js/components/gallery-thumbs.js`, `js/components/gallery.js` |
| ui-thumbs | `[data-k-gallery]`, `[data-k-index=tiles]` | `js/components/gallery-thumbs.js`, `js/components/ui-thumbs.js` |
| search | `.k-search` | `js/components/search.js` |
| gallery-find | `[data-k-gallery-find]` | `js/components/gallery-find.js` |
| nav | `.k-nav` | `js/components/nav.js` |
| scroll-progress | `.k-progress`, `.k-fab`, `[data-k-toc]` | `js/components/scroll-progress.js` |
| toc | `[data-k-toc]` | `js/components/toc.js` |
| cover | `[data-k-cover]`; `[data-k-hub]` nạp kèm | `js/components/cover.js` |
| read-mark | `[data-k-read-mark]` | `js/components/read-mark.js` |
| sidebar | `.k-sidebar`, `.k-sidenav`; trang có cột trái thì chạy ngay khi DOM sẵn sàng, trước nội dung JSON | `js/components/sidebar.js` |
| tree | `.k-tree` | `js/components/tree.js` |
| tooltip | `.term`, `[data-term]`, `[data-tip]` | `js/components/tooltip.js` |
| footnotes | `.k-cite` | `js/components/footnotes.js` |
| figure | `.k-figure` | `js/components/figure.js` |
| before-after | `.k-ba` | `js/components/before-after.js` |
| media | `.k-media` | `js/components/media.js` |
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
| exercise | `.k-exercise`; phần chung của các bài tập dưới | `js/components/exercise.js` |
| multi, numeric, match, cloze | `.k-multi`, `.k-numeric`, `.k-match`, `.k-cloze` | `js/components/<tên>.js` |
| order | `.k-order` | `js/components/order.js`, `js/viz/rank.js` |
| flashcards | `.k-flash` | `js/components/flashcards.js` |
| badge | `.k-stars`, `[data-k-readtime]` | `js/components/badge.js` |
| data-figure | `figure.k-viz > script[type="application/json"]`: hình dựng từ dữ liệu | `js/components/data-figure.js` |
| labelled | `.k-labelled` | `js/components/labelled.js` |
| data-check | `.k-data-check` | `js/components/data-check.js` |
| contract | `.k-contract`; `uml-map`, `uml-class` có `contract` | `js/components/contract.js` |
| uml-devices | hình các máy của `uml-*` | `js/components/uml-devices.js` |
| uml-base | phần chung của `uml-*` | `js/components/uml-base.js` |
| uml-map | `.k-uml-map` | `js/components/uml-map.js` |
| uml-usecase | `.k-uml-usecase` | `js/components/uml-usecase.js` |
| uml-sequence | `.k-uml-sequence` | `js/components/uml-sequence.js` |
| uml-activity | `.k-uml-activity` | `js/components/uml-activity.js` |
| uml-decision | `.k-uml-decision` | `js/components/uml-decision.js` |
| uml-state | `.k-uml-state` | `js/components/uml-state.js` |
| uml-class | `.k-uml-class` | `js/components/uml-class.js` |
| uml-layers | `.k-uml-layers` | `js/components/uml-layers.js` |
| field-switch | `[data-k-fields]` | `js/components/field-switch.js` |
| lang-switch | `[data-k-lang]`; trang có `html[data-k-langs]` thì chạy ngay khi DOM sẵn sàng, trước nội dung JSON | `js/components/lang-switch.js` |
| card-grid | `[data-k-roadmap]`, `[data-k-collection]` | `js/components/card-grid.js` |
| hub | `[data-k-hub]` | `js/components/hub.js` |
| pager | `[data-k-pager]` | `js/components/pager.js` |
| viz | `.k-viz`, `[data-k-viz]` | `js/viz/*.js` |
| chart | `[data-k-chart]` | `js/components/chart.js` |

Trang dựng markup bằng JS sau khi tải (nên bộ quét không thấy) thì ép nạp: `window.KIT_NEEDS = ['viz', 'tabs']` trước `kit.js`,
hoặc `Kit.use('tabs')` (trả Promise).

Thêm module: viết `js/components/<tên>.js` gọi `Kit.define('<tên>', Kit => ({ init() {…}, …api }))`, thêm một dòng vào `MANIFEST`.
Các file khác phải sửa kèm: [`COMPONENT-GUIDE.md`](COMPONENT-GUIDE.md), mục Thêm component chung.

Component của một ngành không khai ở đây: xem [Field kits](#field-kits).

## Field kits <!-- #field-kits -->

Demo: [kits/biology.html](kits/biology.html)

Bộ theo ngành: `common/ui/fields/<ngành>/`, chỉ chứa component đặc thù của ngành. Nút, thẻ, bảng, mục lục… vẫn lấy ở bộ chung. Trang dùng thì thêm hai dòng dưới `kit.css`, `kit.js`:

```html
<link rel="stylesheet" href="../common/ui/fields/biology/kit.css">
<script src="../common/ui/fields/biology/kit.js"></script>
```

| File | Role |
|---|---|
| `fields/<ngành>/kit.js` | khai module vào `window.KIT_FIELDS`: `{field, prefix, src, modules, thumbs}`; mỗi tên → `js/<tên>.js`, nạp khi trang có `.k-<prefix>-<tên>` |
| `fields/<ngành>/kit.css` | `@import` từng `css/<tên>.css` |
| `fields/<ngành>/js/thumbs.js` | hình thu nhỏ, `Kit.thumbs.add(d => ({…}))` với bộ hàm vẽ của `gallery-thumbs.js` |
| `fields/<ngành>/README.md` | tài liệu; đọc ở `kit-reference.html?field=<ngành>` |
| `kits/<ngành>.html`, `kits/data/<ngành>.json` | trang mẫu và chữ của bài mẫu |

Thêm một ngành, thêm component ngành: [`COMPONENT-GUIDE.md`](COMPONENT-GUIDE.md), mục Bộ ngành.

- `<nav data-k-fields></nav>`: nút chuyển ngành, con đầu của `.k-article`. `data-k-fields="reference"`: link sang tài liệu của ngành.

### Figures from data — `data-figure.css`, `data-figure.js` <!-- #data-figure -->

Khung chung của mọi component nhận dữ liệu người dùng. Trang chỉ viết JSON trong `figure`; sửa JSON là đổi hình.

```html
<figure class="k-viz k-bio-punnett">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Punnett square</span>Aa × Aa</h3></header>
  <script type="application/json">{ "parents": ["Aa", "Aa"] }</script>
  <figcaption class="k-viz__caption">Đọc hình thế nào.</figcaption>
</figure>
```

- Trong file nội dung JSON: khối [`data-figure`](CONTENT-SCHEMA.md#data-figure).
- Chỗ giữ trước khi dựng: `--k-reserve` trên class của component, hoặc `style="--k-reserve: 480px"` trên `figure`.
- Dữ liệu sai: hiện khung báo trong hình, console có lỗi. Sai `name`, quên gắn bộ ngành: khung trống; `lint.cjs`, `ui-audit.cjs` báo.

| `f.…` | Output |
|---|---|
| `f.data`, `f.stage`, `f.fig` | JSON đã đọc, sân khấu, figure |
| `f.draw(fn(w), {min, max})` | vẽ ngay và vẽ lại khi bề rộng đổi; `w` là px thật, dùng làm bề rộng viewBox |
| `f.info([{title, tag, text}], hint)` | vùng chữ dưới hình, cao bằng mục dài nhất; `.show(i)`, `.show(null)` |
| `f.choice({label, options, value, onChange})` | nhóm chọn một, có `.set(v)` |
| `f.toggle({label, on, onChange})` | nút bật / tắt, có `.set(bool)` |
| `f.hot(g, {label, on, pressed, x, y, w, h})` | phần tử SVG bấm được bằng chuột, chạm, phím; `x, y, w, h`: tâm và cỡ vùng chạm |
| `f.need(ok, 'câu báo')` | dữ liệu sai thì dừng và báo |

```js
Kit.define('bio-punnett', function (Kit) {
  return Kit.dataFigure.module('k-bio-punnett', function (f) { /* f.data → f.stage, V.ui(f.fig, {head, ui}) */ });
});
Kit.dataFigure.set(fig, data);   // thay dữ liệu lúc chạy, dựng lại hình
```

## External libraries (`Kit.lib`) <!-- #libs -->

- Registry duy nhất: `js/core/libs.js`.
  - `LIBS`: thư viện CDN (version ghim, `css` / `js` kèm SRI `integrity`, `globals` phải có sau khi nạp).
  - `FONTS`: font ngoài (`provider: 'google'`, `family` theo tham số `css2`).
  - `EMBEDS`: trang nhúng video (YouTube, Vimeo), chỉ tải khi người đọc bấm ([Video and audio](#media)). Host của chúng không nằm trong danh sách smoke cho phép.
- Page và component không ghi URL ngoài. Cần thư viện mới: thêm mục vào `LIBS`, kèm SRI sha384.

| Call | Effect |
|---|---|
| `Kit.lib('katex')` | Promise: nạp css + js một lần (js theo thứ tự, `crossorigin="anonymous"`), xong khi mọi `globals` có mặt |
| `Kit.lib('katex', { timeout: 3000 })` | quá hạn thì reject với `e.timeout` (mặc định 8000 ms); việc nạp vẫn chạy tiếp, `timeout: 0` để đợi tới lúc nó xong |
| `Kit.libs` | registry chỉ đọc |
| `Kit.font('<tên>')` | chèn `preconnect` + stylesheet một lần; font lỗi thì dùng font dự phòng của token |

- Script ngoài là `async`: CDN chậm không giữ các module kit lại; thứ tự giữa các file của một thư viện giữ bằng chuỗi promise.
- Lỗi mạng / sai SRI / thiếu global / CDN treo quá hạn: `console.error` một dòng và reject; component tự lùi (KaTeX: giữ nguyên TeX, hiện `.k-callout--warn`;
  markdown: hiện chữ thô). Thư viện tới muộn thì cả hai tự dựng lại.
- Promise lỗi không được nhớ: gọi lại `Kit.lib(name)` thì nạp lại.
- `common/ui/tools/smoke.cjs` `require` file này: request ra host không có trong registry là lỗi.

Đang khai báo:

| Name | Version, source | Used by |
|---|---|---|
| `katex` | 0.19.1, jsDelivr (font KaTeX tự tải theo `katex.min.css`) | `math.js` |
| `marked` | 18.4.4, jsDelivr | `markdown.js` |
| `dompurify` | 3.5.2, jsDelivr | `markdown.js` |
| `xlsx` | 0.20.3 (SheetJS, gói `@e965/xlsx`), jsDelivr | trang đọc file Excel |
| `be-vietnam-pro`, `space-grotesk`, `jetbrains-mono` | font Google Fonts | `data-k-font` |

Trang muốn dùng font ngoài: `<html data-k-font="be-vietnam-pro space-grotesk">`. Kit nạp ngay từ `<head>`, token `--sans`, `--display`,
`--mono` đổi theo (`css/tokens/typography.css`).

## Source layout <!-- #source-layout -->

| Path | Effect |
|---|---|
| `kit.css` | file vào: chỉ có `@import`, thứ tự là cascade |
| `kit.js` | file vào: tự định vị, áp theme, nạp `js/core/*` |
| `css/tokens/` | `colors.css` (sáng, tối), `typography.css`, `spacing.css` (khoảng, bo, cao, khổ), `motion.css` |
| `css/base/` | `reset.css`, `elements.css` (chữ trong `.k-article`), `layout.css` (khung trang, cột đọc) |
| `css/components/<tên>.css` | một component một file; component có JS thì JS cùng tên ở `js/components/<tên>.js` (riêng `matrix.css` đi với `js/viz/matrix.js`) |
| `css/utilities/utilities.css` | lớp một việc |
| `css/utilities/print.css`, `forced-colors.css` | luật in; chế độ tương phản cao |
| `css/utilities/reserve.css` | giữ chỗ cho phần JS dựng muộn (mount `data-k-content`, `data-k-roadmap`, `data-k-hub` trống) để trang không nhảy (CLS); khung HTML không cần `<style>` |
| `js/core/` | `dom.js`, `tex.js` (nhận biết `$…$`), `strings.js` (chữ của kit), `input-mode.js` (chuột / chạm hay bàn phím, cho vòng focus), `follow.js` (hình đi theo chuột khi lướt hay khi nhấn giữ), `base-url.js`, `libs.js` (thư viện, font ngoài: registry + `Kit.lib`), `events.js`, `storage.js`, `print.js` (in bằng theme sáng, mở khối gập), `sandbox.js` (trang mẫu trong khung xem thử, chỉ nạp khi có `data-k-sandbox`), `lint.js` (báo lỗi viết, chỉ ở máy), `anchor.js` (giữ đích `#neo` khi trang còn lớn thêm), `sidenav.js` (danh sách link của cột trái, dựng trước lần vẽ đầu), `loader.js` (bản đồ markup → module) |
| `fields/<ngành>/` | bộ theo ngành, trang tự gắn (Field kits) |
| `js/components/` | module giao diện, nạp khi trang có markup tương ứng |
| `js/viz/` | `Kit.viz`: helper vẽ hình tương tác, nạp khi trang có `.k-viz` |
| `glossary/` | `core.js` (cơ chế), `common-terms.js` (thuật ngữ chung) |
| `CONTENT-SCHEMA.md` | định dạng file nội dung JSON (mọi loại khối, cú pháp chữ trong dòng) |
| `kit.html`, `kits/`, `kit-reference.html` | trang mẫu của bộ chung, của từng ngành; trang đọc tài liệu này |
| `templates/` | khuôn để chép: trang, chương, file nội dung, hình, trang ngành |
| `tools/` | công cụ kiểm (mục [Tools](#tools)) |
| `demo/` | `content-demo.json`, `markdown-demo.md` cho mục Content, Markdown của `kit.html`; `viz-demo.js`, `viz-gallery.js` (JS của các hình mẫu trong `kit.html`); `snippets/`: mỗi hình một trang tối giản chạy được, chỗ chép về thay số liệu |

## Tools <!-- #tools -->

Chạy từ gốc repo, cần Node. Trừ `lint.cjs`, `kit-catalog.cjs`: cần thêm Playwright (Chromium) và một server ở `http://127.0.0.1:8000/` (đổi bằng biến `BASE`).

| Command | Checks |
|---|---|
| `node common/ui/tools/lint.cjs` | cú pháp, link, thuật ngữ, chữ nằm sai chỗ; `data-figure` sai `name` hay thiếu bộ ngành, tuỳ chọn lạ của `chart`; vài giây |
| `node common/ui/tools/kit-catalog.cjs --check` | `CATALOG.md`, `kits/index.json` khớp `kit.html`, `kits/` và tài liệu; bỏ `--check` thì ghi lại |
| `node common/ui/tools/kit-catalog.cjs --find '<từ khoá>'` | tìm component ở mọi bộ, có dấu hay không đều được |
| `node common/ui/tools/smoke.cjs <trang…>` | lỗi console, request hỏng, tràn ngang ở 320 / 390 / 1280, sáng và tối |
| `node common/ui/tools/ui-audit.cjs <trang…>` | nút, ô nhập, bảng không lấy từ kit; hình rỗng; lỗi console khi cuộn trang, khi mở từng ô |
| `node common/ui/tools/check-ui.cjs cls <trang…>` | trang nhảy lúc tải |
| `node common/ui/tools/check-ui.cjs text <trang…>` | chữ trong SVG đè nhau, kể cả khi kéo thanh trượt |
| `node common/ui/tools/check-ui.cjs still <trang…>` | hình trên trang tự chạy khi chưa bấm gì |
| `node common/ui/tools/check-ui.cjs sheet <trang…>`, `drag <trang…>` | trang có lưới gallery: ô mở bằng chuột được dựng đủ, hình không tự chạy, tấm không đổi chiều cao khi bấm; tay cầm kéo được bằng ngón tay |
| `node common/ui/tools/check-ui.cjs shot <trang> <out.png>` | chụp ảnh để xem bằng mắt |

`cls`, `text`, `sheet`: chạy ở 1280 (mặc định) và thêm một lần `--w 390`. Tuỳ chọn khác: ghi chú đầu mỗi file.

## Shared rules <!-- #shared-rules -->

- Class có tiền tố `k-`. Ngoại lệ: `.term`.

### Follow the mouse — `js/core/follow.js` <!-- #follow -->

Hình có vạch đọc số, thẻ số, ô tô sáng thì đi theo chuột khi lướt qua. Muốn chỉ đi theo khi nhấn giữ chuột rồi kéo:

```html
<html lang="vi" data-k-follow="hold">        <!-- cả trang -->
<figure class="k-viz" data-k-follow="hold">  <!-- một hình -->
<button class="k-icbtn k-icbtn--ghost" type="button" data-k-follow-toggle aria-label="Charts move only while pressed"></button>
```

- Giá trị: `hover` (mặc định) hoặc `hold`. Thẻ gần hình nhất thắng.
- Nút `data-k-follow-toggle` đặt ở thanh trên: người đọc tự đổi, kit nhớ ở `localStorage['hub-follow']`. Lựa chọn ấy thắng, và chỉ có tác dụng ở trang có nút.
- Ngón tay luôn là chạm và kéo; bàn phím, nút, thanh trượt không đổi. Màn chỉ có chạm thì nút tự ẩn.
- Viết hình mới: listener `pointermove`, `pointerenter` nào làm hình đổi thì dòng đầu là `if (!Kit.follow(e)) return;`, và nghe cả `pointerdown`. `V.cursor`, `V.heatmap`, biểu đồ đã làm sẵn.
- JS: `Kit.follow.set('hold')`, `Kit.follow.set(null)` (bỏ lựa chọn), `Kit.follow.mode(el)`.

### Selection and focus — `reset.css`, `js/core/input-mode.js` <!-- #selection-focus -->

Áp cho mọi component; component không tự đặt luật riêng.

- Đang chọn (`aria-pressed`, `aria-selected`, `.is-on`, `.is-hl`, `.is-from`…): viền `--accent-strong`, nền ngọc nhạt. Một đường viền duy nhất: không thêm
  `outline`, không thêm `box-shadow: 0 0 0 Npx`, không khung bọc quanh khung. Chọn cả hàng thì một khung quanh cả hàng, không viền từng ô.
- Vòng focus: chỉ hiện khi dùng bàn phím, một vòng `--ring-w` màu `--ring`, cách mép `--ring-gap`. Luật nằm một chỗ ở `reset.css`;
  component không tự viết `:focus`, `:focus-visible`. Chỗ chật (ô sát nhau, danh sách cuộn) đặt `--ring-gap` trên phần tử.
- Màu nhấn là họ ngọc, cùng họ với hình thu nhỏ: `--accent` (nền nút chính, ô đã chọn; chữ trên nó `--on-accent`), `--accent-strong` (chữ, viền),
  `--accent-2` (chấm, vạch, nền pha nhạt; không làm chữ), `--accent-soft`. Đổi cả trang: mục Brand colour.
- Bề mặt: thẻ trắng, viền `--line`, bóng `--shadow-1`; thẻ bấm được khi rê: viền `--accent-strong`, bóng `--shadow-2`.
- Popup vừa mở (`modal.js`) tự giữ focus, không đưa vào nút ×. Popup tự viết cũng vậy: focus vào hộp (`tabindex="-1"`), không vào nút đóng.
- Trang vừa mở, bấm chuột hoặc chạm: `<html>` mang `.k-pointer`, không có vòng nào, kể cả khi JS vẽ lại hình rồi `focus()` lại. Ô nhập đang gõ thì viền đậm lên.
- Bôi đen chữ: chỉ nội dung và ô nhập. Nút, nhãn, thanh điều hướng, điều khiển, chữ trong hình thì không (`user-select: none`, một chỗ ở `base/elements.css`).
  Component mới dùng `button`, `label`, `role=…` thì tự theo; phần khác thêm class vào danh sách ấy. Ngoại lệ: `.k-select`, `.k-noselect`.
- Vừa chọn vừa focus bằng phím: đọc ra đúng hai tín hiệu (viền chọn, vòng focus).
- SVG: Chrome tự vẽ outline cho phần tử SVG có `tabindex` ngay cả khi bấm chuột; `:focus { outline: none }` của kit đã tắt. Phần tử SVG muốn vòng bo góc:
  thêm con trực tiếp `rect.k-svg-ring` (mẫu ở `viz/arcs.js`), không thì dùng outline chung.

### Marks — `marks.css` <!-- #marks -->

Dấu nhỏ có mặt ở nhiều component, vẽ ở một chỗ. Component cần thì dùng lại, không vẽ ô, dấu ✓ ×, số tròn riêng.

| Class | Effect |
|---|---|
| `<i class="k-check" aria-hidden="true"></i>` trong phần tử có `aria-checked` | ô đánh dấu 18px, giống hệt checkbox của `.k-choice`; `--sm`: 16px; `--hand`: tick tay |
| `.is-right`, `.is-wrong`, `.is-missed` trên phần tử cha | ô, số, viền, nền đổi theo kết quả chấm; hình dạng giữ nguyên |
| `.k-num` | số trong vòng tròn 24px; `--sm` 18px, `--line` viền, `--solid` nền đậm |
| `.k-segs > i` (`style="--n: số đoạn"`) | dải tiến độ: `.is-good`, `.is-part`, `.is-bad`, `.is-now` |
| `var(--mk-check)`, `--mk-cross`, `--mk-dash`, `--mk-hand`… | hình dấu, dùng làm `mask` |

- Bo góc theo cỡ: `--r-2xs` mẫu màu, thanh mảnh; `--r-xs` phím, nhãn trong hình; `--r-box` ô vuông 14–28px; `--r-sm` nút, ô nhập, lựa chọn; `--r` thẻ; `--r-lg` khung lớn.

### Brand colour — `tokens/colors.css` <!-- #brand #doi-mau-trang -->

Một biến ở `:root`, sau `kit.css`, đổi màu cả trang ở hai theme:

```css
:root { --brand: #2563eb; }
html.dark { --brand: #7aa2ff; }   /* tuỳ chọn: theme tối dùng màu khác */
```

- Theo `--brand`: nút, chip, ô chọn, vòng focus, sao, `--tip`, và mọi hình (`--viz-*`, `--c1`; `--c2`, `--c3`, `--c5` tự nhường sắc khi trùng với thương hiệu).
- Độ sáng của màu tự kẹp để đủ tương phản: chữ ≥ 4.5:1, nền nút và nét ≥ 3:1. Màu quá sáng (vàng, chanh) đậm lên ở theme sáng. Chữ trên nút tự chọn đen hay trắng.
- Không theo thương hiệu: `--ok` (đáp án đúng, bên tốt của compare), `--warn`, `--danger`, `--note`, `--analogy`.
- Hình muốn bảng màu khác trang: `data-k-palette`, thắng `--brand` (Recolouring figures).
- Chỉnh từng màu: đặt `--accent`, `--on-accent`, `--accent-strong`, `--accent-2` ở cả `:root` và `html.dark`. Khi người đọc chưa chọn theme mà hệ điều hành tối, kit cũng gắn
  `html.dark`, nên không cần viết `@media (prefers-color-scheme)`.

### Kit wording — `js/core/strings.js` <!-- #strings -->

Mọi chữ kit tự viết ra trang đi qua `Kit.t('câu tiếng Anh', {n: 2})`; chính câu tiếng Anh là khoá.

| Loại chữ | Tiếng nào |
|---|---|
| Lời nói với người đọc: kết quả quiz, thông báo, báo lỗi | theo `<html lang>`: `vi` ra tiếng Việt, còn lại ra tiếng Anh |
| Nhãn: nút, tên vùng, tiêu đề bảng tra, "On this page" | tiếng Anh ở mọi trang; `<html lang="vi" data-k-ui="vi">` thì ra tiếng Việt |

Trang có `data-k-langs` (mục Language switch): cả hai loại theo ngôn ngữ đang chọn.

Đổi lẻ một câu, hoặc dịch sang tiếng khác (đặt trước `kit.js`):

```html
<script>window.KIT_STRINGS = { 'Try again': 'Làm lại', 'Correct!': 'Đúng rồi!' };</script>
```

- Danh sách khoá: `Kit.strings.vi` (lời nói), `Kit.strings.viUi` (nhãn).
- Component mới: đừng viết chữ thẳng trong JS; gọi `Kit.t`, thêm bản dịch vào `vi` hoặc `viUi`.

### Authoring checks — `js/core/lint.js` <!-- #lint -->

Mở trang ở `localhost`, `127.0.0.1` hoặc `file://` thì kit báo ở console những lỗi viết hay gặp; trang đã đăng không nạp file này.

- JSON: trường không khối nào đọc (gõ sai tên, đặt sai khối), thiếu trường bắt buộc, kèm đường dẫn tới khối (`blocks[3].items[0]`).
- Số tab khác số panel; quiz không có đáp án đúng, hoặc có hơn một mà không phải `k-multi`; thuật ngữ thiếu trong glossary.
- Component mới: `if (Kit.lint) Kit.lint('tên', 'câu báo', phần_tử)`. Khối JSON mới: thêm trường bắt buộc vào `NEED` trong `content.js`.

### Print and high contrast — `utilities/print.css`, `utilities/forced-colors.css` <!-- #print -->

- In: luôn theme sáng, trang đang mở giữ nguyên theme; mở mọi `details`, hiện mọi bước của stepper và mọi tab (kèm tên tab), bảng cuộn trải hết, bỏ nút và điều hướng. Đáp án quiz chưa trả lời vẫn giấu.
- Component có phần bị ẩn bằng JS: thêm luật hiện ra vào `print.css`.
- `forced-colors` (chế độ tương phản cao của hệ điều hành) bỏ hết màu nền: trạng thái "đang chọn" chỉ phân biệt bằng nền thì thêm vào `forced-colors.css`. Ô HTML mà màu là dữ liệu (chú giải, token) thì đặt `forced-color-adjust: none` ở cùng file.

### Text styles — `elements.css`, `layout.css` <!-- #text -->

Dùng khi viết chữ trong bài: chỉ cần thẻ HTML thường bên trong `.k-article`.

```html
<article class="k-article">
  <h2>Tiêu đề</h2>
  <p class="k-lead">Đoạn dẫn.</p>
  <dl class="k-defs"><dt>Token</dt><dd>mẩu chữ</dd></dl>
</article>
```

| Markup | Output |
|---|---|
| `h2`–`h4`, `p`, `ul` / `ol`, `code`, `pre`, `blockquote` trong `.k-article` | kiểu có sẵn (độ ưu tiên thấp bằng `:where`, class component luôn thắng) |
| `.k-lead` | đoạn dẫn, chữ lớn |
| `.k-muted` | chữ phụ |
| `.k-label` | nhãn mono chữ hoa |
| `dl.k-defs` > `dt` + `dd` | thuật ngữ — nghĩa; ≤ 560px xếp một cột |

## Layout and navigation <!-- #cat-layout -->

Khung của một trang: thanh trên, cột đọc, mục lục, mục, chuyển chương, chân trang, cây file, cột bên.

### App shell — `layout.css`, `nav.css`, `nav.js`, `scroll-progress.js` <!-- #shell -->

Demo: [kit.html#shell](kit.html#shell)

Dùng cho mọi trang đọc: thanh trên dính, cột đọc, mục lục bên phải, chân trang. Cả file, lưu vào một thư mục cạnh `common/` là chạy
(bản mẫu: `demo/shell.html`; có cột trái: `demo/shell-sidebar.html`):

```html
<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f5f6f3">
  <title>Photosynthesis — Biology</title>
  <meta name="description" content="Lá cây đổi ánh sáng thành đường như thế nào.">
  <link rel="stylesheet" href="../common/ui/kit.css">
  <script src="../common/ui/kit.js"></script>
</head>
<body>
  <a class="k-skip" href="#main">Skip to content</a>

  <header class="k-nav">
    <nav class="k-nav__in" aria-label="Primary">
      <a class="k-brand" href="../index.html"><span class="k-brand__mark" aria-hidden="true"></span><span>Biology</span><span class="k-brand__sub">/ Plants</span></a>
      <ul class="k-nav__links">
        <li><a class="k-nav__link" href="lessons.html">Lessons</a></li>
        <li><a class="k-nav__link" href="glossary.html">Glossary</a></li>
      </ul>
      <span class="k-nav__spacer"></span>
      <button class="k-icbtn k-icbtn--ghost k-theme" type="button" data-k-theme aria-label="Dark theme"></button>
      <button class="k-icbtn k-icbtn--ghost k-nav__menu-btn" type="button" data-k-nav-toggle aria-label="Menu"></button>
    </nav>
    <div class="k-nav__panel" hidden>
      <div class="k-nav__panel-in">
        <ul class="k-nav__panel-links">
          <li><a class="k-nav__link" href="lessons.html">Lessons</a></li>
          <li><a class="k-nav__link" href="glossary.html">Glossary</a></li>
        </ul>
      </div>
    </div>
    <div class="k-progress" aria-hidden="true"><span class="k-progress__bar"></span></div>
  </header>

  <div class="k-page">
    <main class="k-main" id="main">
      <article class="k-article">
        <header class="k-hero">
          <p class="k-eyebrow">Lesson 02</p>
          <h1 lang="en">Photosynthesis</h1>
          <p class="k-hero__lead">Lá cây dùng ánh sáng để ghép nước và CO₂ thành đường.</p>
        </header>
        <section class="k-section" id="recipe">
          <div class="k-section__head"><h2 lang="en">The recipe</h2></div>
          <p>Nội dung của mục.</p>
          <h3 lang="en">Where it happens</h3>
          <p>Nội dung của mục con.</p>
        </section>
        <section class="k-section" id="stages">
          <div class="k-section__head"><h2 lang="en">Two stages</h2></div>
          <p>Nội dung của mục.</p>
        </section>
        <nav class="k-pager" aria-label="Lessons">
          <a class="k-pager__prev" href="leaf.html"><span>← Previous</span><b lang="en">Leaves</b></a>
          <a class="k-pager__next" href="respiration.html"><span>Next →</span><b lang="en">Respiration</b></a>
        </nav>
      </article>
    </main>
    <aside class="k-toc" data-k-toc></aside>
  </div>

  <footer class="k-footer"><div class="k-footer__in">
    <span lang="en">Biology · Plants</span>
    <nav aria-label="Footer"><a href="lessons.html">Lessons</a><a href="glossary.html">Glossary</a></nav>
  </div></footer>
</body>
</html>
```

**Tuỳ chọn**

| Markup | Effect |
|---|---|
| `nav.k-nav__in[aria-label=Primary]` | landmark điều hướng chính (trang cũ dùng `div.k-nav__in` thì kit tự gắn `role=navigation`) |
| `data-k-nav-toggle` | mở / đóng `.k-nav__panel`; Esc, bấm ra ngoài thì đóng. `.k-nav__menu-btn`, nút theme để trống thì kit tự vẽ biểu tượng |
| `data-k-nav-spy` trên `.k-nav` | link `#id` của mục đang đọc mang `aria-current="location"` và được tô |
| `[data-k-chapters]` | điền danh sách chương từ `window.COURSE` |
| `.k-progress` | vạch tiến độ đọc 2px (`--k-progress` 0–1 trên `<html>`), chỉ hiện ≥ 1100px |
| `aside.k-sidebar[data-k-page]` | tuỳ chọn: cột trái của cả trang (mục Page sidebar); khi ấy bỏ nút Menu |
| `.k-page--wide` | rộng 1240px, cho trang không có mục lục |
| `.k-wrap` | khổ rộng cho trang không có mục lục |

- ≤ 760px: link ngang ẩn, nút Menu hiện; trang có mục lục thì bảng Menu có thêm nút `On this page`.
- Link trỏ đúng trang đang mở có `aria-current="page"`.
- Màn cảm ứng: mọi link của thanh trên, bảng Menu cao ≥ 44px.
- Mở trang bằng `#neo`: `core/anchor.js` canh lại đích (dưới thanh trên) khi trang còn cao thêm (KaTeX, viz, font) trong 4 giây đầu,
  dừng khi người đọc tự cuộn. Độ lệch đặt một chỗ: `html { scroll-padding-top }`; đừng thêm `scroll-margin-top`.
- API: `Kit.scrollProgress.value()` (0–1).

### Page sidebar — `sidebar.css`, `sidenav.css`, `core/sidenav.js`, `sidebar.js` <!-- #page-sidebar -->

Demo: [kit.html#sidebar](kit.html#sidebar)

Tuỳ chọn, cho trang cần một danh sách dài luôn ở bên trái: danh sách chương, danh mục, mục lục dài. Một thẻ, ngay sau thanh trên, con trực tiếp của `body`; kit dựng danh sách,
nút ẩn / hiện, tấm trượt.

```html
<aside class="k-sidebar" data-k-page="course"></aside>

<!-- hoặc danh sách viết tay -->
<aside class="k-sidebar" data-k-page aria-label="Guides">
  <ul>
    <li><a href="index.html">Overview</a></li>
    <li>Basics
      <ul><li data-n="01"><a href="setup.html">Setup</a></li><li data-n="02"><a href="run.html">First run</a></li></ul></li>
    <li data-sep><a href="glossary.html">Glossary</a></li>
  </ul>
</aside>
```

| Markup | Effect |
|---|---|
| `data-k-page="course"` | từ `window.COURSE`: Roadmap, chương theo `parts`, rồi `links` |
| `data-k-page="toc"` | mục lục của trang: h2 → h3 → ô của lưới gallery, gập được, tô mục đang đọc. Thay cho `.k-toc`, đừng dùng cả hai |
| `data-k-open-groups` | (`toc`) mọi nhóm h2 mở sẵn; không có thì nhóm đang đọc tự mở |
| `data-k-page` trống | danh sách viết tay ở trong, hoặc cây `.k-tree` trong `.k-sidebar__body` |
| `aria-label`, `data-title` | tên cột, và tên ở đầu tấm trượt |
| trên `li`: `data-n="01"`, `data-sep`, `data-off` | số đứng trước; vạch ngăn phía trên; mục chưa có, chữ mờ |
| `data-k-filter="Filter lessons…"` | ô lọc ở đầu cột: không dấu, theo tên, tên nhóm và `data-find` của `li`; Enter mở kết quả đầu |
| `data-k-filter-key="Core only"` | thêm nút chỉ hiện `li[data-key]` (mục trọng tâm, có chấm) |
| trên `ul` ngoài cùng: `data-k-fold`; trên `li`: `data-open` | nhóm gập được; nhóm mở sẵn |

| Width | Page with `.k-toc` | Page without `.k-toc` |
|---|---|---|
| đủ chỗ: cột đứng bên trái | ≥ 1240px | ≥ 1080px |
| chật: ẩn, nút mở tấm trượt trái đè lên trang | < 1240px | < 1080px |

- Ngưỡng là bề rộng để chữ còn ≥ 664px (có mục lục phải) hoặc đủ 740px (một cột). Đổi ở `sidebar.css`, một chỗ; JS đọc `--k-dock`.
- Nút ở đầu thanh trên, kit tự chèn, cùng một nút ở mọi khổ. Phím: Ctrl / ⌘ + B. Esc, bấm ra ngoài, chọn một link thì tấm trượt đóng.
- Người đọc ẩn cột thì nhớ ở `localStorage['hub-side']`, chung cho mọi page; mở tấm trượt không đổi lựa chọn ấy. `kit.js` áp trước lần vẽ đầu.
- Link của thanh trên đã có trong cột thì ẩn khi cột đang hiện.
- Chỗ cuộn và nhóm đang mở nhớ trong phiên; mục đang đứng luôn trong tầm nhìn.
- Bề rộng cột: token `--side-w` (256px).
- `ul.k-sidenav` dùng được trong mọi `.k-sidebar` khác. API: `Kit.sidebar.*` với id `k-side`; `Kit.sidenav.list(items)`, `build(ul)`, `fill(box, items)`.
  `items`: `{title, href, n, open, sep, off, children}`.

### Theme toggle — `theme.js`, `theme-toggle.css` <!-- #theme -->

Dùng cho nút sáng / tối trên thanh trên. Chưa chọn thì theo hệ điều hành; bấm thì lựa chọn được lưu và thắng.

```html
<button class="k-icbtn k-icbtn--ghost k-theme" type="button" data-k-theme aria-label="Toggle light / dark theme"></button>
```

- `data-k-follow-toggle`: nút chọn hình đi theo chuột khi lướt, hay chỉ khi nhấn giữ (mục Follow the mouse). Không bắt buộc.
- `data-k-theme`: nút theme (để trống thì kit tự vẽ icon). Kit đặt tên cố định "Dark theme" và `aria-pressed` = đang tối.
- Khoá `localStorage['hub-theme']`, chung cho mọi page, đồng bộ giữa các tab.
- API: `Kit.theme.isDark()`, `set('dark' | 'light' | null)`, `toggle()`. Theme đổi thì phát `theme {dark}`.

### Language switch — `lang-switch.css`, `lang-switch.js` <!-- #lang-switch -->

Demo: [kit.html#lang-switch](kit.html#lang-switch)

Dùng cho trang viết đủ hai thứ tiếng: nút trên thanh trên đổi ngôn ngữ của cả trang.

```html
<html lang="en" data-k-langs="en vi">
<title data-k-in-vi="Quang hợp — Sinh học">Photosynthesis — Biology</title>

<span class="k-brand__sub" data-k-in="en">/ Plants</span><span class="k-brand__sub" data-k-in="vi">/ Thực vật</span>

<div class="k-btn-group k-lang" role="group" data-k-lang aria-label="Language" data-k-in-vi="Ngôn ngữ">
  <button class="k-btn k-btn--sm" type="button" data-k-lang-to="en" lang="en" aria-pressed="false"><span class="k-lang__full">English</span><span class="k-lang__short">EN</span></button>
  <button class="k-btn k-btn--sm" type="button" data-k-lang-to="vi" lang="vi" aria-pressed="false"><span class="k-lang__full">Tiếng Việt</span><span class="k-lang__short">VI</span></button>
</div>

<article class="k-article" data-k-content="data/photosynthesis-{lang}.json"></article>
```

| Markup | Effect |
|---|---|
| `html[data-k-langs="en vi"]` | các ngôn ngữ của trang; đứng đầu là mặc định, không xét ngôn ngữ của trình duyệt |
| `data-k-lang-to="vi"` | nút chuyển sang ngôn ngữ ấy; ≤ 480px hiện `.k-lang__short` |
| `data-k-in="vi"` | phần tử chỉ hiện ở ngôn ngữ ấy; dùng cho chữ của khung |
| `data-k-in-vi="…"` | chữ thay thế khi ở tiếng Việt: của `<title>`, `content` của `<meta>`, `aria-label` của phần tử khác |
| `{lang}` trong `data-k-content` | đổi thành ngôn ngữ đang chọn; chỉ tải file ấy |

- Thứ tự chọn: `?lang=vi` trong địa chỉ, rồi `localStorage['hub-lang']` (chung cho mọi page), rồi mặc định.
- `Kit.lang` (`'en'`, `'vi'`) có ngay sau thẻ `kit.js`, dùng được trong mọi script của trang. `Kit.langs`: danh sách, không có trên trang một ngôn ngữ. `Kit.langSwitch.set('vi')`: chuyển.
- Bấm nút là đổi bài tại chỗ, không tải lại trang. File của ngôn ngữ kia tải sẵn khi trang rảnh; bài ấy dựng ở lần bấm đầu (chữ trước, hình sau) rồi được giữ lại, nên quiz, thanh trượt ở mỗi bản còn nguyên.
- Khối đang đọc đứng yên trên màn hình, khối gập đang mở thì mở ở cả hai bản. Địa chỉ giữ `#neo`.
- Hàm `KIT_READY` của trang chạy lại khi dựng bài thứ hai: chỉ dựng thứ nằm trong bài, đọc `Kit.lang` bên trong hàm, không gắn listener vào `document`.
- Phần tử ngoài bài có chữ do JS viết: nghe `Kit.on('lang', …)` để viết lại.
- Tải lại trang thay cho đổi tại chỗ khi trang có nhiều chỗ gắn nội dung, chưa tải xong, hoặc không tải được file.
- Hai bản nội dung phải cùng thứ tự khối, cùng `id` (cả `id` của `h3`): chỗ đang đọc giữ theo id. `tools/lint.cjs` kiểm.
- Ở tiếng Việt, mọi chữ của kit ra tiếng Việt (mục Kit wording). Nhãn viết sẵn trong hình của bộ ngành chưa qua `Kit.t`.
- Glossary: mỗi mục viết đủ các bản, `{ capital: { en: {…}, vi: {…} } }`; kit lấy bản của `Kit.lang`. Ở ngôn ngữ khác tiếng Việt kit không dùng `common-terms.js`. Mẫu: `pages/js/philosophy-political-economy-glossary.js`.

### Table of contents — `toc.css`, `toc.js` <!-- #toc -->

Demo: [kit.html#toc](kit.html#toc)

Dùng cho trang dài: danh sách "On this page" bên phải, tô mục đang đọc. Một khung trong bài cũng có mục lục riêng được.

```html
<!-- của trang: trong .k-page, sau main -->
<aside class="k-toc" data-k-toc></aside>

<!-- của một khung -->
<div class="k-toc-layout k-toc-layout--framed">
  <div class="k-toc-layout__main" id="notes" aria-label="Notes"><h2>Overview</h2><p>Nội dung.</p><h2>Details</h2><p>Nội dung.</p></div>
  <aside class="k-toc" data-k-toc data-k-toc-for="notes"></aside>
</div>
```

| Markup | Effect |
|---|---|
| `[data-k-toc]` | mục lục từ h2/h3 của `.k-article`; mỗi trang một cái |
| `data-k-toc-for="id"` | mục lục riêng của phần tử ấy, bao nhiêu cái cũng được; tiêu đề trong đó không vào mục lục của trang |
| `.k-toc-layout` | hai cột: `.k-toc-layout__main` và `.k-toc`; `--framed`: khung có viền, cao `--k-toc-h` (400px), nội dung cuộn bên trong |
| `data-k-toc="h2"` | chỉ lấy h2 |
| `data-k-toc-fold` | chỉ hiện h3 của h2 đang đọc; dùng khi danh sách dài hơn một màn (mục lục của trang) |
| `<ol>` có sẵn trong `aside` | danh sách viết tay: link `#id` tới phần tử bất kỳ, `<ol>` lồng là mục con |
| `data-title="…"` | đổi dòng "On this page" |
| `data-toc="Nhãn ngắn"` trên tiêu đề | đổi chữ trong mục lục |
| `[data-k-toc-skip]` | bỏ tiêu đề (hoặc cả khối) khỏi mục lục |
| `button[data-k-toc-open="id"]` | nút mở mục lục trong tấm đáy; trống: mục lục của trang |

- Bỏ qua tiêu đề có class (trừ tiêu đề trong `.k-section__head`) và tiêu đề nằm trong component (popup, viz, quiz, stepper, khối gập, thẻ, TL;DR, callout).
- Tiêu đề thiếu `id` thì kit tự đặt; mỗi tiêu đề của trang có neo `#`.
- Vùng có khối gập thì mục lục có thêm nút Expand all, chỉ mở khối trong vùng ấy.
- Mục đang đọc: đo phần tử link nhảy tới (section khi link trỏ id của `section.k-section`, không thì tiêu đề).
- Trang < 1100px: vòng % đã đọc `.k-fab` (kit tự thêm) nằm trong thanh trên, trước nút Menu; bấm mở mục lục trong tấm đáy.
  Trang không có `.k-nav`: vòng nổi góc phải dưới. Khung hẹp hơn 560px: vòng ở góc phải dưới của khung.
- Vùng cuộn riêng: bấm một mục chỉ cuộn vùng ấy, địa chỉ trang không đổi.
- Trang đã có cột trái là mục lục (`data-k-page="toc"`): bỏ `.k-toc`, không có vòng `.k-fab`.
- API: `Kit.toc.rebuild()` dựng lại sau khi đổi tiêu đề, `rebuild(id)` cho một vùng; `Kit.toc.refresh()` chỉ tô lại mục đang đọc.

### Sections and levels — `layout.css`, `badge.css` <!-- #sections -->

Dùng để chia bài thành mục, gắn nhãn độ sâu.

```html
<section class="k-section" id="slug">
  <div class="k-section__head"><span class="k-level k-level--1">Basics</span><h2>Tiêu đề</h2></div>
  …
</section>
```

| Class | Effect |
|---|---|
| `.k-level--1` / `--2` / `--3` | Basics / Deeper / Expert |
| `.k-section--group` | nhóm mục lớn của trang dài, vạch đậm trên h2; mục con dùng h3 |

### Part — `layout.css` <!-- #part -->

Demo: [kit.html#part](kit.html#part)

Dùng khi trang dài từ 8 section trở lên: gom vài section thành một phần có tên. Trang JSON dùng khối `part` ([CONTENT-SCHEMA.md](CONTENT-SCHEMA.md#part)), kit tự đánh số.

```html
<div class="k-part" id="part-look" data-title="Look at the data">
  <div class="k-part__head"><span class="k-part__n">Part 1 of 2</span><span class="k-segs k-part__segs" style="--n: 2" aria-hidden="true"><i class="is-good"></i><i></i></span>
    <p class="k-part__title">Look at the data</p><p class="k-part__desc">Một dòng là gì.</p></div>
  <section class="k-section" id="one-row">…</section>
</div>
```

| Markup | Effect |
|---|---|
| `div.k-part[id][data-title]` | bọc các section, h2 giữ nguyên cấp; `data-title` hiện giữa các mục của mục lục bên và trong Section index |
| `.k-part__n`, `.k-part__segs` | số phần và dải đoạn đã tới (`i.is-good`) |
| `.k-part__title`, `.k-part__desc` | tên phần, một dòng mô tả |

### Pager — `pager.css`, `pager.js` <!-- #pager -->

Demo: [kit.html#pager](kit.html#pager)

Dùng ở cuối chương để sang chương trước, sau.

```html
<nav class="k-pager" data-k-pager></nav>
```

- Để trống: kit điền Previous / Next theo `window.COURSE` (chương đầu: ← Course; chương cuối: Finish → về trang khoá). Chương `ready: false` bị bỏ qua.
- Viết tay: `a.k-pager__prev`, `a.k-pager__next` > `span` + `b`.

### Footer — `footer.css` <!-- #footer -->

Demo: [kit.html#footer](kit.html#footer)

```html
<footer class="k-footer"><div class="k-footer__in">
  <span lang="en">Papers</span>
  <nav aria-label="Footer"><a href="index.html">All pages</a></nav>
</div></footer>
```

- Trang ngắn: chân trang vẫn nằm sát đáy màn.
- `.k-footer--slim`: chân trang thấp (trang chủ).

### File tree — `tree.css`, `tree.js` <!-- #tree -->

Demo: [kit.html#tree](kit.html#tree)

Dùng cho danh sách folder, file; hoặc danh mục nhiều cấp.

```html
<div class="k-tree k-tree--card" aria-label="Project files" data-k-filter="Filter files…">
  <ul>
    <li data-open>pages
      <ul><li data-on><a href="a.html">a.html</a></li><li data-badge="3">notes.md <small>draft</small></li></ul></li>
    <li>index.html</li>
  </ul>
</div>
```

`li` có `ul` bên trong là folder. Nhãn: chữ, `<a href>`, hoặc `<button>`; `<small>` là ghi chú mờ.

| On `li` | Effect |
|---|---|
| `data-open` | folder mở sẵn |
| `data-on` | đang chọn (tự mở folder chứa nó); cây chọn nhiều: đã đánh dấu |
| `data-badge="3"`, `data-tone="on\|point\|warn\|danger"` | huy hiệu cuối hàng và tông của nó |
| `data-icon="folder\|file\|text\|code\|data\|image"` | biểu tượng; bỏ trống thì theo đuôi file |
| `data-value` | giá trị riêng, thay đường dẫn |
| `data-k-panel="id"` | chọn mục thì hiện phần tử ấy, ẩn phần của các mục khác |

| On `.k-tree` | Effect |
|---|---|
| `data-k-filter="Filter files…"` | ô lọc: không phân biệt hoa thường, dấu; chữ lọc có `/` thì khớp cả đường dẫn; xoá chữ lọc thì cây về như cũ |
| `data-k-multi` | ô đánh dấu; đánh dấu folder là đánh dấu mọi file bên trong |
| `data-k-store="khoá"` | nhớ folder mở / gập ở `localStorage` |
| `--compact`, `--roomy`, `--plain`, `--card` | hàng thấp, hàng cao, không biểu tượng, khung thẻ |
| `--k-tree-on`, `--k-tree-on-bg`, `--k-tree-on-line`, `--k-tree-guide`, `--k-tree-folder`, `--k-tree-folder-back`, `--k-tree-folder-line`, `--k-tree-glyph` | đổi màu một cây: đặt biến trên phần tử |

- Đường dẫn một mục = các tên nối bằng `/`. Link có `aria-current="page"`, hoặc trỏ đúng trang đang mở, thì tự thành mục đang chọn.
- `button[data-k-tree-all="id"]`: mở hết / gập hết. Để trống id thì lấy cây trong cùng `.k-sidebar`; nút không chữ thì kit tự đặt icon.
- Phím: ↑ ↓ Home End; → mở / vào con; ← gập / về cha; `*` mở mọi folder cùng cấp; gõ chữ tới tên; Enter, Space chọn.
- `Kit.tree.create(items, {label, filter, multi, store, class, onSelect, onCheck})` → phần tử, trang tự chèn. `items`: chuỗi hoặc
  `{name, open, on, href, note, badge, tone, icon, value, panel, children}`. `Kit.tree.fromPaths(['a/b.md', …])` → `items` (folder đứng trước).
- `Kit.tree.set(cây, items)` thay dữ liệu, giữ trạng thái. Còn có `open`, `close`, `select(cây, mục, {focus, silent})`, `selected`, `check`, `checked`,
  `expandAll`, `collapseAll`, `filter(cây, chữ)`. Cây: phần tử hoặc id. Mục: đường dẫn, `data-value`, hoặc `li`. Phát `tree`.
- JS của trang tự dựng cây mà HTML không có `.k-tree`: `window.KIT_NEEDS = ['tree']`.

### Sidebar — `sidebar.css`, `sidebar.js` <!-- #sidebar -->

Demo: [kit.html#sidebar](kit.html#sidebar)

Dùng khi cần một cột bên trong một khung của bài: chứa cây, danh sách hay nội dung bất kỳ, thu gọn được. Cột trái của cả trang: mục Page sidebar.

```html
<div class="k-sidebar-layout k-sidebar-layout--framed">
  <aside class="k-sidebar" id="files" aria-label="Files" data-k-store="my-page:files">
    <div class="k-sidebar__head"><p class="k-sidebar__title">Files</p>
      <button class="k-icbtn k-icbtn--sm k-icbtn--ghost" type="button" data-k-tree-all></button></div>
    <div class="k-sidebar__body"><div class="k-tree">…</div></div>
    <div class="k-sidebar__foot">…</div>
  </aside>
  <div class="k-sidebar-layout__main">…</div>
</div>
```

| Markup | Effect |
|---|---|
| `.k-sidebar-layout--framed` | khung có viền, cao `--k-sidebar-h` (440px) |
| `.k-sidebar-layout--page` | cột dính dưới thanh trên, trong khung tự viết; cột trái của cả trang thì dùng `data-k-page` (mục Page sidebar) |
| `--k-sidebar-w` trên `.k-sidebar-layout` | bề rộng ban đầu (264px) |
| `data-k-sidebar="hide"` | thu gọn thì ẩn hẳn, cần một nút mở; mặc định còn thanh hẹp |
| `button[data-k-sidebar-toggle="id"]` | nút thu gọn / mở, đặt ở đâu trên trang cũng được |
| `div.k-sidebar__rail` | nút riêng của thanh hẹp (tuỳ chọn) |
| `data-k-off` | bắt đầu ở dạng thu gọn |
| `data-k-min`, `data-k-max`, `data-k-resize="off"` | giới hạn kéo (180, 420px, và 60% khung); bỏ mép kéo |
| `data-k-store="khoá"` | nhớ bề rộng và trạng thái ở `localStorage` |

- Mép kéo: chuột, chạm, ← → (Shift: bước lớn), Home End, bấm đúp về ban đầu.
- Màn ≤ 760px, hoặc khung hẹp hơn 480px: cột thành tấm trượt trái (`Kit.modal`: nền mờ, bẫy focus, Esc). Trang không có nút mở thì kit thêm một
  nút ở đầu phần chính. Chọn file trong cây hoặc bấm link trong cột thì tấm đóng.
- API: `Kit.sidebar.toggle(id)`, `open`, `close`, `width(id, px)`, `state(id)` → `{open, narrow, width}`. Phát `sidebar`.

## Actions and inputs <!-- #cat-actions -->

Nút, dropdown, ô nhập, tabs.

### Buttons — `button.css` (CSS only) <!-- #buttons -->

Demo: [kit.html#buttons](kit.html#buttons)

Dùng cho mọi nút và nhóm nút.

```html
<button class="k-btn k-btn--primary" type="button">Run</button>
<button class="k-icbtn k-icbtn--ghost" type="button" aria-label="Reset">…svg…</button>
<div class="k-btn-group" role="group" aria-label="Precision">
  <button class="k-btn k-btn--sm" type="button" aria-pressed="true">FP16</button><button class="k-btn k-btn--sm" type="button" aria-pressed="false">INT8</button>
</div>
```

| Markup | Effect |
|---|---|
| `.k-btn` | chữ, kèm icon `<svg aria-hidden="true">` được |
| `.k-icbtn` | chỉ icon, bắt buộc `aria-label` |
| mặc định (= `--secondary`, viền), `--primary`, `--ghost`, `--danger` | biến thể của `.k-btn`; `--danger` thêm `--primary` để nền đỏ. `.k-icbtn` có `--ghost`, `--danger` |
| mặc định 40px, `--sm` 32px | cỡ; màn cảm ứng luôn ≥ 44px |
| `.k-btn--block` | rộng hết hàng |
| `disabled` (thẻ `<a>`: `aria-disabled="true"`) | tắt |
| `.k-btn[aria-pressed=true]` | nút bật / tắt (trang tự đổi giá trị). `.k-icbtn[aria-pressed]` không đổi dáng (nút theme dùng nó) |
| `aria-busy="true"` + `disabled` | vòng quay đang chạy |
| `.k-btns` | hàng nút có khoảng cách |
| `.k-btn-group[role=group][aria-label]` | nút dính liền; các nút có `aria-pressed` thì thành nhóm chọn một (dạng viên) |
| `.k-btn-group--wrap` | xuống dòng ở mọi bề rộng (nhóm chọn một đã tự xuống dòng ở ≤ 760px) |
| `.k-btn-group--pairs` | hai nút một hàng ở ≤ 480px |
| `.k-btn--pill` | nút bo tròn hai đầu: chọn một mục trong danh sách từ, tên |

- Chọn một trong vài: `.k-btn-group`. Bật / tắt độc lập: `.k-btn[aria-pressed]` đứng riêng. Đừng dùng nút rời cho nhóm chọn một.
- `data-k-toggle` trên nút hoặc trên `.k-btn-group` (`toggle.js`): kit tự đổi `aria-pressed` và phát `k:toggle {el, value, pressed}`.
  Hình tự đổi `aria-pressed` bằng JS riêng thì đừng gắn.

### Dropdown — `dropdown.css`, `dropdown.js` <!-- #dropdown -->

Demo: [kit.html#dropdown](kit.html#dropdown)

Dùng cho chọn một giá trị (select) và menu hành động.

Ô chọn: mọi `<select>` của trang tự thành dropdown của kit (nút `role=combobox` + danh sách nổi `role=listbox`); `<select>` vẫn trong DOM, ẩn.
```html
<label class="k-control"><span class="k-control__label">Precision</span>
  <select class="k-select" name="precision" data-k-dropdown="search">
    <optgroup label="Float"><option value="2" selected>FP16</option></optgroup>
    <option value="1" data-hint="1 byte per weight">INT8</option><option value="0.5" disabled>INT4</option>
  </select></label>
```

**Tuỳ chọn của ô chọn**

| Markup | Effect |
|---|---|
| (không cần gì) | mặc định bật |
| `data-k-dropdown="off"` trên `<select>` hoặc phần tử bọc nó | giữ ô gốc của trình duyệt. Kit cũng bỏ qua `multiple` và `size > 1` |
| `data-k-dropdown="search"` | có ô lọc; chữ gợi ý ở `data-k-search="Filter…"` |
| `data-k-size="sm"` | nút 32px |
| `data-placeholder` | chữ khi chưa chọn |
| `<option disabled>`, `data-hint`, `title` | mục tắt, dòng phụ, chú thích |
| `<optgroup label>` | nhóm có tiêu đề |

**Hành vi**

- Select chèn sau khi tải (hình `V.ui`, nội dung JS): tự gắn trong cùng microtask (MutationObserver), không nhảy trang.
  Loader nạp module khi trang có `select`, `[data-k-menu]` hoặc `.k-viz`; trang khác tự dựng select bằng JS thì `KIT_NEEDS = ['dropdown']`.
- Chọn mục thì kit đặt `option.selected` (đúng mục dù trùng `value`), `<select>` phát `input` + `change`; form vẫn gửi `name=value`.
- Nút tự khớp với `<select>` khi JS gán `.value`, `.selectedIndex`, `option.selected` (kit bọc setter ở prototype), thêm / bớt / sửa `<option>`,
  đổi `disabled` / `hidden` / `label`, `form.reset()`. Không phát sự kiện, giống select gốc.
  Đường khác (vd. `option.defaultSelected` rồi reset tay): gọi `Kit.dropdown.sync(select)`.
- Tên đọc màn hình: `aria-label` của select, hoặc `.k-control__label` / `<label>` của nó. Bấm `<label>` bọc ngoài thì mở danh sách.
- Phím (nút `role=combobox`): ↓ ↑ Home End hoặc gõ chữ mở; khi mở: ↓ ↑ Home End PageUp PageDown, gõ chữ nhảy tới mục, Enter / Space chọn,
  Esc đóng không đổi, Tab chọn mục đang trỏ rồi đi tiếp. Có ô lọc thì focus vào ô lọc, ↓ ↑ Enter vẫn chạy.
  Bấm tiêu đề nhóm, thanh cuộn hay lề danh sách không lấy focus, phím vẫn chạy.
- Trong `<dialog>` đang mở (`.k-modal`): danh sách gắn vào chính dialog, vẫn chọn được bằng chuột / chạm.

**Menu hành động** (WAI-ARIA menu button):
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

**Chung**

- Danh sách nổi ở lớp trên cùng (popover), canh dưới nút, gần đáy màn (hoặc bàn phím ảo) thì lật lên.
- Bấm ra ngoài đóng; bấm lại nút mở thì chỉ đóng; cuộn thì đi theo nút (nút khuất thì đóng); đổi bề ngang cửa sổ thì đóng, đổi chiều cao thì đặt lại chỗ.
- Mục và ô lọc cao ≥ 44px trên màn cảm ứng.

**API JS**: `Kit.dropdown.init(root)` (quét lại; thường không cần), `enhance(select)`, `sync(select)`, `menu(trigger)`, `close()`.

### Inputs and sliders — `controls.css`, `range.css`, `range.js` <!-- #controls -->

Demo: [kit.html#controls](kit.html#controls)

Dùng cho ô chữ, ô chọn, thanh trượt, nhất là dưới một hình.

```html
<div class="k-controls"><label class="k-control"><span class="k-control__label">Learning rate <output></output></span>
  <input class="k-range" type="range" min="0" max="1" step="0.01" value="0.1"></label></div>
```

| Markup | Effect |
|---|---|
| `.k-input`, `.k-select`, `.k-range` | ô chữ, ô chọn, thanh trượt |
| `.k-controls` > `label.k-control` > `span.k-control__label` (+ `output`) + ô | lưới điều khiển, có lề và vạch trên để nằm dưới hình |
| `.k-controls--bare` | đứng riêng ngoài hình |
| `style="--k-control-min: 140px"` | bề rộng nhỏ nhất của ô (mặc định 200px; số cột tự theo bề rộng) |
| `.k-controls--2`, `.k-controls--3` | cố định số cột |
| `span.k-control__hint` sau ô | gợi ý hoặc lời báo lỗi |
| `aria-invalid="true"` | ô sai |
| `textarea.k-input` | ô nhiều dòng |
| `.k-input--sm` | 32px: ô lọc trong thanh công cụ, danh sách nổi, cây |
| `<select class="k-select">` | thành dropdown của kit (mục Dropdown); `data-k-dropdown="off"` giữ ô gốc, khi đó `.k-select` tạo dáng (cao 40px như dropdown) |

- Viền ô nhập, ô chọn, ô đánh dấu, ô ma trận: token `--line-strong` (≥ 3:1 với nền, WCAG 1.4.11). Nút phụ, lựa chọn quiz: `--line-btn`, nhẹ hơn.
  `--line`, `--line-2` chỉ cho vạch chia và viền khối.

**Thanh trượt**

- Trong hình: nối bằng `V.bind`. `V.bind` tô phần đã kéo, ghi `<output>`, đặt `aria-valuetext`, đánh dấu `data-k-bound`.
- Chưa nối: `range.js` làm việc ấy khi kéo (chuột, chạm, phím): số theo số chữ số thập phân của `step`, ghi vào `<output>` trong cùng `.k-control` nếu có.

| Attribute / function | Effect |
|---|---|
| `data-k-unit="…"` | đơn vị sau số |
| `data-k-range="off"` | trang tự lo số |
| `Kit.range.sync(input)`, `Kit.range.init(root)` | tô lần đầu cho thanh trượt chèn sau khi tải |

- Nhãn có `<output>` thì `<output>` thành control của nhãn: `range.js` đặt `aria-label` cho thanh trượt (chữ nhãn trừ số) và
  `aria-live="off"` cho `<output>` (số đã đọc qua `aria-valuetext`). Trong `.k-viz` việc này do `viz/mobile.js`.

### Search and empty state — `search.css`, `search.js` <!-- #search -->

Demo: [kit.html#search-field](kit.html#search-field)

Ô tìm cho danh sách dài; khối rỗng khi danh sách không có gì.

```html
<div class="k-search" data-k-slash><input class="k-input" type="search" placeholder="Search…" aria-label="Search"></div>

<div class="k-empty">
  <p class="k-empty__title">No chapters yet</p>
  <p>Một câu: vì sao không có gì, làm gì tiếp.</p>
  <a class="k-btn k-btn--sm" href="…">…</a>
</div>
```
- Kit thêm kính lúp và nút xoá. Esc xoá chữ. `data-k-slash`: phím `/` đưa con trỏ vào ô, một ô cho mỗi trang.
- Mỗi lần gõ, xoá phát `search {el, input, value}`; bấm Enter thêm `enter: true`. Trang tự lọc.
- `Kit.search.fold(chữ)`: chữ thường, bỏ dấu, để so. `Kit.search.clear(el)`.
- `.k-empty`: tối đa một nút; `<svg aria-hidden="true">` đứng đầu là hình tuỳ chọn.

### Checkbox, radio, switch — `choice.css`, `marks.css` (CSS only) <!-- #choice -->

Demo: [kit.html#choice](kit.html#choice)

Dùng cho bật / tắt trong form; input gốc của trình duyệt, vẽ lại bằng CSS.

```html
<label class="k-choice"><input type="checkbox" checked><span>Residual<small>dòng phụ</small></span></label>
<fieldset class="k-choices"><legend>Precision</legend>
  <label class="k-choice"><input type="radio" name="p" checked><span>FP16</span></label>
</fieldset>
```

| Markup | Effect |
|---|---|
| `label.k-choice` > `input[type=checkbox\|radio]` + `span` (`small`: dòng phụ) | một lựa chọn |
| `role="switch"` trên checkbox | công tắc |
| `fieldset.k-choices` > `legend` + các `label` | nhiều lựa chọn |
| `.k-check--hand` trên `label`, `fieldset`, `.k-quiz`, `.k-exercise`, `.k-tree` | dấu V như tick bằng bút, ô để trống nền; mọi ô đánh dấu bên trong theo |
| `.k-choices--row` | một hàng |

### Tabs — `tabs.css`, `tabs.js` <!-- #tabs -->

Demo: [kit.html#tabs](kit.html#tabs)

Dùng cho vài khối cùng cấp, mỗi lúc xem một khối.

```html
<div class="k-tabs">
  <div class="k-tabs__list"><button class="k-tabs__tab">Scores</button><button class="k-tabs__tab">Softmax</button></div>
  <div class="k-tabs__panel">…</div>
  <div class="k-tabs__panel">…</div>
</div>
```

- Tab thứ n ↔ panel thứ n. Kit gắn `role`, `aria`, phím ← → Home End.
- `data-k-tab-default="2"`: tab mở đầu (đếm từ 1).
- Panel hay thứ nằm trong panel có `id`: link `#id` tự mở đúng tab, kể cả tab lồng nhau. Nó ở đầu panel thì trang dừng ở hàng tab. Tab đang chọn luôn cuộn vào tầm nhìn; Back, Forward chỉ đổi tab, không cuộn.
- API: `Kit.tabs.select(root, index)` (đếm từ 0); `Kit.tabs.reveal(el)` mở mọi tab đang che `el`. Đổi tab phát `tabs {index, el}`.

## Content blocks <!-- #cat-content-blocks -->

Khối nội dung trong bài: mở đầu, ghi chú, so sánh, thuật ngữ, công thức, code. Viết trong JSON thì xem [`CONTENT-SCHEMA.md`](CONTENT-SCHEMA.md).

### Hero — `hero.css` <!-- #hero -->

Demo: [kit.html#hero](kit.html#hero)

Dùng ở đầu trang: tên khái niệm, tên tiếng Việt, một câu dẫn.

```html
<header class="k-hero">
  <p class="k-eyebrow">Chapter 06</p>
  <h1 lang="en">Self-Attention</h1>
  <p class="k-hero__vi">Cơ chế chú ý</p>
  <p class="k-hero__lead">Câu dẫn.</p>
  <div class="k-meta"><span class="k-stars" data-stars="5"></span><span data-k-readtime></span></div>
  <div class="k-hero__actions"><a class="k-btn k-btn--primary" href="#start">Start</a></div>
</header>
```

| Part | Effect |
|---|---|
| `p.k-eyebrow` | nhãn nhỏ; phân cách bằng `span.k-meta__sep` |
| `h1` | tên tiếng Anh (`lang="en"`); trang đã có h1 thì dùng `p.k-hero__title` |
| `p.k-hero__vi`, `p.k-hero__lead` | tên tiếng Việt, đoạn dẫn |
| `div.k-meta` | `span.k-stars[data-stars]`, `span[data-k-readtime]`, `span.k-meta__sep` |
| `div.k-hero__actions` | hàng nút |

### TL;DR and callouts — `callout.css` <!-- #callouts #tldr -->

Demo: [kit.html#tldr](kit.html#tldr) · [kit.html#callouts](kit.html#callouts)

Dùng TL;DR cho ý chính đầu trang; callout cho ghi chú, cảnh báo, ví von, phần chuyên sâu.

```html
<aside class="k-tldr" aria-label="TL;DR"><span class="k-tldr__label">TL;DR</span>
  <p class="k-tldr__big">Một câu bản chất.</p><ul><li>ý 1</li></ul></aside>
<div class="k-callout k-callout--warn"><p class="k-callout__title">Pitfall</p><p>…</p></div>
```

| Class | `p.k-callout__title` |
|---|---|
| `.k-callout--note` | Note |
| `.k-callout--tip` | Tip |
| `.k-callout--warn` | Pitfall |
| `.k-callout--danger` | Mistake |
| `.k-callout--analogy` | Analogy |
| `.k-callout--deep` | Deep dive |

### Compare and flow — `compare.css`, `flow.css` <!-- #flow #blocks #compare -->

Demo: [kit.html#blocks](kit.html#blocks) · [kit.html#flow](kit.html#flow)

Dùng compare để đặt hai, ba khối cạnh nhau; flow cho chuỗi bước, mốc thời gian.

```html
<div class="k-compare"><div class="k-compare__bad"><h4>RNN</h4>…</div><div class="k-compare__good"><h4>Attention</h4>…</div></div>
<ol class="k-flow k-flow--arrows"><li><b>Before</b> …</li><li class="is-on"><b>This chapter</b> …</li></ol>
```

| Markup | Effect |
|---|---|
| `div.k-compare` > hai, ba khối | ba khối: 3 cột, hoặc 1 cột khi hẹp |
| `.k-compare__good`, `.k-compare__bad` | tô viền bên đúng, bên sai |
| `ol.k-flow` > `li` > `b` tên bước (đứng đầu) + chữ | dãy bước, đánh số 01, 02… |
| `li.is-on` | bước đang nói |
| `.k-flow--arrows` | có mũi tên; bốn bước thì một hàng hoặc một cột, không xếp 2 × 2 |
| `.k-flow--plain` | không đánh số (mốc năm, danh sách không theo thứ tự) |
| `.k-flow--pairs` | hai cột, cho bốn bước chữ dài không mũi tên |
| `.k-flow--arrows.k-flow--rows` | một cột, tên bước bên trái, mũi tên xuống; cho bốn bước chữ dài có thứ tự |

### Before / after — `before-after.css`, `before-after.js` <!-- #before-after -->

Demo: [kit.html#before-after](kit.html#before-after)

Dùng khi hai ảnh cùng góc nhìn: bản đồ hai thời, tranh trước và sau phục chế.

```html
<figure class="k-ba" data-before="1950" data-after="2020" data-start="50">
  <img src="a.jpg" width="800" height="450" alt="…"><img src="b.jpg" width="800" height="450" alt="…">
  <figcaption>Chú thích.</figcaption>
</figure>
```

- Kéo, chạm, hoặc phím ← → (thanh trượt thật, `aria-label` là hai nhãn).

### Entry with slots — `entry.css` (CSS only) <!-- #entry -->

Demo: [kit.html#entry](kit.html#entry)

Dùng khi có một loạt nhiều mục cùng khuôn: nguyên tắc, lối nguỵ biện, chương sách. `k-slots` đứng riêng được trong một section.

```html
<article class="k-entry">
  <header class="k-entry__head"><span class="k-entry__no">01</span><h3 id="t01">Tên mục</h3><span class="k-entry__alt" lang="en">original name</span></header>
  <p>Định nghĩa.</p>
  <dl class="k-slots"><div><dt>Ví dụ</dt><dd><p>…</p></dd></div></dl>
</article>
```

| Markup | Effect |
|---|---|
| `.k-entry__no`, `.k-entry__alt` | số thứ tự; tên gốc, tên khác; bỏ được |
| `dl.k-slots > div > dt + dd` | nhãn bên trái, nội dung bên phải; khung hẹp hơn 560px thì nhãn nằm trên |
| `div.is-key` | ô ý chính: chữ to hơn |
| `.k-entry > details.k-details` (con cuối) | phần gập ở đáy mục, phẳng trong thẻ |

### Train of thought — `think.css` (CSS only) <!-- #think -->

Demo: [kit.html#think](kit.html#think)

Dùng khi kể một mạch suy nghĩ dẫn tới quyết định: hỏi, nghĩ hoặc thấy, rồi quyết.

```html
<ol class="k-think">
  <li class="k-think__ask"><span class="k-think__label">Tự hỏi</span><p>Điền trung bình vào ô trống nhé?</p></li>
  <li class="k-think__decide"><span class="k-think__label">Quyết</span><p>Để trống.</p></li>
</ol>
```

| Markup | Effect |
|---|---|
| `li.k-think__ask` | câu tự hỏi, chữ to và đậm |
| `li.k-think__think`, `li.k-think__see` | điều nghĩ, điều thấy |
| `li.k-think__decide` | quyết định, nút tô đặc |
| `--k-think-dot` | cỡ nút tròn (32px; điện thoại 28px) |

### Unit strip — `units.css` (CSS only) <!-- #units -->

Demo: [kit.html#units](kit.html#units)

Dùng khi muốn thấy bao nhiêu trên tổng số, mỗi ô một thứ đếm được (tối đa khoảng 200 ô).

```html
<figure class="k-units" style="--cols: 10">
  <div class="k-units__in">
    <div class="k-units__fit"><div class="k-units__grid" role="img" aria-label="3 ngày: 2 dùng được, 1 hỏng"><i data-tone="ok"></i><i data-tone="ok"></i><i data-tone="bad"></i></div></div>
    <ul class="k-units__key"><li data-tone="ok"><b>2</b><span>Dùng được</span></li><li data-tone="bad"><b>1</b><span>Hỏng</span><small>máy đo lỗi</small></li></ul>
  </div>
  <figcaption>Mỗi ô là một ngày.</figcaption>
</figure>
```

| Attribute | Effect |
|---|---|
| `data-tone` | `ok`, `bad` (✗), `warn` (–), `leak` (nền nhạt, có viền), `mute` (xám); mỗi nhóm một tone |
| `--cols` | số ô mỗi hàng |
| `--k-unit` | cỡ ô lớn nhất, 22px; khung hẹp thì ô nhỏ lại, luôn là số nguyên điểm ảnh |

Rê vào một dòng chú giải thì nhóm ấy nổi lên.

### Term tooltip — `term-tooltip.css`, `tooltip.js` <!-- #terms #tooltip -->

Demo: [kit.html#terms](kit.html#terms)

Dùng cho thuật ngữ tiếng Anh cần giải thích tại chỗ.

```html
<span class="term" data-term="embedding">Embedding</span>   <!-- tra glossary -->
<abbr data-tip="Giải thích tự do">d_k</abbr>                  <!-- không qua glossary -->
```

| Action | Result |
|---|---|
| Rê chuột / Tab | hiện |
| Chạm / bấm | ghim (có nút ×); khi ghim, thân tooltip không chặn chạm (chạm xuyên xuống chữ bị che) |
| Chạm ngoài, ×, Esc | ẩn |

- Thiếu `data-term` thì tra theo chữ (khớp cả `aliases`).
- Thuật ngữ không có trong glossary: `console.warn`, và gạch đỏ khi chạy ở localhost / `file://`.
- Thuật ngữ nối tooltip bằng `aria-describedby`; class `.is-tip-on` khi đang hiện.
- Màn cảm ứng: vùng chạm của `.term` và `abbr[data-tip]` ≥ 44px (lớp trong suốt `::after`, không đổi chiều cao dòng).
- API: `Kit.tooltip.show(el, pinned)`, `hide()`, `missing()`. Dữ liệu thuật ngữ: mục Glossary.

### Formula — `formula.css`, `math.js` <!-- #formula -->

Demo: [kit.html#formula](kit.html#formula)

Dùng cho công thức TeX, trong câu hoặc đóng khung có chú giải ký hiệu.

```html
<p>Softmax: $\softmax(z)_i$.</p>
<div class="k-formula">
  <p class="k-label k-formula__label">Scaled dot-product attention</p>
  <div class="k-formula__tex">$$\mathrm{softmax}(QK^\top/\sqrt{d_k})\,V$$</div>
  <dl class="k-formula__legend"><dt>$Q$</dt><dd>query</dd></dl>
  <p class="k-formula__say">Đọc thành lời: …</p>
</div>
```

- TeX thẳng trong chữ: `$x$`, `$$…$$`, `\(…\)`, `\[…\]`. Bỏ qua trong `code`, `pre`, `.k-nomath`.
- `$…$` là công thức khi `$` mở không đứng trước khoảng trắng, `$` đóng không đứng sau khoảng trắng và không đứng trước chữ số: "giá $5 và $6" vẫn là chữ.
  Câu có thể nhầm ("$5 hay 6$") thì viết `\$`. Luật chung cho HTML và JSON ở `js/core/tex.js`.
- Macro: `\R`, `\E`, `\Var`, `\Cov`, `\Corr`, `\SD`, `\SE`, `\logit`, `\softmax`; `\mid` không cho bẻ dòng.
- API: `Kit.math.render(el)` sau khi chèn chữ mới; `Kit.math.tex(src, el, display)`; `Kit.math.ready`.
- KaTeX nạp qua `Kit.lib('katex')`; nạp hỏng thì giữ nguyên TeX và hiện một `.k-callout--warn` đầu bài.

### Code block — `code-block.css`, `code-block.js` <!-- #codeblock -->

Demo: [kit.html#codeblock](kit.html#codeblock)

Dùng khi người đọc cần chép đoạn code. Đoạn không cần chép: `<pre><code>` trần.

```html
<div class="k-codeblock" data-label="Python"><pre><code>x = 1</code></pre></div>
```

- `data-label`: nhãn trên thanh (mặc định `Code`); thanh có nút Copy.
- API: `Kit.codeBlock.create({label, text})` → Node; `Kit.codeBlock.copyButton(() => text)` → nút Copy.

### Image figure — `figure.css`, `figure.js` <!-- #figure -->

Demo: [kit.html#figure](kit.html#figure)

Dùng cho ảnh có chú thích. `<figure><img><figcaption>` không class cũng có khung sẵn; thêm `k-figure` để có số hình và phóng to.

```html
<figure class="k-figure" id="fig-leaf">
  <img src="leaf.svg" width="640" height="400" alt="Lát cắt ngang lá cây">
  <figcaption>Lát cắt ngang một lá cây. <small class="k-figure__src">Nguồn: tên tác giả, CC BY 4.0</small></figcaption>
</figure>
<p>Xem <a href="#fig-leaf"></a>.</p>
```

| Markup | Effect |
|---|---|
| `width`, `height` trên `img` | giữ chỗ trước khi ảnh tải xong; thiếu thì trang nhảy |
| `div.k-figure__set > figure…` trong `.k-figure` | bộ nhiều ảnh, ảnh con mang a, b, c; `--k-fig-min` là bề rộng nhỏ nhất của một ảnh |
| `data-n="2.1"`, `data-n="off"` | tự đặt số hình; không đánh số |
| `data-zoom="off"` | không phóng to |
| `<a href="#fig-…"></a>` rỗng | tự điền "Figure 2" |

- Trong cửa sổ phóng to: ← → sang ảnh khác, bấm ảnh hoặc `Zoom 2×` để xem gấp đôi.
- Ảnh cần chấm bấm từng phần: [Labelled diagram](#labelled).

### Quote — `quote.css` (CSS only) <!-- #quote -->

Demo: [kit.html#quote](kit.html#quote)

Dùng cho câu trích có người nói.

```html
<figure class="k-quote">
  <blockquote lang="en"><p>Nguyên văn.</p><p class="k-quote__vi" lang="vi">Bản dịch.</p></blockquote>
  <figcaption><b>Adam Smith</b> <cite>The Wealth of Nations</cite> <span>1776</span></figcaption>
</figure>
```

- `.k-quote--verse`: thơ, giữ từng dòng. `.k-quote--pull`: câu lớn đứng giữa bài.

### Footnotes and sources — `footnotes.css`, `footnotes.js` <!-- #footnotes -->

Demo: [kit.html#footnotes](kit.html#footnotes)

```html
<p>Câu cần nguồn<a class="k-cite" href="#ref-origin"></a>.</p>
<ol class="k-refs"><li id="ref-origin">Darwin, C. (1859). <cite>On the Origin of Species</cite>.</li></ol>
```

- `ol.k-refs`: nguồn, số [1] [2]. `ol.k-notes`: chú thích, chữ a b. Số theo thứ tự nhắc tới; mục chưa ai nhắc xếp cuối.
- Rê chuột hoặc focus: xem nhanh. Chạm: mở và ghim. Bấm chuột, Enter: tới mục; mũi tên cuối mục đưa về chỗ đang đọc.
- `href` không có mục tương ứng: console báo.

### Video and audio — `media.css`, `media.js` <!-- #media -->

Demo: [kit.html#media](kit.html#media)

```html
<figure class="k-media">
  <video controls playsinline preload="none" poster="moon.jpg"><source src="moon.mp4" type="video/mp4"></video>
  <figcaption>Chú thích.</figcaption>
  <ol class="k-media__text"><li data-t="0:03">Trăng thượng huyền.</li></ol>
</figure>
<figure class="k-media" data-k-embed="youtube" data-id="0fKBhvDjuy0" data-title="Powers of Ten"><img src="cover.svg" alt=""></figure>
```

| Markup | Effect |
|---|---|
| `--ratio: 4 / 3` trên `.k-media` | tỉ lệ khung, mặc định 16 / 9 |
| `ol.k-media__text > li[data-t]` | bản chữ: bấm dòng thì phát từ giờ ấy, dòng đang phát sáng lên |
| `audio` trong `.k-media` | thanh phát của kit; `data-length="0:06"` là độ dài hiện trước khi file tải |
| `data-k-embed="youtube"`, `"vimeo"` | chỉ tải trang ngoài khi bấm; trang khác thì thêm vào `EMBEDS` ở `libs.js` |

- Mỗi lúc chỉ một video hoặc audio phát; đóng popup thì dừng.

## Disclosure and overlays <!-- #cat-disclosure -->

Khối gập, popup, lưới hình bấm mở.

### Expandable blocks — `expand.css`, `expand.js` <!-- #expand -->

Demo: [kit.html#expand](kit.html#expand)

Dùng cho phần sâu hơn mà người đọc tự mở.

```html
<details class="k-details k-details--deep"><summary>Counting parameters</summary><div class="k-details__body">…</div></details>
<details class="k-reveal"><summary>Show answer</summary><div class="k-reveal__body">…</div></details>
```

| Markup | Effect |
|---|---|
| `details.k-details` > `summary` + `div.k-details__body` | khối gập; trong summary được đặt `.k-level` |
| `.k-details--deep` | thêm nhãn Deep dive |
| `details.k-reveal` > `summary` + `div.k-reveal__body` | câu trả lời ẩn |
| `button[data-k-expand-all]` | mở / đóng mọi `.k-details`; có giá trị `="id"` thì chỉ trong phần tử ấy |
| `data-k-expand-skip` trên `details` (hoặc tổ tiên) | nút Expand all bỏ qua khối ấy (khối không thuộc bài đọc) |

- Link `#id` trỏ vào trong khối gập thì tự mở.
- API: `Kit.expand.all(open)`.

### Modal — `modal.css`, `modal.js` <!-- #modal #popup -->

Demo: [kit.html#modal](kit.html#modal)

Dùng cho popup: chi tiết không chen vào mạch đọc. Đóng thì đọc tiếp đúng chỗ.

```html
<button class="k-btn" type="button" data-k-open="d1">Details</button>
<dialog class="k-modal" id="d1"><div class="k-modal__panel">
  <div class="k-modal__head"><h2 class="k-modal__title">Lesson details</h2></div>
  <div class="k-modal__body">…</div>
</div></dialog>
```

| Markup | Effect |
|---|---|
| (không ghi dáng) | đo trước khi hiện: dưới 45% chiều cao màn thì là hộp giữa, còn lại là tấm đáy |
| `.k-modal--center`, `data-k-modal="sheet\|center"` | ép dáng |
| `.k-modal--wide` | popup chứa hình |
| `.k-modal--fixed` | lật nhiều nội dung mà khung đứng yên |
| `div.k-modal__foot > .k-btns` sau `.k-modal__body` | hàng nút không cuộn, nằm bên phải |
| `autofocus` ở một nút | nút ấy được chọn sẵn khi mở: Enter là bấm nó |
| `[data-k-open="id"]`, `[data-k-close]` | nút mở, nút đóng (nút × tự thêm) |

- Thứ tự nút: nút thoát trước, nút hành động cuối cùng, ở ngoài cùng bên phải.
- Hỏi trước khi xoá, bỏ dữ liệu: gọi `Kit.modal.confirm`, đừng tự dựng. Nút an toàn được chọn sẵn nên Enter là bấm nó; Esc, nút ×, lớp mờ cũng là nó.

```js
Kit.modal.confirm({ title: 'Delete note', text: 'Xoá ghi chú này?', safe: 'Keep', action: 'Delete', destructive: true })
  .then(function (yes) { if (yes) remove(); });
```

| Option | Effect |
|---|---|
| `title`, `text` hoặc `body: Node` | tên popup, câu hỏi |
| `safe` | chữ nút an toàn, mặc định `Cancel` |
| `action` | chữ nút hành động, ở ngoài cùng bên phải |
| `destructive: true` | nút hành động màu đỏ |
| `run: fn` | việc phải làm. Trả về Promise thì popup chờ xong mới đóng; hỏng thì popup ở lại và báo lỗi |
| `fail: fn(e)` | đổi lỗi của `run` thành câu cho người đọc |

Trả về Promise: `true` khi đã bấm nút hành động (và `run` xong), `false` khi giữ lại.

- Esc đóng tooltip, dropdown đang mở trước, rồi mới đóng popup. Tooltip của chữ trong popup gắn vào chính popup.
- Lớp mờ đóng popup chỉ khi nhấn và thả đều trên nó.
- `open()` lúc popup đang đóng dở thì giữ popup mở.
- `html { scrollbar-gutter: stable }` (`reset.css`) giữ chỗ thanh cuộn nên khoá cuộn khi mở popup không làm trang nhảy ngang.
- API: `Kit.modal.open(id | el)`, `close(id | el)`, `create({title, body, center, sheet, wide, fixed, foot})`. Mở, đóng phát `modal {open, el}`.

### Thumbnail gallery — `gallery.css`, `gallery.js`, `gallery-find.js`, `gallery-thumbs.js`, `ui-thumbs.js` <!-- #gallery -->

Demo: [kit.html#gallery](kit.html#gallery)

Dùng cho nhiều hình, mẫu cùng loại: lưới ô nhỏ, bấm một ô mở bản đầy đủ.

```html
<div data-k-gallery="diagrams">
  <template id="demo-stride" data-title="Stride and padding" data-thumb="stride" data-alias="old-id">…nội dung đầy đủ…</template>
</div>
```
- Mỗi `template` thành một ô bấm được: hình thu nhỏ + tên. 4 cột, 2 cột ở ≤ 640px. Bấm thì mở nội dung trong tấm đáy, có Previous / Next.
- Nhiều lưới cùng tên `data-k-gallery` dùng chung một tấm; Previous / Next đi qua hết. Giữa hai nút ghi tên nhóm (`.k-section--group`) và thứ tự trong nhóm ấy.
- Nút Back của trình duyệt đóng tấm, không rời trang. Close, Esc trả lịch sử về như lúc chưa mở; Previous / Next không thêm mục lịch sử.
- Tấm cao vừa nội dung của ô đang xem; hàng Previous / Next đứng yên ở đáy màn. Bấm trong tấm (HTML, khối gập, tab) không làm tấm đổi chiều cao, nút vừa bấm đứng yên.
- `#id` mở thẳng tấm; `data-alias` giữ link cũ. Nội dung chỉ dựng khi mở lần đầu, sau đó giữ trạng thái.
- Ô tìm: `div.k-search[data-k-gallery-find]` lọc mọi lưới của trang theo tên ô và `data-keywords` (từ đồng nghĩa, tiếng Việt không dấu); Enter mở ô khớp nhất.
  Phần tử `data-k-find-hide` ẩn khi đang tìm. Trên trang của kit, còn ba ô khớp trở xuống, hoặc bộ khác khớp hơn hẳn, thì chỉ sang ô khớp ở bộ khác; dữ liệu ở `kits/index.json`, do `kit-catalog.cjs` sinh.
- `data-thumb`: tên trong `gallery-thumbs.js` (diagram, `Kit.thumbs.names()`) hoặc `ui-thumbs.js` (component giao diện, `Kit.uiThumbs.names()`); hai file không trùng tên. Tự vẽ: `<svg data-thumb viewBox="0 0 200 128">` là con đầu của template.
- Thêm hình: `T['tên'] = function () { return …; }` trong `gallery-thumbs.js` hoặc `ui-thumbs.js`, ghép từ hàm có sẵn (`card`, `tb`, `axes`, `curve`, `cells`, `halo`…).
  Khung 200 × 128, vẽ trong 14…186 × 12…116; là bản thu nhỏ của diagram thật, không chữ (`tb` = vạch giả chữ); đường cong tính bằng công thức.
  Màu: chỉ token `--viz-*`, cùng bộ với hình thật (mục Recolouring figures); mỗi hình là ngọc `g1`…`g5` + một màu điểm `a` (san hô; tên có trong `IRIS` thì thành chàm). Lưới .75, trục 1, đường chính 2.2.
  Hình của một ngành: thêm từ file riêng bằng `Kit.thumbs.add` ([Field kits](#field-kits)).
- JS vẽ hình trong template: chạy ở `Kit.on('mount', ({root}) => …)`, không ở `KIT_READY` (lúc ấy hình chưa có trong trang).
- API: `Kit.gallery.open(id)`, `close()`. Mở, đóng phát `gallery {open, id, view}`.

## Data and catalogs <!-- #cat-data -->

Bảng, huy hiệu, lưới thẻ, trang chủ.

### Data table — `table-sheet.css`, `table-sheet.js`, `scroll-hint.js` <!-- #sheet #table -->

Demo: [kit.html#sheet](kit.html#sheet)

Dùng cho mọi bảng số, bảng tra; thêm sắp xếp, lọc khi bảng dài.

```html
<table class="k-table" data-k-sort data-k-filter="Filter models…">
  <thead><tr><th>Model</th><th class="num">BLEU</th></tr></thead>
  <tbody><tr><td>Transformer</td><td class="num">28.4</td></tr></tbody>
</table>
```

| Markup | Effect |
|---|---|
| `data-k-sort` | bấm tiêu đề cột để sắp xếp |
| `th[data-sort="none\|text\|num"]` | ép kiểu, hoặc tắt sắp xếp cột ấy |
| `td[data-value]` | giá trị sắp xếp khác chữ hiện |
| `data-k-filter="Placeholder…"` | ô lọc hàng |
| `th.num`, `td.num` | cột số: canh phải, `tabular-nums` (cột mà mọi ô thân là `td.num` thì kit tự thêm `.num` cho `th`) |
| `.k-table--sticky-col`, `--compact`, `--nowrap` | cột đầu đứng yên, hàng thấp, không bẻ dòng |
| `tr.is-hl`, `tr.is-bad` | hàng đang nói tới; hàng sai (vẫn ghi chữ hoặc ✗ trong ô) |
| `style="--k-sheet-max: 50vh"` trên `.k-sheet` | chiều cao tối đa khung cuộn (bảng trong `.k-details__body` không cuộn dọc trừ khi đặt biến này) |
| `.k-sheet--flow` | bảng cao theo trang, không khung cuộn lồng. Vừa bề ngang (kit gắn `.is-narrow`) thì tiêu đề dính dưới thanh trên; rộng hơn thì cuộn ngang |
| `.k-table--stack` | ≤ 640px mỗi hàng thành một thẻ, hàng tiêu đề thành dãy nút sắp xếp; `td[data-label]` hiện nhãn nhỏ |

- Bảng rộng hơn khung: mép còn cột mờ dần (scroll-hint, tự gắn; cũng cho công thức).
- Bảng không đặt `--k-sheet-max`, dài hơn khung ≤ 120px: kit gắn `.is-fit`, hiện hết.
- Ô lọc: so không dấu (`đ` = `d`), không phân biệt hoa thường, mọi ký hiệu coi như dấu cách, `1,400` = `1400`; ô rỗng hiện mọi hàng;
  ô chỉ có ký hiệu (`—`, `-`) thì so nguyên văn.
- Màn cảm ứng: nút sắp xếp có vùng chạm ≥ 44px (pseudo-element).
- API: `Kit.tableSheet.enhance(table)`, `alignNum(table)`, `Kit.scrollHint.scan(root)`.

### Data check — `data-check.css`, `data-check.js` <!-- #data-check -->

Demo: [kit.html#data-check](kit.html#data-check)

Dùng khi người đọc phải thấy cột nào, ô nào sai và vì sao. Khung chung, giữ chỗ, báo lỗi: [Figures from data](#data-figure).

```html
<figure class="k-viz k-data-check">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Data check</span>Match file</h3></header>
  <script type="application/json">
  { "columns": ["Match", { "name": "WeekDay", "mark": "bad", "why": "Thứ không khớp với ngày.", "drop": true }],
    "rows": [["Leeds – Hull", "Sat"], ["Derby – Stoke", { "v": "Mon", "mark": "ok" }]] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `columns[]` | tên cột, hoặc `{name, means, mark, why, drop, fixed, num, group}`: `means` nghĩa của cột, `why` vì sao sai, `drop` cột bị bỏ, `fixed` tên mới |
| `rows[][]` | giá trị, hoặc `{v, mark, why, fix}`; ô không ghi `mark` thì theo cột; ô trống tự mang `miss`; `"mark": null`: ô này không tô dù cột có tô |
| `mark` | trên cột: cả cột tô nhạt; trên ô: tô đậm. `bad` ✗ sai · `leak` » biết trước tương lai · `warn` ! đáng ngờ · `miss` trống · `ok` ✓ đã kiểm |
| `map` | `true`: bản đồ cột phía trên, xếp theo `group`; bấm một ô thì bảng cuộn tới cột ấy |
| `view` | lớp hiện lúc đầu: `raw`, `errors` (mặc định), `fixed` |
| `labels`, `hint` | đổi chữ chú giải (`{"bad": "…"}`); câu nhắc khi chưa bấm gì |

- Ba lớp: `Raw` không tô, `Errors` tô chỗ sai, `Fixed` hiện giá trị đã sửa (chỉ khi dữ liệu có `fix`, `fixed` hoặc `drop`).
- Bảng tĩnh chỉ cần tô vài ô: thuộc tính `data-mark` trên `td`, `th` của `.k-table`, cùng bộ màu và dấu.

### Badges — `badge.css`, `badge.js` <!-- #badges -->

Demo: [kit.html#badges](kit.html#badges)

Dùng cho sao ưu tiên, nhãn độ sâu, chip khái niệm, phím, thời gian đọc.

```html
<span class="k-stars" data-stars="4"></span>
<span class="k-level k-level--2">Deeper</span>
<span class="k-chip k-chip--accent">Transformer</span> <kbd class="k-kbd">/</kbd>
<span data-k-readtime></span>
```

| Markup | Effect |
|---|---|
| `span.k-stars[data-stars="4"]` | ★★★★☆; `data-label` đổi chữ đọc màn hình (mặc định `Priority`), `data-max` đổi số sao |
| `.k-level`, `.k-chip`, `kbd.k-kbd` | nhãn, chip, phím; `ul.k-chips > li.k-chip` xếp nhiều chip |
| `.k-chip--accent`, `--outline`, `--ok`, `--warn`, `--danger`, `--point` | tông của chip |
| `.k-chip--out` | đã loại: chữ gạch ngang |
| `.k-chip--sm`, `--float` | 18px chữ mono (số đếm, huy hiệu cuối hàng); chip nằm trên ảnh |
| `span[data-k-readtime]` | "~12 min read" tính từ chữ hiện ra trong `.k-article` (không tính khối đang gập); giá trị là selector thì đếm khối tổ tiên gần nhất khớp nó |

API: `Kit.badge.stars(el, n)`, `Kit.badge.readTime(root)`.

### Card grid — `card-grid.css`, `card-grid.js` <!-- #cards -->

Demo: [kit.html#cards](kit.html#cards)

Dùng cho lộ trình chương, danh sách page dựng từ dữ liệu.

```html
<div data-k-roadmap></div>              <!-- chương của khoá, từ window.COURSE, nhóm theo parts -->
<div data-k-collection="main"></div>    <!-- thẻ page từ window.HUB -->
```

- `data-k-collection="<mục>"` chỉ lấy page có `section` bằng mục đó (page không ghi `section` thuộc `main`); để trống thì lấy hết.
- `thumb` ở chương hoặc page (tên trong `gallery-thumbs.js`): hình thu nhỏ trên đầu thẻ; trên điện thoại hình đứng bên trái.
- Dữ liệu: mục Course data, Hub data.

### Book cover — `cover.css`, `cover.js` <!-- #cover -->

Demo: [kit.html#cover](kit.html#cover)

Dùng cho danh sách sách: tên sách, tác giả, một hoạ tiết nói đúng ý của cuốn sách. Trang chủ tự dựng từ `cover` của page.

```html
<ul class="k-shelf"><li><span class="k-shelf__stand">
  <span data-k-cover data-title="How to Lie with Statistics" data-by="Darrell Huff" data-tone="paper" data-art="bars"></span>
</span></li></ul>
```

| Attribute | Effect |
|---|---|
| `data-title`, `data-by` | tên sách, tác giả; bìa hẹp hơn 104px thì ẩn tác giả |
| `data-tone` | `paper` (mặc định), `ink`, `sky`, `coral`, `forest`, `sun`, `iris`, `mint`; màu ở `--cover-*` trong `css/tokens/colors.css`, giống nhau ở hai theme |
| `data-art` | `bars` cột cắt chân · `walk` đường đi có hướng · `window` ô cửa trên lưới chấm · `talk` hai lời đối nhau · `coins` chồng xu · `trees` rừng trồng thẳng hàng · `orbit` quỹ đạo · `books` chồng sách. Thêm: `ART` trong `cover.js` |
| `ul.k-shelf > li > .k-shelf__stand` | hàng bìa trên thanh kệ; `--k-shelf-gap` đổi khe |

JS: `Kit.cover.el({ title, by, tone, art })` trả về phần tử.

### Home index — `hub.css`, `hub.js` <!-- #hub -->

Demo: [kit.html#hub](kit.html#hub)

Dùng cho trang chủ: danh mục mọi page, tìm kiếm, phím tắt.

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
- Mục có `shelf: true`: mỗi page một bìa sách trên kệ ([Book cover](#cover)), chạy hết bề ngang khu; Simple là bìa và `hint`, Detailed là bìa nhỏ cạnh tên, tác giả, mô tả.
- Tìm: không phân biệt hoa thường và dấu (đ = d), mọi từ phải khớp, trên title, desc, tags, kind, khu, section, subject, `keywords`.
  Từ dưới 3 chữ cái phải khớp nguyên một từ; không có kết quả thì nới thành đầu từ. Xếp hạng: title, rồi tags / kind / môn / tên và `keywords` của mục, rồi `keywords` của page, rồi desc.
  Chương của khoá (`course`) chỉ có trong kết quả tìm.
- Phím: `/`, Ctrl / ⌘ + K vào ô tìm; ↑ ↓ chọn, Enter mở; Esc xoá rồi rời ô; `key` mở page; `v` đổi chế độ xem; `?` mở bảng phím tắt.
  Không chạy khi đang gõ, giữ Ctrl / ⌘ / Alt, bộ gõ đang ghép chữ, phím lặp, hoặc có `<dialog>` đang mở.
- Page có `section` lạ hoặc thiếu vào mục "Other" cuối trang; phím trùng thì mục sau mất phím. Cả hai báo ở console.

## Learning <!-- #cat-learning -->

Đi từng bước, tự kiểm, bài báo gốc.

### Stepper — `stepper.css`, `stepper.js` <!-- #stepper -->

Demo: [kit.html#stepper](kit.html#stepper)

Dùng cho quy trình nhiều bước, người đọc bấm qua từng bước.

```html
<div class="k-stepper" aria-label="RLHF steps"><ol class="k-stepper__steps">
  <li class="k-stepper__step"><h4>1 · SFT</h4><p>…</p></li>
  <li class="k-stepper__step"><h4>2 · Reward model</h4><p>…</p></li>
</ol></div>
```

- Kit thêm vạch tiến độ, Previous / Show all / Next, phím ← → (tắt khi Show all).
- Show all là nút bật / tắt: nhãn cố định, trạng thái ở `aria-pressed`. Nút đang focus bị khoá (Next ở bước cuối) thì focus sang nút kia.
- Trong `figure.k-viz`: stepper phẳng, thành một hàng của khung hình (không viền riêng), không có Show all; mẫu: `kit.html#demo-arch`.
- Khối bước giữ chỗ theo bước cao nhất: luôn luôn trong `.k-viz`; ngoài `.k-viz` chỉ khi các bước lệch nhau ≤ 96px.
- Đồng bộ hình: `Kit.on('step', d => { if (d.el.id === 'my-stepper') draw(d.index); })`.
- API: `Kit.stepper.go(el, i)` (đếm từ 0).

### Quiz — `quiz.css`, `quiz.js` <!-- #quiz -->

Demo: [kit.html#quiz](kit.html#quiz)

Dùng cho câu hỏi tự kiểm nhiều lựa chọn.

```html
<div class="k-quiz"><p class="k-quiz__q">Câu hỏi?</p><ul class="k-quiz__opts">
  <li><button class="k-quiz__opt">Sai</button></li><li><button class="k-quiz__opt" data-correct>Đúng</button></li></ul>
  <div class="k-quiz__explain">Giải thích (ẩn tới khi trả lời)</div></div>
```

- Đáp án đúng có `data-correct`.
- Trong `button.k-quiz__opt` viết chữ và `$…$` thẳng, không cần bọc `span`: nút là khối thường nên chữ lẫn công thức xuống dòng tự nhiên.
- Trả lời xong các lựa chọn bị khoá, focus sang dòng kết quả `.k-quiz__verdict` (`tabindex=-1`) đầu phần giải thích; có nút Try again.

### Exercises — `exercise.css`, `exercise.js` <!-- #exercise #multi #numeric #match #order #cloze #flashcards -->

Demo: [kit.html#multi](kit.html#multi) · [kit.html#numeric](kit.html#numeric) · [kit.html#match](kit.html#match) · [kit.html#order](kit.html#order) · [kit.html#cloze](kit.html#cloze) · [kit.html#flashcards](kit.html#flashcards) · [kit.html#exercise](kit.html#exercise)

Mọi dạng là một thẻ `.k-quiz`: câu hỏi `p.k-quiz__q`, phần làm bài, `div.k-quiz__explain` ẩn tới khi chấm. Kit thêm Check, Try again, dòng kết quả. Markup thiếu (không có đáp án đúng, thẻ một mặt…) thì hiện khung báo trong thẻ.

| Type | Markup in the card | Options |
|---|---|---|
| Multiple answers `.k-multi` | như quiz, nhiều `data-correct` | |
| Numeric answer `.k-numeric` | không cần gì thêm | `data-answer`, `data-tol="0.05"` hoặc `"2%"`, `data-unit="km"`, `data-units="km, m=0.001, kg"` (không có hệ số là đơn vị sai), `data-show` (chữ đáp án in ra) |
| Matching `.k-match` | `ul.k-match__pairs > li > b + span`: các cặp đúng; hai vế phải giống hệt nhau thì nối vế nào cũng đúng | |
| Ordering `.k-order` | `ol.k-order__items > li[data-note]`: thứ tự đúng; `data-note` hiện sau khi chấm, hai mục cùng `data-note` đổi chỗ được | `data-from`, `data-to`: nhãn hai đầu |
| Fill in the blank `.k-cloze` | `p.k-cloze__text` chứa `span.k-blank[data-answer="a\|b"]` | `data-bank` (chọn từ), `data-extra="x\|y"` (từ nhiễu), `data-accents="ignore"` |
| Flashcards `.k-flash` | `ul.k-flash__cards > li`: hai con là mặt trước, mặt sau | |
| Exercise set `.k-exercise` | `section > h3.k-exercise__title + .k-quiz…` | |

```html
<div class="k-quiz k-numeric" data-answer="2" data-unit="km" data-units="cm=0.00001, m=0.001, km">
  <p class="k-quiz__q">Bản đồ 1 : 50,000, hai làng cách nhau 4 cm. Ngoài thực địa là bao xa?</p>
  <div class="k-quiz__explain"><p>4 cm × 50,000 = 2 km.</p></div>
</div>
```

- Viết đáp án đúng, kit tự trộn. Matching và Ordering kéo được; phím và chạm cũng làm được trọn bài.
- Flashcards: Space lật, `1` Again, `2` Got it, ← → sang thẻ khác.
- Exercise set: mỗi câu một điểm, đúng một phần tính một phần. Flashcards tính theo số thẻ đã nhớ.
- Sự kiện: `Kit.on('exercise', d => …)` với `{el, score, max, done}`; quiz thường cũng phát.
- Dạng bài mới: `Kit.exercise.setup(q, {check, missing, reset, first})`, khuôn ở đầu `exercise.js`.

### Labelled diagram — `labelled.css`, `labelled.js` <!-- #labelled -->

Demo: [kit.html#labelled](kit.html#labelled) · [Cell](kits/biology.html#cell)

Dùng khi người đọc cần biết tên từng phần của một ảnh. Khung chung, giữ chỗ, báo lỗi: [Figures from data](#data-figure).

```html
<figure class="k-viz k-labelled">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Labelled diagram</span>Inside a volcano</h3></header>
  <div class="k-viz__stage"><img src="volcano.png" alt="Cross-section of a volcano"></div>
  <script type="application/json">
  { "points": [{ "x": 50, "y": 88, "label": "Magma chamber", "text": "Bể đá nóng chảy nằm sâu dưới núi." }] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `points[].x`, `y` | vị trí chấm, phần trăm của ảnh, gốc ở góc trên bên trái |
| `points[].label`, `text` | tên; lời giải thích hiện dưới hình |
| `points[].to` | `[x, y]`: vạch dẫn từ chấm tới chi tiết, khi đặt chấm ngoài chi tiết ấy |
| `src`, `alt`, `ratio` | ảnh khai trong JSON thay cho viết sẵn trong stage; `.svg` cùng site được chèn vào trang nên theo theme; `ratio`: rộng / cao, giữ chỗ khi ảnh chưa tải |
| `hint` | câu nhắc khi chưa chọn gì |

- `Test yourself`: giấu tên, hỏi từng phần theo thứ tự ngẫu nhiên; bấm sai thì đếm một lần trượt.

### Paper cards — `paper-card.css` (CSS only) <!-- #papers -->

Demo: [kit.html#papers](kit.html#papers)

Dùng cho danh sách bài báo gốc: năm, tên, tác giả, đóng góp một câu.

```html
<div class="k-papers"><article class="k-paper">
  <div class="k-paper__year">2017<small>NIPS</small></div>
  <div><h3 class="k-paper__title"><a href="https://arxiv.org/abs/1706.03762" target="_blank" rel="noopener">Attention Is All You Need</a></h3>
    <p class="k-paper__authors">Vaswani et al.</p><p class="k-paper__gist">Một câu đóng góp.</p>
    <div class="k-paper__tags"><span class="k-chip">Transformer</span></div></div>
</article></div>
```

## Figures and diagrams <!-- #cat-visualization -->

Hình tương tác, sơ đồ, và helper vẽ `Kit.viz`.

### Visualization — `figure-viz.css`, `controls.css` <!-- #visualization -->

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
`div.k-tokens` > `span.k-token` (`style="--c: var(--c3)"`, `<small>` id; `.k-token--unknown`: viền đứt màu danger cho `[UNK]` / OOV); trong JSON: khối [`tokens`](CONTENT-SCHEMA.md#tokens).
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

### Chart from data — `chart.css`, `chart.js` <!-- #chart -->

Biểu đồ chỉ cần số liệu, không viết JS. Demo: [kit.html#demo-chart-bar](kit.html#demo-chart-bar)

```html
<figure class="k-chart" data-k-chart="line" data-unit="years">
  <table>
    <caption>Life expectancy at birth</caption>
    <tr><th>Year</th><th>Japan</th><th>Vietnam</th></tr>
    <tr><td>1952</td><td>63.0</td><td>40.4</td></tr>
    <tr><td>2007</td><td>82.6</td><td>74.2</td></tr>
  </table>
  <figcaption>Nguồn: Gapminder.</figcaption>
</figure>
```

| `data-k-chart` | Data |
|---|---|
| `bar` | cột 1: tên mục; mỗi cột sau: một chuỗi (từ hai chuỗi: cột theo nhóm) |
| `line`, `area` | cột 1: trục x (toàn số tăng dần thì đúng tỉ lệ, không thì cách đều); mỗi cột sau: một đường. `area` nhiều chuỗi thì xếp chồng: ô trống hoặc số âm thì báo lỗi |
| `scatter` | `[tên,] x, y [, nhóm]`; có cột tên thì ghi tên cạnh điểm (tối đa 16 điểm) |
| `pie`, `donut` | tên phần, giá trị (không âm); quá 6 phần thì các phần nhỏ nhất gộp thành Other |
| `histogram` | một cột số đo thô; tự chia khoảng, khoảng là `[a, b)`, số nguyên thì khoảng rộng ít nhất 1; từ hai cột số thì báo lỗi |
| `box` | mỗi cột một nhóm, ô là từng số đo; tứ phân vị nội suy tuyến tính, râu tới điểm xa nhất trong 1.5 × IQR, ngoài đó vẽ vòng nhỏ |

Số liệu đặt ở một trong ba chỗ: `<table>`; `<script type="application/json">` trong figure (mảng các hàng có hàng đầu là tên cột, mảng object, hoặc
spec đầy đủ); `data-src="data/ten.csv"` (`.csv`, `.tsv`, `.json`, tính từ trang). Ô trống, `—`, `n/a`: thiếu số liệu. Đọc được `1,250` (hàng nghìn),
`8,5` và `0,125` (phẩy thập phân); ô kèm đơn vị (`12 km`) thì báo lỗi, đơn vị đặt ở `data-unit`.

| Attribute | Effect |
|---|---|
| `data-title`, `data-label` | tiêu đề (mặc định lấy `caption` của bảng), nhãn nhỏ phía trên |
| `data-unit` | đơn vị ở trục, thẻ số; `%`, `°`, `$`, `€` viết liền số |
| `data-x-label`, `data-y-label` | tên trục, khi khác tên cột |
| `data-highlight="tên"` | nhấn một mục (bar, scatter, pie, box) |
| `data-horizontal` | cột nằm ngang; tên mục không vừa thì hình tự nằm ngang |
| `data-stacked`, `data-stacked="percent"` | cột chồng; quy mỗi cột về 100% |
| `data-ref="25: Limit; 40: Max"` | vạch mốc, tên ở chú giải |
| `data-values="off"` | không ghi số trên cột |
| `data-min` | đáy trục y của line, scatter, box (cột và vùng luôn từ 0) |
| `data-log="x\|y\|xy"`, `data-trend` | trục log (line: `x`, `y`; scatter: cả ba), đường bình phương tối thiểu (khớp trên log khi trục là log); trục log gặp số ≤ 0 thì báo lỗi |
| `data-bins`, `data-height` | số khoảng gợi ý, chiều cao hình (px) |
| `data-colors="c2 viz-3"`, `data-k-palette` | màu từng chuỗi bằng tên token, hoặc đổi cả bảng màu; quá 6 chuỗi mà không đặt thì console cảnh báo, phần dư cùng màu xám |

- Đọc số: rê chuột, chạm, hoặc Tab vào hình rồi ← → Home End, Esc để thôi. Nút Table đổi hình thành bảng số tại chỗ, figure không đổi chiều cao.
- Bảng số luôn có trong trang cho trình đọc màn hình. File số liệu hỏng thì hiện khung báo và giữ nguyên bảng.
- Hai thang đo khác nhau: làm hai biểu đồ, kit không có hai trục y.
- Giữ chỗ lúc chờ JS: `style="--k-reserve: 360px"` trên figure (mặc định 420px).
- JavaScript: `const c = Kit.viz.chart(el, {type: 'line', title, unit, columns: ['Year', 'Japan'], rows: [[1952, 63], …]})`, `c.update({rows})`
  (trộn vào spec cũ), `c.stop()`. `el` là figure hoặc `div` trong một hình khác. Để kit nạp sẵn: thêm `data-k-chart` (trống) vào `el`, hoặc
  `window.KIT_NEEDS = ['chart']`.

### Architecture diagram — `arch.css` (CSS only) <!-- #arch #so-do-kien-truc -->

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
`.k-arch--cols`: nhiều cột cạnh nhau (encoder | decoder), tự xếp dọc trên điện thoại. `.k-arch__box--io`: ô vào / ra (bầu dục).
`[data-repeat]`: khung nét đứt, hai tờ xếp sau. Màu: `--c` trên một ô (chấm trước tên); `--k-skip` (đường tắt), `--k-on` (khối đang nói tới) trên `.k-arch`.
Trạng thái do JS trang đặt: `.is-on` (đang nói tới), `.is-dim` (mờ). Mẫu đồng bộ với stepper: `kit.html#demo-arch`.

### System diagrams — `uml.css`, `uml-base.js`, `uml-devices.js` <!-- #uml -->

Bộ hình phân tích thiết kế hệ thống, dùng chung một cách vẽ:

| Cần trả lời | Hình |
|---|---|
| Hệ thống gồm máy nào, gửi gì cho nhau? | [`uml-map`](#uml-map) |
| Làm được việc gì, cho ai? | [`uml-usecase`](#uml-usecase) |
| Ai gửi tin gì, trước sau ra sao? | [`uml-sequence`](#uml-sequence) |
| Quy trình đi qua tay những ai? | [`uml-activity`](#uml-activity) |
| Phải qua những điều kiện nào? | [`uml-decision`](#uml-decision) |
| Đang ở trạng thái nào, vì sao chuyển? | [`uml-state`](#uml-state) |
| Dữ liệu, lớp, bảng nối với nhau thế nào? | [`uml-class`](#uml-class) |
| App chia tầng ra sao, phần nào gọi phần nào? | [`uml-layers`](#uml-layers) |

- `icon`: `person`, `watch`, `phone`, `camera`, `health`, `server`, `web`; `chart`: một việc phân tích. Mỗi máy vài nét mảnh và một màu nhấn nhỏ; trang đổi màu bằng `--uml-person`, `--uml-watch`, `--uml-phone`, `--uml-server`, `--uml-web` ở `:root`.
- Nét màu chữ là đang có. Nét đứt màu `--c2` đứng yên, kèm chữ “Chưa có” (`todo: true`), là chưa có; đừng dùng màu và nét ấy cho nghĩa khác.
- Nét đứt chảy theo chiều gửi: `uml-map` chảy mọi đường đang có; `uml-sequence` chỉ chảy bước đang chọn; `uml-activity`, `uml-decision`, `uml-state` chỉ chảy đường nối với ô đang chọn. `uml-class`, `uml-layers` là quan hệ tĩnh nên không chảy. Hình khuất màn hình thì dừng; giảm chuyển động hoặc in thì là nét liền.
- Mảng đặc màu chữ chỉ dành cho thứ đang chọn.
- Bấm hoặc rê vào một phần tử: phần liên quan giữ nguyên, nét của phần còn lại nhạt đi, chữ thì không. Mở trang thì phần tử chính đã chọn sẵn, chưa mờ gì.
- Ô đọc nằm dưới hoặc cạnh hình. Nằm dưới thì bấm một phần tử, ô ấy dính đáy màn hình; bấm nút đóng, Esc hoặc bấm lại thì thôi.
- Khung hẹp hơn 600px: hình tự đổi sang bố cục dọc. Xem cả 390px và 320px trước khi xong.
- Cỡ: mọi chữ trong hình bằng `--fs-sm`, như bảng và lời dưới hình; phân cấp bằng độ đậm và màu, không bằng cỡ. Hình rộng tối đa 880px, đứng sát lề trái, không phóng theo màn hình; `uml-sequence` rộng hơn vì có cột bước đứng cạnh. Hình cao quá thì rút chữ, gộp bước, chuyển lời phụ vào `info`; đừng thu cỡ chữ.
- Hình không có nền riêng, chữ trên đường có miếng nền che nét. Đặt hình trong một thẻ thì đặt `--uml-bg` bằng màu nền của thẻ ấy.
- `--k-reserve`: chiều cao giữ chỗ, mặc định 620px; hình cao khác hẳn thì trang đặt lại theo id.
- Nhãn của kit trong hình (“Chưa có”, “Có”, “Không”…) đổi riêng cho một trang bằng `window.KIT_STRINGS`.
- Chữ trong dữ liệu là chữ thường, không đọc cú pháp trong dòng.

### System map — `uml.css`, `uml-map.js` <!-- #uml-map -->

Demo: [kit.html#uml-map](kit.html#uml-map)

Dùng khi hệ thống gồm vài máy hoặc vài khối, và cần biết chúng gửi gì cho nhau. Bấm một mũi tên: gửi gì, bằng cách nào, khi nào. Quy ước chung: [System diagrams](#uml).

```html
<figure class="k-viz k-uml-map">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Architecture</span>A library app on two screens</h3></header>
  <script type="application/json">{"label":"App, server và trang web của thư viện","legend":true,"begin":["phone","server"],"nodes":[{"id":"phone","name":"iPhone","sub":"mượn sách","icon":"phone","at":[0,0],"slim":[0,0],"info":"App của người đọc."},{"id":"server","name":"Server","sub":"giữ số liệu","icon":"server","at":[1,0],"slim":[0,1],"info":"Giữ sách và phiếu mượn."},{"id":"web","name":"Web","sub":"cho thủ thư","icon":"web","at":[2,0],"slim":[0,2],"info":"Trang của thủ thư."}],"links":[{"from":"phone","to":"server","text":"phiếu mượn","title":"Phiếu mượn","facts":[["Gửi gì","Mã sách và số thẻ."],["Bằng cách nào","HTTPS, POST."],["Khi nào","Lúc bấm Mượn."]]},{"from":"server","to":"phone","text":"nhắc trả","title":"Nhắc trả","todo":true,"facts":[["Gửi gì","Ngày phải trả."],["Bằng cách nào","Thông báo đẩy."],["Khi nào","Trước hạn một ngày."]]},{"from":"server","to":"web","text":"danh sách","title":"Danh sách","facts":[["Gửi gì","Sách đang được mượn."],["Bằng cách nào","HTTPS, GET."],["Khi nào","Mỗi lần mở trang."]]}]}</script>
  <figcaption class="k-viz__caption">Nét chạy theo chiều gửi là đang có. Nét cam đứng yên là chưa có.</figcaption>
</figure>
```

| Field | Effect |
|---|---|
| `nodes[].at` | `[cột, hàng]` ở khung rộng |
| `nodes[].slim` | `[cột, hàng]` ở khung hẹp; cột `0` ở giữa, `-1` bên trái, `1` bên phải |
| `nodes[].icon`, `sub`, `info` | máy; lời phụ dưới tên; lời hiện khi bấm vào máy |
| `links[].from`, `to`, `text` | hai máy; tên ngắn trên đường. Các link cùng chiều giữa hai máy gộp thành một đường |
| `links[].title`, `facts` | tên đầy đủ; `[[nhãn, lời]…]` hiện ở ô đọc |
| `links[].todo` | chưa có |
| `links[].href`, `more` | link ở cuối ô đọc và chữ của nó |
| `links[].also` | use case đi cùng đường mà không ghi trên hình; chỉ dùng khi có `contract` |
| `links[].sides`, `slimSides` | cạnh ra và cạnh vào: `"right left"`, `"bottom:-24 left"` (số là px lệch). Chỉ cần khi kit đoán chưa đẹp |
| `links[].nudge`, `slimNudge` | `[x, y]` dời chữ, tính bằng px |
| `begin` | `[từ, tới]`: đường chọn sẵn lúc mở trang |
| `contract`, `cases` | bảng dữ liệu của từng đường thay cho `facts`: [Data contract](#contract) |
| `side`, `scale`, `legend` | ô đọc đứng cạnh hình; cỡ hình máy, mặc định 1; chú giải hai kiểu nét |

### Use case diagram — `uml.css`, `uml-usecase.js` <!-- #uml-usecase -->

Demo: [kit.html#uml-usecase](kit.html#uml-usecase)

Dùng để kể hệ thống làm được những việc gì, cho ai. Mỗi use case một dòng chữ, xếp theo nhóm; dấu nhỏ cuối dòng cho biết máy nào cùng làm. Quy ước chung: [System diagrams](#uml).

```html
<figure class="k-viz k-uml-usecase">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Use case</span>What the library app does</h3></header>
  <script type="application/json">{"label":"Các use case của app thư viện","system":"Library app","icon":"phone","actors":[{"side":"left","id":"reader","name":"Người đọc","icon":"person"},{"side":"right","id":"server","name":"Server","icon":"server"}],"groups":[{"title":"Account","cases":[{"id":"in","text":"Đăng nhập","by":["reader","server"],"info":"Bằng số thẻ thư viện."},{"id":"out","text":"Đăng xuất","by":["reader"],"info":"Giỏ sách còn nguyên."}]},{"title":"Loans","cases":[{"id":"take","text":"Mượn sách","by":["reader","server"],"info":"Quét mã ở gáy sách."},{"id":"queue","text":"Xếp hàng chờ","by":["reader","server"],"extend":"take","info":"Chỉ khi sách đang có người mượn."},{"id":"remind","text":"Nhắc ngày trả","by":["server"],"todo":true,"info":"Trước hạn một ngày."}]}]}</script>
  <figcaption class="k-viz__caption">Mũi tên ngắn chỉ lên: việc chỉ xảy ra trong một số trường hợp của việc ở ngay trên.</figcaption>
</figure>
```

| Field | Effect |
|---|---|
| `system`, `icon` | tên và máy của khung |
| `actors[].side` | `left`, `right`; `in`: máy nằm trong hệ thống, đứng ở đầu khung, không có đường nối |
| `actors[].info` | lời hiện khi bấm vào actor; bỏ trống thì liệt kê use case của nó |
| `groups[].cases[].by` | id các actor tham gia |
| `cases[].info`, `href` | lời hiện khi bấm; link tới đặc tả |
| `cases[].todo` | `true`: cả việc chưa có; tên một máy: chỉ riêng máy ấy chưa có |
| `cases[].extend` | id của use case đứng ngay trước mà nó mở rộng |

### Sequence diagram — `uml.css`, `uml-sequence.js` <!-- #uml-sequence -->

Demo: [kit.html#uml-sequence](kit.html#uml-sequence)

Dùng khi thứ tự các tin giữa vài máy là điều cần hiểu. Đi từng bước; có tin bị mất và khung rẽ nhánh. Quy ước chung: [System diagrams](#uml).

```html
<figure class="k-viz k-uml-sequence">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Sequence</span>Borrow one book</h3></header>
  <script type="application/json">{"label":"Mượn một cuốn sách","actors":[{"id":"reader","name":"Người đọc","icon":"person"},{"id":"phone","name":"iPhone","icon":"phone"},{"id":"server","name":"Server","icon":"server"}],"steps":[{"title":"Quét mã","text":"Mã vạch ở gáy sách.","rows":[{"from":"reader","to":"phone","text":"quét mã"},{"at":"phone","text":"đọc mã sách"}]},{"title":"Hỏi server","text":"Sách có thể đã có người mượn.","rows":[{"from":"phone","to":"server","text":"POST loans"},{"alt":"[còn sách]"},{"from":"server","to":"phone","text":"ngày phải trả","reply":true},{"else":"[hết sách]"},{"from":"server","to":"phone","text":"số thứ tự chờ","reply":true},{"end":true}]},{"title":"Mất mạng","text":"App giữ phiếu lại và gửi sau.","rows":[{"loop":"[tới khi có mạng]"},{"from":"phone","to":"server","text":"gửi lại phiếu","lost":true},{"at":"phone","text":"giữ phiếu, chờ"},{"end":true}]}]}</script>
  <figcaption class="k-viz__caption">Bấm Next, hoặc bấm thẳng vào một bước.</figcaption>
</figure>
```

| Field | Effect |
|---|---|
| `actors` | 2 tới 5 máy, từ trái sang phải |
| `steps[].title`, `text` | lời của bước: ngang hàng với bước ở khung rộng, trong thanh bước ở khung hẹp |
| `rows: from`, `to`, `text` | một tin; `reply`: trả lời; `lost`: mất giữa đường |
| `rows: at`, `text` | việc một máy tự làm |
| `rows: alt`, `else`, `end` | mở khung rẽ nhánh, nhánh kế (bao nhiêu cũng được), đóng khung |
| `rows: opt` | mở khung chỉ chạy khi có điều kiện, không có nhánh kế |
| `rows: loop` | mở khung lặp lại; các khung lồng nhau và kéo qua nhiều bước được |

### Activity diagram — `uml.css`, `uml-activity.js` <!-- #uml-activity -->

Demo: [kit.html#uml-activity](kit.html#uml-activity)

Dùng cho một quy trình qua tay nhiều người hoặc nhiều máy, có rẽ nhánh và việc làm song song. Mỗi người một làn. Quy ước chung: [System diagrams](#uml).

```html
<figure class="k-viz k-uml-activity">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Activity</span>From shelf to desk</h3></header>
  <script type="application/json">{"label":"Mượn sách ở thư viện","lanes":[{"id":"reader","name":"Người đọc","icon":"person"},{"id":"phone","name":"iPhone","icon":"phone"},{"id":"server","name":"Server","icon":"server"}],"rows":[[{"id":"s","lane":"reader","kind":"start"}],[{"id":"scan","lane":"reader","text":"Quét mã sách","info":"Mã ở gáy sách."}],[{"id":"free","lane":"server","kind":"ask","text":"Còn sách?","info":"Server giữ số bản còn lại."},{"id":"wait","lane":"phone","text":"Hiện số thứ tự chờ"}],[{"id":"due","lane":"phone","text":"Hiện ngày trả","info":"Mượn được hai tuần."}],[{"id":"e","lane":"reader","kind":"end"}]],"links":[["s","scan"],["scan","free"],["free","wait","Không","side"],["free","due","Có"],["due","e"]]}</script>
  <figcaption class="k-viz__caption">Ô sáu cạnh là câu hỏi.</figcaption>
</figure>
```

| Field | Effect |
|---|---|
| `lanes` | các làn, từ trái sang phải; `icon` là một máy, hoặc vài máy chung làn: `["server", "web"]` |
| `rows` | từng hàng từ trên xuống; mỗi hàng là các nút `{id, lane, kind, text, sub, info, todo, icon}`; `null` là chỗ trống; `icon`: máy của nút khi làn có vài máy |
| `kind` | `act` (mặc định), `ask`, `start`, `end`, `bar`: vạch tách hoặc gộp việc song song, kéo tới làn `to` |
| `links` | `[từ, tới, chữ, kiểu]`; kiểu `side`: ra từ cạnh; `back`: quay lên một nút phía trên |

### Decision spine — `uml.css`, `uml-decision.js` <!-- #uml-decision -->

Demo: [kit.html#uml-decision](kit.html#uml-decision)

Dùng cho một chuỗi điều kiện: trả lời Có thì đi tiếp xuống, trả lời Không thì rẽ ra và dừng ở đó. Quy ước chung: [System diagrams](#uml).

```html
<figure class="k-viz k-uml-decision">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Activity</span>May this book leave?</h3></header>
  <script type="application/json">{"label":"Điều kiện để mượn được sách","sections":[{"title":"Người đọc","code":"Account","icon":"phone","nodes":[{"kind":"start","text":"Bấm Mượn"},{"kind":"ask","text":"Thẻ còn hạn?","exits":["Mời gia hạn thẻ"]}]},{"title":"Cuốn sách","code":"Loans","icon":"server","nodes":[{"kind":"ask","text":"Còn bản nào?","exits":["Xếp hàng chờ","Gợi ý cuốn khác"]},{"kind":"act","text":"Ghi phiếu mượn","main":true},{"kind":"end","text":"Xong"}]}]}</script>
  <figcaption class="k-viz__caption">Bấm một ô để thấy đường đi tới nó.</figcaption>
</figure>
```

| Field | Effect |
|---|---|
| `sections[].title`, `code`, `icon` | tên phần, lớp hoặc file lo phần ấy, máy |
| `nodes[].kind` | `start`, `ask`, `act`, `end` |
| `nodes[].exits` | mỗi câu một nhánh “Không” |
| `nodes[].info` | lời hiện khi bấm, hoặc một danh sách các ý; bỏ trống thì đọc các nhánh “Không” |
| `nodes[].main`, `yes`, `no` | việc chính; đổi chữ trên nhánh |

### State diagram — `uml.css`, `uml-state.js` <!-- #uml-state -->

Demo: [kit.html#uml-state](kit.html#uml-state)

Dùng khi một thứ có vài trạng thái và cần biết điều gì đưa nó sang trạng thái khác. Bấm một ô hoặc một mũi tên để đọc lý do. Quy ước chung: [System diagrams](#uml).

```html
<figure class="k-viz k-uml-state">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">State</span>The life of one copy</h3></header>
  <script type="application/json">{"label":"Trạng thái của một cuốn sách","icon":"server","states":[{"id":"shelf","name":"onShelf","sub":"trên kệ","at":[0,0],"first":true,"info":"Ai cũng mượn được."},{"id":"out","name":"onLoan","sub":"đang mượn","at":[1,0],"main":true,"info":"Có ngày phải trả."},{"id":"late","name":"overdue","sub":"quá hạn","at":[2,0],"info":"Người mượn bị nhắc."}],"moves":[{"from":"shelf","to":"out","text":"mượn","shift":[-12,0]},{"from":"out","to":"shelf","text":"trả","shift":[12,0],"nudge":[0,36]},{"from":"out","to":"late","text":"hết hạn"},{"from":"late","to":"shelf","text":"trả muộn","via":"under"}]}</script>
  <figcaption class="k-viz__caption">Tên trạng thái lấy từ code.</figcaption>
</figure>
```

| Field | Effect |
|---|---|
| `states[].at` | `[cột, hàng]` |
| `states[].first`, `main` | trạng thái bắt đầu; trạng thái chính |
| `moves[].via` | bỏ trống: thẳng, hoặc ngang rồi dọc; `v`: dọc rồi ngang; `over`, `under`: đi vòng |
| `moves[].shift`, `nudge`, `left` | dời điểm ra, điểm vào dọc theo cạnh; dời chữ; chữ bên trái đường |
| `moves[].y` | mũi tên đi ra từ một khung: ở ngang hàng ô nào |
| `frames` | `[{title, ids, id}]`: khung bao vài trạng thái; có `id` thì mũi tên đi ra được từ cả khung |
| `rowGap` | khoảng cách hàng, mặc định 72 |

### Class diagram — `uml.css`, `uml-class.js` <!-- #uml-class -->

Demo: [kit.html#uml-class](kit.html#uml-class)

Dùng cho các lớp, các bảng dữ liệu hoặc các file của một hệ thống, và quan hệ giữa chúng. Bấm một ô để xem nó nối với ô nào. Quy ước chung: [System diagrams](#uml).

```html
<figure class="k-viz k-uml-class">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Class</span>Books, copies and loans</h3></header>
  <script type="application/json">{"label":"Bảng dữ liệu của thư viện","columns":[["Loan"],["Book"],["Copy","Author"]],"slim":[["Book",0],["Copy",1],["Author",1],["Loan",0]],"classes":{"Book":{"sub":"một đầu sách","icon":"server","attrs":["PK isbn: text","title: text"],"main":true,"info":"Một đầu sách có nhiều bản."},"Copy":{"sub":"một bản in","icon":"server","attrs":["PK id: uuid","FK isbn: text"],"info":"Mỗi bản có mã riêng ở gáy."},"Author":{"icon":"server","attrs":["PK id: uuid","name: text"]},"Loan":{"sub":"một lần mượn","icon":"server","attrs":["PK id: uuid","FK isbn: text","due: date"],"info":"Mỗi lần mượn một dòng."}},"links":[{"from":"Book","to":"Copy","kind":"own","n":"1..*"},{"from":"Book","to":"Author","kind":"use"},{"from":"Loan","to":"Book","kind":"use"}]}</script>
  <figcaption class="k-viz__caption">Hình thoi đặc: chứa. Mũi tên đặc: dùng tới.</figcaption>
</figure>
```

| Field | Effect |
|---|---|
| `columns` | id các ô theo từng cột, từ trên xuống |
| `slim` | `[[id, bậc thụt]…]`: thứ tự ở khung hẹp; ô không có ở đây chỉ còn là một dòng `→` trong ô nối tới nó |
| `classes{}` | `name`, `sub`, `icon`, `attrs` (`"tên: kiểu"`, mở đầu `PK `, `FK ` thì thành nhãn khoá), `info`, `main`, `todo`, `beside`: id ô ở cột khác đứng ngang hàng |
| `links[].kind` | `own` chứa, `use` dùng tới, `make` sinh ra |
| `links[].n`, `side` | số lượng ở đầu `to`; `left`, `right`, `down`: cạnh mà đường đi ra |
| `gaps` | khoảng cách dọc của từng cột, mặc định 26 |

### Layer diagram — `uml.css`, `uml-layers.js` <!-- #uml-layers -->

Demo: [kit.html#uml-layers](kit.html#uml-layers)

Dùng cho một app chia theo tầng: tầng trên gọi tầng dưới. Hình chỉ vẽ nét giữa các ô cạnh nhau; bấm một ô thì ô đọc kể nó dùng những ô nào, ô nào dùng nó. Quy ước chung: [System diagrams](#uml).

```html
<figure class="k-viz k-uml-layers">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Class</span>Screens on top, data below</h3></header>
  <script type="application/json">{"label":"Các phần của app thư viện","layers":[{"title":"Screens","sub":"các màn hình","rows":[["Shelf","Loans"]]},{"title":"Data","sub":"lưu và gửi","rows":[["Cache","Store","Api"]]}],"classes":{"Shelf":{"sub":"kệ sách","icon":"phone","info":"Hiện sách còn trên kệ.","main":true},"Loans":{"sub":"sách đang mượn","icon":"phone","info":"Hiện ngày phải trả."},"Cache":{"sub":"bản chép","icon":"phone","info":"Xem được khi mất mạng."},"Store":{"sub":"kho chung","icon":"phone","info":"Cửa duy nhất để lấy số liệu."},"Api":{"sub":"gọi server","icon":"phone","info":"Gắn thẻ thư viện vào mỗi lời gọi."}},"links":[{"from":"Shelf","to":"Store","kind":"use"},{"from":"Loans","to":"Store","kind":"use"},{"from":"Store","to":"Cache","kind":"own","n":"1"},{"from":"Store","to":"Api","kind":"use"}]}</script>
  <figcaption class="k-viz__caption">Bấm một ô: ô đọc kể nó dùng ô nào, ô nào dùng nó.</figcaption>
</figure>
```

| Field | Effect |
|---|---|
| `layers[].title`, `sub` | tên tầng; một câu nói tầng ấy làm gì |
| `layers[].rows` | từng hàng, mỗi hàng là id các ô; `null` là chỗ trống, để hai ô cần nối đứng thẳng cột |
| `classes{}` | `name`, `sub`, `icon`, `info`, `main` |
| `links[].kind`, `n` | `own` chứa, `use` dùng tới, `make` sinh ra; số lượng ở đầu `to` |
| `call` | chữ trên mũi tên giữa hai tầng đầu, mặc định “gọi xuống” |

### Data contract — `contract.css`, `contract.js` <!-- #contract -->

Demo: [kit.html#contract](kit.html#contract)

Dùng để kể một cấu trúc dữ liệu: có cột gì, kiểu gì, giới hạn gì và ai chặn, kèm một hai dòng mẫu. Khối lồng mở ngay tại chỗ, có đường dẫn để quay lại. Một file dữ liệu dùng cho nhiều hình của trang; sửa một chỗ là mọi nơi đổi theo.

```html
<figure class="k-viz k-contract">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Data</span>What a loan looks like</h3></header>
  <script type="application/json">{"contract": "data/library-contract.json", "show": ["loan", "scan"]}</script>
</figure>
```

| Field | Effect |
|---|---|
| `contract` | đường dẫn file dữ liệu, tính từ trang; hoặc chính dữ liệu ấy |
| `show` | `[id…]`: xem vài cấu trúc, mỗi cấu trúc một tab |
| `index` | `true`: bảng mọi cấu trúc và đường mang nó |
| `fields` | `[{ "name", "at": ["loan.id"…] }]`: cùng một thứ nằm ở những cột nào |

File dữ liệu:

| Field | Effect |
|---|---|
| `structures{}` | `title`, `kind` (một đơn vị là gì), `fields`, `samples`, `sample_origin`, `limits_overall`, `notes` |
| `structures{}.fields[]` | `name`, `type`, `unit`, `nullable`, `key` (`PK`, `FK`), `limit`, `enforced_by` (ai chặn), `values` (các giá trị được phép), `default`, `offset` và `size` (byte), `meaning`, `source` (chỗ trong code, hiện khi bấm Where in code) |
| `structures{}.parts` | `{ "name", "ids": [cấu trúc…] }`: các phần còn lại của cùng một file, hiện nối tiếp trong một tab |
| `unused`, ở cột hoặc cả cấu trúc | nhãn “Not used yet”: có gửi mà chưa ai đọc; viết lý do hoặc `true` |
| khối lồng | tên có dấu chấm (`data.strokes[].kind`), hoặc `fields` trong cột, hoặc `ref` là id của một cấu trúc khác; không có `ref` thì dò tên trong `type` |
| `paths[]` | `id`, `from`, `to`, `use_case`, `transport`, `when`, `structures`: đường nào mang cấu trúc nào |
| `places`, `legend.enforced_by` | tên của mỗi máy trong `from`, `to`; lời giải thích từng nhãn ai chặn |
| `checked_at_commit`, `checked_on` | phần tử trống có `data-k-as-of="<file>"` hiện “Matches the code as of …” |

- `uml-map` có `contract`: bấm một đường thì bảng dữ liệu của đường ấy hiện dưới hình. Đường ghép với `paths` theo hai máy (id hoặc tên) và use case: tên trên đường, hoặc tên trong `also` của link khi không muốn ghi lên hình. Một đường mang nhiều use case thì có một hàng tab cho use case, một hàng cho cấu trúc; màn hẹp thì hàng cấu trúc thành ô chọn. Path không có đường cùng chiều thì nằm ở đường chiều ngược lại, kèm dòng Direction. Đường `todo` hiện “No format yet”. `cases`: `{ tên use case: link }`. Có path mà không có đường thì kit báo ở console khi chạy ở máy.
- `uml-class` có `contract`: lớp có `structure` lấy cột từ file.
- Link `#data-<id>` mở cấu trúc ấy, `#data-<id>.<cột lồng>` mở thẳng khối lồng. Nơi nghe link: `uml-map` có `contract`, không có thì hình `show` đầu tiên.
- In ra giấy: nơi nghe link in đủ mọi cấu trúc, mọi tầng.

## Kit.viz

Hình thật mang đúng màu và nét của hình thu nhỏ: một thang ngọc, một màu điểm, lưới mảnh, thẻ bóng mỏng, quầng ở điểm đang nói tới.
Màu truyền cho helper là tên token (`'c1'`, `'viz-3'`), `var(--…)` hoặc màu CSS bất kỳ; helper viết ra dạng CSS nên đổi theme không phải vẽ lại.
Chỉ canvas, heatmap tự vẽ và phép pha màu bằng JS mới cần `V.colors(el)` và `V.onTheme(fn)`.

### Recolouring figures <!-- #recolour #doi-mau-hinh -->

| Token | Role |
|---|---|
| `--c1` … `--c6` | màu chuỗi: `c1` chính, dương; `c2` so sánh, âm, đang nói tới; `c3` thứ ba, khung chọn; `c4`–`c6` chỉ dùng kèm nhãn hoặc nét khác |
| `--viz-1` … `--viz-5` | thang của màu chính, nhạt → đậm: ô heatmap, vùng tô, viền node |
| `--viz-hot`, `--viz-alt`, `…-soft` | hai màu điểm và nền nhạt của chúng |
| `--viz-bg`, `--viz-bg-2`, `--viz-card`, `--viz-edge`, `--viz-shadow` | nền sân khấu (trên, dưới), thẻ, viền thẻ, bóng |
| `--viz-grid`, `--viz-axis`, `--viz-ink`, `--viz-mute` | lưới, ray; trục, viền phụ; chữ; chấm phụ |

Đổi cả trang, hình lẫn nút: một biến `--brand` (Brand colour). Chỉ đổi hình thì có ba tầng, dùng tầng nhỏ nhất đủ việc (thử ở [kit.html#demo-palettes](kit.html#demo-palettes)):

```html
<!-- 1. Cả trang, hoặc mọi hình trong một vùng -->
<html lang="vi" data-k-palette="ocean">
<section data-k-palette style="--pal: #7a3fb0; --pal-hot: #c2571a; --pal-alt: #2a8a6a">…</section>

<!-- 2. Một hình: bảng dựng sẵn, hoặc ghi đè từng biến -->
<figure class="k-viz" data-k-palette="iris">…</figure>
<figure class="k-viz" style="--c2: var(--c5)">…</figure>

<!-- 3. Một phần tử -->
<span class="k-token" style="--c: var(--c5)">Hà</span>
<div class="k-arch__box" style="--c: #b04a86"><b>FFN</b></div>
```

```js
V.palette(fig, 'ember');                                   // tầng 2, đổi lúc chạy: hình tự vẽ lại
V.palette(fig, { c1: '#7a3fb0', 'viz-3': '#b58ad6' });     // ghi đè biến
V.palette(fig, null);                                      // về mặc định
V.svg(box, { w, h, palette: 'slate' });                    // chỉ một svg
V.line(svg, pts, { x, y, color: 'c5' });                   // tầng 3: opts.color ở mọi helper có vẽ màu
V.graph(svg, [{ id: 'a', x: 40, y: 40, text: '1', on: true, color: '#b04a86' }], []);
```

- Bảng dựng sẵn: `jade` (mặc định), `iris`, `ocean`, `ember`, `slate`. Bảng tự pha: chỉ cần `--pal`; `--pal-hot`, `--pal-alt` tuỳ chọn. Kit tự pha cả thang, nền, viền, bản tối.
- Đổi thuộc tính, style bằng tay khi trang đang chạy thì gọi `V.palette(el)` để heatmap, canvas vẽ lại.
- `V.colors(el)`, `V.seq(t, el)`, `V.div(t, el)`: đọc màu ở đúng phạm vi của `el`; bỏ `el` thì đọc ở `<html>`.
- Chữ có màu: `V.textColor('c2')` hoặc class `k-t-c` với `--c` (≥ 4.5:1). Không tô chữ bằng `c1`–`c6` thẳng.
- Đừng để màu nói một mình: thêm dấu + / −, nét đứt, hình chấm khác nhau.

| File | Functions |
|---|---|
| `theme-colors.js` | `colors(el)`, `css(c)` (tên token → `var()`), `textColor(c)`, `resolve(c, el)`, `series(i, el)`, `rgb(css)`, `mix(a, b, t)`, `seq(t, el)`, `div(t, el)`, `inkOn(bg)`, `palette(el, p)`, `palettes`, `onTheme(fn)` |
| `paint.js` | `grad(parent, stops, dir)`, `fade(parent, c, a, b)`, `tone`, `tint(c, %)`, `halo`, `card`, `dashFrame`, `meter`, `chip`, `bracket(parent, x, y, w, h)`, `bez`, `hop`, `ribbon` — xem Shared drawing marks |
| `svg.js` | `svg(box, {w, h, label, palette})`, `el(tag, attrs, parent)`, `text(p, x, y, s, attrs)`, `clear(n)`, `defs(svg)`, `canvas(box, {h})`, `tip(stage)`, `point(svg, e)` (toạ độ chuột → viewBox) |
| `scale.js` | `linear(domain, range)` (`.invert`, `.ticks`), `band(n \| ['A', 'B'], range, pad)` (`.x(i)`, `.center(i)`, `.bw`; đưa thẳng vào `axes` làm trục phân loại), `ticks(a, b, n)` |
| `scale-log.js` | `log(domain, range)` thang log10 (`.invert`, `.ticks()` các bậc 10, `.minor()` 2…9 × 10^k) |
| `axis.js` | `frame(svg, {m})`, `axes(svg, {x, y, frame, xTicks, yTicks, fmtX, fmtY, xLabel, yLabel, grid, yLine, xMinor, yMinor})`, `fmt(v, digits)`: `12,000`, dạng mũ từ 1e7 hoặc dưới 1e-3; nhãn trục tự thêm chữ số để hai mốc không trùng, tự viết gọn `12K` khi chật; chỉ cần một trục thì trục kia ghi `null`; `xMinor: true` lấy `x.minor()`; có lưới ngang thì bỏ vạch trục Y (`yLine: true` để giữ) |
| `format.js` | `compact(x, digits)`: 1e9 → `1B`, 3.22e10 → `32.2B`, 1.4e12 → `1.4T` |
| `plot-line.js` | `path(pts, x, y)`, `line(parent, pts, {x, y, color, width, dash, flow, area, halo})` (`area`: vùng tô nhạt dần xuống đáy), `circle(parent, cx, cy, {r, color, ring, halo})` (chấm tròn), `fn(f, [a, b], n)` |
| `bar.js` | `bars(box, values, {labels, max, fmt, w, color, colors, highlight, accent, card})` → `{update(values, {highlight, marks})}`; `card: 'Tiêu đề'`: các thanh trong một thẻ, nhãn phía trên thanh; `marks`: giá trị thứ hai, vòng tròn trên thanh; khung hẹp hơn `w` (560) thì vẽ lại ở bề rộng thật |
| `grouped-bars.js` | `groupedBars(parent, groups, {band, y, base, gap, rx, colors, highlight, accent, attrs(i, j, v)})` → `{rects, x(i, j), w}` — cột đứng, mỗi nhóm K chuỗi; hai chuỗi: chuỗi sau là bản nhạt có viền |
| `heatmap.js` | `heatmap(box, M, {rows, cols, min, max, diverging, color, accent, values, cell, cellH, maxW, fmt, bars, keys, onHover, onLeave, onClick})` → `{update(M), focus(r, c)}`; `cellH`: ô thấp hơn hoặc cao hơn bề rộng; `bars: true`: bên phải là các thanh của hàng đang chọn, nối bằng dải nhạt; ô `null` / `±Infinity` = bị che (viền đứt, không số; `masked: 'plain'`: ô xám trơn, cho ma trận lớn); `focus(r)` khung quanh cả hàng, `focus(null)` bỏ; có `onClick` thì chọn ô được bằng phím (Tab, mũi tên, Enter); `keys: false`: tắt, khi hình đã có đường phím khác |
| `arcs.js` | `arcs(box, tokens, {gap, h, maxW, fontSize, color, accent, label})` → `{update(from, weights, {values, min}), onPick(fn)}` — cung từ token `from`, dày theo weight; cung nặng nhất và token đang hỏi mang màu `accent`; số trên cung tự tránh cung khác, luôn gần cung của nó nhất |
| `matrix.js` | `matrix(box, M, {name, rows, cols, editable, step, digits, fit, heat, onChange})` → `{get(), set(M), mark(r, c, cls)}`; `matrixRow(box, [panel, '×', panel, '=', panel])`: phép tính trên một hàng — bảng HTML có ngoặc, CSS ở `matrix.css`; `fit: true`: ô hẹp lại theo khung; không có `rows` thì không có cột nhãn; ô tô nhạt theo độ lớn (`heat: false` để tắt) |
| `slider-bind.js` | `bind(input, fn, {output, fmt})` → `{get, set}`, `control(parent, {label, min, max, step, value, onInput})` |
| `animate.js` | `loop(fn(dt, t), el)` → `{start, stop, toggle, running}` (`el` khuất (cuộn khỏi màn, popup đóng, bị gỡ khỏi trang) hay tab ẩn thì ngừng xin khung hình, hiện lại thì chạy tiếp, `running` vẫn `true`; luôn truyền `el`). `tween(from, to, ms, fn, ease)` → Promise có `cancel()`: chạy hết trả `true`, huỷ thì đứng ở giá trị đang có và trả `false`; `ease`: `ease.inOut` (mặc định), `ease.out`, `ease.linear` hoặc hàm; khi `reduced` hay `ms = 0` thì gọi `fn(to)` một lần, ngay lập tức. `reduced`: `true` / `false` theo cài đặt của máy lúc đọc |
| `numeric.js` | `softmax(z, T)`, `dot(a, b)` (tích vô hướng), `matvec`, `matmul`, `transpose`, `rng(seed)`, `randn(rng)`, `range`, `sum`, `argmax`, `round` |
| `marker.js` | `arrow(svg, {color, size, orient})` → `'url(#id)'` cho `marker-end` / `marker-start` |
| `clip.js` | `clip(svg, frame \| {x, y, width, height}, parent, rx)` → `<g>` bị cắt trong vùng vẽ (`rx`: bo góc), gắn vào DOM lúc gọi |
| `resize.js` | `onResize(el, fn(w), {min, measure, key})` → vẽ lại khi bề rộng đổi > `min` px (mặc định 4), hoặc khi `key(w)` đổi (ví dụ `w < 520`) |
| `hold.js` | `hold(el \| [el], worst)` → `{update()}`: giữ `min-height` theo trạng thái cao nhất, tự đo lại khi đổi bề rộng và khi font nạp xong |
| `ui.js` | `ui(fig, {head, ui, …})` dựng điều khiển vào chỗ trống của khối viz; `ui.btns(list)`, `ui.range(o)` (`label`: chữ hoặc Node), `ui.controls(list)`, `ui.readouts(pairs)`, `ui.lit(h-literal)`, `ui.text(fig, key)` (lời trong trường `texts` của khối viz) |
| `mobile.js` | `minFont(svg, {px: 11, base: 11, max: 1.6})` → `{k(), update(), stop()}`: đặt `--k-fk` trên svg để chữ cỡ `base` hiện ≥ `px` px (kẹp `max`); cũng bật bằng `V.svg(box, {…, minFont: true})` hoặc `data-k-minfont` trên svg / figure. `fontK(svg)` → hệ số đang áp. `dock(figure)` (kit tự gọi; gọi lại sau khi thêm `.k-controls`), `a11y(figure)` |

Lưu ý: rect của heatmap mang `data-r` / `data-c`; điều khiển của trang đừng đặt tên `data-r`, `data-c` (bộ chọn `[data-c]` sẽ trúng ô).
Chữ, vạch trong SVG: class `k-t-muted`, `k-t-strong`, `k-t-mono`, `k-t-halo` (viền nền quanh chữ đè lên đường), `k-t-c` (chữ theo `--c`), `k-axis`, `k-grid`, `k-node`,
`k-edge`, `k-cell`; không ghi mã màu.
Chữ SVG trên điện thoại (≥ 11px thật):
1. Tốt nhất: vẽ lại ở bề rộng thật — `V.onResize(stage, w => draw(w))`, viewBox rộng đúng `w` (1 đơn vị = 1px), bố cục hẹp khi `w < 520`.
2. Lưới an toàn: `V.minFont(svg)` / `minFont: true` / `data-k-minfont`. CSS nhân cỡ chữ của `.k-svg text` (12), `.k-t-muted`, `.k-t-mono`,
   `.k-axis text` (11), `.k-arc-val` (12) với `--k-fk`. `.k-t-fixed`: chữ không phóng (số trong ô heatmap). Cỡ chữ inline
   (`style="font-size:13px"`) không được nhân: dùng class hoặc `calc(13px * var(--k-fk, 1))`. Bật xong thì xem ảnh 390px, dời nhãn chồng nhau
   (JS đo chữ thì nhân với `V.fontK(svg)`).

### Shared drawing marks — `paint.js` <!-- #paint #manh-ve-chung-paint-js -->

Khi không helper nào vẽ sẵn thứ cần vẽ. Gradient nằm trong chính `parent`, `V.clear(parent)` là sạch.

```js
V.halo(g, x, y, { r: 6, color: 'c2' }); V.marker(g, 'dot', x, y, { r: 6, color: 'c2' });   // hoặc V.marker(…, { halo: true })
V.dashFrame(g, 20, 20, 200, 120, { sheets: 2 });              // khung nét đứt, hai tờ xếp sau: phần lặp × N
V.card(g, 40, 40, 160, 36); V.meter(g, 52, 62, 136, 6, 0.4);  // thẻ, thanh tải trong thẻ
V.bez(g, 200, 58, 280, 90, { flow: true, head: true });       // dây cong đậm dần, có mũi tên
V.chip(g, 120, 20, '+0.42', { color: 'c2' });                 // viên chữ, ví dụ gradient trên dây
V.hop(g, x0, y0, x1, y1);                                     // bước nhảy nét đứt của gradient descent
V.ribbon(g, [x0, a, b], [x1, c, d], { color: 'c3' });         // dải mờ nối cạnh x0 (từ a tới b) sang cạnh x1 (từ c tới d)
V.el('rect', { x, y, width, height, rx: 4, fill: V.tone(g, 'c1', 'y') }, g);   // cột đổi sắc nhẹ
```

- Mỗi hình một màu điểm, chỉ cho thứ đang nói tới; phần còn lại dùng thang ngọc và xám.
- Quầng chỉ ở một, hai điểm; đặt nó trước chấm.
- `V.ribbon`: `vertical: true` nối hai cạnh nằm ngang, ghi `[y, x0, x1]`; `straight: true` là tia thẳng; `from`, `to`: độ đục hai đầu.
  Dời dải đã vẽ: `el.setAttribute('d', V.ribbon.d(a, b, o))`.
- Chuyển động khi rê chuột vào hình: quầng tự nở; nét đứt có class `k-dash-flow` chảy chậm theo chiều vẽ. `V.hop`, và `V.bez`, `V.vector`, cạnh `V.graph` có `dash`,
  tự có class ấy; `V.line` thì thêm `flow: true`. Đổi chiều: `--k-flow-dir: reverse` trên phần tử. Vạch tham chiếu, trục thì để yên. Kit tự tắt khi
  `prefers-reduced-motion` hoặc máy không có chuột.
- Ngoại lệ: bộ sơ đồ [`uml-*`](#uml) cho nét đứt chảy ngay khi mở trang, vì chiều chảy là chiều gửi dữ liệu.

### Ready-made figures — `Kit.viz` <!-- #viz-helpers #hinh-dung-san-trong-kit-viz -->

- Vẽ thứ có trong bảng thì gọi helper, đừng vẽ tay trong trang.
- `V.innerW(stage)` cho bề rộng viewBox; vẽ lại bằng `V.onResize`; chữ khi ấy luôn ≥ 11px (kèm `minFont: true`).
- Màu: tên token, `var(--…)` hoặc màu CSS; xem Recolouring figures.
- Mọi nhãn của một hình đưa vào một lần gọi (`V.labels`, `V.scatter`, `V.graph`) thì chúng mới tránh được nhau.
- Chú giải là `V.legend` (HTML dưới hình), không vẽ chú giải trong SVG.
- Số âm in bằng "−": `V.fmt` và nhãn trục tự làm; chuỗi tự ghép thì bọc `V.minus(s)`.
- `V.arch.mark(root, step, {dim: false})`: tô khối đang tới, các khối khác không mờ.
- `V.bars(…, {limit: v})`: vạch đứt ở `v`, thanh vượt mang màu `accent`, phần quá vạch nhạt đi.
- Node dùng `level`: gọi `g.update()` trong `V.onTheme`, vì màu lõi tính lúc vẽ.
- Tìm loại hình: `kit.html`, mục Visualization (lưới hình thu nhỏ); mã ngắn nhất để chép: `demo/snippets/<tên>.html`; bản đủ tương tác: `demo/viz-gallery.js`, `demo/viz-demo.js`.
- Sửa helper vẽ thì chạy `node common/ui/tools/smoke.cjs common/ui/demo/snippets/*.html`.

| Helper | Use for | File |
|---|---|---|
| `V.graph(svg, nodes, edges, {arrow, box, curve})` | mạng neuron, computational graph (`op`: phép tính, `bend`: cung gradient ngược), định tuyến token → expert; node `level: 0…1`: lõi tô theo activation; `bar: {v, max, cap, over}`: thanh tải; cạnh `arrow: 'dot'`, `opacity` | `graph.js` |
| `V.scatter(parent, points, {x, y, step, onMove, segs})` | chấm có tên (`on: true`: có quầng), kéo 2-D hoặc trên trục số (`drag: 'x'`) | `scatter.js` |
| `V.labels(parent, items, {box, boxes, segs})`, `V.label(parent, x, y, text, o)` | nhãn tự tránh, kẹp trong khung | `label.js` |
| `V.segs(points, x, y, width)` | biến đường cong thành vật cản cho nhãn | `label.js` |
| `V.legend(parent, [{label, kind, color, note}], {grid})` | chú giải đúng nét (line, dash, dot, diamond, band, hatch…); `grid: true`: bảng chú giải chia cột, `note` là dòng nhỏ dưới tên | `legend.js` |
| `V.marker(parent, kind, cx, cy, {r, color, halo})` | chấm ●, ○, ■, □, ◆, ★ | `marker.js` |
| `V.vector(parent, x1, y1, x2, y2, {color, from, to})` | mũi tên vector, bỏ qua khi quá ngắn | `marker.js` |
| `V.cursor(svg, {x, frame, onMove})` | vạch đọc số theo chuột, ngón tay; theo khi lướt hay khi nhấn giữ: `#follow` | `cursor.js` |
| `V.region(parent, [a, b], {x, frame, hatch})` | dải nhạt, vùng ngoại suy gạch chéo | `region.js` |
| `V.refLine(parent, v, {y, frame, label})` | vạch tham chiếu | `region.js` |
| `V.boundary(parent, [a, b, c], {x, y, frame})` | đường thẳng a·x + b·y + c = 0 | `region.js` |
| `V.field(parent, f, {x, y, frame, color, color0})` | nền vùng quyết định 2-D, hai phía hai màu; `color0: false`: chỉ tô phía 1 | `field.js` |
| `V.tangent(parent, f, a, {x, y, frame, slope, rise})` | tiếp tuyến đã cắt trong khung; `rise: true`: tam giác độ dốc | `tangent.js` |
| `V.windowGrid(box, M, {win, gray, onMove})` | kernel trượt trên ảnh, feature map có ô chọn; `gray: true`: điểm ảnh 0 = đen; `'ink'`: nét vẽ, 0 = ô trống; `.rect(r, c, h, w)`: chỗ của cụm ô trên màn hình, để vẽ tia nối | `window-grid.js` |
| `V.tokenRow(svg, n, at, {y, width})` | dãy token đang có ở một bước; `at(i)` → `[chữ, trạng thái]`: `now`, `cached`, `new`, `idle`; hết chỗ thì phần đầu gộp thành "+k" | `token-steps.js` |
| `V.tokenSteps(svg, {prompt, steps, at, from, y, height, maxCell})` | bậc thang bước × token: ô tính ở bước ấy, ô đọc lại; `from(bước, độ dài)`: token đầu tiên phải tính, mặc định như KV cache; ô nhỏ quá thì vẽ đoạn liền | `token-steps.js` |
| `V.stride(box, {n, k, p, s})` | dải ô stride, padding; các vị trí của kernel xếp bậc thang, vị trí cuối mang màu chọn | `stride.js` |
| `V.logBars(parent, values, {x0, x1, y, layers, skip})`, `V.pow10(n)`, `V.put(el, text)` | cột theo layer trên trục log; `dir: 'down'` / `'up'`: chỉ một phía của mốc 1, kèm `ticks`; `pow10`: chữ "10⁻⁸" cho SVG; `put`: ghi readout, số mũ thành `<sup>` cho dễ đọc | `log-bars.js` |
| `V.numberLine(parent, {x, y, ticks})`, `V.mapArrows(parent, values, f, o)` | trục số, ánh xạ z → x | `map-axis.js` |
| `V.arch.box(…) / arrow / add / res / group / col / build / mark / link` | sơ đồ khối `.k-arch` theo stepper; `box(…, {hot: true})`: khối mang màu điểm; `build(…, {slim: true})`: một cột hẹp ở giữa | `arch.js` |
| `V.rank(parent, items, {onChange, perCol, hot})` | danh sách xếp hạng: kéo hàng, hoặc ↑ ↓; mục có `score: 0…1` thì có thanh điểm; có số âm (−1…1) thì mọi thanh mọc từ vạch 0 ở giữa; `hot(id, ids)`: hàng cần chú ý; `perCol: 5`: quá 5 mục thì sang cột mới ở màn rộng, chỉ còn nút | `rank.js` |
| `table.k-viz-table` | bảng số bên cạnh hình; `--k-name` bề rộng cột tên, `--k-row` chiều cao hàng, `--k-on` màu hàng đang chọn | `viz-marks.css` |
| `ul.k-legend.k-legend--center` | chú giải canh giữa | `viz-marks.css` |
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
V.legend(stage, [{ label: 'fit', kind: 'line' }, { label: 'beyond the data', kind: 'hatch', color: 'viz-axis' }]);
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

### HTML classes for figures — `viz-marks.css`, `figure-viz.css` <!-- #viz-classes #class-html-di-kem-css-components-viz-marks-css -->

| Class | Role |
|---|---|
| `.k-token.is-new` / `.is-active` / `.is-cached` / `.is-off` | token vừa tạo hoặc vừa gộp / đang tính / đọc từ cache / bị bỏ. Đang chọn: `aria-pressed` |
| `.k-token--strong` / `--plain` | nền đậm hơn / không tô |
| `.k-tokens--ids`, `.k-tokens__caret` | ID (`<small>`) nằm dưới token; con trỏ đang viết |
| `.k-prompt > p.k-prompt-line > span + span.k-prompt-line__tag` | thẻ prompt; `--test`: dòng model viết tiếp |
| `.k-prompt--sheet`, `.k-prompt__head`, `.k-prompt-line__arrow`, `.k-prompt__out`, `.k-prompt__caret` | tờ thứ hai xếp sau, đầu thẻ, mũi tên trong dòng, chữ model viết ra, con trỏ |
| `.k-viz__card` | thẻ nhỏ trong sân khấu |
| `.k-viz__eq > .k-viz__panel + .k-viz__op` | phép tính trên một hàng: panel, dấu (`<small>`: chữ trên dấu), panel |
| `.k-viz__link > .k-viz__panel` × 3 `+ svg.k-viz__over` | ảnh → kernel → feature map; lớp SVG dưới các ô để vẽ tia nối |
| `.k-rank` | do `V.rank` dựng |
| `.k-swatch--dash`, `--dotted`, `--area`, `--band`, `--hatch`, `--masked`, `--ring`, `--square`, `--box`, `--diamond`, `--star`, `--tick` (vạch đứng) | mẫu nét của chú giải |

## Renderers <!-- #cat-renderer -->

Dựng trang từ file: trang HTML chỉ là khung.

### Content from JSON — `content.js` <!-- #content -->

Demo: [kit.html#content](kit.html#content)

Dùng cho mọi trang nội dung: chữ ở file JSON, HTML chỉ là khung.

```html
<article class="k-article" data-k-content="../data/06-transformer.json"><nav class="k-pager" data-k-pager></nav></article>
```

- Kit tải file, dựng khối vào đầu mount, phát `k:content-ready`, rồi mới nạp / init mọi module khác và chạy `KIT_READY`.
- Ngay trước mount đặt câu cho người tắt JavaScript: `<noscript><p class="k-notice">Trang này cần JavaScript để hiện nội dung.</p></noscript>`.
- Lỗi tải hoặc `file://`: khung đỏ "Content not loaded". Một khối viết sai thì chỉ khối ấy bị bỏ, console ghi lỗi.
- Định dạng, mọi loại khối: [`CONTENT-SCHEMA.md`](CONTENT-SCHEMA.md).

| JS API | Output |
|---|---|
| `Kit.content.inline(str)` | fragment từ chữ trong dòng |
| `Kit.content.blocks(list)` | fragment từ mảng khối |
| `Kit.content.render(data, mount)` | dựng cả file vào mount |

### Markdown — `markdown.css`, `markdown.js` <!-- #markdown -->

Demo: [kit.html#markdown](kit.html#markdown) · [kit-reference.html](kit-reference.html)

Dùng để đọc file `.md` của repo thành trang, không chép nội dung sang chỗ khác.

```html
<div data-k-markdown="common/ui/README.md"></div>
```

| Markup | Effect |
|---|---|
| `data-k-markdown="đường-dẫn.md"` | đường dẫn tính từ trang; cần HTTP |
| `data-k-md-field="…/{field}/README.md"` | trang mở với `?field=biology` thì đọc file của ngành ấy thay cho `data-k-markdown` |
| `data-k-md-prefix="json-"` | thêm trước mọi id, khi một trang đọc nhiều file |
| `data-k-md-source="https://…/blob/main/"` | gốc repo trên web xem mã: link `.md` không được đọc trên trang trỏ tới đó |
| `input[type=search][data-k-md-find="selector"]` | ô tìm, lọc mọi khối markdown trong `selector`; phím `/` vào ô, Esc xoá. Bọc trong `div.k-search[data-k-slash]` để có kính lúp, nút xoá, gợi ý phím |
| `[data-k-md-status]` | chỗ ghi số mục khớp và link nhảy tới |
| `[data-k-md-count="id của khối"]` | số mục khớp của một khối (ghi cạnh tên tab) |
| `.k-mdbar` | thanh dính chứa tab và ô tìm |

Quy ước trong file `.md` (GitHub vẫn đọc được):

| In `.md` | On the page |
|---|---|
| tiêu đề + `<!-- #id #id-khác -->` | id neo cố định (id đầu) và neo phụ; không ghi thì id = slug của tên |
| bảng có cột đầu `Helper`, hoặc hai cột `File`, `Functions` | mỗi hàm một neo `#v-tên`: `kit-reference.html#v-heatmap`, `#v-ribbon`, `#v-arch` |
| `### Tên — file.css, file.js` | tên lớn, tên file chữ nhỏ; mục lục chỉ ghi tên |
| đoạn bắt đầu bằng `Demo:` | hàng link sang mẫu chạy |
| bảng | `.k-table` cuộn ngang trong khung |
| khối code | `.k-codeblock` có nút Copy |
| link tương đối | sửa theo vị trí file `.md`; link tới `.md` khác đang đọc trên trang thì nhảy trong trang |

- Đầu file `# Tiêu đề` bị bỏ (trang đã có h1). HTML trong `.md` hiện thành chữ; kết quả còn qua DOMPurify.
- `marked` hoặc DOMPurify không nạp được: hiện chữ thô. Không tải được file: báo lỗi kèm link tới file.
- Nạp xong phát `markdown-ready {mount}`, dựng lại mục lục.
- API: `Kit.markdown.render(mount)` → Promise; `Kit.markdown.reveal(id)` mở tab chứa neo rồi cuộn tới; `Kit.markdown.find(text)`.

### Read mark — `read-mark.css`, `read-mark.js` <!-- #read-mark -->

Demo: [kit.html#read-mark](kit.html#read-mark)

Dùng ở trang dài, đọc nhiều lần mới hết: nút ở cuối mỗi section nhớ mục nào đã đọc, mục lục hiện dấu ✓.

```html
<section class="k-section" id="ch-1">… <div data-k-read-mark></div></section>
```

| Attribute | Effect |
|---|---|
| `data-k-read-mark` | chỗ kit dựng nút và số mục đã đọc; phải nằm trong `section.k-section` có `id` |
| `data-store` | khoá localStorage, mặc định `k-read:<đường dẫn trang>`; giá trị là mảng id dạng JSON. Các nút cùng khoá đếm chung |

### Docs components — `specimen`, `preview`, `token-sheet`, `section-index` <!-- #section-index #specimen #preview -->

Demo: [kit.html#section-index](kit.html#section-index) · [kit.html#shell](kit.html#shell) · [kit.html#tokens](kit.html#tokens)

Dùng cho trang mẫu của kit (`kit.html`).

```html
<div class="k-specimen" data-files="css/components/button.css">…markup mẫu…</div>
<div data-k-tokens="--bg --ink" data-kind="color"></div>
<div data-k-preview><a href="common/ui/demo/shell.html">Contents only</a><a href="common/ui/demo/shell-sidebar.html">With sidebar</a></div>
<nav data-k-index aria-label="Components"></nav>
```

| Markup | Effect |
|---|---|
| `div.k-specimen[data-files]` | bản chạy, thanh có tên file, nút HTML, nút Copy. Khung code là lớp nổi, không đẩy nội dung: mở xuống dưới khi đủ chỗ, không thì lên trên; bấm lại hoặc Esc để đóng |
| `data-label` | tên nhỏ phía trên |
| `.k-specimen > .k-variant[data-label]` | nhiều biến thể trong một khung: mỗi hàng có nhãn, nút xem HTML, nút chép riêng; `.k-variant--stack` đặt nhãn phía trên, cho mẫu rộng |
| `.k-specimen[data-code="common/ui/demo/snippets/gd.html"]` | mẫu cần JS: hai nút HTML, JS xem một trang tối giản chạy được, Copy chép cả trang |
| `.k-specimen--plain` | không khung (mẫu đã là thẻ lớn) |
| `data-snippet="off"` | bỏ phần HTML |
| `data-demo-*`, `[data-demo-only]` | thuộc tính, phần tử không vào đoạn chép |
| `data-with="a.js b.js"` | file dữ liệu / JS mà mẫu cần, thành `<script src>` ở cuối đoạn chép |
| `div[data-k-tokens="--bg --ink"][data-kind="color\|size\|space\|radius"]` | mẫu và giá trị thật của token; `data-sample` đổi chữ mẫu |
| `div[data-k-preview]` > `a[href]`… | xem thử cả trang trong khung: Desktop, Tablet, Phone; hai link trở lên thì có nút chọn trang; HTML là cả file. Chỉ nạp khi khung hiện ra |
| `data-size="desktop\|tablet\|phone"`, `--k-preview-h` | khổ ban đầu (trống: tự chọn theo bề rộng khung); chiều cao khung |
| `<html data-k-sandbox>` | trang mẫu trong khung: không ghi `localStorage`, theo theme trang ngoài, link sang trang khác không chạy |
| `div[data-k-tokens="menu search"][data-kind="icon"]` | biểu tượng của `Kit.icon` |
| `nav[data-k-index][aria-label]` | mục lục nhóm, dựng từ `section.k-section--group` (h2) và các `section[id]` con (h3), ô gallery; hoặc từ `.k-part[id]` và các section trong nó |
| `nav[data-k-index="tiles"]` | như trên, mỗi nhóm một ô có hình (`data-thumb` của nhóm) và số mục |

`kit.html` chỉ dùng component của kit: không `<style>`, không class riêng. Thiếu gì thì thêm vào kit.
- File cho `data-k-preview`: `<!-- demo: … -->`, `data-k-sandbox`, `data-k-content` không vào đoạn chép; khối `<!-- starter … starter -->` thành nội dung khởi đầu.


## Page data <!-- #page-data -->

Dữ liệu JS mà một page khai để kit dùng.

### Glossary <!-- #glossary -->

Hai tầng: base (`glossary/common-terms.js`, chung mọi trang) và page (của từng page). Page thắng khi trùng khoá.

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

### Course data (`window.COURSE`) <!-- #course-data -->

```js
window.COURSE = {
  root: new URL('.', document.currentScript.src).href,  // thư mục của khoá; mọi href tính từ đây
  home: 'index.html', title: 'LLM Foundations',
  parts: [{ id: 'learn', title: 'How networks learn', desc: '…' }],
  chapters: [{ num: '01', slug: 'neural-network', part: 'learn', href: 'chapters/01-neural-network.html',
               title: 'Neural Network', vi: 'Mạng neuron', blurb: '…', stars: 5, ready: true, tags: [], thumb: 'network' }],
  links: [{ title: 'Glossary', href: 'glossary.html' }]   // tuỳ chọn: đứng sau các chương trong cột trái
};
```
`ready: false`: thẻ viền đứt, không bấm được, pager bỏ qua, chữ mờ trong cột trái.

### Hub data (`window.HUB`, `data/collection.js`) <!-- #hub-data -->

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
- `hold`: danh sách ẩn, `{ title: 'Reserved', pages: [{ href, title, hint, thumb }] }` (`hint` một câu, `thumb` tên hình trong `ui-thumbs.js` hoặc `gallery-thumbs.js`). Không vào danh mục, tìm kiếm, số đếm. Hiện ở cuối bảng phím tắt khi mở bằng phím `?`,
  hoặc gõ đúng `?` vào ô tìm (điện thoại); mở bằng nút bàn phím thì không. Chỉ là giấu link: ai có URL vẫn mở được.
- `wide: true` (section): mục chạy hết bề ngang khu, page xếp thành cột; hợp mục nhiều page ngắn đứng một mình ở hàng cuối.
- `shelf: true` (section) bày thành kệ sách; page trong mục ấy có `cover: { by: 'Darrell Huff', tone: 'paper', art: 'bars' }`, giá trị như mục [Book cover](#cover).
- `art`: hình dưới hàng, mỗi mục nhiều nhất một page có. `{ kind: 'attention', tokens: […], from: <chỉ số token đang hỏi>, weights: […], caption: '…' }`
  (`caption` hiện ở chế độ Detailed); loại khác thì thêm hàm vào `ART` của `hub.js`.
