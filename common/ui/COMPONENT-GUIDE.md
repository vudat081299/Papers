# Thêm, sửa component của kit

Các bước làm. Luật: `CLAUDE.md`, `fields/CLAUDE.md`. Lệnh chạy từ gốc repo; đường dẫn file tính từ `common/ui/`.

## Sửa component có sẵn

1. Đọc mục README của nó; tiêu đề mục ghi đủ file css, js: `grep -n '#<neo>' common/ui/README.md`, neo ở cột README của `CATALOG.md`. File của hàm `V.…` (tên không kèm `V.`): `grep -nE '\b<tên>\(' common/ui/README.md`.
2. Đổi HTML hay API thì sửa cả README và ô mẫu trong `kit.html`. Component có khối JSON thì sửa cả `js/components/content.js` và `CONTENT-SCHEMA.md`.
3. Chạy `node common/ui/tools/kit-catalog.cjs`, rồi kiểm theo mục Xong khi.

## Thêm component chung

1. CSS: `css/components/<tên>.css`, thêm một dòng `@import` ở `kit.css`.
2. JS, nếu có hành vi:
   - `js/components/<tên>.js` gọi `Kit.define`, trả về `{init, mount}`. `mount(root)` dựng component nằm trong `root`; thiếu nó thì component chèn sau (popup, tấm của lưới) không chạy. `Kit.dataFigure.module` có sẵn cả hai.
   - Thêm một dòng vào `MANIFEST` ở `js/core/loader.js` (tên, file, selector, `deps`) và một dòng vào bảng README `#loader`.
   - Chữ do kit viết ra trang đi qua `Kit.t` (README `#strings`).
   - Hình nhận dữ liệu thì dựng bằng `Kit.dataFigure` (README `#data-figure`).
3. Khối JSON, nếu trang viết được component ấy trong file nội dung:
   - Ở `js/components/content.js`: thêm hàm dựng vào bảng `R`, thêm trường bắt buộc vào `NEED`.
   - Thêm một mục ở `CONTENT-SCHEMA.md` và một khối mẫu ở `demo/content-demo.json`.
4. Ô mẫu trong `kit.html`: một `<template id data-title data-thumb data-keywords>`, đặt trong nhóm hợp với nó (hình: Visualization, hình về neural network, token: Machine learning; bài tập: Practice).
   - `data-keywords`: từ người ta hay gọi, tiếng Việt và tiếng Anh, không dấu. Câu đầu nói dùng khi nào. Cả hai đi vào `CATALOG.md`, và là thứ `--find` tìm.
   - Bản chạy nằm trong `.k-specimen[data-files]`.
   - Có link tới `kit-reference.html#<neo>`.
5. Hình thu nhỏ của ô, cùng tên với `data-thumb`: vẽ ở `js/components/ui-thumbs.js` (giao diện) hoặc `gallery-thumbs.js` (hình vẽ).
6. README: một mục `### Tên — css, js <!-- #neo -->` có câu dùng khi nào, HTML, bảng thuộc tính.
7. Trạng thái chỉ phân biệt bằng màu nền: thêm luật vào `css/utilities/forced-colors.css`.
8. Có phần ẩn, vùng cuộn hoặc nút bấm: thêm luật vào `css/utilities/print.css`.
9. Chạy `node common/ui/tools/kit-catalog.cjs`: nó ghi lại `CATALOG.md` và báo bước còn thiếu.

## Bộ ngành

Hình trong component theo `FIGURE-GUIDE.md`: chọn loại hình, chuyển động, giữ vết.

### Thêm một ngành

1. `cp common/ui/templates/field.html common/ui/kits/<ngành>.html`; làm theo ghi chú đầu file.
2. `fields/<ngành>/kit.js`: chép của `biology/`, đổi `field`, `prefix`, `modules`. Chỉ liệt kê file đã có.
   Module cần thêm file: `{ name: 'codons', files: ['js/genetic-code.js', 'js/codons.js'] }`; cần module khác của kit: thêm `deps: ['math']`.
3. `kit.css`: chỉ `@import url("css/<tên>.css");`.
4. Từng component (mục dưới), rồi `js/thumbs.js`, `README.md`, `kits/data/<ngành>.json`.
5. `js/components/field-switch.js`: thêm một dòng `{ id, title, icon }` vào `FIELDS`. Trang chưa xong thì thêm `soon: true` (mờ, không bấm được); xong thì bỏ.
6. `node common/ui/tools/kit-catalog.cjs`, rồi kiểm `common/ui/kits/<ngành>.html` theo mục Xong khi.

### Thêm một component ngành

Khai tên trong `modules` của `fields/<ngành>/kit.js`, thêm `@import` vào `kit.css` cùng chỗ. Làm xong thì chạy `node common/ui/tools/kit-catalog.cjs`.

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
- Bảng, lưới chữ: dựng HTML bằng `Kit.h` thay cho SVG (mẫu: `fields/biology/js/punnett.js`).
- Điều khiển: `V.ui.controls`, `V.ui.range` + `V.bind`, `f.choice`, `f.toggle`, `<select class="k-select">`. Nhãn tuỳ chọn có mặc định tiếng Anh.
- Phần tính ra file riêng (mẫu: `fields/physics/js/calc.js`), `fields/<ngành>/tools/check.cjs` thoát mã 1 khi sai.
- Chữ có màu: class `k-t-c` + `--c`.

Ô trong `kits/<ngành>.html`: theo mẫu trong ghi chú của `templates/field.html`. Hai, ba `.k-specimen` với dữ liệu khác hẳn nhau; `data-label` đặt tên từng mẫu. `data-keywords`, câu đầu: như bước 4 của component chung.

Hình thu nhỏ, `js/thumbs.js`: bản thu nhỏ của hình thật, khung 200 × 128, vẽ trong 14…186 × 12…116. Hàm vẽ và tên màu: đầu file `js/components/gallery-thumbs.js`.

```js
Kit.thumbs.add(function (d) {
  return { '<p>-<tên>': function () { return d.card(20, 24, 160, 80, 8) + d.dot(60, 64, 9) + d.halo(110, 64, 7) + d.tb(130, 64, 30); } };
});
```

README của ngành: mở đầu như `fields/biology/README.md`; mỗi component một mục `### Tên — css, js <!-- #<tên> -->` có dòng `Demo:`, câu dùng khi nào, HTML, bảng `Field | Effect`.
`kits/data/<ngành>.json`: một đoạn bài ngắn, thật, ghép vài component của ngành (`{"type": "data-figure", "name": "<p>-<tên>", "label": …, "title": …, "data": {…}, "caption": …}`) với khối chung. Tiêu đề trong đoạn dùng khối `h3`.

## Xong khi

- [ ] `kit.html` (hoặc `kits/<ngành>.html`) và vài trang dùng component ấy qua hết các lệnh kiểm ở README `#tools`. Repo có lệnh gộp thì dùng lệnh ấy.
- [ ] Phần tử cố ý khác kiểu của kit đã được khai báo ở `OK`, đầu `tools/ui-audit.cjs`, kèm lý do.
- [ ] Mở các trang ấy ra xem: sáng và tối, máy tính và điện thoại.

Đang sửa dở thì đo riêng một ô: `node common/ui/tools/check-ui.cjs sheet common/ui/kit.html --only <id>`; chụp: `node common/ui/tools/check-ui.cjs shot 'common/ui/kit.html#<id>' x.png --sheet`.
