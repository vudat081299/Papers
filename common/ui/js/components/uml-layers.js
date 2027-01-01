/* components/uml-layers.js — các lớp chính của một app, xếp theo tầng: tầng trên gọi tầng dưới. figure.k-viz.k-uml.k-uml-layers.
   JSON: { "label", "hint"?, "call"?: chữ trên mũi tên giữa hai tầng, "layers": [ { "title", "sub"?, "rows": [ [ id hoặc null… ] ] } ],
           "classes": { id: { "name"?, "sub"?, "icon"?: máy, "info"?, "main"? } }, "links": [ { "from", "to", "kind": "own" | "use" | "make", "n"? } ] }
   null: chỗ trống trong hàng. Quan hệ giữa hai ô kề nhau trong một tầng luôn được vẽ; các quan hệ khác chỉ hiện khi bấm hoặc rê vào một ô, để hình không rối.
   Khung hẹp: mỗi hàng hai ô, mọi quan hệ chỉ hiện khi bấm. */
Kit.define('uml-layers', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase;
  return Kit.dataFigure.module('k-uml-layers', function (f) {
    var d = f.data, C = d.classes || {}, ids = Object.keys(C), links = d.links || [];
    f.need(ids.length && Array.isArray(d.layers), 'Cần "classes" và "layers".');
    d.layers.forEach(function (l) { l.rows.forEach(function (r) { r.forEach(function (id) { f.need(id == null || C[id], '"layers" nhắc tới "' + id + '", mà "classes" không có.'); }); }); });
    links.forEach(function (l) { f.need(C[l.from] && C[l.to], 'Quan hệ ' + l.from + ' → ' + l.to + ': không có lớp ấy.'); });
    function title(id) { return C[id].name || id; }

    U.scene(f, function (s) {
      var slim = s.slim, W = s.W, LH = U.lh(), at = {}, y = 2, pad = slim ? 10 : 16, gap = slim ? 10 : 46, cols = slim ? 2 : Math.max.apply(null, d.layers.map(function (l) { return Math.max.apply(null, l.rows.map(function (r) { return r.length; })); })), w = (W - 2 - 2 * pad - (cols - 1) * gap) / cols;
      function lines(id, w) { return { t: U.wrap(title(id), w - 8, { bold: true }), u: C[id].sub ? U.wrap(C[id].sub, w - 20) : [] }; }
      function inline(l, w) { return w > 400 && l.t.length === 1 && l.u.length === 1; }      // ô dài cả hàng: tên và lời phụ nằm một dòng
      function tall(id, w) { var l = lines(id, w); if (inline(l, w)) return 12 + LH; return 12 + (l.t.length + l.u.length) * LH; }
      function put(id, x, y, w, h, where) {
        var c = C[id], g = V.el('g', null, s.front), near = [id], l = lines(id, w), flat = inline(l, w), ty = y + (h - (flat ? 1 : l.t.length + l.u.length) * LH) / 2;
        links.forEach(function (k) { if (k.from === id) near.push(k.to); if (k.to === id) near.push(k.from); });
        U.box(g, x, y, w, h, { r: 12 });
        if (flat) { var tw = U.width(l.t[0], { bold: true }), x0 = x + (w - tw - 10 - U.width(l.u[0])) / 2; U.text(g, x0, ty, l.t, { bold: true }); U.text(g, x0 + tw + 10, ty, l.u, { cls: 'is-soft' }); }
        else { U.text(g, x + w / 2, ty, l.t, { bold: true, anchor: 'middle' }); U.text(g, x + w / 2, ty + l.t.length * LH, l.u, { cls: 'is-soft', anchor: 'middle' }); }
        at[id] = Object.assign({ x: x, y: y, w: w, h: h, cx: x + w / 2, cy: y + h / 2 }, where);
        s.spot.hot(s.spot.add(g, near), id, { label: title(id) + (c.sub ? ', ' + c.sub : ''), x: x + w / 2, y: y + h / 2, w: w, h: h });
      }
      d.layers.forEach(function (l, i) {
        var top = y, rows = l.rows, band = U.box(s.back, 1, top, W - 2, 10, { r: 20, cls: 'is-frame' }), head = U.text(s.back, pad + 2, y + 7, l.title, { bold: true });
        if (l.sub) { var beside = !slim || head.w + 16 + U.width(l.sub) < W - 2 * pad; U.text(s.back, beside ? pad + 14 + head.w : pad + 2, y + (beside ? 7 : 25), l.sub, { cls: 'is-soft', w: W - 2 * pad }); if (!beside) y += 18; }
        y += 30;
        if (slim) { var all = [].concat.apply([], rows).filter(Boolean); rows = []; for (var k = 0; k < all.length; k += 2) rows.push(all.slice(k, k + 2)); }
        rows.forEach(function (r, j) {
          var one = r.length === 1 && rows.length === 1, cell = one ? W - 2 - 2 * pad : w, h = Math.max.apply(null, r.filter(Boolean).map(function (id) { return tall(id, cell); }));
          r.forEach(function (id, k) { if (id) put(id, one ? 1 + pad : 1 + pad + k * (w + gap), y, cell, h, { row: i + '.' + j, col: k, layer: i, line: j }); });
          y += h + (j < rows.length - 1 ? slim ? 10 : 28 : 0);
        });
        y += 10; band.setAttribute('height', y - top);
        if (i < d.layers.length - 1) { U.arrow(s.back, [[W / 2, y + 1], [W / 2, y + 20]], {}); if (!i) U.text(s.back, W / 2 + 12, y + 1, d.call || Kit.t('calls'), { bold: true }); y += 22; }
      });
      links.forEach(function (l) {
        var a = at[l.from], b = at[l.to], close = !slim && a.layer === b.layer && (a.row === b.row ? Math.abs(a.col - b.col) === 1 : a.col === b.col && Math.abs(a.line - b.line) === 1);
        var g = V.el('g', { class: 'k-uml__link' + (close ? '' : ' is-far') }, close ? s.back : s.front), p = route(a, b, l.kind === 'own'), n = p.length - 1;
        var way = Math.sign(p[1][0] - p[0][0]), drop = Math.sign(p[1][1] - p[0][1]);
        if (l.kind === 'own') { U.head(g, p[0][0], p[0][1], way, drop, 'own'); p[0] = [p[0][0] + 15 * way, p[0][1] + 15 * drop]; U.line(g, p); } else U.arrow(g, p, { head: l.kind === 'make' ? 'open' : null });
        if (l.n && close) U.text(g, p[n][0] + (way ? -6 * way : 8), p[n][1] - 18, l.n, { bold: true, halo: true, anchor: way > 0 ? 'end' : 'start' });
        s.spot.add(g, [l.from, l.to]);
      });
      /** Đường từ ô a tới ô b: thẳng nếu không vướng ô nào, không thì đi trong khe giữa các cột rồi rẽ vào cạnh ô b. */
      function route(a, b, own) {
        var down = b.cy > a.cy ? 1 : -1, x, gx, last = b.col === cols - 1;
        if (a.row === b.row && Math.abs(a.col - b.col) === 1) { x = b.cx > a.cx ? 1 : -1; return [[a.cx + x * a.w / 2, a.cy], [b.cx - x * b.w / 2, b.cy]]; }
        if (a.row === b.row) { x = a.y + a.h + 9; return [[a.cx, a.y + a.h], [a.cx, x], [b.cx, x], [b.cx, b.y + b.h]]; }
        x = a.w > b.w ? b.cx : Kit.clamp(a.cx, b.x + 16, b.x + b.w - 16);
        if (x > a.x && x < a.x + a.w && ids.every(function (id) { var o = at[id]; return o === a || o === b || x < o.x || x > o.x + o.w || (o.cy - a.cy) * down < 0 || (b.cy - o.cy) * down < 0; })) return [[x, a.cy + down * a.h / 2], [x, b.cy - down * b.h / 2]];
        if (b.w > w + 1) gx = a.col === cols - 1 ? a.x - gap / 2 : a.x + a.w + gap / 2;
        else gx = (b.col === 0 || !last && b.cx < a.cx) && a.w <= w + 1 || b.col === 0 ? b.x + b.w + gap / 2 : b.x - gap / 2;
        var end = b.w > w + 1 ? [[gx, b.cy - down * b.h / 2]] : [[gx, b.cy], [gx < b.x ? b.x : b.x + b.w, b.cy]], edge = a.cy + down * a.h / 2;
        if (gx > a.x && gx < a.x + a.w) return [[gx, edge]].concat(end);
        x = a.cx + Math.sign(gx - a.cx) * a.w * (own ? .36 : .18);
        return [[x, edge], [x, edge + down * (slim ? 5 : 9)], [gx, edge + down * (slim ? 5 : 9)]].concat(end);
      }
      return y + 2;
    }, {
      items: ids.map(function (id) { return { id: id, title: title(id), tag: C[id].sub, text: C[id].info || '' }; }), hint: d.hint || Kit.t('Choose a box to read it and see what it is linked to.'),
      begin: ids.filter(function (id) { return C[id].main; })[0] || ids[0], side: true
    });
  });
});
