# common/ui/fields — bộ UI theo ngành

Luật thiết kế: `../CLAUDE.md`. Cách trang gắn bộ ngành, bảng hàm `f.…` của `Kit.dataFigure`: `../README.md`, mục `#field-kits`, `#data-figure`.

## Đang có

Bảng do `node common/ui/tools/kit-catalog.cjs` sinh; đừng sửa tay.

<!-- catalog:start -->
| Ngành | Tiền tố | Component (`kits/<ngành>.html#…`) |
|---|---|---|
| `biology` | `bio` | Cell diagram `#cell` · Punnett square `#punnett` · Pedigree chart `#pedigree` · Sequence viewer `#sequence` · Codon table `#codons` · Phylogenetic tree `#phylo` · Life cycle `#cycle` · Food web `#foodweb` · Species card `#taxa` |
| `chemistry` | `chem` | Periodic table `#periodic` · Molecule `#molecule` · Reaction equation `#equation` · Electron configuration `#electrons` · Energy profile `#energy` · Titration curve `#titration` · Hazard label `#hazard` · Phase diagram `#phase` |
| `physics` | `phys` | Free-body diagram `#forces` · Motion graphs `#motion` · Projectile motion `#projectile` · Energy bars `#energy` · Circuit diagram `#circuit` · Field lines `#field` · Ray diagram `#rays` · Wave `#wave` |
| `calculus` | `calc` | Limit `#limit` · Linked graphs `#graphs` · Variation table `#variation` · Riemann sums `#riemann` · Taylor polynomial `#taylor` · Solid of revolution `#revolve` · Slope field `#slope` · Contour map `#contour` · Worked steps `#steps` |
| `statistics` | `stat` | Probability tree `#tree` · Natural frequencies `#frequency` · Venn diagram `#venn` · Distribution tables `#distribution` · Sampling distribution `#sampling` · Confidence intervals `#intervals` · Power and errors `#power` · Hypothesis test `#test` · Bayesian updating `#bayes` · Resampling `#resample` |
| `cryptography` | `crypto` | XOR rows `#xor` · Block cipher modes `#modes` · AES state `#aes` · Hash function `#hash` · Modular arithmetic `#modular` · Public-key arithmetic `#pubkey` · Protocol `#protocol` · Elliptic curve `#curve` · Secret sharing `#shamir` |
| `history` | `hist` | Timeline `#timeline` · Eras side by side `#eras` · Historical map `#map` · Primary source `#source` · Sources compared `#versions` · Cause and effect `#causes` · Family tree `#lineage` · Figure card `#person` |
| `economics` | `econ` | Supply and demand `#market` · Production possibilities `#ppf` · Cost curves `#costs` · Payoff matrix `#payoff` · Lorenz curve `#lorenz` · Financial statement `#statement` · Cash-flow timeline `#cashflow` · Circular flow `#circular` |
| `languages` | `lang` | Vocabulary entry `#vocab` · Parallel text and dialogue `#parallel` · Annotated text `#annotated` · Verse scansion `#verse` · Interlinear gloss `#gloss` · Syntax tree `#tree` · Paradigm table `#paradigm` · Tone contours `#tones` |
<!-- catalog:end -->

## Chọn component cho ngành

- Chỉ thứ siêu cần thiết cho người dạy ngành ấy, và bộ chung (`../CATALOG.md`) chưa có. Nút, thẻ, ô chọn, checkbox, ô nhập, bảng, chip, chú giải, sidebar, mục lục: luôn dùng của bộ chung, cả trong trang `kits/`.
- Nhiều ngành dùng được thì đưa vào bộ chung. Không sửa file nền để phục vụ riêng một ngành.
- Nhận dữ liệu của người dạy (JSON trong `figure`), không phải hình demo cứng: sửa số, sửa chữ là đổi hình. Hằng số của ngành (bảng tuần hoàn, bảng mã) ở JS.
- Số liệu thật, trích dẫn, hằng số: tra nguồn và ghi nguồn. Số tự đặt: ghi "Số minh hoạ".

## Đặt tên

Một tên cho mọi chỗ, `<p>` là tiền tố ngắn của ngành (`bio`, `chem`…):

| Chỗ | Tên |
|---|---|
| file | `js/<tên>.js`, `css/<tên>.css` |
| class, phần con, `@keyframes` | `k-<p>-<tên>`, `k-<p>-<tên>__phần`, `k-<p>-<tên>-…` |
| module, hình mini, khối JSON | `<p>-<tên>` |
| `id` ô trong trang, neo README | `<tên>` |

## Thêm một ngành

1. `cp common/ui/templates/field.html common/ui/kits/<ngành>.html`; làm theo ghi chú đầu file.
2. `common/ui/fields/<ngành>/kit.js`: chép của `biology/`, đổi `field`, `prefix`, `modules`. Chỉ liệt kê file đã có.
   Module cần thêm file: `{ name: 'codons', files: ['js/genetic-code.js', 'js/codons.js'] }`; cần module khác của kit: thêm `deps: ['math']`.
3. `kit.css`: chỉ `@import url("css/<tên>.css");`.
4. Từng component (mục dưới), rồi `js/thumbs.js`, `README.md`, `kits/data/<ngành>.json`.
5. `../js/components/field-switch.js`: thêm một dòng `{ id, title, icon }` vào `FIELDS`. Trang chưa xong thì thêm `soon: true` (mờ, không bấm được); xong thì bỏ.
6. `node common/ui/tools/kit-catalog.cjs` rồi `node tools/check.cjs common/ui/kits/<ngành>.html`.

## Thêm một component

Khuôn chạy được, thay phần vẽ:

