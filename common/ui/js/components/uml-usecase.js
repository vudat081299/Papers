/* components/uml-usecase.js — use case: khung là hệ thống, ca dùng xếp theo nhóm, mỗi người (máy) nối vào cả nhóm bằng một đường. figure.k-viz.k-uml.k-uml-usecase.
   JSON: { "label", "system", "icon"?, "hint"?, "actors": [ { "id", "name", "icon", "side": "left" | "right" | "in", "info"? } ],
           "groups": [ { "title", "cases": [ { "id", "text", "by": [id actor…], "info"?, "href"?, "todo"?, "extend"?: id của ca đứng ngay trước } ] } ] }
   side: in là máy nằm trong hệ thống: đứng ở đầu khung, không có đường nối. Ca có máy khác cùng làm thì mang dấu nhỏ của máy ấy (mọi actor không ở side left). Nhóm mà actor ấy chỉ có ca chưa làm thì nối bằng một đường nét đứt riêng. Bấm một ca hay một actor: phần liên quan sáng, phần còn lại mờ. href: link tới đặc tả. */
Kit.define('uml-usecase', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase;
  return Kit.dataFigure.module('k-uml-usecase', function (f) {
    var d = f.data, who = {}, all = [], at = {};      // at: chỗ của từng ca, ghi lại mỗi lần vẽ
    f.need(Array.isArray(d.actors) && d.actors.length, '"actors" cần một danh sách.');
    f.need(Array.isArray(d.groups) && d.groups.length, '"groups" cần một danh sách.');
    d.actors.forEach(function (a) { f.need(U.TONES[a.icon], 'Actor "' + a.id + '": không có hình "' + a.icon + '".'); who[a.id] = a; });
    d.groups.forEach(function (g, i) { g.id = 'g' + i; g.cases.forEach(function (c) { (c.by || []).forEach(function (b) { f.need(who[b], 'Ca "' + c.text + '": không có actor "' + b + '".'); }); all.push(c); }); });
    function names(c) { return c.by.map(function (b) { return who[b].name; }).join(', '); }
    var items = all.map(function (c) { return { id: c.id, title: c.text, tag: names(c) + (c.todo ? ' · ' + Kit.t('Not built') : ''), text: [c.info || '', c.href ? ' ' : null, c.href ? Kit.h('a', { href: c.href }, Kit.t('Full specification')) : null] }; })
      .concat(d.actors.map(function (a) { return { id: a.id, title: a.name, text: a.info || all.filter(function (c) { return c.by.indexOf(a.id) >= 0; }).map(function (c) { return c.text; }).join(' · ') }; }));
    /** Mỗi actor một đường tới các nhóm có ca đang dùng được, và một đường nét đứt riêng tới các nhóm chỉ có ca chưa làm. */
    function rails(list) {
      var out = [];
      list.forEach(function (a) {
        [false, true].forEach(function (todo) {
          var to = d.groups.filter(function (g) { var mine = g.cases.filter(function (c) { return c.by.indexOf(a.id) >= 0; }); return mine.length && mine.every(function (c) { return c.todo; }) === todo; });
          if (to.length) out.push({ a: a, todo: todo, to: to });
        });
      });
      return out;
    }
    function sided(side) { return d.actors.filter(function (a) { return (a.side || 'left') === side; }); }

    U.scene(f, function (s) {
      var slim = s.slim, W = s.W, size = slim ? 13 : 14, o = { size: size }, rights = sided('right'), lefts = sided('left'), inside = sided('in'), tracks = { left: rails(lefts), right: rails(rights) };
      var x0 = slim ? (lefts.length ? 7 + 13 * tracks.left.length : 1) : lefts.length ? 124 : 2, x1 = W - (slim ? (rights.length ? 7 + 13 * tracks.right.length : 1) : rights.length ? 132 : 2), top = slim ? 74 : 2, y = top + 48, pad = slim ? 8 : 14, inner = x1 - x0 - 2 * pad;
      U.box(s.back, x0, top, x1 - x0, 10, { r: 16, cls: 'is-system' });
      var frame = s.back.lastChild, tw = U.width(d.system, { size: 15, bold: true }), sx = (x0 + x1) / 2;
      if (d.icon) { U.tile(s.back, d.icon, sx - tw / 2 - 6, top + 25, 13); frame.setAttribute('data-tone', U.TONES[d.icon]); }
      U.text(s.back, sx + (d.icon ? 14 : 0), top + 15, d.system, { size: 15, bold: true, anchor: 'middle' });
      if (inside.length) {
        var iw = inside.map(function (a) { return (slim ? 21 : 28) + U.width(a.name, { size: slim ? 12 : 13, bold: true }); }), ig = slim ? 9 : 26, ix = sx - (iw.reduce(function (p, q) { return p + q; }, 0) + ig * (inside.length - 1)) / 2;
        inside.forEach(function (a, i) {
          var g = V.el('g', null, s.front), near = [a.id];
          U.tile(g, a.icon, ix + (slim ? 8.500 : 11), y + 8, slim ? 8.500 : 11); U.text(g, ix + (slim ? 21 : 28), y - (slim ? 0 : 1), a.name, { size: slim ? 12 : 13, bold: true });
          all.forEach(function (c) { if (c.by.indexOf(a.id) >= 0) near.push(c.id); });
          s.spot.hot(s.spot.add(g, near), a.id, { label: a.name, x: ix + iw[i] / 2, y: y + 8, w: iw[i], h: 30 });
          ix += iw[i] + ig;
        });
        y += 34;
      }
      d.groups.forEach(function (gr) {
        var g = V.el('g', null, s.back), gy = y, two = inner > 440, gap = 68, cw = two ? (inner - 2 * 14 - gap) / 2 : inner - 16, rows = [], i, acts = [], ids = [gr.id];
        U.box(g, x0 + pad, y, inner, 10, { r: 12, cls: 'is-group' });
        var panel = g.lastChild;
        U.text(g, x0 + pad + 14, y + 9, gr.title, { size: 13, bold: true, cls: 'is-soft' });
        for (i = 0; i < gr.cases.length; i++) {
          var c = gr.cases[i], n = gr.cases[i + 1], m = gr.cases[i + 2];
          if (two && n && (n.extend === c.id || !(m && m.extend === n.id))) { rows.push([c, n]); i++; } else rows.push([c]);
        }
        y += 34;
        rows.forEach(function (r) {
          if (!two && r[0].extend) y += 14;
          var h = Math.max.apply(null, r.map(tall));
          r.forEach(function (c, k) { oval(c, two && r.length > 1 ? x0 + pad + 14 + cw / 2 + k * (cw + gap) : (x0 + x1) / 2, y + h / 2, h); });
          y += h + 10;
        });
        y += 6; panel.setAttribute('height', y - gy);
        function marks(c) { return c.by.filter(function (b) { return lefts.indexOf(who[b]) < 0; }); }
        function tall(c) { var l = U.wrap(c.text, cw * .72, o).length; return Math.max(46, l * U.lh(o) + 26 + (marks(c).length || c.todo ? 20 : 0)); }
        function oval(c, cx, cy, h) {
          var e = V.el('g', null, s.front), l = U.wrap(c.text, cw * .72, o), mk = marks(c), ext = mk.length || c.todo ? 20 : 0, ty = cy - (l.length * U.lh(o) + ext) / 2, mine = [c.id, gr.id].concat(c.by);
          V.el('ellipse', { cx: cx, cy: cy, rx: cw / 2, ry: h / 2, class: 'k-uml__box is-case' + (c.todo ? ' is-todo' : ''), 'stroke-dasharray': c.todo ? '5 4' : null }, e);
          U.text(e, cx, ty, l, { size: size, anchor: 'middle' });
          ty += l.length * U.lh(o) + 3;
          if (c.todo) U.soon(e, cx, ty); else mk.forEach(function (b, k) { U.tile(e, who[b].icon, cx + (k - (mk.length - 1) / 2) * 22, ty + 9, 8.500); });
          if (c.extend) {
            var b0 = at[c.extend], t = V.el('g', null, s.front);
            if (b0 && b0.y === cy) { U.arrow(t, [[cx - cw / 2, cy], [b0.x + cw / 2, cy]], { head: 'open' }); U.text(t, cx - cw / 2 - gap / 2, cy - 19, '«extend»', { size: 12, anchor: 'middle', cls: 'is-soft' }); }
            else if (b0) { U.arrow(t, [[cx, cy - h / 2], [cx, b0.y + b0.h / 2]], { head: 'open' }); U.text(t, cx + 9, (cy - h / 2 + b0.y + b0.h / 2) / 2 - 8, '«extend»', { size: 12, cls: 'is-soft' }); }
            s.spot.add(t, [c.id, c.extend]); mine.push(c.extend);
          }
          gr.cases.forEach(function (q) { if (q.extend === c.id) mine.push(q.id); });
          at[c.id] = { x: cx, y: cy, h: h };
          s.spot.hot(s.spot.add(e, mine), c.id, { label: c.text + ', ' + names(c) + (c.todo ? ', ' + Kit.t('Not built') : ''), x: cx, y: cy, w: cw, h: h });
          ids.push(c.id); c.by.forEach(function (b) { if (acts.indexOf(b) < 0) acts.push(b); });
        }
        gr.acts = acts; gr.y = gy + (y - gy) / 2; gr.ids = ids;
        s.spot.add(g, ids.concat(acts));
        y += 12;
      });
      y += pad - 12; frame.setAttribute('height', y - top);
      function place(list, side) {
        var left = side === 'left', used = [], all = tracks[side];
        list.forEach(function (a, i) {
          var mine = all.filter(function (t) { return t.a === a; }), g = V.el('g', null, s.front), near = [a.id], ax, ay;
          if (!mine.length) return;
          if (slim) { ax = left ? 20 : W - 20 - 92 * (list.length - 1 - i); ay = 22; }
          else {
            var ys = [].concat.apply([], mine.map(function (t) { return t.to.map(function (q) { return q.y; }); }));
            ax = left ? 48 : W - 50; ay = ys.reduce(function (p, q) { return p + q; }, 0) / ys.length;
            used.forEach(function (u) { if (Math.abs(u - ay) < 96) ay = u + 96; }); used.push(ay);
          }
          U.tile(g, a.icon, ax, ay, slim ? 16 : 23);
          if (slim) { var nw = U.width(a.name, { size: 12, bold: true }); U.text(g, left ? 2 : Math.min(ax + nw / 2, W - 1) - nw, ay + 21, a.name, { size: 12, bold: true }); } else U.text(g, ax, ay + 29, U.wrap(a.name, 104, { size: 13, bold: true }), { size: 13, bold: true, anchor: 'middle' });
          mine.forEach(function (t, j) {
            var n = all.indexOf(t), spread = (j - (mine.length - 1) / 2) * 14, k = left ? 1 : -1;
            t.to.forEach(function (gr) {
              var rail = V.el('g', { class: 'k-uml__link' + (t.todo ? ' is-todo' : ''), 'data-tone': U.TONES[a.icon] }, s.back), edge = left ? x0 + pad : x1 - pad, gy = gr.y + 16 * all.filter(function (o) { return o.to.indexOf(gr) >= 0; }).indexOf(t), pts;
              if (!slim && Math.abs(gy - ay - spread) < 8) gy = ay + spread;
              if (slim) { var rx = left ? 9 + 13 * n : x1 + 9 + 13 * n, sx = left ? rx : ax + spread * .8; pts = [[sx, 59], [sx, 63 + 4 * n], [rx, 63 + 4 * n], [rx, gy], [edge, gy]]; }
              else { var mid = left ? 96 : W - 105 + 11 * n; pts = [[ax + k * 27, ay + spread], [mid, ay + spread], [mid, gy], [edge, gy]]; }
              U.line(rail, pts, { todo: t.todo, r: slim ? 4 : null }); V.el('circle', { cx: edge, cy: gy, r: 3.500, class: 'k-uml__head' }, rail);
              var cases = gr.cases.filter(function (c) { return c.by.indexOf(a.id) >= 0; }).map(function (c) { return c.id; });
              s.spot.add(rail, [a.id].concat(cases)); near = near.concat(cases);
            });
          });
          s.spot.hot(s.spot.add(g, near), a.id, { label: a.name, x: ax, y: ay, w: slim ? 34 : 50, h: slim ? 34 : 50 });
        });
      }
      place(lefts, 'left'); place(rights, 'right');
      return y + 3;
    }, { items: items, hint: d.hint || Kit.t('Choose a use case to read it, or an actor to see its use cases.'), begin: all[0].id });
  });
});
