/* Đa dạng hoá: độ lệch chuẩn của danh mục chia đều N tài sản = σ·√(1/N + (1 − 1/N)·ρ); sàn σ·√ρ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'lab-div');
  if (!H) return;
  var V = H.V, CR = 0.8, s = .3, r = .3, n = 10;
  function sd(k, rho) { return s * Math.sqrt(1 / k + (1 - 1 / k) * rho); }
  V.ui(H.fig, { ui: [V.ui.controls([H.range('Swing of each asset (σ)', 's', 10, 60, 1, 30), H.range('Correlation (ρ)', 'r', 0, 100, 5, 30), H.range('Assets (N)', 'n', 1, 50, 1, 10)]),
    V.ui.readouts([['now', 'Portfolio swing'], ['floor', 'Floor'], ['crisis', 'In a crisis']]), H.note()] });
  var draw = H.chart(function (W, box) {
    var svg = H.svg(box, W, 280), fr = V.frame(svg, { m: { l: 46, r: 12, t: 28, b: 38 } }), top = Math.ceil(s * 10.5) / 10;
    var x = V.linear([1, 50], [fr.x0, fr.x1]), y = V.linear([0, top], [fr.y0, fr.y1]), pts = H.seq(1, 50);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: [1, 10, 20, 30, 40, 50], yTicks: V.ticks(0, top, 5), fmtY: function (v) { return H.num(v * 100) + '%'; }, xLabel: H.say('x') });
    V.text(svg, fr.x0, 16, H.say('y'), { class: 'k-t-muted' });
    V.refLine(svg, s * Math.sqrt(r), { y: y, frame: fr });
    V.line(svg, pts.map(function (k) { return [k, sd(k, CR)]; }), { x: x, y: y, color: 'c2', width: 2, dash: '6 4' });
    V.line(svg, pts.map(function (k) { return [k, sd(k, r)]; }), { x: x, y: y, color: 'c1', width: 2.5 });
    V.marker(svg, 'ring', x(n), y(sd(n, CR)), { color: 'c2' });
    V.marker(svg, 'dot', x(n), y(sd(n, r)), { color: 'c1', halo: true });
  });
  V.legend(H.stage, [{ label: H.say('now'), kind: 'line', color: 'c1' }, { label: H.say('crisis'), kind: 'dash', color: 'c2' }, { label: H.say('floor'), kind: 'dash', color: 'viz-axis' }]);
  function all() {
    var v = { n: n, s: H.pct(sd(n, r), 2), f: H.pct(s * Math.sqrt(r), 2), c: H.pct(sd(n, CR), 2) };
    H.put('now', v.s); H.put('floor', v.f); H.put('crisis', v.c); H.put('note', H.say('note', v)); draw();
  }
  H.slide('s', function (v) { s = v / 100; all(); }, function (v) { return v + '%'; });
  H.slide('r', function (v) { r = v / 100; all(); }, function (v) { return H.num(v / 100, 2); });
  H.slide('n', function (v) { n = v; all(); }, String);
  all();
});
