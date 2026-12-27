/* Vốn con người: Σ Y₀(1+g)^(t−1)/(1+r)^t, nhận cuối mỗi năm. Đơn vị: triệu đồng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'lab-hk');
  if (!H) return;
  var V = H.V, g = .04, n = 35, r = .06;
  V.ui(H.fig, { ui: [V.ui.controls([H.input('Income a month (million)', 'inc', 25), H.input('Financial assets (million)', 'fc', 200), H.range('Income growth', 'g', 0, 10, .5, 4), H.range('Working years left', 'n', 5, 45, 1, 35), H.range('Discount rate', 'r', 2, 12, .5, 6)]),
    V.ui.readouts([['hc', 'Human capital today'], ['share', 'Share of everything'], ['ten', '10% more each year is worth']]), H.note()] });
  function row(y0) { return H.seq(1, n).map(function (t) { return y0 * Math.pow(1 + g, t - 1) / Math.pow(1 + r, t); }); }
  var draw = H.chart(function (W, box) {
    var v = row(12 * H.val('inc')), svg = H.svg(box, W, 230), fr = V.frame(svg, { m: { l: 50, r: 10, t: 28, b: 38 } });
    if (!(v[0] > 0)) return;
    var top = Math.max.apply(null, v) * 1.05, x = V.linear([.5, n + .5], [fr.x0, fr.x1]), y = V.linear([0, top], [fr.y0, fr.y1]), dx = x(1) - x(0), xt = [1];
    for (var k = 10; k <= n; k += 10) xt.push(k);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: xt, yTicks: V.ticks(0, top, 4), xLabel: H.say('x') });
    V.text(svg, fr.x0, 16, H.say('y'), { class: 'k-t-muted' });
    v.forEach(function (a, i) { V.el('rect', { x: x(i + 1) - dx * .38, y: y(a), width: dx * .76, height: fr.y0 - y(a), rx: 1.5, fill: 'var(--c1)', opacity: .85 }, svg); });
  });
  function all() {
    var m = H.val('inc'), fc = H.val('fc');
    draw();
    if (!(m > 0) || !(fc >= 0)) { ['hc', 'share', 'ten'].forEach(function (k) { H.put(k, '—'); }); H.put('note', H.say('bad')); return; }
    var hc = V.sum(row(12 * m)), v = { n: H.num(hc / (12 * m), 1), k: fc > 0 ? H.num(hc * .1 / fc, 1) : '' };
    H.put('hc', H.say('bil', { v: H.num(hc / 1000, 2) })); H.put('share', H.pct(hc / (hc + fc))); H.put('ten', H.say('mil', { v: H.num(hc * .1) }));
    H.put('note', H.say(fc > 0 ? 'note' : 'note0', v));
  }
  H.on(['inc', 'fc'], all);
  H.slide('g', function (v) { g = v / 100; all(); }, function (v) { return v + '%'; });
  H.slide('n', function (v) { n = v; all(); }, String);
  H.slide('r', function (v) { r = v / 100; all(); }, function (v) { return v + '%'; });
  all();
});
