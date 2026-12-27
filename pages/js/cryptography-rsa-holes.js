/* Hình viz-rsa-holes: RSA trần, N = 61 · 53, e = 17. Đoán PIN bằng cách mã hoá thử cả 100 khả năng; nhân bản mã với t^e. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-rsa-holes');
  if (!fig) return;
  var N = 3233, E = 17, D = 2753, m = 42, t = 2, stage = fig.querySelector('[data-stage]');
  function pow(b, e) { var r = 1; for (b %= N; e; e >>= 1) { if (e & 1) r = r * b % N; b = b * b % N; } return r; }
  var all = V.range(100).map(function (i) { return pow(i, E); });
  V.ui(fig, {
    ui: [V.ui.controls([V.ui.range({ label: 'Alice’s PIN m', min: 0, max: 99, step: 1, value: m, attrs: { 'data-m': '' } }), V.ui.range({ label: 'Multiply by t', min: 2, max: 9, step: 1, value: t, attrs: { 'data-t': '' } })]),
      V.ui.readouts([['c', 'Ciphertext c'], ['hit', 'Eve finds m'], ['c2', 'Eve sends c · t^e mod N'], ['m2', 'Bob decrypts']])]
  });
  function put(k, v) { fig.querySelector('[data-k=' + k + ']').textContent = V.fmt(v, 0); }
  function draw() {
    V.clear(stage);
    var svg = V.svg(stage, { w: V.innerW(stage), h: 300, minFont: true, label: fig.querySelector('.k-viz__title').lastChild.textContent });
    var f = V.frame(svg, { m: { l: 58, r: 16, t: 22, b: 44 } }), x = V.linear([-2, 101], [f.x0, f.x1]), y = V.linear([0, N], [f.y0, f.y1]), c = pow(m, E), hit = all.indexOf(c), c2 = c * pow(t, E) % N;
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [0, 20, 40, 60, 80, 99], yTicks: [0, 1000, 2000, 3000], fmtX: String, xLabel: 'candidate PIN', yLabel: 'its ciphertext' });
    all.forEach(function (v, i) { if (i !== hit) V.marker(svg, 'dot', x(i), y(v), { r: 3, color: 'viz-3' }); });
    V.line(svg, [[-2, c], [hit, c], [hit, 0]], { x: x, y: y, color: 'c2', width: 1.5, dash: '4 3' });
    V.marker(svg, 'dot', x(hit), y(c), { r: 6, color: 'c2', halo: true });
    put('c', c); put('hit', hit); put('c2', c2); put('m2', pow(c2, D));
  }
  V.bind(fig.querySelector('[data-m]'), function (v) { m = v; draw(); });
  V.bind(fig.querySelector('[data-t]'), function (v) { t = v; draw(); });
  V.onResize(stage, draw);
});
