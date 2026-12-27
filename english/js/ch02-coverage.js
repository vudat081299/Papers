/* Coverage (chương 02): biết N nghìn họ từ thì hiểu bao nhiêu phần chữ. Số: Nation (2006), Canadian Modern Language Review 63(1), tính cả tên riêng.
   WRITTEN: tiểu thuyết Lady Chatterley's Lover. SPOKEN: 3k, 6k, 7k lấy từ bài; 4k–5k nội suy; 8k–10k ước lượng kéo dài. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-coverage');
  if (!fig) return;
  var WRITTEN = [82.9, 90.1, 93.3, 95.1, 96.1, 96.9, 97.4, 97.9, 98.2, 98.5], SPOKEN = [85, 90.5, 96.3, 96.9, 97.5, 98, 98.3, 98.5, 98.7, 98.8], START = 3000, EASY = 98;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Word families you know', output: '3,000', min: 1000, max: 10000, step: 500, value: START, attrs: { 'data-n': '' } })]),
      V.ui.readouts([['written', 'Written text'], ['spoken', 'Conversation'], ['gap', 'One unknown word in every']])]
  });
  var stage = fig.querySelector('[data-stage]'), label = V.ui.text(fig, 'svg').textContent, now = START, cur = null, y = null, slider = null;
  function at(s, n) { var i = Math.min(s.length - 2, Math.floor(n / 1000) - 1), t = n / 1000 - 1 - i; return s[i] + (s[i + 1] - s[i]) * t; }
  function pts(s) { return s.map(function (v, i) { return [(i + 1) * 1000, v]; }); }
  function show(n) {
    var w = at(WRITTEN, n), s = at(SPOKEN, n);
    now = n;
    if (cur) cur.set(n, [{ y: y(w), color: 'c1', halo: true }, { y: y(s), color: 'viz-ink', kind: 'ring' }]);
    fig.querySelector('[data-k=written]').textContent = V.fmt(w, 1) + '%';
    fig.querySelector('[data-k=spoken]').textContent = V.fmt(s, 1) + '%';
    fig.querySelector('[data-k=gap]').textContent = Math.round(100 / (100 - w)) + ' words';
  }
  V.onResize(stage, function () {
    V.clear(stage);
    var svg = V.svg(stage, { w: V.innerW(stage), h: 300, minFont: true, label: label });
    var f = V.frame(svg, { m: { l: 48, r: 16, t: 24, b: 42 } }), x = V.linear([1000, 10000], [f.x0, f.x1]);
    y = V.linear([80, 100], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xLabel: 'word families known', yLabel: 'words understood', xTicks: [1000, 3000, 5000, 7000, 9000], yTicks: [80, 85, 90, 95, 100], fmtY: function (v) { return v + '%'; } });
    var ref = V.refLine(svg, EASY, { y: y, frame: f }), a = pts(WRITTEN), b = pts(SPOKEN);
    V.line(svg, b, { x: x, y: y, color: 'viz-ink', dash: '5 4' });
    V.line(svg, a, { x: x, y: y, color: 'c1' });
    V.labels(svg, [{ key: 'e', x: x(8200), y: y(V.innerW(stage) < 520 ? 96.6 : EASY), r: 5, text: '98%: no dictionary needed', class: 'k-t-muted', prefer: ['s', 'sw'] }],
      { box: f, segs: V.segs(a, x, y, 3).concat(V.segs(b, x, y, 3), ref.seg ? [ref.seg] : []) });
    V.legend(stage, [{ label: 'Written text', kind: 'line', color: 'c1' }, { label: 'Conversation', kind: 'dash', color: 'viz-ink' }]);
    cur = V.cursor(svg, { x: x, frame: f, onMove: function (v) { slider.set(Math.round(v / 500) * 500); } });
    show(now);
  });
  slider = V.bind(fig.querySelector('[data-n]'), show, { fmt: function (v) { return V.fmt(v, 0); } });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { slider.set(START); });
});
