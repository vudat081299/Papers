/* components/uml-class.js — class diagram và sơ đồ bảng dữ liệu (ER): mỗi lớp, mỗi module hoặc mỗi bảng một thẻ, xếp theo cột, quan hệ chạy trong khe giữa các cột. figure.k-viz.k-uml.k-uml-class.
   JSON: { "label", "hint"?, "columns": [ [ id… ] ], "gaps"?: khoảng cách dọc từng cột, "slim"?: [ [ id, bậc thụt ]… ] thứ tự ở khung hẹp; bỏ một lớp khỏi đây thì nó chỉ còn là một dòng "→ …" trong ô nối tới nó,
           "classes": { id: { "name"?: mặc định là id, "sub"?, "icon"?: máy, "attrs"?: [ "tên: kiểu" ], "structure"?: lấy cột từ "contract" thay cho attrs, "info"?, "main"?, "todo"?, "beside"?: id lớp ở cột khác đứng ngang hàng } },
           "links": [ { "from", "to", "kind"?: "own" | "use" | "make", "n"?: "0..*", "text"?, "side"?: "left" | "right" | "down" } ] }
   own: hình thoi đặc, from chứa to; use: mũi tên đặc, from gọi to; make: mũi tên hở, từ from sinh ra to. n là số lượng ở đầu to.
   side: cạnh của from mà đường đi ra, khi máy không tự đoán được. Thuộc tính mở đầu bằng "PK ", "FK " được in thành nhãn khoá. */
