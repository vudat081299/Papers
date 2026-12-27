/* pages/js/tennis-tracking-permutation.js — hình viz-permutation: xáo nhãn "cách cũ / cách mới" giữa các lượt.
   Số cú vào mỗi lượt là ví dụ, chọn để tổng khớp câu trả lời mẫu của BQ7 (61% và 78%, 13 lượt mỗi cách). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, T = window.TENNIS, fig = document.getElementById('viz-permutation');
  if (!fig) return;
  var NEW = [9, 6, 8, 10, 7, 9, 5, 8, 9, 7, 10, 6, 7], OLD = [7, 5, 6, 8, 4, 9, 6, 3, 7, 6, 8, 4, 6], st = { n: 13, lab: null, seed: 1, D: [], hits: 0 };
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Shuffle once', act: 'one' }, { label: 'Shuffle 1,000', act: 'many' }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Rounds per way', output: '13', min: 4, max: 13, step: 1, value: 13, attrs: { 'data-n': '' } })]),
      V.ui.readouts([['real', 'Real difference'], ['last', 'Last shuffle'], ['hits', 'Shuffles at least as large'], ['p', 'Share']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div'), note = Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' }), r = T.rng(5);
  stage.appendChild(box);
  V.legend(stage, [{ label: 'New way', kind: 'fill', color: 'c2' }, { label: 'Old way', kind: 'fill', color: 'viz-3' }]);
  stage.appendChild(note);
  function vals() { return OLD.slice(0, st.n).concat(NEW.slice(0, st.n)); }
  function truth() { return vals().map(function (_, i) { return +(i >= st.n); }); }
  function diff(lab) { var a = 0, v = vals(); lab.forEach(function (l, i) { a += (l ? 1 : -1) * v[i]; }); return a / st.n * 10; }
  function shuffled() { var a = truth(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), q = a[i]; a[i] = a[j]; a[j] = q; } return a; }
  function add(n) { var real = Math.abs(diff(truth())); for (var i = 0; i < n; i++) { st.lab = shuffled(); var d = diff(st.lab); st.D.push(d); if (Math.abs(d) >= real - 1e-9) st.hits++; } draw(); }
  function reset() { st.lab = null; st.D = []; st.hits = 0; draw(); }
  function pp(v) { return (v > 0 ? '+' : '') + V.minus(v.toFixed(1)) + ' pts'; }
  function k(n, v) { fig.querySelector('[data-k=' + n + ']').textContent = v; }
  function draw() {
    var w = V.innerW(stage, 280, 760), H = 316, lab = st.lab || truth(), v = vals(), real = diff(truth()), n = v.length, per = n, cw = (w - 4) / per;
    V.clear(box);
    var svg = V.svg(box, { w: w, h: H, label: V.ui.text(fig, 'label').textContent });
    V.text(svg, 2, 14, st.lab ? 'Labels after a random shuffle' : 'Strokes in, out of 10, for each round', { class: 'k-t-muted' });
    v.forEach(function (c, i) {
      var x = 2 + i * cw, h = c * 7;
      V.el('rect', { x: x + 1, y: 104 - h, width: Math.max(4, cw - 3), height: h, rx: 2, fill: lab[i] ? 'var(--c2)' : 'var(--viz-3)' }, svg);
      if (cw > 15) V.text(svg, x + cw / 2, 118, String(c), { class: 'k-t-muted', 'text-anchor': 'middle' });
    });
    var f = { x0: 12, x1: w - 12, y0: 284, y1: 158, w: w - 24, h: 126 }, x = V.linear([-32, 32], [f.x0, f.x1]), bins = {}, top = 8;
    st.D.forEach(function (d) { var b = Math.round(d / 2) * 2; bins[b] = (bins[b] || 0) + 1; top = Math.max(top, bins[b]); });
    V.text(svg, 2, 146, 'Difference after each shuffle (percentage points)', { class: 'k-t-muted' });
    V.axes(svg, { x: x, y: null, frame: f, xTicks: [-30, -20, -10, 0, 10, 20, 30] });
    var bw = x(2) - x(0);
    Object.keys(bins).forEach(function (b) { var h = bins[b] / top * (f.h - 14); V.el('rect', { x: x(+b) - bw / 2 + 1, y: f.y0 - h, width: bw - 2, height: h, fill: Math.abs(+b) >= real - 1 ? 'var(--c2)' : 'var(--viz-3)' }, svg); });
    [real, -real].forEach(function (d) { V.el('line', { x1: x(d), x2: x(d), y1: f.y0, y2: f.y1, stroke: 'var(--c2)', 'stroke-width': 2, 'stroke-dasharray': d < 0 ? '4 4' : null }, svg); });
    V.labels(svg, [{ key: 'r', x: x(real), y: f.y1 + 8, r: 2, text: 'Real: ' + pp(real), prefer: x(real) > w * 0.7 ? 'w' : 'e' }], { box: f });
    k('real', pp(real)); k('last', st.lab ? pp(diff(st.lab)) : '—'); k('hits', st.D.length ? st.hits.toLocaleString('en-US') + ' / ' + st.D.length.toLocaleString('en-US') : '—');
    var p = st.hits / st.D.length; k('p', st.D.length ? (p * 100).toFixed(1) + '%' : '—');
    note.replaceChildren(V.ui.text(fig, st.D.length < 200 ? 'start' : st.n < 13 ? 'few' : p < 0.05 ? 'works' : 'unclear'));
  }
  fig.querySelector('[data-act=one]').addEventListener('click', function () { add(1); });
  fig.querySelector('[data-act=many]').addEventListener('click', function () { add(1000); });
  fig.querySelector('[data-act=reset]').addEventListener('click', reset);
  V.bind(fig.querySelector('[data-n]'), function (n) { st.n = n; reset(); }, { fmt: String });
  V.onResize(stage, draw);
  V.hold(note, ['start', 'few', 'works', 'unclear'].map(function (q) { return V.ui.text(fig, q).textContent; }));
});
