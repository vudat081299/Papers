/* fields/statistics/js/tree.js — Probability tree: nhân dọc nhánh, cộng các lá cùng kết quả, hỏi ngược bằng Bayes. figure.k-viz.k-stat-tree.
   JSON: { "tree": [nhánh, …], "stages"?: ["First ball", "Second ball"], "event"?: "tên kết quả đang hỏi", "root"?: "Start" }
   nhánh: { "label", "p": 0.3 | "3/10" (bỏ trống ở đúng một nhánh trong nhóm: phần còn lại của 1), "result"?: tên kết quả của lá (mặc định: label của lá), "children"?: [nhánh, …] }.
   Các nhánh cùng một gốc phải cộng lại bằng 1. Mọi p viết bằng phân số thì tích cũng là phân số. */
Kit.define('stat-tree', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat;
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function frac(n, d) { var g = gcd(n, d); return Math.abs(d) < 1e9 && Math.abs(n) < 1e9 ? [n / g, d / g] : null; }

  return Kit.dataFigure.module('k-stat-tree', function (f) {
    var d = f.data, leaves = [], nodes = [], depth = 0, sel = null, group = null;
    f.need(Array.isArray(d.tree) && d.tree.length, '"tree" cần một danh sách nhánh, ví dụ [{"label": "Red", "p": "3/5"}, {"label": "Blue"}].');
    function read(list, parent, path) {
      var where = path.length ? 'Sau nhánh "' + path.map(function (n) { return n.label; }).join('" → "') + '"' : 'Ở gốc cây', blank = [], sum = 0, sf = [0, 1];
      f.need(Array.isArray(list) && list.length < 13, where + ': cần một danh sách, tối đa 12 nhánh.');
      var kids = list.map(function (b) {
        f.need(b && b.label != null && b.label !== '', where + ': có nhánh thiếu "label".');
        var n = { label: String(b.label), parent: parent, depth: path.length + 1, raw: b };
        if (b.p == null) blank.push(n);
        else {
          var m = typeof b.p === 'string' && b.p.match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
          n.p = m ? m[1] / m[2] : typeof b.p === 'number' ? b.p : NaN; n.q = m ? [+m[1], +m[2]] : n.p === 0 || n.p === 1 ? [n.p, 1] : null;
          f.need(n.p >= 0 && n.p <= 1, where + ', nhánh "' + n.label + '": "p" cần là số từ 0 tới 1 (dấu chấm thập phân) hoặc phân số "3/10".');
          sum += n.p; sf = sf && n.q ? frac(sf[0] * n.q[1] + n.q[0] * sf[1], sf[1] * n.q[1]) : null;
        }
        return n;
      });
      f.need(blank.length < 2, where + ': chỉ một nhánh được bỏ trống "p".');
      f.need(blank.length ? sum <= 1 + 1e-9 : Math.abs(sum - 1) < 1e-6, where + ': các xác suất cộng lại bằng ' + S.num(sum) + ', phải bằng 1.');
      if (blank.length) { var one = kids.filter(function (n) { return n.q; })[0]; blank[0].p = Math.max(0, +(1 - sum).toPrecision(12)); blank[0].q = sf && kids.length > 1 ? (one && one.q[1] % sf[1] === 0 ? [one.q[1] - sf[0] * one.q[1] / sf[1], one.q[1]] : [sf[1] - sf[0], sf[1]]) : null; }
      kids.forEach(function (n) {
        n.P = (parent ? parent.P : 1) * n.p; n.Q = n.q && (!parent || parent.Q) ? frac((parent ? parent.Q[0] : 1) * n.q[0], (parent ? parent.Q[1] : 1) * n.q[1]) : null;
        n.path = path.concat(n); nodes.push(n); depth = Math.max(depth, n.depth);
        if (n.raw.children && n.raw.children.length) n.kids = read(n.raw.children, n, n.path);
        else { n.result = String(n.raw.result || n.label); n.i = leaves.length; leaves.push(n); }
      });
      return kids;
    }
    var top = read(d.tree, null, []);
    f.need(depth <= 5 && leaves.length <= 40, 'Cây quá lớn để đọc: tối đa 5 tầng, 40 lá.');
    var results = leaves.map(function (n) { return n.result; }).filter(function (r, i, a) { return a.indexOf(r) === i; });
    group = d.event || (results.length < leaves.length ? results[0] : null);
    f.need(group == null || results.indexOf(group) >= 0, '"event" cần là một trong các kết quả: ' + results.join(', ') + '.');

    function show(p, q) { return q ? q[0] % q[1] ? q[0] + '/' + q[1] : String(q[0] / q[1]) : S.num(p, p && p < .001 ? 6 : 4); }
    function P(n) { return show(n.P, n.Q); }
    function name(n) { return n.path.map(function (m) { return m.label; }).join(' → '); }
    function text(r) {
      var hit = leaves.filter(function (n) { return n.result === r; }), tot = V.sum(hit.map(function (n) { return n.P; })), q = hit.reduce(function (s, n) { return s && n.Q ? frac(s[0] * n.Q[1] + n.Q[0] * s[1], s[1] * n.Q[1]) : null; }, [0, 1]);
      return { hit: hit, P: tot, title: 'P(' + r + ') = ' + show(tot, q) + (q && q[1] > 1 ? Math.abs(+tot.toFixed(4) - tot) < 1e-12 ? ' = ' : ' ≈ ' : '') + (q && q[1] > 1 ? '' + S.num(tot) : ''), text: hit.length > 1 ? 'Cộng ' + hit.length + ' lá: ' + hit.map(P).join(' + ') + '.' : 'Chỉ có một lá.' };
    }
    var byRes = results.map(text);
    /* Hỏi ngược: trong các lá cùng kết quả, mỗi nhánh đầu chiếm bao nhiêu */
    function back(k) {
      var t = byRes[k]; if (!(t.P > 0) || depth < 2) return '';
      return top.map(function (n) { var s = V.sum(t.hit.filter(function (l) { return l.path[0] === n; }).map(function (l) { return l.P; })); return ('P(' + n.label + ' | ' + results[k] + ') = ' + S.num(s / t.P)).replace(/ /g, '\u00a0').replace('|', '\u2060|\u2060'); }).join(' · ');
    }
    var info = f.info(leaves.map(function (n) { return { title: name(n), tag: n.path.length > 1 ? n.path.map(function (m) { return show(m.p, m.q); }).join(' × ') + ' = ' + P(n) : P(n), text: n.path.length > 1 ? 'Nhân dọc nhánh. Từ tầng thứ hai, mỗi số là xác suất khi đã biết các nhánh trước nó.' : '' }; })
      .concat(byRes.map(function (t, k) { return { title: t.title, tag: back(k), text: t.text }; })), 'Bấm một lá để nhân dọc nhánh, hoặc chọn một kết quả để cộng các lá.');
    var pick = results.length < leaves.length ? S.select({ label: 'Outcome', value: group || '', options: [['', 'All leaves']].concat(results.map(function (r) { return [r, r]; })), on: function (v) { group = v || null; sel = null; upd(); } }) : null;
    var box = Kit.h('div', { class: 'k-stat-tree__scroll', 'data-k-scroll-x': '' }), rowH = leaves.length > 16 ? 30 : leaves.length > 8 ? 38 : 48, H = Math.max(190, leaves.length * rowH + 40);
    f.stage.appendChild(box);
    V.ui(f.fig, { ui: [pick ? V.ui.controls([pick.el]) : null, info].filter(Boolean) });
    function on(n) { return sel ? sel.path.indexOf(n) >= 0 : group ? leaves.some(function (l) { return l.result === group && l.path.indexOf(n) >= 0; }) : false; }

    var svg = null;
    function draw(w0) {
      var had = svg && svg.contains(document.activeElement) ? document.activeElement.getAttribute('data-key') : null, any = sel || group;
      var longest = Math.max.apply(null, leaves.map(function (n) { return P(n).length; })), endW = Math.max(48, longest * 7.6 + 16), wide = Math.max.apply(null, nodes.map(function (n) { return n.label.length; })), minCol = Kit.clamp((wide * 6.4 + 10) / .56, 60, 84), w = Math.max(w0, 36 + endW + minCol * (depth + .28)), col = (w - 36 - endW) / (depth + .28), boxW = col * .56;
      if (boxW > 118) { boxW = 118; col = (w - 36 - endW - 59) / depth; }
      if (svg) svg.remove();
      svg = V.svg(box, { w: w, h: H, label: 'Probability tree with ' + leaves.length + ' leaves', minFont: true }); svg.style.width = w > w0 + 1 ? w + 'px' : ''; svg.style.maxWidth = 'none';
      var y0 = 32, step = (H - y0 - 14) / leaves.length;
      leaves.forEach(function (n, i) { n.y = y0 + step * (i + .5); });
      nodes.slice().sort(function (a, b) { return b.depth - a.depth; }).forEach(function (n) { if (n.kids) n.y = (n.kids[0].y + n.kids[n.kids.length - 1].y) / 2; n.x = 20 + col * n.depth; });
      var ry = (top[0].y + top[top.length - 1].y) / 2, end = 20 + col * depth + boxW / 2;
      for (var k = 1; k <= depth; k++) { var st = (d.stages || [])[k - 1]; if (st) V.text(svg, 20 + col * k, 13, S.cut(st, col), { 'text-anchor': 'middle', class: 'k-t-muted' }); }
      V.text(svg, w - 4, 13, 'P(path)', { 'text-anchor': 'end', class: 'k-t-muted' });
      var back = V.el('g', null, svg), front = V.el('g', null, svg), nums = V.el('g', null, svg);
      nodes.slice().sort(function (a, b) { return on(a) - on(b); }).forEach(function (n) {
        var px = n.parent ? n.parent.x + boxW / 2 : 22, py = n.parent ? n.parent.y : ry, act = on(n);
        V.bez(back, px, py, n.x - boxW / 2, n.y, { color: act ? 'c2' : 'viz-3', width: act ? 2.6 : 1.5, dash: act ? '7 5' : null });
        var str = show(n.p, n.q), tx = (px + n.x - boxW / 2) / 2, ty = (py + n.y) / 2, tw = str.length * 6.8 + 6;
        V.el('rect', { x: tx - tw / 2, y: ty - 8, width: tw, height: 16, rx: 5, fill: V.css('viz-bg'), 'fill-opacity': .93 }, nums);
        V.text(nums, tx, ty + 4, str, { 'text-anchor': 'middle', class: 'k-t-mono' + (act ? ' k-t-c k-t-strong' : ''), style: '--c: ' + V.css('c2') });
      });
      V.marker(front, 'dot', 18, ry, { r: 5, color: 'viz-ink' });
      nodes.forEach(function (n) {
        var act = on(n), g = V.el('g', { class: any && !act ? 'is-dim' : null }, front), bh = Math.min(28, step - 6);
        V.card(g, n.x - boxW / 2, n.y - bh / 2, boxW, bh, { r: 7, stroke: act ? 'c2' : null, fill: act ? V.tint('c2', 10) : null });
        V.text(g, n.x, n.y + 4, S.cut(n.label, boxW - 12), { 'text-anchor': 'middle', class: act ? 'k-t-strong' : null });
        if (n.label.length * 6.4 > boxW - 12) V.el('title', { text: n.label }, g);
      });
      leaves.forEach(function (n) {
        var act = on(n), g = V.el('g', { 'data-key': n.i, class: any && !act ? 'is-dim' : null }, front), W = longest * 7.6 + 14, x = w - 4 - W, bh = Math.min(26, step - 6);
        if (n.x + boxW / 2 < x - 8) V.el('line', { x1: n.x + boxW / 2 + 2, x2: x - 4, y1: n.y, y2: n.y, stroke: V.css(act ? 'c2' : 'viz-axis'), 'stroke-width': 1, 'stroke-dasharray': '2 3' }, g);
        V.el('rect', { x: x, y: n.y - bh / 2, width: W, height: bh, rx: bh / 2, fill: act ? V.tint('c2', 16) : V.tint('c1', 12), stroke: V.css(act ? 'c2' : 'viz-3'), 'stroke-width': 1.1 }, g);
        V.text(g, x + W / 2, n.y + 4, P(n), { 'text-anchor': 'middle', class: 'k-t-mono k-t-strong' });
        f.hot(g, { label: name(n) + ', probability ' + P(n), pressed: sel === n, x: x + W / 2, y: n.y, w: W, h: Math.min(44, step), on: function () { sel = sel === n ? null : n; if (sel && pick) { group = null; pick.select.value = ''; } upd(); } });
      });
      if (had != null) { var again = svg.querySelector('[data-key="' + had + '"]'); if (again) again.focus({ preventScroll: true }); }
    }
    var W0;
    function upd() { draw(W0); info.show(sel ? sel.i : group ? leaves.length + results.indexOf(group) : null); }
    f.draw(function (w) { if (w !== W0) { W0 = w; draw(w); } }, { min: 240, max: 860 });   // bề rộng không đổi thì thôi: vẽ lại ngay trong lượt đo đầu làm trình duyệt báo "ResizeObserver loop"
    info.show(group ? leaves.length + results.indexOf(group) : null);
  });
});