Kit.define('uml-class', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase, D = Kit.umlDevices, LH = 18;
  /** "contract": cột của lớp có "structure" lấy từ file dữ liệu (js/components/contract.js), không viết lại trong hình. */
  return Kit.dataFigure.module('k-uml-class', function (f) {
    if (!f.data.contract) return build(f);
    Kit.use('contract').then(function () { return Kit.contract.load(f.data.contract); }).then(function (m) {
      Object.keys(f.data.classes).forEach(function (id) {
        var c = f.data.classes[id]; if (!c.structure) return;
        if (!m.by[c.structure]) { if (Kit.lint) Kit.lint('uml-class', 'no structure "' + c.structure + '"', f.fig); return; }
        c.attrs = m.tree(c.structure).kids.map(function (k) { return Kit.contract.keys(k.f.key).filter(function (x) { return x !== 'UNIQUE'; }).map(function (x) { return x + ' '; }).join('') + k.name + ': ' + (k.f.type || ''); });
      });
    }).catch(function (e) { console.error(e); }).then(function () { build(f); });
  });
  function build(f) {
    var d = f.data, C = d.classes || {}, ids = Object.keys(C), links = d.links || [], col = {};
    f.need(ids.length && Array.isArray(d.columns), 'Cần "classes" và "columns".');
    d.columns.forEach(function (c, i) { c.forEach(function (id) { f.need(C[id], '"columns" nhắc tới "' + id + '", mà "classes" không có.'); col[id] = i; }); });
    links.forEach(function (l) { f.need(C[l.from] && C[l.to], 'Quan hệ ' + l.from + ' → ' + l.to + ': không có lớp ấy.'); });
    var mixed = ids.some(function (id) { return C[id].icon !== C[ids[0]].icon; });      // mọi lớp cùng một máy thì hình máy không nói thêm gì
    function title(id) { return C[id].name || id; }
    U.scene(f, function (s) {
      var slim = s.slim, W = s.W, at = {}, H = 0;
      function rows(id, w) { return (C[id].attrs || []).map(function (a) { var k = (a.match(/^((?:PK |FK )+)/) || ['', ''])[1], rest = a.slice(k.length); return { key: k.trim(), lines: U.wrap(rest, w - 20 - (k ? U.width(k.trim(), { bold: true }) + 8 : 0)) }; }); }
      function tall(id, w) { var r = rows(id, w), n = r.reduce(function (p, x) { return p + x.lines.length; }, 0), t = U.wrap(title(id), w - 20, { bold: true }).length, u = C[id].sub ? U.wrap(C[id].sub, w - 20).length : 0; return 10 + (t + u) * LH + (n ? n * LH + 9 : 0) + (C[id].todo ? 22 : 0) + (slim && extra(id) ? 25 : 0); }
      function extra(id) { return links.filter(function (l) { return l.from === id && !tree(l); }).map(function (l) { return '→ ' + title(l.to) + (deep[l.to] == null ? ', ' + C[l.to].sub : ''); }).join('  '); }
      function put(id, x, y, w) {
        var c = C[id], h = tall(id, w), g = V.el('g', null, s.front), near = [id], t = U.wrap(title(id), w - 20, { bold: true }), r = rows(id, w), u = c.sub ? U.wrap(c.sub, w - 20) : [], hh = 9 + (t.length + u.length) * LH, yy;
        links.forEach(function (l) { if (l.from === id) near.push(l.to); if (l.to === id) near.push(l.from); });
        U.box(g, x, y, w, h, { r: 12, todo: c.todo });
        if (mixed && c.icon) D.icon(g, c.icon, x + w - 17, y + 19, .78);
        if (r.length) V.el('path', { d: 'M' + (x + 1) + ',' + (y + hh) + 'h' + (w - 2), class: 'k-uml__rule' }, g);
        U.text(g, x + 10, y + 5, t, { bold: true });
        if (u.length) U.text(g, x + 10, y + 5 + t.length * LH, u, { cls: 'is-soft' });
        yy = y + hh + 4;
        r.forEach(function (a) {
          var off = 0;
          if (a.key) { U.text(g, x + 10, yy, a.key, { bold: true, cls: 'is-soft' }); off = U.width(a.key, { bold: true }) + 8; }
          a.lines.forEach(function (l, i) { var k = i ? -1 : l.indexOf(':'); if (k < 0) U.text(g, x + 10 + off, yy, l, { cls: i ? 'is-soft' : '' }); else { U.text(g, x + 10 + off, yy, l.slice(0, k + 1)); U.text(g, x + 10 + off + U.width(l.slice(0, k + 2)), yy, l.slice(k + 2), { cls: 'is-soft' }); } yy += LH; });
        });
        if (slim && extra(id)) { U.text(g, x + 10, yy + 1, extra(id), { cls: 'is-soft' }); yy += 22; }
        if (c.todo) U.soon(g, x + w / 2, yy);
        at[id] = { x: x, y: y, w: w, h: h, r: x + w, b: y + h, m: y + 22 };
        s.spot.hot(s.spot.add(g, near), id, { label: title(id) + (c.sub ? ', ' + c.sub : ''), x: x + w / 2, y: y + h / 2, w: w, h: h });
        H = Math.max(H, y + h);
      }
      function draw(l, pts, tx, ty, anchor) {
        var g = V.el('g', { class: 'k-uml__link' }, s.back), todo = l.todo || C[l.to].todo || C[l.from].todo, a = pts[0], b = pts[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
        if (l.kind === 'own' || !l.kind) { U.head(g, a[0], a[1], dx, dy, 'own'); pts = [[a[0] + dx * 15, a[1] + dy * 15]].concat(pts.slice(1)); U.line(g, pts, { todo: todo, r: 6 }); }
        else U.arrow(g, pts, { todo: todo, r: 6, head: l.kind === 'make' ? 'open' : null });
        if (l.n || l.text) U.text(g, tx, ty - 3, [l.n, l.text].filter(Boolean).join(' '), { bold: !!l.n, anchor: anchor });
        s.spot.add(g, [l.from, l.to]);
      }

      var order = d.slim || [].concat.apply([], d.columns).map(function (id) { return [id, 0]; }), deep = {}, up = {};
      order.forEach(function (o, i) { deep[o[0]] = o[1]; for (var k = i - 1; k >= 0; k--) if (order[k][1] < o[1]) { up[o[0]] = order[k][0]; break; } });
      function tree(l) { return up[l.to] === l.from || up[l.from] === l.to; }
      if (slim) {
        var y = 2;
        order.forEach(function (o) { var pad = o[1] * 46; put(o[0], pad + 1, y, W - pad - 2); y += at[o[0]].h + 14; });
        links.forEach(function (l) {
          if (!tree(l)) return;
          var turned = up[l.from] === l.to, p = at[turned ? l.to : l.from], c = at[turned ? l.from : l.to], x = p.x + 12;
          draw(l, turned ? [[c.x, c.m], [x, c.m], [x, p.b]] : [[x, p.b], [x, c.m], [c.x, c.m]], c.x - 3, c.m - 17, 'end');
        });
        return H + 3;
      }
      var n = d.columns.length, gap = n > 3 ? 58 : 68, w = (W - 2 - (n - 1) * gap) / n;
      function beside(c) { return c.some(function (id) { return C[id].beside; }); }
      d.columns.map(function (c, i) { return i; }).sort(function (a, b) { return beside(d.columns[a]) - beside(d.columns[b]); }).forEach(function (i) {
        var y = 2;
        d.columns[i].forEach(function (id) { var o = at[C[id].beside]; if (o) y = Math.max(y, o.y); put(id, 1 + i * (w + gap), y, w); y += at[id].h + ((d.gaps || [])[i] || 20); });
      });
      /* Đường đi: ra ở cạnh nào, qua khe nào; các đường chung nguồn hoặc chung đích đi một thân. */
      links.forEach(function (l) {
        var a = col[l.from], b = col[l.to], same = a === b, next = same && Math.abs(d.columns[a].indexOf(l.from) - d.columns[b].indexOf(l.to)) === 1;
        l.way = l.side || (same ? (next ? 'down' : a ? 'left' : 'right') : b > a ? 'right' : 'left');
        l.gap = l.way === 'right' ? a : a - 1; l.in = same ? l.way : l.way === 'right' ? 'left' : 'right'; l.out = l.kind === 'use' || l.kind === 'make' ? l.kind : 'own';
      });
      var lanes = {}, aside = links.filter(function (l) { return l.way !== 'down'; });
      function kinds(list) { return ['own', 'use', 'make'].filter(function (k) { return list.some(function (l) { return l.out === k; }); }); }
      function outs(id, side) { return kinds(aside.filter(function (l) { return l.from === id && l.way === side; })); }
      function ins(id, side) { return kinds(aside.filter(function (l) { return l.to === id && l.in === side; })); }
      function port(id, k) { return Math.min(at[id].m + k * 13, at[id].b - 9); }
      aside.forEach(function (l) {
        var mine = aside.filter(function (o) { return o.gap === l.gap && o.from === l.from && o.out === l.out; }).length, theirs = aside.filter(function (o) { return o.gap === l.gap && o.to === l.to && o.out === l.out; }).length, all = lanes[l.gap] = lanes[l.gap] || [], key = theirs > mine ? '>' + l.to + l.out : l.from + l.out;
        if (all.indexOf(key) < 0) all.push(key);
        l.lane = all.indexOf(key);
      });
      /** Các đoạn dọc trong một khe đứng giữa khe, trừ khi số lượng ở đầu to cần nhiều chỗ hơn: chúng lùi về phía from cho chữ khỏi đè, tới sát hình thoi thì thôi. fan: từ giữa khe tới đoạn ngoài cùng. */
      function shift(i, fan) {
        var list = aside.filter(function (l) { return l.gap === i; }), side = list[0].in;
        if (list.some(function (l) { return l.in !== side; })) return 0;
        var need = Math.max.apply(null, list.map(function (l) { return l.n && !l.text ? U.width(l.n, { bold: true }) + 12 : 0; }));
        return Math.max(0, Math.min(need + fan - gap / 2, gap / 2 - fan - 17)) * (side === 'left' ? -1 : 1);
      }
      links.forEach(function (l) {
        var a = at[l.from], b = at[l.to];
        if (l.way === 'down') {
          var dn = b.y > a.y, x = a.x + 26, twin = links.some(function (o) { return o.from === l.to && o.to === l.from; }); if (twin && !dn) x += 40;
          draw(l, [[x, dn ? a.b : a.y], [x, dn ? b.y : b.b]], x + 8, dn ? (a.b + b.y) / 2 - 8 : (b.b + a.y) / 2 - 8, 'start'); return;
        }
        var R = l.way === 'right', total = lanes[l.gap].length, step = total > 1 ? Math.min(10, (gap - 38) / (total - 1)) : 0, lx = 1 + l.gap * (w + gap) + w + gap / 2 + (l.lane - (total - 1) / 2) * step + shift(l.gap, (total - 1) / 2 * step), ex = l.in === 'left' ? b.x : b.r, sx = R ? a.r : a.x;
        var ky = port(l.from, outs(l.from, l.way).indexOf(l.out)), end = port(l.to, outs(l.to, l.in).length + ins(l.to, l.in).indexOf(l.out));
        draw(l, Math.abs(ky - end) < 2 ? [[sx, ky], [ex, ky]] : [[sx, ky], [lx, ky], [lx, end], [ex, end]], ex + (l.in === 'left' ? -6 : 6), end - 17, l.in === 'left' ? 'end' : 'start');
      });
      return H + 3;
    }, {
      items: ids.map(function (id) { return { id: id, title: title(id), tag: C[id].sub, text: C[id].info || '' }; }), hint: d.hint || Kit.t('Choose a box to read it and see what it is linked to.'),
      begin: ids.filter(function (id) { return C[id].main; })[0] || ids[0], side: true
    });
  }
});
