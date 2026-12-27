/* Trò đồng xu của Peters: ngửa +50%, sấp −40%. Một bộ đồng xu cố định cho 40 người; kéo f chỉ đổi cách đặt, không đổi vận may. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'lab-coin');
  if (!H) return;
  var V = H.V, NP = 40, TMAX = 200, flips = [], s = 20261004, i, t;
  function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
  for (i = 0; i < NP; i++) { flips.push([]); for (t = 0; t < TMAX; t++) flips[i].push(rnd() < 0.5); }
  function up(f) { return 1 + 0.5 * f; }
  function dn(f) { return 1 - 0.4 * f; }
  function growth(f) { return 0.5 * Math.log(up(f)) + 0.5 * Math.log(dn(f)); }
  /* P(cuối kỳ nghèo hơn lúc đầu), nhị thức chính xác, tính trong log. */
  function pLose(f, T) {
    var lu = Math.log(up(f)), ld = Math.log(dn(f)), lc = 0, p = 0, half = T * Math.log(0.5);
    for (var k = 0; k <= T; k++) {
      if (k > 0) lc += Math.log(T - k + 1) - Math.log(k);
      if (k * lu + (T - k) * ld < -1e-12) p += Math.exp(lc + half);
    }
    return p;
  }
  var rounds = H.choice('Rounds', 'rounds', [[20, '20'], [50, '50'], [100, '100'], [200, '200']], 100, function () { all(); });
  V.ui(H.fig, { ui: [V.ui.controls([H.range('Share bet each round', 'f', 0, 100, 2.5, 100), rounds.el]),
    V.ui.readouts([['mean', 'Crowd average'], ['med', 'Person in the middle'], ['lose', 'End poorer'], ['g', 'Growth per round']]), H.note()] });
  var f = 1, paths = H.chart(function (W, box) {
    var T = rounds.get(), h = 300, L = Math.log10;
    var svg = H.svg(box, W, h, H.say('paths')), fr = V.frame(svg, { m: { l: 52, r: 12, t: 28, b: 34 } });
    var x = V.linear([0, T], [fr.x0, fr.x1]), lo = Math.min(-2, Math.max(-8, Math.floor(T * (f ? L(dn(f)) * 0.62 + L(up(f)) * 0.38 : 0)))), hi = Math.max(2, Math.min(9, Math.ceil(T * L(1 + 0.05 * f)) + 1));
    var y = V.linear([lo, hi], [fr.y0, fr.y1]), step = hi - lo > 9 ? 3 : hi - lo > 5 ? 2 : 1, ticks = [];
    for (var k = Math.ceil(lo / step) * step; k <= hi; k += step) ticks.push(k);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: [0, T / 2, T], yTicks: ticks, fmtY: function (v) { return '×' + (v >= 5 || v <= -4 ? '10' + String(v).replace('-', '⁻').replace(/\d/g, function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]; }) : Math.pow(10, v).toLocaleString('en-US', { maximumFractionDigits: 6 })); }, xLabel: 'Rounds' });
    V.text(svg, fr.x0, 16, H.say('paths'), { class: 'k-t-muted' });
    var g = V.clip(svg, fr, svg);
    flips.forEach(function (row) {
      var v = 0, pts = [[0, 0]];
      for (var j = 0; j < T; j++) { v += L(row[j] ? up(f) : dn(f)); pts.push([j + 1, v]); }
      V.el('path', { d: V.path(pts, x, y), fill: 'none', stroke: 'var(--viz-mute)', 'stroke-width': 1, opacity: .4 }, g);
    });
    V.line(g, [[0, 0], [T, T * L(1 + 0.05 * f)]], { x: x, y: y, color: 'c1', width: 2.5 });
    V.line(g, [[0, 0], [T, T * growth(f) / Math.LN10]], { x: x, y: y, color: 'c2', width: 2.5, dash: '6 4' });
  });
  V.legend(H.stage, [{ label: H.say('mean'), kind: 'line', color: 'c1' }, { label: H.say('med'), kind: 'dash', color: 'c2' }, { label: H.say('one'), kind: 'line', color: 'viz-mute' }]);
  var curve = H.chart(function (W, box) {
    var h = 210, svg = H.svg(box, W, h, H.say('curve')), fr = V.frame(svg, { m: { l: 52, r: 14, t: 28, b: 34 } });
    var x = V.linear([0, 1], [fr.x0, fr.x1]), y = V.linear([-0.055, 0.052], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [-0.05, -0.025, 0, 0.025, 0.05], fmtX: function (v) { return H.num(v * 100) + '%'; }, fmtY: function (v) { return H.short(v * 100, 1) + '%'; }, xLabel: 'Share bet' });
    V.text(svg, fr.x0, 16, H.say('curve'), { class: 'k-t-muted' });
    V.refLine(svg, 0, { y: y, frame: fr });
    V.line(svg, [[0, 0], [1, 0.05]], { x: x, y: y, color: 'c1', width: 2.2 });
    V.line(svg, V.fn(function (v) { return Math.exp(growth(v)) - 1; }, [0, 1]), { x: x, y: y, color: 'c2', width: 2.2, dash: '6 4' });
    V.marker(svg, 'dot', x(f), y(0.05 * f), { color: 'c1' });
    V.marker(svg, 'dot', x(f), y(Math.exp(growth(f)) - 1), { color: 'c2', halo: true });
  });
  function all() {
    var T = rounds.get(), m = Math.exp(T * growth(f)), p = pLose(f, T);
    H.put('mean', H.times(Math.pow(1 + 0.05 * f, T))); H.put('med', H.times(m)); H.put('lose', H.pct(p)); H.put('g', H.spct(Math.exp(growth(f)) - 1, 2));
    H.put('note', H.say('note', { f: H.short(f * 100, 1) + '%', t: T, p: H.pct(p), dir: H.say(Math.abs(growth(f)) < 1e-12 ? 'flat' : growth(f) > 0 ? 'up' : 'down') }));
    paths(); curve();
  }
  H.slide('f', function (v) { f = v / 100; all(); }, function (v) { return H.short(v, 1) + '%'; });
  all();
});
