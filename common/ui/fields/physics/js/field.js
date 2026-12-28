/* fields/physics/js/field.js — Field lines: đường sức và đường đẳng thế của điện tích điểm; kéo điện tích, kéo điểm đo. figure.k-viz.k-phys-field.
   JSON: { "charges": [ {"q": nC, "x": cm, "y": cm} ], "probe"?: {"x", "y"}, "width"?: cm (bề rộng vùng nhìn, mặc định 12), "lines"?: 8 (số đường của điện tích nhỏ nhất) }
   Số đường sức tỉ lệ với độ lớn điện tích. q viết {"value", "min", "max"} thì có thanh trượt. Hai đường đẳng thế liền nhau cách nhau cùng một hiệu điện thế, ghi ở chú giải, nên chỗ đường sát nhau là chỗ trường mạnh. E tính bằng N/C, V bằng volt (V = 0 ở vô cực). Tính: js/calc.js (field, potential, fieldLines). */
Kit.define('phys-field', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.phys, S = P.calc;

  return Kit.dataFigure.module('k-phys-field', function (f) {
    function clear() {   // điểm đo mặc định: chỗ đầu tiên không nằm sát điện tích nào
      return [[0, .16], [0, -.16], [.1, .08], [-.1, .08], [.2, .16]].map(function (c) { return { x: c[0] * W0, y: c[1] * W0 }; }).filter(function (c) { return Q.every(function (q) { return Math.hypot(q.x - c.x, q.y - c.y) > W0 * .1; }); })[0] || { x: 0, y: W0 * .16 };
    }
    var d = f.data, Q = d.charges || [], W0 = d.width || 12, probe = Object.assign({}, d.probe || clear()), equi = d.potential !== false, showLines = true;
    f.need(Q.length && Q.length <= 6, '"charges" nhận từ một tới sáu điện tích {"q", "x", "y"}.');
    var list = P.params(d, function (o, k) { return { label: k === 'q' ? 'q_' + (Q.indexOf(o) + 1) : k, unit: 'nC' }; });
    Q.forEach(function (c) { f.need(typeof c.q === 'number' && typeof c.x === 'number' && typeof c.y === 'number', 'Mỗi điện tích cần "q" (nC), "x", "y" (cm).'); });
    var read = V.ui.readouts([['E', 'Field at the point'], ['dir', 'Direction'], ['V', 'Potential']]);
    var key = V.legend(null, []);
    V.ui(f.fig, { head: V.ui.btns([]), ui: [key.el, P.sliders(list, paint), read].filter(Boolean) });
    var big = 0, dV = 0;
    P.extremes(list, function () { big = Q.reduce(function (m, c) { return Math.max(m, Math.abs(c.q)); }, big); });   // ΔV theo điện tích lớn nhất có thể có: kéo thanh trượt không đổi ΔV
    big = (big || 1) * 1e-9;
    var btns = Kit.$('.k-viz__head .k-btns', f.fig);
    btns.appendChild(f.toggle({ label: 'Field lines', on: true, onChange: function (v) { showLines = v; paint(); } }));
    btns.appendChild(f.toggle({ label: 'Equipotentials', on: equi, onChange: function (v) { equi = v; showKey(); paint(); } }));
    function showKey() { key.el.style.visibility = equi ? '' : 'hidden'; }
    showKey();

    f.stage.classList.add('k-viz__stage--flush');
    var svg, pts, bg, fg, signs, w, H, k, x, y, B;
    function SI() { return Q.map(function (c) { return { q: c.q * 1e-9, x: c.x / 100, y: c.y / 100 }; }); }
    function build() {
      w = V.innerW(f.stage, 240, 860); H = Math.round(Kit.clamp(w * .56, 270, 400)); k = w / W0;
      dV = nice(S.KE * big * 100 * k / 450);
      key.update([{ label: 'Equipotentials, every ' + P.si(dV, 'V'), kind: 'line', color: 'viz-axis' }, { label: '0 V', kind: 'line', color: 'viz-ink' }]);
      if (svg) svg.remove();
      svg = V.svg(f.stage, { w: w, h: H, label: '', minFont: true });
      B = { x0: -W0 / 2, x1: W0 / 2, y0: -H / 2 / k, y1: H / 2 / k };
      x = V.linear([B.x0, B.x1], [0, w]); y = V.linear([B.y0, B.y1], [H, 0]);
      var g = V.clip(svg, { x: 0, y: 0, width: w, height: H }, svg);
      bg = V.el('g', null, g); fg = V.el('g', null, g);
      var m = 16 / k, lim = [[B.x0 + m, B.x1 - m], [B.y0 + m, B.y1 - m]];
      pts = V.scatter(svg, points(), { x: x, y: y, step: .1, bounds: lim, box: { x0: 4, y0: 4, x1: w - 4, y1: H - 4 }, onMove: function (id, a, b) { var o = id === 'p' ? probe : Q[+id]; o.x = a; o.y = b; paint(id === 'p'); } });
      signs = V.el('g', { 'pointer-events': 'none' }, svg);
      paint();
    }
    function points() {
      return Q.map(function (c, i) { return { id: String(i), x: c.x, y: c.y, r: 13, color: c.q > 0 ? 'c2' : c.q < 0 ? 'c3' : 'viz-axis', drag: true, label: (c.q > 0 ? '+' : c.q < 0 ? '−' : '') + P.num(Math.abs(c.q)) + ' nC', prefer: ['s', 'n'], aria: 'Charge ' + (i + 1) + ', ' + P.num(c.q) + ' nC' }; })
        .concat([{ id: 'p', x: probe.x, y: probe.y, r: 6, mark: 'ring', color: 'ink', drag: true, aria: 'Measuring point' }]);
    }
    function nice(v) {   // số tròn gần nhất: 1, 2, 2.5, 5 × 10ⁿ
      var e = Math.pow(10, Math.floor(Math.log10(v)));
      return [1, 2, 2.5, 5, 10].map(function (m) { return +(m * e).toPrecision(2); }).sort(function (a, b) { return Math.abs(Math.log(a / v)) - Math.abs(Math.log(b / v)); })[0];
    }
    /** Đường mức của V bằng marching squares trên lưới 6 px, cách đều dV. Dừng ở mức mà hai đường quanh điện tích lớn nhất còn cách nhau 7 px: sát điện tích V tăng vô hạn. */
    function contours(q) {
      var n = Math.ceil(w / 6), m = Math.ceil(H / 6), G = [], i, j, top = Math.sqrt(dV * S.KE * big * 100 * k / 7), levels = [0];
      for (i = 1; i * dV <= top; i++) levels.push(i * dV, -i * dV);
      for (j = 0; j <= m; j++) { G.push([]); for (i = 0; i <= n; i++) G[j].push(S.potential(q, x.invert(i * 6) / 100, y.invert(j * 6) / 100)); }
      levels.forEach(function (L) {
        if (!L && q.every(function (c) { return c.q * q[0].q >= 0; })) return;
        var s = '';
        for (j = 0; j < m; j++) for (i = 0; i < n; i++) {
          var a = G[j][i] - L, b = G[j][i + 1] - L, c = G[j + 1][i + 1] - L, e = G[j + 1][i] - L, P4 = [];
          if (a * b < 0) P4.push([i + a / (a - b), j]); if (b * c < 0) P4.push([i + 1, j + b / (b - c)]); if (e * c < 0) P4.push([i + e / (e - c), j + 1]); if (a * e < 0) P4.push([i, j + a / (a - e)]);
          for (var t = 0; t + 1 < P4.length; t += 2) s += 'M' + (P4[t][0] * 6).toFixed(1) + ',' + (P4[t][1] * 6).toFixed(1) + 'L' + (P4[t + 1][0] * 6).toFixed(1) + ',' + (P4[t + 1][1] * 6).toFixed(1);
        }
        V.el('path', { class: 'k-phys-field__equi' + (L ? '' : ' is-zero'), d: s }, bg);
      });
    }
    function paint(onlyProbe) {
      if (!svg) return;
      var q = SI(), px = probe.x / 100, py = probe.y / 100;
      if (onlyProbe !== true) {
        V.clear(bg);
        key.el.lastChild.style.visibility = q.some(function (c) { return c.q > 0; }) && q.some(function (c) { return c.q < 0; }) ? '' : 'hidden';   // cùng dấu thì không có đường 0 V
        if (equi) contours(q);
        if (showLines) S.fieldLines(q, { box: { x0: B.x0 / 100, x1: B.x1 / 100, y0: B.y0 / 100, y1: B.y1 / 100 }, per: d.lines || (w < 520 ? 8 : 12), r: 13 / k / 100, step: 6 / k / 100 }).forEach(function (l) {
          var p = l.pts.map(function (a) { return [x(a[0] * 100), y(a[1] * 100)]; }), inb = p.filter(function (a) { return a[0] > 8 && a[0] < w - 8 && a[1] > 8 && a[1] < H - 8; });
          V.el('path', { class: 'k-phys-field__line', d: 'M' + p.map(function (a) { return a[0].toFixed(1) + ',' + a[1].toFixed(1); }).join('L') }, bg);
          if (inb.length < 9) return;
          var i = p.indexOf(inb[Math.floor(inb.length * (l.from && l.to ? .5 : l.from ? .45 : .55))]), a = p[i], b = p[Math.min(i + 1, p.length - 1)], z = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(z), s = Math.sin(z);
          V.el('path', { class: 'k-phys-field__tip', d: 'M' + (a[0] + 6 * c) + ',' + (a[1] + 6 * s) + 'L' + (a[0] - 4 * c - 4 * s) + ',' + (a[1] - 4 * s + 4 * c) + 'L' + (a[0] - 4 * c + 4 * s) + ',' + (a[1] - 4 * s - 4 * c) + 'Z' }, bg);
        });
      }
      var E = S.field(q, px, py), U = S.potential(q, px, py), near = Q.some(function (c) { return Math.hypot(c.x - probe.x, c.y - probe.y) * k < 14; });
      V.clear(fg);
      if (E.mag > 1e-6 && !near) { var len = 26 + 34 * Math.min(1, Math.log10(1 + E.mag / 2000)), X = x(probe.x), Y = y(probe.y); V.vector(fg, X, Y, X + len * E.x / E.mag, Y - len * E.y / E.mag, { color: 'ink', width: 2.75, head: 10 }); }
      pts.update(points());
      V.clear(signs);
      Q.forEach(function (c) { if (c.q) V.el('path', { class: 'k-phys-field__sign', d: 'M' + (x(c.x) - 5) + ',' + y(c.y) + 'h10' + (c.q > 0 ? 'M' + x(c.x) + ',' + (y(c.y) - 5) + 'v10' : '') }, signs); });
      var a = Math.atan2(E.y, E.x) / S.RAD;
      function put(n, s) { Kit.$('[data-k=' + n + ']', read).textContent = s; }
      put('E', near ? '—' : P.unit(E.mag, 'N/C')); put('dir', near || E.mag < 1e-6 ? '—' : P.num(Math.round((a + 360) % 360)) + '° from +x'); put('V', near ? '—' : P.unit(Math.abs(U) < 1e-6 ? 0 : U, 'V'));
      svg.setAttribute('aria-label', 'Electric field of ' + Q.length + ' point charge' + (Q.length > 1 ? 's' : '') + ': ' + Q.map(function (c) { return P.num(c.q) + ' nC'; }).join(', '));
    }
    build();
    V.onResize(f.stage, build);
    V.hold(read, { E: '8.88 × 10⁵ N/C', dir: '888° from +x', V: '−8,888 V' });
  });
});
