/* components/uml-decision.js — activity diagram của một chuỗi câu hỏi: đường thẳng đi xuống là "Có", mỗi câu trả lời "Không" rẽ sang phải và dừng ở đó. figure.k-viz.k-uml.k-uml-decision.
   JSON: { "label", "hint"?, "sections": [ { "title", "code"?, "icon"?, "nodes": [ { "kind": "start" | "ask" | "act" | "end", "text", "sub"?, "info"?, "main"?: việc chính, "exits"?: [ "…" ], "yes"?, "no"? } ] } ] }
   Bấm một ô: đường đi tới ô ấy chảy, ô đọc nói thêm (info, rồi các nhánh Không).
   sections: các phần, mỗi phần do một lớp hoặc một máy lo; yes, no: đổi chữ trên nhánh. */
Kit.define('uml-decision', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase, D = Kit.umlDevices;
  return Kit.dataFigure.module('k-uml-decision', function (f) {
    var d = f.data, items = [];
    f.need(Array.isArray(d.sections) && d.sections.length, '"sections" cần một danh sách.');
    d.sections.forEach(function (sec) {
      sec.nodes.forEach(function (n) {
        n.id = 'n' + items.length;
        items.push({ id: n.id, title: n.text, tag: sec.code || sec.title, text: n.info || n.sub || (n.exits || []).map(function (e) { return (n.no || Kit.t('No')) + ': ' + e; }).join(' ') });
      });
    });
    var mixed = d.sections.some(function (x) { return x.icon !== d.sections[0].icon; });      // mọi phần cùng một máy thì không lặp lại hình máy
    U.scene(f, function (s) {
      var slim = s.slim, W = s.W, size = slim ? 13 : 14, small = slim ? 12 : 13, left = slim ? 0 : 172, mw = slim ? 168 : 300, cx = left + mw / 2 + (slim ? 10 : 0), ex = cx + mw / 2 + (slim ? 44 : 66), ew = W - ex - (slim ? 7 : 14), tip = slim ? 13 : 18, y = 2, prev = null, ids = items.map(function (x) { return x.id; }), back = s.back, front = s.front;
      d.sections.forEach(function (sec, k) {
        if (k) V.el('path', { d: 'M0,' + y + 'H' + W, class: 'k-uml__rule' }, back);
        y += k ? 18 : 0;
        if (slim) { var tx = k ? cx + 14 : 12; U.text(front, tx, y - 3, sec.title, { size: 13, bold: true }); if (sec.code) U.text(front, tx, y + 14, sec.code, { size: 12, mono: true, cls: 'is-soft' }); y += sec.code ? 42 : 26; }      // tên phần nằm bên phải đường đi, không cắt nó
        else {
          if (mixed && sec.icon) D.icon(front, sec.icon, 13, y + 13, 1.1);
          var ty = y + (mixed && sec.icon ? 32 : 0), t = U.text(front, 0, ty, sec.title, { size: 15, bold: true, w: left - 34 });
          if (sec.code) U.text(front, 0, ty + t.h + 3, sec.code, { size: 12, mono: true, cls: 'is-soft' });
        }
        sec.nodes.forEach(function (n) {
          var me = n.id, after = ids.slice(ids.indexOf(me));      // chọn một ô trong after thì ô này nằm trên đường đi tới nó
          var o = { size: size }, lines = U.wrap(n.text, mw - (n.kind === 'ask' ? 2 * tip + 8 : 24), o), sub = n.sub ? U.wrap(n.sub, mw - 24, { size: 12 }) : [], h = Math.max(40, lines.length * U.lh(o) + sub.length * 16 + 18);
          var exits = (n.exits || []).map(function (e) { var l = U.wrap(e, ew - (slim ? 15 : 24), { size: small }); return { l: l, h: l.length * U.lh({ size: small }) + 8 }; }), eh = exits.reduce(function (p, e) { return p + e.h + 8; }, -8), rowH = Math.max(h, eh), my = y + (exits.length > 1 ? Math.max(h / 2, exits[0].h / 2) : rowH / 2), g = V.el('g', null, front);
          if (n.kind === 'start' || n.kind === 'end') {
            rowH = h = 24; my = y + 12;
            if (n.kind === 'end') V.el('circle', { cx: cx, cy: my, r: 11, class: 'k-uml__ring' }, g);
            V.el('circle', { cx: cx, cy: my, r: n.kind === 'end' ? 6 : 9, class: 'k-uml__solid' }, g);
            var tl = U.wrap(n.text, W - cx - 34, { size: small }); U.text(g, cx + 20, my - U.lh({ size: small }) * tl.length / 2, tl, { size: small }); rowH = Math.max(24, tl.length * U.lh({ size: small })); h = n.kind === 'end' ? 22 : 18;
          } else {
            if (n.kind === 'ask') { var a = cx - mw / 2, b = cx + mw / 2; V.el('path', { d: 'M' + a + ',' + my + 'L' + (a + tip) + ',' + (my - h / 2) + 'H' + (b - tip) + 'L' + b + ',' + my + 'L' + (b - tip) + ',' + (my + h / 2) + 'H' + (a + tip) + 'Z', class: 'k-uml__box' }, g); }
            else U.box(g, cx - mw / 2, my - h / 2, mw, h, { r: 14 });
            var q = my - (lines.length * U.lh(o) + sub.length * 16) / 2;
            U.text(g, cx, q, lines, { size: size, bold: n.main, anchor: 'middle' });
            if (sub.length) U.text(g, cx, q + lines.length * U.lh(o) + 1, sub, { size: 12, anchor: 'middle', cls: 'is-soft' });
          }
          s.spot.add(g, after);
          if (n.kind === 'ask' || n.kind === 'act') s.spot.hot(g, me, { label: n.text, x: cx, y: my, w: mw, h: h });
          var way = s.spot.add(V.el('g', null, back), after), out = s.spot.add(V.el('g', null, front), [me]), outs = s.spot.add(V.el('g', null, back), [me]);
          if (prev) { U.arrow(way, [[cx, prev.y], [cx, my - h / 2 - 1]], { flow: true }); if (prev.yes) U.text(way, cx + 9, prev.y + 3, prev.yes, { size: 12.500, bold: true }); }
          var ey = exits.length ? my - exits[0].h / 2 : y, from = cx + mw / 2, turn = from + (slim ? 20 : 30);
          exits.forEach(function (e, i) {
            var m = ey + e.h / 2;
            U.text(out, ex + 8, ey + 4, e.l, { size: small });
            U.arrow(outs, i ? [[turn, my], [turn, m], [ex - 1, m]] : [[from, my], [ex - 1, m]], { flow: true });
            if (!i && n.kind === 'ask') U.text(out, turn - (slim ? 1 : 0), my - 20, n.no || Kit.t('No'), { size: slim ? 12 : 12.500, bold: true, anchor: 'middle' });
            ey += e.h + 8;
          });
          prev = { y: my + h / 2, yes: n.kind === 'ask' ? n.yes || Kit.t('Yes') : null };
          y = Math.max(y + rowH, my + h / 2) + 26;
        });
        y -= 2;
      });
      return y - 20;
    }, { items: items, hint: d.hint || Kit.t('Choose a step to read more.'), begin: items[1].id, side: true });
  });
});
