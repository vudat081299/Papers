/* pages/js/tennis-tracking-movement.js — hình viz-movement: một người di chuyển trong 45 giây, tốc độ và chỗ đứng. Số: TENNIS_MEASURED.court. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, M = window.TENNIS_MEASURED;

  /* ---------- EDA: di chuyển trong 45 giây ---------- */
  (function (fig) {
    if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), R = M.court.rows, sp = [];
    /* tốc độ chuẩn trong 0.6 giây (3 khoảng 0.2 giây), chỉ khi đủ vị trí ở hai đầu */
    for (var i = 3; i < R.length; i++) if (R[i].length > 1 && R[i - 3].length > 1) sp.push(Math.hypot(R[i][1] - R[i - 3][1], R[i][2] - R[i - 3][2]) / 0.6);
    window.TENNIS.moveSpeeds = sp;
    V.ui(fig, { ui: V.ui.readouts([['n', 'Measurements'], ['s', 'Standing, under 1 m/s'], ['b', 'Between'], ['r', 'Running, 2 m/s or more'], ['max', 'Fastest']]) });
    function k(n, v) { fig.querySelector('[data-k=' + n + ']').textContent = v; }
    function pc(f) { return Math.round(sp.filter(f).length / sp.length * 100) + '%'; }
    k('n', String(sp.length)); k('s', pc(function (v) { return v < 1; })); k('b', pc(function (v) { return v >= 1 && v < 2; })); k('r', pc(function (v) { return v >= 2; })); k('max', Math.max.apply(null, sp).toFixed(1) + ' m/s');
    var W = 0.25, bins = []; while (bins.length * W <= Math.max.apply(null, sp)) bins.push(0); sp.forEach(function (v) { bins[Math.floor(v / W)]++; });
    var a = h('div'), b = h('div'), panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'Speed'), a]), h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'Position'), b])]);
    stage.appendChild(panels);
    function draw() {
      var w = Math.max(240, Math.round(a.clientWidth)), H = 250; V.clear(a); V.clear(b);
      var svg = V.svg(a, { w: w, h: H, label: V.ui.text(fig, 'speed').textContent }), f = V.frame(svg, { m: { t: 12, r: 10, b: 42, l: 34 } }), top = Math.ceil(Math.max.apply(null, bins) / 10) * 10;
      var x = V.linear([0, bins.length * W], [f.x0, f.x1]), y = V.linear([0, top], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xTicks: [0, 1, 2, 3, 4].filter(function (v) { return v <= bins.length * W; }), xLabel: 'Running speed (m/s)' });
      for (var i = 0; i < bins.length; i++) if (bins[i]) V.el('rect', { x: x(i * W) + 1, y: y(bins[i]), width: x(W) - x(0) - 2, height: f.y0 - y(bins[i]), rx: 1.5, fill: i * W >= 2 ? 'var(--c2)' : i * W >= 1 ? 'var(--viz-2)' : 'var(--viz-4)' }, svg);
      var g = V.svg(b, { w: w, h: H, label: V.ui.text(fig, 'place').textContent }), s = Math.min(w / 15, (H - 8) / 18), ox = (w - T.W * s) / 2 + 0.6 * s, X = function (v) { return ox + v * s; }, Y = function (v) { return 8 + (v - T.L / 2) * s; }, cells = {}, m = 0;
      R.forEach(function (r) { if (r.length > 1) { var c = Math.floor(r[1]) + '|' + Math.floor(r[2]); cells[c] = (cells[c] || 0) + 1; m = Math.max(m, cells[c]); } });
      Object.keys(cells).forEach(function (c) { var p = c.split('|'); V.el('rect', { x: X(+p[1]) + 0.5, y: Y(+p[0]) + 0.5, width: s - 1, height: s - 1, fill: 'var(--c2)', 'fill-opacity': (0.15 + 0.85 * Math.sqrt(cells[c] / m)).toFixed(2) }, g); });
      T.LINES.forEach(function (l) { if (l[1][0] < T.L / 2) return; V.el('line', { x1: X(l[0][1]), y1: Y(Math.max(l[0][0], T.L / 2)), x2: X(l[1][1]), y2: Y(l[1][0]), stroke: 'var(--ink-3)' }, g); });
      V.el('line', { x1: X(-0.8), x2: X(T.W + 0.8), y1: 8, y2: 8, stroke: 'var(--ink-2)', 'stroke-width': 2.5 }, g);
      V.text(g, X(0) - 6, 20, 'Net', { class: 'k-t-muted', 'text-anchor': 'end' });
    }
    V.onResize(a, draw);
  })(document.getElementById('viz-movement'));
});