```js
/* fields/<ngành>/js/<tên>.js — một câu: vẽ gì, nhận dữ liệu gì. */
Kit.define('<p>-<tên>', function (Kit) {
  'use strict';
  var V = Kit.viz;
  return Kit.dataFigure.module('k-<p>-<tên>', function (f) {
    var d = f.data, pick = null, svg, nodes = [];                   // lựa chọn giữ ở ngoài f.draw
    f.need(Array.isArray(d.items) && d.items.length, '"items" cần một danh sách.');
    var info = f.info(d.items.map(function (x) { return { title: x.name, text: x.text }; }), 'Bấm một mục để xem.');
    V.ui(f.fig, { ui: [info] });
    function choose(i) {
      pick = pick === i ? null : i;
      info.show(pick);
      nodes.forEach(function (g, k) { g.setAttribute('aria-pressed', String(k === pick)); g.style.setProperty('--c', V.css(k === pick ? 'c2' : 'c1')); });
    }
    f.draw(function (w) {                                           // chạy ngay, và mỗi khi bề rộng đổi; w: px thật
      if (svg) svg.remove();
      svg = V.svg(f.stage, { w: w, h: 220, label: 'Mô tả hình bằng lời', minFont: true });
      var step = w / d.items.length;
      nodes = d.items.map(function (x, i) {
        var g = V.el('g', {}, svg), cx = step * (i + .5);
        V.el('circle', { cx: cx, cy: 110, r: 18, fill: 'var(--c)' }, g);
        V.text(g, cx, 152, x.name, { 'text-anchor': 'middle' });
        g.style.setProperty('--c', V.css(pick === i ? 'c2' : 'c1'));
        return f.hot(g, { label: x.name, pressed: pick === i, x: cx, y: 110, w: 48, h: 48, on: function () { choose(i); } });
      });
    });
  });
});
```

```html
<figure class="k-viz k-<p>-<tên>">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Component name</span>Title</h3></header>
  <script type="application/json">{ "items": [{ "name": "A", "text": "…" }] }</script>
  <figcaption class="k-viz__caption">Đọc hình thế nào.</figcaption>
</figure>
```

- CSS: `.k-<p>-<tên> { --k-reserve: 460px; }`, bằng chiều cao thật của cả figure, đặt riêng cho ≤ 640px. Thiếu thì trang nhảy lúc tải.
- Bảng, lưới chữ: dựng HTML bằng `Kit.h` thay cho SVG (mẫu: `biology/js/punnett.js`).
- Điều khiển: `V.ui.controls`, `V.ui.range` + `V.bind`, `f.choice`, `f.toggle`, `<select class="k-select">`.
- Chữ từ dữ liệu vào trang bằng `textContent` / `Kit.h`, không `innerHTML`. Nhãn tuỳ chọn có mặc định tiếng Anh.
- Trường hợp biên phải báo rõ bằng `f.need`, không ngầm bỏ: thiếu trường, số âm, 0, một mục, bốn mươi mục, nhãn tiếng Việt dài.
- Phần tính tách ra file riêng không đụng DOM (mẫu: `physics/js/calc.js`), kiểm bằng `tools/check.cjs` của ngành: so với đáp án tính tay hoặc thư viện khác, thoát mã 1 khi sai.

Ô trong `kits/<ngành>.html`: theo mẫu trong ghi chú của khuôn. Hai, ba `.k-specimen` với dữ liệu khác hẳn nhau; `data-label` đặt tên từng mẫu.

Hình mini, `js/thumbs.js`: bản thu nhỏ của hình thật, khung 200 × 128, vẽ trong 14…186 × 12…116. Hàm vẽ và tên màu: đầu file `../js/components/gallery-thumbs.js`.

```js
Kit.thumbs.add(function (d) {
  return { '<p>-<tên>': function () { return d.card(20, 24, 160, 80, 8) + d.dot(60, 64, 9) + d.halo(110, 64, 7) + d.tb(130, 64, 30); } };
});
```

README của ngành: mở đầu như `biology/README.md`; mỗi component một mục `### Tên — css, js <!-- #<tên> -->` có dòng `Demo:`, câu dùng khi nào, HTML, bảng `Field | Effect`.
`kits/data/<ngành>.json`: một đoạn bài ngắn, thật, ghép vài component của ngành (`{"type": "data-figure", "name": "<p>-<tên>", "label": …, "title": …, "data": {…}, "caption": …}`) với khối chung. Tiêu đề trong đoạn dùng khối `h3`.

## Dễ sai

- Màu: tên token qua `V.css('c1')`, `V.tint('c1', 16)`. Không mã màu thô; không `V.colors()` cho màu tĩnh. Chữ có màu: class `k-t-c` + `--c`. Màu luôn đi kèm chữ, dấu hoặc nét.
- Phần tử SVG bấm được: luôn qua `f.hot`, vì `V.svg` đặt `role="img"` che nút con. Vẽ lại mà nút đang có focus thì trả focus.
- SVG vẽ ở bề rộng thật `w`, đừng co một viewBox cố định. Dài hơn khung thì bọc `div[data-k-scroll-x]` có `overflow-x: auto`.
- Hình đổi số phần tử thì khung giữ cỡ cố định; chữ đổi độ dài thì `f.info` hoặc `V.hold`.
- `.k-article` tự thêm lề và kiểu cho `p ul li h3 table`: đặt lại trong CSS của component.
- ≤ 760px `.k-controls` dính đáy màn: tối đa hai hàng.
- `id` trong SVG (gradient, clip): `Kit.uid()`, `V.grad`, `V.clip`.
- Lưới HTML là hình: `user-select: none`; số liệu, câu chữ người đọc muốn chép thì để chọn được.
