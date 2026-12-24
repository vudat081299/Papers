/* fields/chemistry/js/titration.js — Titration curve: pH tính thật từ cân bằng điện tích (Kit.chemCore.pH), điểm tương đương, nửa tương đương, dải màu chỉ thị. figure.k-viz.k-chem-titration.
   JSON: { "analyte": { "name": "CH3COOH", "kind"?: "acid" | "base", "c": 0.1, "v": 25, "pKa"?: 4.76 | [2.16, 7.21, 12.32], "pKb"?: … },
     "titrant": { "name": "NaOH", "c": 0.1 }, "indicators"?: ["Methyl orange", { "name", "range": [lo, hi], "acid": "red", "base": "yellow" }], "max"?: mL }
   c: mol/L, v: mL. Bỏ pKa / pKb = axit / bazơ mạnh. Titrant luôn là chất mạnh. 25 °C, Kw = 1.0e-14, bỏ qua hệ số hoạt độ. */
Kit.define('chem-titration', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.chemCore, h = Kit.h;
  /* Khoảng đổi màu ở 25 °C; các sổ tay lệch nhau khoảng 0.2 đơn vị pH. */
  var IND = {
    'thymol blue': [1.2, 2.8, 'red', 'yellow'], 'methyl orange': [3.1, 4.4, 'red', 'yellow'], 'bromocresol green': [3.8, 5.4, 'yellow', 'blue'], 'methyl red': [4.4, 6.2, 'red', 'yellow'],
    litmus: [5, 8, 'red', 'blue'], 'bromothymol blue': [6, 7.6, 'yellow', 'blue'], 'phenol red': [6.8, 8.4, 'yellow', 'red'], phenolphthalein: [8.2, 10, 'colourless', 'pink'], thymolphthalein: [9.3, 10.5, 'colourless', 'blue']
  };
  var HUES = { red: 1, orange: 1, yellow: 1, green: 1, blue: 1, violet: 1, pink: 1, colourless: 1 };
  function hue(c) { return 'var(--chem-ind-' + c + ')'; }
  function arr(v) { return v == null ? null : [].concat(v); }

  return Kit.dataFigure.module('k-chem-titration', function (f) {
    var d = f.data, a = d.analyte || {}, t = d.titrant || {};
    f.need(a.c > 0 && a.v > 0 && t.c > 0, 'Cần "analyte": { "c", "v" } và "titrant": { "c" }, đều lớn hơn 0.');
    var base = a.kind === 'base' || (!a.kind && a.pKb != null), K = arr(a.pKa) || (a.pKb != null ? arr(a.pKb).map(function (x) { return 14 - x; }) : null);
    if (K) K = K.slice().sort(function (p, q) { return p - q; });
    var an = { kind: base ? 'base' : 'acid', c: a.c, v: a.v, pKa: K || [], n: a.n }, ti = { c: t.c, n: t.n };
    var v1 = a.c * a.v / (t.c * (t.n || 1)), steps = K ? K.length : 1, eq = V.range(steps).map(function (i) { return v1 * (i + 1) * (K ? 1 : a.n || 1); });
    var max = d.max || Math.ceil(eq[steps - 1] * (steps > 1 ? 1.25 : 2) / 5) * 5;
    function pH(v) { return C.pH(an, ti, v); }
    /** Thể tích để tới một giá trị pH; null: đã qua ngay từ đầu, Infinity: không bao giờ tới. */
    function vol(p) {
      var s = base ? -1 : 1, lo = 0, hi = max * 40;
      if ((pH(0) - p) * s >= 0) return null;
      if ((pH(hi) - p) * s < 0) return Infinity;
      for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if ((pH(m) - p) * s < 0) lo = m; else hi = m; }
      return hi;
    }

    var ind = (d.indicators || ['Methyl orange', 'Bromothymol blue', 'Phenolphthalein']).map(function (x) {
      var o = typeof x === 'string' ? { name: x } : x, k = IND[String(o.name).toLowerCase()];
      f.need(k || o.range, 'Chỉ thị "' + o.name + '" không có sẵn: thêm "range", "acid", "base". Có sẵn: ' + Object.keys(IND).join(', ') + '.');
      var r = { name: o.name, lo: o.range ? o.range[0] : k[0], hi: o.range ? o.range[1] : k[1], acid: o.acid || (k && k[2]), base: o.base || (k && k[3]) };
      f.need(HUES[r.acid] && HUES[r.base], o.name + ': màu là một trong ' + Object.keys(HUES).join(', ') + '.');
      var p = vol(base ? r.hi : r.lo), q = vol(base ? r.lo : r.hi), near = eq.map(function (e) { return [e, p == null ? 0 : p, q]; }).sort(function (x1, x2) { return gap(x1) - gap(x2); })[0];
      r.v = [p == null ? 0 : p, q];
      var e = near[0], wide = (r.v[1] - r.v[0]) / e, off = gap(near) / e, span = 'Đổi màu từ ' + mL(r.v[0]) + (isFinite(q) ? ' tới ' + mL(q) : ' trở đi') + '; điểm tương đương ' + mL(e) + '. ';
      r.fit = q == null ? 'none' : off > .005 ? 'off' : wide > .04 ? 'slow' : 'good';
      r.text = q == null ? 'Đã đổi màu xong trước khi thêm giọt đầu tiên. Không dùng được.' : span + (r.fit === 'good' ? 'Đổi nhanh, đúng chỗ: dùng được.' : r.fit === 'slow' ? 'Gần đúng chỗ nhưng đổi từ từ, khó đọc.' : 'Lệch điểm tương đương: không dùng được.');
      r.title = { good: 'Suitable', slow: 'Hard to read', off: 'Not suitable', none: 'Not suitable' }[r.fit];
      return r;
    });
    function gap(x) { return x[2] == null ? 1e9 : x[0] < x[1] ? x[1] - x[0] : x[0] > x[2] ? x[0] - x[2] : 0; }
    function mL(v) { return V.fmt(v, 2) + ' mL'; }

    var cur = Math.max(0, ind.map(function (r) { return r.fit; }).indexOf('good')), v = +(eq[0] / 2).toFixed(2);
    var info = f.info(ind.map(function (r) { return { title: r.title, tag: 'pH ' + V.fmt(r.lo, 1) + '–' + V.fmt(r.hi, 1), text: r.text }; }), '');
    function use(i) { cur = i; paint(); }
    var pick = ind.length > 4 || ind.map(function (r) { return r.name; }).join('').length > 52       // nhiều chỉ thị thì chọn bằng danh sách
      ? h('select', { class: 'k-select', 'data-k-size': 'sm', 'aria-label': 'Indicator', onchange: function (e) { use(e.target.selectedIndex); } }, ind.map(function (r, i) { return h('option', { selected: i === cur }, r.name); }))
      : f.choice({ label: 'Indicator', options: ind.map(function (r, i) { return [i, r.name]; }), value: cur, onChange: use });
    var name = h('span', null, [t.name ? C.prose(t.name) : 'Titrant', ' added']);
    var ctl = V.ui.controls([V.ui.range({ label: name, min: 0, max: max, step: .05, value: v, attrs: { 'aria-label': (t.name || 'Titrant') + ' added, mL' } })]), input = Kit.$('input', ctl);
    var out = V.ui.readouts([['p', 'pH'], ['e', 'To equivalence'], ['c', 'Colour']]), dd = {};
    Kit.$$('dd', out).forEach(function (n) { dd[n.dataset.k] = n; });
    V.ui(f.fig, { ui: [ctl, h('div', { class: 'k-chem-titration__pick' }, pick), info, out] });

    var pts = [], slide, W = 0, H = 0, x, y, live, curs, fr;
    for (var i = 0; i <= 240; i++) pts.push(max * i / 240);
    eq.forEach(function (e) { [-1, 1].forEach(function (s) { for (var k = 0; k <= 40; k++) pts.push(e * (1 + s * .04 * Math.pow(k / 40, 3))); }); });
    pts = pts.filter(function (p) { return p >= 0 && p <= max; }).sort(function (p, q) { return p - q; }).map(function (p) { return [p, pH(p)]; });

    function shade(p) { var r = ind[cur], k = Kit.clamp((p - r.lo) / (r.hi - r.lo), 0, 1); return 'color-mix(in oklab, ' + hue(r.base) + ' ' + Math.round(k * 100) + '%, ' + hue(r.acid) + ')'; }
    function colour(p) { var r = ind[cur]; return p <= r.lo ? r.acid : p >= r.hi ? r.base : r.acid + ' → ' + r.base; }

    function paint() {
      f.stage.replaceChildren();
      var svg = V.svg(f.stage, { w: W, h: H, label: 'Titration curve, pH against volume of ' + (t.name || 'titrant') }), r = ind[cur];
      fr = V.frame(svg, { m: { t: 14, r: 14, b: 38, l: 40 } });
      x = V.linear([0, max], [fr.x0, fr.x1]); y = V.linear([0, 14], [fr.y0, fr.y1]);
      var bg = V.el('g', null, svg), y1 = y(r.hi), y2 = y(r.lo);
      V.el('rect', { x: fr.x0, y: y1, width: fr.x1 - fr.x0, height: y2 - y1, class: 'k-chem-titration__band', fill: V.grad(bg, [[0, hue(r.base)], [1, hue(r.acid)]]) }, bg);
      V.axes(svg, { x: x, y: y, frame: fr, yTicks: [0, 2, 4, 6, 8, 10, 12, 14], xLabel: 'Volume added (mL)', yLabel: 'pH' });
      var g = V.el('g', null, svg);
      eq.forEach(function (e) { if (e <= max) V.el('line', { x1: x(e), x2: x(e), y1: fr.y0, y2: fr.y1, class: 'k-chem-titration__eq' }, g); });
      V.line(g, pts, { x: x, y: y, color: 'c1', width: 2.5, halo: true });
      var labs = [];
      eq.forEach(function (e, k) {
        var p = pH(e), hv = e - eq[0] / 2;
        var pk = K && K[base ? steps - 1 - k : k], off = K && Math.abs(pH(hv) - pk);      // axit khá mạnh hay rất yếu: nửa đường không còn trùng pKa thì không ghi
        if (K && off < .15) { V.marker(g, 'ring', x(hv), y(pH(hv)), { r: 4.5, color: 'c1' }); labs.push({ key: 'h' + k, x: x(hv), y: y(pH(hv)), r: 7, text: 'pH ' + (off < .02 ? '=' : '≈') + ' pKa' + (steps > 1 ? '₁₂₃₄₅₆'[base ? steps - 1 - k : k] : ''), prefer: base ? ['s', 'n', 'sw'] : ['n', 's', 'nw'], class: 'k-t-muted' }); }
        V.marker(g, 'diamond', x(e), y(p), { r: 5.5, color: 'c3' });
        labs.push({ key: 'e' + k, x: x(e), y: y(p), r: 9, text: 'pH ' + V.fmt(p, 2), prefer: base ? ['ne', 'e', 'sw'] : ['w', 'nw', 'se'], color: 'c3' });
      });
      var s = Math.min(1, W / 520), fw = 74 * s, fx = fr.x1 - fw - 6, fy = base ? fr.y1 + 6 : fr.y0 - 84 * s - 6;
      V.labels(g, labs, { box: fr, boxes: [{ x0: fx, y0: fy, x1: fx + fw, y1: fy + 84 * s }], segs: V.segs(pts, x, y, 3) });
      live = { dot: V.el('g', null, svg), flask: flask(svg, fx, fy, s) };
      curs = V.cursor(svg, { x: x, frame: fr, onMove: function (z) { slide.set(z); } });
      info.show(cur); move();
    }
    /** Bình tam giác: dung dịch mang màu chỉ thị ở pH hiện tại. */
    function flask(svg, fx, fy, s) {
      var g = V.el('g', { transform: 'translate(' + fx + ' ' + fy + ') scale(' + s + ')', class: 'k-chem-titration__flask' }, svg);
      V.el('path', { d: 'M29 6V30L6.5 70Q3.5 80 13 80H61Q70.500 80 67.500 70L45 30V6Z', class: 'is-glass' }, g);
      var liq = V.el('path', { d: 'M18.300 50H55.700L66 68.500Q69.500 78.500 60.500 78.500H13.500Q4.500 78.500 8 68.500Z', class: 'is-liquid' }, g);
      V.el('path', { d: 'M25.500 5H48.500M29 6V30L6.500 70Q3.500 80 13 80H61Q70.500 80 67.500 70L45 30V6', class: 'is-edge' }, g);
      return liq;
    }
    function move() {
      var p = pH(v), left = eq.filter(function (e) { return e > v + 1e-9; })[0], hit = eq.some(function (e) { return Math.abs(e - v) < .026; });
      if (live) {
        V.clear(live.dot);
        V.marker(live.dot, 'dot', x(v), y(p), { r: 5.5, color: 'c2', halo: true });
        live.flask.style.fill = shade(p);
      }
      dd.p.textContent = V.fmt(p, 2); dd.e.textContent = hit ? 'reached' : left ? mL(left - v) : 'passed by ' + mL(v - eq[steps - 1]); dd.c.textContent = colour(p);
    }
    f.draw(function (w) { W = w; H = Math.round(Kit.clamp(w * .58, 300, 390)); paint(); });
    V.hold(out, function (snap) { var was = [cur, v]; ind.forEach(function (_, i) { cur = i; [0, eq[0] / 2, eq[0], max].concat(ind[i].v[1] == null || !isFinite(ind[i].v[1]) ? [] : [(ind[i].v[0] + ind[i].v[1]) / 2]).forEach(function (z) { v = z; move(); snap(); }); }); cur = was[0]; v = was[1]; move(); });
    slide = V.bind(input, function (z) { v = z; move(); }, { fmt: function (z) { return V.fmt(z, 2) + ' mL'; } });
  });
});
