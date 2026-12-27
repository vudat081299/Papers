/* Hình lab-bday: đo số lần thử tới va chạm đầu tiên trên n bit, so với 2^n và √(π/2 · 2^n) (trung bình lý thuyết). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('lab-bday');
  if (!fig) return;
  var MIN = 8, MAX = 28, TRIALS = 20, n = 16, seen = {}, stage = fig.querySelector('[data-stage]');
  function mean(b) { return Math.sqrt(Math.PI / 2 * Math.pow(2, b)); }
  function run(b, rnd) {
    var sum = 0, space = Math.pow(2, b);
    for (var t = 0; t < TRIALS; t++) {
      var had = new Set(), v;
      for (;;) { v = Math.floor(rnd() * space); if (had.has(v)) break; had.add(v); }
      sum += had.size + 1;
    }
    seen[b] = sum / TRIALS;
  }
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Run 20 trials', act: 'run' }, { label: 'Clear', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Hash length', min: MIN, max: MAX, step: 1, value: n, attrs: { 'data-n': '' } })]),
      V.ui.readouts([['got', 'Measured, average tries'], ['exp', 'Expected, 1.25 · √(2ⁿ)'], ['all', 'Every value, 2ⁿ']])]
  });
  function put(k, v) { fig.querySelector('[data-k=' + k + ']').textContent = v == null ? '—' : V.fmt(Math.round(v), 0); }
  function draw() {
    V.clear(stage);
    var svg = V.svg(stage, { w: V.innerW(stage), h: 320, minFont: true, label: fig.querySelector('.k-viz__title').lastChild.textContent });
    var f = V.frame(svg, { m: { l: 52, r: 18, t: 22, b: 44 } }), x = V.linear([MIN, MAX], [f.x0, f.x1]), y = V.linear([0, 28], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [8, 12, 16, 20, 24, 28], yTicks: [0, 4, 8, 12, 16, 20, 24, 28], fmtY: function (v) { return '2^' + v; }, xLabel: 'hash length n, bits', yLabel: 'tries' });
    Kit.$$('text', svg).forEach(function (t) { var m = /^2\^(\d+)$/.exec(t.textContent); if (m) t.textContent = '2' + m[1].replace(/\d/g, function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]; }); });
    V.line(svg, [[MIN, MIN], [MAX, MAX]], { x: x, y: y, color: 'viz-axis', width: 2, dash: '5 4' });
    V.line(svg, [[MIN, Math.log2(mean(MIN))], [MAX, Math.log2(mean(MAX))]], { x: x, y: y, color: 'c1', width: 2.5 });
    V.line(svg, [[n, 0], [n, n]], { x: x, y: y, color: 'viz-grid', width: 1.5 });
    Object.keys(seen).forEach(function (b) { V.marker(svg, 'dot', x(+b), y(Math.log2(seen[b])), { r: 5.5, color: 'c2', halo: +b === n }); });
    V.legend(stage, [{ label: 'try every value, 2ⁿ', kind: 'dash', color: 'viz-axis' }, { label: 'birthday bound', kind: 'line', color: 'c1' }, { label: 'measured', kind: 'dot', color: 'c2' }]);
    put('got', seen[n]); put('exp', mean(n)); put('all', Math.pow(2, n));
  }
  run(n, V.rng(7));
  V.bind(fig.querySelector('[data-n]'), function (v) { n = v; draw(); }, { fmt: function (v) { return v + ' bits'; } });
  V.onResize(stage, draw);
  V.hold(fig.querySelector('.k-readouts'), { got: '268,435,456', exp: '268,435,456', all: '268,435,456' });
  fig.querySelector('[data-act=run]').addEventListener('click', function () { run(n, Math.random); draw(); });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { seen = {}; draw(); });
});
