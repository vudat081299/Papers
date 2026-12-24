/* fields/chemistry/js/energy.js — Energy profile: giản đồ năng lượng của phản ứng, một hay nhiều đường (có / không xúc tác). figure.k-viz.k-chem-energy.
   JSON: { "paths": [{ "label": "No catalyst", "points": [{ "e": 0, "label": "H2O2" }, 76, { "e": -98, "label": "H2O + ½ O2" }] }, …], "unit"?: "kJ/mol", "temperature"?: [273, 373] }
   points: xen kẽ đáy, đỉnh, đáy… (chất đầu, trạng thái chuyển tiếp, [chất trung gian, trạng thái chuyển tiếp,] sản phẩm); mỗi điểm là số, hoặc { e, label?, text? }.
   Tự tính: Ea theo chiều đang xem (đỉnh khó nhất so với đáy thấp nhất trước nó), ΔH, tỉ số tốc độ exp(ΔEa / RT) khi hai đường cùng hệ số A. */
Kit.define('chem-energy', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.chemCore, h = Kit.h, GAS = { 'kJ/mol': 8.314462618e-3, 'J/mol': 8.314462618, 'kcal/mol': 1.987204e-3, eV: 8.617333e-5 };       // hằng số khí theo đơn vị năng lượng
  var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', FLAT = 'Ngang mức chất đầu: ΔH bằng 0.';
  /** Ghi "H2O + ½ O2" vào <text>: phần nào đọc được là công thức thì hạ chỉ số. */
  function chem(node, s, size) {
    function plain(t) { V.el('tspan', { text: t, dy: -(node.__off || 0) || null }, node); node.__off = 0; }
    s.split(/(\s+\+\s+)/).forEach(function (w) {
      var m = /^((?:[½¼¾\d./]+\s+)?)(\S+)$/.exec(w), f = null;
      if (m) try { f = C.parse(m[2]); } catch (e) { f = null; }
      if (!f) { plain(w); return; }
      if (m[1]) plain(m[1]);
      C.svg(node, f, size);
    });
    return node;
  }
  /** Bước quyết định tốc độ: cặp (đáy, đỉnh sau nó) chênh lớn nhất. */
  function barrier(pts) {
    var best = null;
    pts.forEach(function (p, j) { if (j % 2) for (var i = 0; i < j; i += 2) if (!best || p.e - pts[i].e > best.ea + 1e-9) best = { ea: p.e - pts[i].e, from: i, ts: j }; });
    return best;
  }
  function big(v) {
    if (v < 1e4) return V.fmt(+v.toPrecision(v < 100 ? 2 : 3));
    var x = Math.floor(Math.log10(v)), m = +(v / Math.pow(10, x)).toPrecision(2);
    if (m >= 10) { m /= 10; x++; }
    return m.toFixed(1) + ' × 10' + String(x).split('').map(function (c) { return SUP[c]; }).join('');
  }

  return Kit.dataFigure.module('k-chem-energy', function (f) {
    var d = f.data, unit = d.unit || 'kJ/mol', back = false, on = 0, at = null;
    f.need(Array.isArray(d.paths) && d.paths.length, 'Cần "paths": [{ "label", "points" }].');
    f.need(d.paths.length <= 3, 'Nhiều nhất ba đường.');
    var paths = d.paths.map(function (p, i) {
      f.need(Array.isArray(p.points) && p.points.length >= 3 && p.points.length % 2, 'paths[' + i + ']: "points" xen kẽ đáy, đỉnh, đáy… nên số điểm là lẻ, từ 3.');
      var pts = p.points.map(function (q) { return typeof q === 'number' ? { e: q } : q; });
      pts.forEach(function (q, j) {
        f.need(isFinite(q.e), 'paths[' + i + '], điểm ' + j + ': thiếu số "e".');
        f.need(!j || (j % 2 ? q.e > pts[j - 1].e : q.e < pts[j - 1].e), 'paths[' + i + '], điểm ' + j + ': đỉnh phải cao hơn hai đáy kề nó.');
      });
      return { label: p.label || 'Path ' + (i + 1), pts: pts };
    });
    var many = paths.length > 1, R = GAS[unit], rate = many && !!R, a0 = paths[0].pts, zn = a0[a0.length - 1];
    paths.forEach(function (p) { f.need(p.pts[0].e === a0[0].e && p.pts[p.pts.length - 1].e === zn.e, '"' + p.label + '": chất đầu và sản phẩm phải cùng mức năng lượng với đường thứ nhất; xúc tác không đổi ΔH.'); });

    var facts = [], keys = {};
    paths.forEach(function (p, i) {
      p.pts.forEach(function (q, j) {
        var last = j === p.pts.length - 1, kind = j % 2 ? 'Transition state' + (p.pts.length > 3 ? ' ' + (j + 1) / 2 : '') : !j ? 'Reactants' : last ? 'Products' : 'Intermediate';
        keys[i + '.' + j] = facts.push({ title: kind, tag: V.fmt(q.e) + ' ' + unit, text: q.text || (j % 2 ? 'Đỉnh năng lượng: liên kết cũ đang đứt, liên kết mới đang hình thành. Không tách ra được.' : !j ? 'Mức xuất phát của phản ứng.' : last ? (zn.e < a0[0].e ? 'Thấp hơn chất đầu: phản ứng toả nhiệt.' : zn.e > a0[0].e ? 'Cao hơn chất đầu: phản ứng thu nhiệt.' : FLAT) : 'Đáy giữa hai đỉnh: chất có thật nhưng sống ngắn.') }) - 1;
      });
    });
    /* Xem chiều ngược thì chất đầu và sản phẩm đổi vai */
    [['r0', a0[0], 'Products'], ['r1', zn, 'Reactants']].forEach(function (q) { keys[q[0]] = facts.push({ title: q[2], tag: V.fmt(q[1].e) + ' ' + unit, text: q[2] === 'Reactants' ? 'Mức xuất phát của phản ứng ngược.' : a0[0].e < zn.e ? 'Thấp hơn chất đầu: chiều này toả nhiệt.' : a0[0].e > zn.e ? 'Cao hơn chất đầu: chiều này thu nhiệt.' : FLAT }) - 1; });
    function key(j) { var n = paths[on].pts.length - 1; return back && !j ? keys.r0 : back && j === n ? keys.r1 : keys[on + '.' + j]; }
    var info = f.info(facts, d.hint || 'Bấm một điểm trên đường để xem đó là gì.');
    var dir = f.choice({ label: 'Direction', options: [[false, 'Forward'], [true, 'Reverse']], value: false, onChange: function (v) { back = v; paint(); } });
    var pick = many ? f.choice({ label: 'Path', options: paths.map(function (p, i) { return [i, p.label]; }), value: 0, onChange: function (i) { on = i; at = null; paint(); } }) : null;
    var out = V.ui.readouts([['ea', many ? 'Ea, this path' : 'Ea'], ['dh', 'ΔH']].concat(rate ? [['k', 'Rate vs ' + paths[0].label.toLowerCase()]] : [])), dd = {}, T = 298, ctl = null, input;
    Kit.$$('dd', out).forEach(function (n) { dd[n.dataset.k] = n; });
    if (rate) {
      var tr = d.temperature || [273, 373];
      T = Kit.clamp(298, tr[0], tr[1]);
      ctl = V.ui.controls([V.ui.range({ label: 'Temperature', min: tr[0], max: tr[1], step: 1, value: T })]); input = Kit.$('input', ctl);
    }
    V.ui(f.fig, { head: [dir], ui: [pick ? h('div', { class: 'k-chem-energy__pick' }, pick) : null, ctl, info, out].filter(Boolean) });

    function ea(i) { var p = paths[i].pts; return barrier(back ? p.slice().reverse() : p); }
    function read() {
      var b = ea(on), dh = (zn.e - a0[0].e) * (back ? -1 : 1);
      dd.ea.textContent = V.fmt(b.ea) + ' ' + unit;
      dd.dh.textContent = (dh > 0 ? '+' : '') + V.fmt(dh) + ' ' + unit;
      if (dd.k) dd.k.textContent = '× ' + big(Math.exp((ea(0).ea - b.ea) / (R * T)));
    }

    var W = 0, H = 0, svg, last = 0;
    function paint() {
      var had = svg && svg.contains(document.activeElement);
      f.stage.replaceChildren();
      svg = V.svg(f.stage, { w: W, h: H, label: 'Energy profile, ' + paths[on].label });
      var all = [].concat.apply([], paths.map(function (p) { return p.pts.map(function (q) { return q.e; }); })), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * .06;
      var m = { t: 24, r: 14, b: 30, l: W < 420 ? 40 : 50 }, x0 = m.l, x1 = W - m.r, y = V.linear([lo - pad, hi + pad], [H - m.b - 26, m.t]), flat = (x1 - x0) * .13;
      V.axes(svg, { x: V.linear([0, 1], [x0, x1]), y: y, frame: { x0: x0, x1: x1, y0: H - m.b, y1: m.t - 10, w: x1 - x0, h: H - m.b - m.t + 10, m: m }, xTicks: [], xLabel: 'Reaction progress', yLabel: 'Energy (' + unit + ')', grid: 'y' });
      function px(p, j) { var n = p.pts.length - 1; return j === 0 ? x0 + flat : j === n ? x1 - flat : x0 + flat + (x1 - x0 - 2 * flat) * j / n; }
      function curve(p) {
        var s = 'M' + (x0 + 4) + ' ' + y(p.pts[0].e).toFixed(1);
        s += 'H' + px(p, 0).toFixed(1);
        for (var j = 1; j < p.pts.length; j++) { var a = px(p, j - 1), b = px(p, j), k = (b - a) * .46, ya = y(p.pts[j - 1].e).toFixed(1), yb = y(p.pts[j].e).toFixed(1); s += 'C' + (a + k).toFixed(1) + ' ' + ya + ' ' + (b - k).toFixed(1) + ' ' + yb + ' ' + b.toFixed(1) + ' ' + yb; }
        return s + 'H' + (x1 - 4);
      }
      var cur = paths[on], g = V.el('g', null, svg), b = ea(on), n = cur.pts.length - 1, from = back ? n - b.from : b.from, ts = back ? n - b.ts : b.ts, yr = y(a0[0].e), yp = y(zn.e);
      V.el('path', { d: curve(cur) + 'V' + (H - m.b) + 'H' + (x0 + 4) + 'Z', fill: V.fade(g, 'c1', .2, .02) }, g);
      paths.forEach(function (p, i) { if (i !== on) V.el('path', { class: 'k-chem-energy__line', d: curve(p) }, g); });
      V.el('path', { class: 'k-chem-energy__line is-on', d: curve(cur) }, g);

      /* Mức quy chiếu và hai mũi tên */
      function dash(yy, a, z) { V.el('line', { x1: a, y1: yy, x2: z, y2: yy, class: 'k-chem-energy__ref' }, g); }
      var xt = px(cur, ts), yf = y(cur.pts[from].e), yt = y(cur.pts[ts].e), xd = x1 - flat * .5, ya = back ? yp : yr, yb = back ? yr : yp;
      dash(yf, Math.min(px(cur, from), xt), Math.max(px(cur, from), xt));
      V.vector(g, xt, yf, xt, yt + 2, { color: 'c2', width: 2, head: 8 });
      var xh = back ? x0 + flat * .5 : xd;                       // ΔH đo ở phía sản phẩm của chiều đang xem
      dash(ya, back ? x0 + flat * .5 : Math.min(xd, px(cur, n) - 4), back ? px(cur, 0) : xd + 6);
      if (back) dash(yp, xh - 6, px(cur, n));
      else dash(yr, px(cur, 0), xd + 6);
      if (ya !== yb) V.vector(g, xh, ya, xh, yb, { color: 'c3', width: 2, head: 8 });

      /* Nhãn: chất ở hai đầu và chất trung gian dưới đáy; Ea, ΔH cạnh mũi tên */
      function name(q, xx, yy, anchor) { if (q.label) chem(V.el('text', { x: xx, y: yy, 'text-anchor': anchor, class: 'k-chem-energy__name k-haloed' }, g), q.label, 13); }
      name(a0[0], x0 + 6, back && yr < yp ? yr - 10 : yr + 20, 'start');      // tên chất nằm phía không có mũi tên ΔH
      name(zn, x1 - 4, !back && yp < yr ? yp - 10 : yp + 20, 'end');
      cur.pts.forEach(function (q, j) { if (j && j < n) name(q, px(cur, j), j % 2 ? y(q.e) - 10 : y(q.e) + 22, 'middle'); });
      V.text(g, xt + 8, yf - yt < 22 ? yf + 18 : (yf + yt) / 2 + 4, 'Ea = ' + V.fmt(b.ea), { class: 'k-chem-energy__val', style: '--c: ' + V.textColor('c2') });
      var flatH = Math.abs(ya - yb) < 22, lx = flatH ? (back ? x0 + 6 : x1 - 4) : back ? xh + 8 : xh - 8;      // ΔH nhỏ: ghi phía trên đường, sát mép
      V.text(g, lx, flatH ? Math.min(ya, yb) - (!back && yp < yr || back && yr < yp ? 28 : 10) : (ya + yb) / 2 + 4, 'ΔH = ' + (ya > yb ? '+' : '') + V.fmt((zn.e - a0[0].e) * (back ? -1 : 1)), { 'text-anchor': back ? 'start' : 'end', class: 'k-chem-energy__val', style: '--c: ' + V.textColor('c3') });

      var hots = cur.pts.map(function (q, j) {
        var hg = V.el('g', null, svg), cx = px(cur, j), cy = y(q.e), sel = at === j;
        if (sel) V.halo(hg, cx, cy, { r: 6, color: 'c1' });
        V.el('circle', { cx: cx, cy: cy, r: 22, fill: 'transparent' }, hg);
        V.marker(hg, j % 2 ? 'dot' : 'ring', cx, cy, { r: sel ? 6 : 5, color: 'c1' });
        f.hot(hg, { label: facts[key(j)].title, pressed: sel, on: function () { last = j; at = sel ? null : j; paint(); } });
        return hg;
      });
      if (had) hots[at == null ? last : at].focus();
      info.show(at == null ? null : key(at));
      read();
    }
    f.draw(function (w) { W = w; H = Math.round(Kit.clamp(w * .56, 270, 360)); paint(); });
    V.hold(out, function (snap) { var was = [on, back, T]; T = input ? +input.min : T; paths.forEach(function (_, i) { [false, true].forEach(function (b) { on = i; back = b; read(); snap(); }); }); on = was[0]; back = was[1]; T = was[2]; read(); });
    if (input) V.bind(input, function (v) { T = v; read(); }, { fmt: function (v) { return v + ' K'; } });
  });
});
