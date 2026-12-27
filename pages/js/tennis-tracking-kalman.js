/* pages/js/tennis-tracking-kalman.js — hình viz-kalman: vị trí rung và tốc độ chạy trước, sau khi làm mượt.
   Dữ liệu thật: 21.6 giây đầu của TENNIS_MEASURED.court (5 lần xem mỗi giây). Tốc độ = quãng đường trong 0.5 giây / 0.5. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, T = window.TENNIS, fig = document.getElementById('viz-kalman');
  if (!fig) return;
  var R = window.TENNIS_MEASURED.court.rows.filter(function (r) { return r[0] <= 21.6 && r.length === 5; }), t = R.map(function (r) { return r[0]; }), LAG = 0.5;
  function col(i) { return R.map(function (r) { return r[i]; }); }
  function avg(a) { return a.map(function (_, i) { var w = a.slice(Math.max(0, i - 1), i + 2); return w.reduce(function (s, v) { return s + v; }, 0) / w.length; }); }
  function speed(X, Y) {
    return t.map(function (v, i) {
      if (v - LAG < t[0]) return NaN;
      var j = 0; while (t[j + 1] <= v - LAG + 1e-9) j++;
      var k = (v - LAG - t[j]) / (t[j + 1] - t[j]);
      return Math.hypot(X[i] - X[j] - (X[j + 1] - X[j]) * k, Y[i] - Y[j] - (Y[j + 1] - Y[j]) * k) / LAG;
    });
  }
  var REF = speed(col(1), col(2)), MODES = [['No smoothing', function (a) { return a; }], ['3-view average', avg], ['Kalman filter', function (a) { return T.kalman(t, a, 0.15, 3); }]];
  var DATA = MODES.map(function (m) {
    var X = m[1](col(3)), Y = m[1](col(4)), s = speed(X, Y), e = s.map(function (v, i) { return Math.abs(v - REF[i]); }).filter(function (v) { return v === v; });
    return { X: X, Y: Y, s: s, med: T.quantile(e, 0.5), p95: T.quantile(e, 0.95) };
  }), st = { mode: 0, i: 104 };
  window.TENNIS.kalmanErrors = DATA.map(function (d) { return [d.med, d.p95]; });
  V.ui(fig, {
    ui: [V.ui.controls([V.ui.range({ label: 'Time', output: '', min: 5, max: t.length - 1, step: 1, value: st.i, attrs: { 'data-time': '' } }),
      ['div.k-btns', { role: 'group', 'aria-label': 'Smoothing' }].concat(MODES.map(function (m, i) { return ['button.k-btn.k-btn--sm', { type: 'button', 'data-mode': i, 'aria-pressed': String(!i) }, m[0]]; }))]),
      V.ui.readouts([['now', 'Speed now'], ['ref', 'Reference'], ['med', 'Speed error, median'], ['p95', 'Speed error, p95']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div'); stage.appendChild(box);
  V.legend(stage, [{ label: 'One iPhone', kind: 'ring', color: 'viz-mute' }, { label: 'After smoothing', kind: 'line', color: 'c2' }, { label: 'Two-camera reference', kind: 'dash', color: 'ink-3' }]);
  function k(n, v) { fig.querySelector('[data-k=' + n + ']').textContent = v; }
  function draw() {
    var w = V.innerW(stage, 280, 760), D = DATA[st.mode], i = st.i, id = function (v) { return v; };
    V.clear(box);
    var svg = V.svg(box, { w: w, h: 372, label: V.ui.text(fig, 'label').textContent });
    /* trên: đường chạy 3 giây gần nhất, phóng to quanh người */
    V.text(svg, 2, 14, 'Path on court, last 3 seconds', { class: 'k-t-muted' });
    var s = 150 / 3.2, cx = D.Y[i], cy = D.X[i], X = function (p) { return w / 2 + (p[1] - cx) * s; }, Y = function (p) { return 104 + (p[0] - cy) * s; };
    V.card(svg, 1, 22, w - 2, 160, { r: 6 });
    var g = V.clip(svg, { x: 1, y: 22, width: w - 2, height: 160 }, svg, 6), a = Math.max(0, i - 15), g1;
    for (g1 = Math.ceil(cx - w / 2 / s); g1 < cx + w / 2 / s; g1++) V.el('line', { x1: X([0, g1]), x2: X([0, g1]), y1: 22, y2: 182, class: 'k-grid' }, g);
    for (g1 = Math.ceil(cy - 1.8); g1 < cy + 1.8; g1++) V.el('line', { x1: 0, x2: w, y1: Y([g1, 0]), y2: Y([g1, 0]), class: 'k-grid' }, g);
    var seg = R.slice(a, i + 1);
    V.line(g, seg.map(function (r) { return [X([r[1], r[2]]), Y([r[1], r[2]])]; }), { x: id, y: id, color: 'ink-3', width: 1.5, dash: '4 4' });
    V.line(g, seg.map(function (_, j) { return [X([D.X[a + j], D.Y[a + j]]), Y([D.X[a + j], D.Y[a + j]])]; }), { x: id, y: id, color: 'c2', width: 2.5 });
    seg.forEach(function (r) { V.marker(g, 'ring', X([r[3], r[4]]), Y([r[3], r[4]]), { r: 3.5, color: 'viz-mute' }); });
    V.marker(g, 'dot', X([D.X[i], D.Y[i]]), Y([D.X[i], D.Y[i]]), { r: 6, color: 'c2', halo: true });
    V.el('path', { d: 'M12,172h' + s + 'm0,-4v8m' + (-s) + ',-8v8', stroke: 'var(--ink-3)', fill: 'none' }, svg); V.text(svg, 12 + s / 2, 166, '1 m', { class: 'k-t-muted', 'text-anchor': 'middle' });
    /* dưới: tốc độ theo thời gian */
    var f = { x0: 40, x1: w - 12, y0: 338, y1: 214, w: w - 52, h: 124 }, x = V.linear([0, 21.6], [f.x0, f.x1]), y = V.linear([0, 5], [f.y0, f.y1]);
    V.region(svg, [2, 5], { y: y, frame: f, color: 'c2' }); V.region(svg, [0, 1], { y: y, frame: f, color: 'c1' });
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [0, 5, 10, 15, 20], yTicks: [0, 1, 2, 3, 4, 5], fmtX: function (v) { return v + ' s'; } });
    V.text(svg, 2, 204, 'Running speed (m/s)', { class: 'k-t-muted' });
    V.line(svg, REF.map(function (v, j) { return [t[j], v]; }), { x: x, y: y, color: 'ink-3', width: 1.5, dash: '4 4' });
    V.line(svg, D.s.map(function (v, j) { return [t[j], v]; }), { x: x, y: y, color: 'c2', width: 2 });
    V.el('line', { x1: x(t[i]), x2: x(t[i]), y1: f.y0, y2: f.y1, stroke: 'var(--ink-3)' }, svg);
    V.marker(svg, 'dot', x(t[i]), y(D.s[i]), { r: 5, color: 'c2', halo: true });
    V.labels(svg, [{ key: 'r', x: f.x0 + 4, y: y(4.4), r: 0, text: 'Running', prefer: 'e', class: 'k-t-muted' }], { box: f });
    k('now', D.s[i].toFixed(1) + ' m/s'); k('ref', REF[i].toFixed(1) + ' m/s'); k('med', D.med.toFixed(2) + ' m/s'); k('p95', D.p95.toFixed(2) + ' m/s');
  }
  fig.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { st.mode = +b.getAttribute('data-mode'); fig.querySelectorAll('[data-mode]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); draw(); }); });
  V.bind(fig.querySelector('[data-time]'), function (v) { st.i = v; draw(); }, { fmt: function (v) { return t[v].toFixed(1) + ' s'; } });
  V.onResize(stage, draw);
});
