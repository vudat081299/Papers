/* n chiều: phần thể tích quả cầu nằm trong lớp vỏ dày e bán kính = 1 − (1 − e)^n; thể tích quả cầu V(n) = V(n − 2)·2π/n, V(0) = 1, V(1) = 2. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-shell'), NS = [1, 1.5, 2, 3, 4, 5, 7, 10, 14, 20, 30, 40, 50, 70, 100, 140, 200, 300, 400, 500, 700, 1000], n = 10, e = 0.1;
  if (!fig) return;
  function ballVolume(n) { var v = [1, 2]; for (var k = 2; k <= n; k++) v[k] = v[k - 2] * 2 * Math.PI / k; return v[n]; }
  function shellFraction(n, e) { return 1 - Math.pow(1 - e, n); }
  function pct(f) { var p = 100 * f; return p >= 100 - 1e-9 ? '≈ 100%' : V.fmt(p, p >= 99.995 ? 4 : p < 10 ? 2 : 1) + '%'; }
  function num(x) { return x < 0.001 ? V.minus(x.toExponential(1)) : V.fmt(x, x < 1 ? 3 : 2); }
  V.ui(fig, { ui: [V.ui.controls([V.ui.range({ label: 'Số chiều n', min: 1, max: 300, step: 1, value: n, attrs: { 'data-n': '' } }), V.ui.range({ label: 'Vỏ dày, % bán kính', min: 1, max: 30, step: 1, value: 10, attrs: { 'data-e': '' } })]),
    V.ui.readouts([['shell', 'Phần thể tích trong vỏ'], ['ball', 'Thể tích quả cầu bán kính 1'], ['angle', 'Góc đường chéo với một trục'], ['cos', V.ui.text(fig, 'cos')], ['mid', V.ui.text(fig, 'mid')]])] });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(Kit.h('div')), ready = false;
  V.legend(stage, [{ label: 'vỏ 10%', kind: 'line', color: 'c1' }, { label: 'vỏ 1%', kind: 'dash', color: 'viz-ink' }, { label: 'vỏ đang chọn', kind: 'line', color: 'c2' }]);
  function put(k, s) { fig.querySelector('[data-k=' + k + ']').textContent = s; }
  function draw() {
    if (!ready) return;
    put('shell', pct(shellFraction(n, e))); put('ball', num(ballVolume(n))); put('angle', V.fmt(Math.acos(1 / Math.sqrt(n)) * 180 / Math.PI, 1) + '°'); put('cos', V.fmt(1 / Math.sqrt(n), 3)); put('mid', V.fmt(Math.sqrt(n) - 1, 2));
    V.clear(box);
    var s = V.svg(box, { w: V.innerW(box, 256, 900), h: 290, minFont: true, label: V.ui.text(fig, 'label').textContent }), f = V.frame(s, { m: { t: 16, r: 22, b: 42, l: 46 } }), x = V.log([1, 1000], [f.x0, f.x1]), y = V.linear([0, 1], [f.y0, f.y1]);
    function curve(t) { return NS.map(function (v) { return [v, shellFraction(v, t)]; }); }
    V.axes(s, { x: x, y: y, frame: f, yTicks: [0, 0.5, 1], fmtY: function (v) { return 100 * v + '%'; }, fmtX: function (v) { return V.fmt(v); }, xMinor: true, xLabel: 'số chiều n' });
    var px = x(n), py = y(shellFraction(n, e)), segs = V.segs(curve(0.1), x, y, 3).concat(V.segs(curve(0.01), x, y, 3), V.segs(curve(e), x, y, 3), [[px, f.y0, px, py, 2]]);
    V.line(s, curve(0.1), { x: x, y: y, color: 'c1', width: 2.5 });
    V.line(s, curve(0.01), { x: x, y: y, color: 'viz-ink', width: 2, dash: '5 4' });
    if (e !== 0.1 && e !== 0.01) V.line(s, curve(e), { x: x, y: y, color: 'c2', width: 2.5 });
    V.el('line', { x1: px, x2: px, y1: f.y0, y2: py, stroke: V.css('c2'), 'stroke-width': 1.25, 'stroke-dasharray': '4 3' }, s);
    var marks = [[3, 0.1, 'c1'], [10, 0.1, 'c1'], [100, 0.01, 'viz-ink']];
    marks.forEach(function (m) { V.marker(s, 'dot', x(m[0]), y(shellFraction(m[0], m[1])), { r: 4, color: m[2] }); });
    V.marker(s, 'dot', px, py, { r: 6, color: 'c2', halo: true });
    V.labels(s, marks.map(function (m) { var v = shellFraction(m[0], m[1]); return { x: x(m[0]), y: y(v), r: 5, text: V.fmt(100 * v, 0) + '%', prefer: ['se', 'e'], color: m[2] === 'c1' ? 'c1' : null }; }), { segs: segs, boxes: [{ x: px, y: py, r: 9 }], box: { x0: f.x0, y0: f.y1, x1: f.x1, y1: f.y0 } });
  }
  V.bind(fig.querySelector('[data-n]'), function (v) { n = v; draw(); });
  V.bind(fig.querySelector('[data-e]'), function (v) { e = v / 100; draw(); }, { fmt: function (v) { return v + '%'; } });
  ready = true;
  draw();
  V.onResize(box, draw);
  V.hold(fig.querySelector('.k-readouts'), { shell: '99.9999%', ball: '1.0e-300', angle: '90.0°', cos: '1.000', mid: '16.32' });
});
