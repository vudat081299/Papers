/* components/uml-usecase.js — use case: khung là hệ thống, việc xếp thành danh sách theo nhóm, dấu nhỏ cuối dòng cho biết máy nào cùng làm. figure.k-viz.k-uml.k-uml-usecase.
   JSON: { "label", "system", "icon"?: máy của khung, "hint"?, "actors": [ { "id", "name", "icon", "side": "left" | "right" | "in", "info"? } ],
           "groups": [ { "title", "cases": [ { "id", "text", "by": [id actor…], "info"?, "href"?, "todo"?: true là cả việc chưa có, tên máy là riêng máy ấy chưa có, "extend"?: id của việc đứng ngay trước } ] } ] }
   side: in là máy nằm trong hệ thống, đứng ở đầu khung. Dấu nhỏ: mọi actor không ở side left. Bấm một việc hay một actor: phần liên quan sáng, phần còn lại lùi lại. href: link tới đặc tả. */
Kit.define('uml-usecase', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase, D = Kit.umlDevices;
  return Kit.dataFigure.module('k-uml-usecase', function (f) {
    var d = f.data, who = {}, all = [];
    f.need(Array.isArray(d.actors) && d.actors.length, '"actors" cần một danh sách.');
    f.need(Array.isArray(d.groups) && d.groups.length, '"groups" cần một danh sách.');
    d.actors.forEach(function (a) { f.need(D.SIZE[a.icon], 'Actor "' + a.id + '": không có hình "' + a.icon + '".'); who[a.id] = a; });
    d.groups.forEach(function (g) { g.cases.forEach(function (c) { (c.by || []).forEach(function (b) { f.need(who[b], 'Việc "' + c.text + '": không có actor "' + b + '".'); }); all.push(c); }); });
    function sided(side) { return d.actors.filter(function (a) { return (a.side || 'left') === side; }); }
    function of(a) { return all.filter(function (c) { return c.by.indexOf(a.id) >= 0; }); }
    function unmade(c) { return Kit.t('Not built') + (c.todo === true ? '' : ': ' + c.todo); }
    var lefts = sided('left'), rights = sided('right'), inside = sided('in');
    var items = all.map(function (c) { return { id: c.id, title: c.text, tag: c.by.map(function (b) { return who[b].name; }).join(', ') + (c.todo ? ' · ' + unmade(c) : ''), text: [c.info || '', c.href ? ' ' : null, c.href ? Kit.h('a', { href: c.href }, Kit.t('Full specification')) : null] }; })
      .concat(d.actors.map(function (a) { return { id: a.id, title: a.name, text: a.info || of(a).map(function (c) { return c.text; }).join(' · ') }; }));
    /** Chia các việc của một nhóm thành n cột gần bằng nhau; việc phụ (extend) không rời việc nó trỏ tới. */
    function split(cases, n) {
      var out = [], i = 0;
      while (n && i < cases.length) { var k = i + Math.ceil((cases.length - i) / n); while (cases[k] && cases[k].extend) k++; out.push(cases.slice(i, k)); i = k; n--; }
      return out;
    }

    U.scene(f, function (s) {
      var slim = s.slim, W = s.W, room = slim ? 0 : 92, x0 = !slim && lefts.length ? room : 1, x1 = W - (!slim && rights.length ? room : 1), top = slim ? 64 : 2, pad = slim ? 14 : 20, y = top + 14, LH = U.lh(), touch = slim ? 44 : 30;
      U.box(s.back, x0, top, x1 - x0, 10, { r: slim ? 20 : 26, cls: 'is-thin' });
      var frame = s.back.lastChild, head = { bold: true };
      if (d.icon) D.icon(s.front, d.icon, x0 + pad + 9, y + 11, .95);
      U.text(s.front, x0 + pad + (d.icon ? 28 : 0), y, d.system, head);
      function actor(a, x, y, draw) { var g = V.el('g', { class: 'k-uml__node' }, s.front), near = [a.id]; of(a).forEach(function (c) { near.push(c.id); }); s.spot.add(g, near); draw(g); s.spot.hot(g, a.id, { label: a.name, x: x, y: y, w: 76, h: 44 }); }
      /* Người và máy ở ngoài khung; khung hẹp thì đứng thành một hàng ở trên. */
      if (slim) lefts.concat(rights).forEach(function (a, i, l) { var x = W * (i + .5) / l.length; actor(a, x, 28, function (g) { D.icon(g, a.icon, x, 15, 1.1); U.pill(g, x, 34, a.name, { bold: true, anchor: 'middle' }); }); });
      if (inside.length) {
        var iy = slim ? y + 42 : y + 10, ix = slim ? x0 + pad : x1 - pad - inside.reduce(function (p, a) { return p + 42 + U.width(a.name, { bold: true }); }, -24);
        inside.forEach(function (a) { var w = U.width(a.name, { bold: true }); actor(a, ix + w / 2, iy, function (g) { U.pill(g, ix + 18, iy - 9, a.name, { bold: true }); D.icon(g, a.icon, ix + 5, iy, .72); }); ix += w + (slim ? 36 : 42); });
        if (slim) y += 34;
      }
      y += 36;

      /* Chia các nhóm vào C cột cho hình thấp nhất: nhóm nhỏ đứng chồng trong một cột, nhóm lớn tách ra vài cột. */
      var inner = x1 - x0 - 2 * pad, gap = 28, C = slim ? 1 : Math.max(1, Math.min(4, Math.floor((inner + gap) / 214))), cw = (inner - (C - 1) * gap) / C, HEAD = 44, tall = HEAD + touch, stacks = C > 1 ? null : [d.groups.map(function (g) { return [g.title, g.cases]; })], low = y;
      for (; !stacks; tall += touch) { stacks = stack(tall); if (stacks.length > C) stacks = null; }
      function stack(most) {
        var cols = [[]], used = 0, per = Math.floor((most - HEAD) / touch);
        d.groups.forEach(function (g) {
          var need = HEAD + touch * g.cases.length;
          if (used && used + need > most) { cols.push([]); used = 0; }
          if (need <= most) { cols[cols.length - 1].push([g.title, g.cases]); used += need; return; }
          split(g.cases, Math.ceil(g.cases.length / per)).forEach(function (part, i) { if (i) cols.push([]); cols[cols.length - 1].push([i ? '' : g.title, part]); });
          used = most;
        });
        return cols;
      }
      stacks.forEach(function (col, i) {
        var x = x0 + pad + i * (cw + gap), at = y;
        col.forEach(function (part) { U.text(s.front, x, at, part[0], { bold: true, cls: 'is-soft' }); at = column(part[1], x, at + 22, cw) + 22; });
        low = Math.max(low, at);
      });
      y = low;
      function column(list, x, y, w) {
        var last = 0;
        list.forEach(function (c) {
          var g = V.el('g', { class: 'k-uml__node' }, s.front), marks = c.by.filter(function (b) { return lefts.indexOf(who[b]) < 0; }), dx = c.extend ? 22 : 0, mw = marks.length * 19, lines = U.wrap(c.text, w - dx - mw - 8), h = Math.max(touch, (lines.length + (c.todo ? 1 : 0)) * LH + (slim ? 16 : 8)), ty = y + (h - (lines.length + (c.todo ? 1 : 0)) * LH) / 2;
          if (c.extend) { var e = V.el('g', null, s.back), tip = y - 3, m = y + Math.min(h / 2, 20); U.line(e, [[x + 15, m], [x + 6, m], [x + 6, tip]], { r: 6 }); U.head(e, x + 6, tip, 0, -1, 'open'); }
          else if (last) V.el('path', { d: 'M' + x + ',' + y + 'h' + w, class: 'k-uml__rule' }, s.back);
          V.el('rect', { x: x - 9 + dx, y: y + 1, width: w + 18 - dx, height: h - 2, rx: 12, class: 'k-uml__pill' }, g);
          U.text(g, x + dx, ty, lines, { cls: c.todo === true ? 'is-hot' : '' });
          if (c.todo) U.text(g, x + dx, ty + lines.length * LH, unmade(c), { cls: 'is-hot', bold: true });
          marks.forEach(function (b, i) { D.icon(g, who[b].icon, x + w - 7 - (marks.length - 1 - i) * 19, y + h / 2, .66); });
          s.spot.hot(s.spot.add(g, [c.id].concat(c.by, c.extend || [])), c.id, { label: c.text, x: x + w / 2, y: y + h / 2, w: w, h: h });
          y += h; last = 1;
        });
        return y;
      }
      y -= slim ? 8 : 6;
      if (!slim) [[lefts, 0], [rights, 1]].forEach(function (p) {
        p[0].forEach(function (a, i, l) {
          var size = D.SIZE[a.icon], k = a.icon === 'person' ? .55 : Math.min(.34, 48 / size[0]), x = p[1] ? W - 36 : 36, cy = top + (y - top) * (i + 1) / (l.length + 1), h = size[1] * k;
          actor(a, x, cy, function (g) { D.draw(g, a.icon, x, cy + h / 2 - 12, k); U.pill(g, x, cy + h / 2 - 3, a.name, { bold: true, anchor: 'middle' }); });
          U.line(s.back, p[1] ? [[x1 + 2, cy - 12], [x - size[0] * k / 2 - 9, cy - 12]] : [[x + size[0] * k / 2 + 9, cy - 12], [x0 - 2, cy - 12]], { cls: 'is-thin' });
        });
      });
      frame.setAttribute('height', y - top);
      return y + 3;
    }, { items: items, hint: d.hint || Kit.t('Choose a use case to read it, or an actor to see its use cases.'), begin: all[0].id, side: true });
  });
});
