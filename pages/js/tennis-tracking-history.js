/* pages/js/tennis-tracking-history.js — viz-history: 24 buổi của một người không khá lên cũng không kém đi; chọn hai buổi bất kỳ rồi so.
   Mỗi buổi 60 cú, tỉ lệ vào sân thật 75%, mỗi buổi lên xuống thêm 5 điểm % (độ lệch chuẩn). Số minh hoạ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, T = window.TENNIS, fig = document.getElementById('viz-history');
  if (!fig) return;
  var N = 24, r = T.rng(11), S = [], pick = [16, 20], far = 0, pairs = 0;
  for (var i = 0; i < N; i++) { var p = 0.75 + 0.05 * T.gauss(r), hit = 0; for (var j = 0; j < 60; j++) hit += r() < p ? 1 : 0; S.push(hit / 60 * 100); }
  S.forEach(function (a, i) { S.slice(i + 1).forEach(function (b) { pairs++; if (Math.abs(a - b) >= 10) far++; }); });
  T.history = { rates: S, far: far / pairs };
  var q1 = T.quantile(S, 0.25), mid = T.quantile(S, 0.5), q3 = T.quantile(S, 0.75);
  V.ui(fig, { head: V.ui.btns([{ label: 'Pick two other sessions', act: 'pick' }]), ui: V.ui.readouts([['a', 'First session'], ['b', 'Second session'], ['d', 'Difference'], ['far', 'Pairs 10 points apart or more']]) });
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div'), note = Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' });
  stage.appendChild(box);
  V.legend(stage, [{ label: 'Middle half of all sessions', kind: 'fill', color: 'viz-1' }, { label: 'The two sessions you compare', color: 'c2' }]);
  stage.appendChild(note);
  function k(n, v) { fig.querySelector('[data-k=' + n + ']').textContent = v; }
  function draw() {
    V.clear(box);
    var w = V.innerW(stage, 280, 860), svg = V.svg(box, { w: w, h: 280, label: V.ui.text(fig, 'label').textContent, minFont: true }), f = V.frame(svg, { m: { t: 14, r: 14, b: 42, l: 46 } });
    var x = V.linear([1, N], [f.x0 + 10, f.x1 - 10]), y = V.linear([50, 100], [f.y0, f.y1]), a = pick[0], b = pick[1], d = S[b] - S[a];
    V.el('rect', { x: f.x0, y: y(q3), width: f.x1 - f.x0, height: y(q1) - y(q3), fill: 'var(--viz-1)' }, svg);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [1, 6, 12, 18, 24], yTicks: [50, 60, 70, 80, 90, 100], xLabel: 'Session', yLabel: 'In rate (%)' });
    V.el('line', { x1: f.x0, x2: f.x1, y1: y(mid), y2: y(mid), stroke: 'var(--viz-4)', 'stroke-width': 1.5 }, svg);
    V.el('line', { x1: x(a + 1), y1: y(S[a]), x2: x(b + 1), y2: y(S[b]), stroke: 'var(--c2)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }, svg);
    S.forEach(function (v, i) { var on = i === a || i === b; V.el('circle', { cx: x(i + 1), cy: y(v), r: on ? 6.5 : 4, fill: on ? 'var(--c2)' : 'var(--viz-3)', stroke: 'var(--surface)', 'stroke-width': on ? 2 : 1 }, svg); });
    k('a', S[a].toFixed(0) + '%'); k('b', S[b].toFixed(0) + '%'); k('d', (d > 0 ? '+' : '') + V.minus(d.toFixed(0)) + ' pts'); k('far', (far / pairs * 100).toFixed(0) + '%');
    note.replaceChildren(V.ui.text(fig, Math.abs(d) < 5 ? 'same' : d > 0 ? 'up' : 'down'));
  }
  fig.querySelector('[data-act=pick]').addEventListener('click', function () {
    var a, b, old = pick.join();
    do { a = Math.floor(Math.random() * N); b = Math.floor(Math.random() * N); } while (b - a < 3 || [a, b].join() === old);
    pick = [a, b]; draw();
  });
  V.onResize(stage, draw);
  V.hold(note, ['same', 'up', 'down'].map(function (q) { return V.ui.text(fig, q).textContent; }));
});
