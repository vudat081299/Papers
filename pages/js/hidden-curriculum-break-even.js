/* Điểm hoà vốn = chi phí cố định ÷ biên đóng góp; đòn bẩy hoạt động = tổng biên đóng góp ÷ lãi. Đơn vị trong: nghìn đồng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'lab-be');
  if (!H) return;
  var V = H.V;
  V.ui(H.fig, { ui: [V.ui.controls([H.input('Price, thousand', 'p', 35), H.input('Variable cost, th.', 'v', 12), H.input('Fixed cost, million', 'f', 60), H.input('Units a month', 'q', 3000)]),
    V.ui.readouts([['be', 'Break-even, units'], ['day', 'A day'], ['profit', 'Profit a month'], ['safe', 'Margin of safety']]), H.note()] });
  function read() {
    var o = { p: H.val('p'), v: H.val('v'), F: H.val('f') * 1000, q: H.val('q') };
    o.cm = o.p - o.v; o.ok = o.p > 0 && o.v >= 0 && o.F >= 0 && o.q >= 0 && o.cm > 0;
    o.be = o.F / o.cm; o.profit = o.q * o.cm - o.F;
    return o;
  }
  var draw = H.chart(function (W, box) {
    var o = read(), svg = H.svg(box, W, 270), fr = V.frame(svg, { m: { l: 54, r: 14, t: 28, b: 38 } });
    if (!o.ok) return;
    var xm = Math.max(2 * o.be, 1.25 * o.q, 10), f = function (n) { return (n * o.cm - o.F) / 1000; }, x = V.linear([0, xm], [fr.x0, fr.x1]), y = V.linear([f(0) - 1, f(xm) + 1], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: V.ticks(0, xm, W < 460 ? 3 : 5), yTicks: V.ticks(f(0), f(xm), 5), xLabel: H.say('x') });
    V.text(svg, fr.x0, 16, H.say('y'), { class: 'k-t-muted' });
    V.refLine(svg, 0, { y: y, frame: fr });
    V.line(svg, [[0, f(0)], [xm, f(xm)]], { x: x, y: y, color: 'c1', width: 2.5 });
    V.marker(svg, 'ring', x(o.be), y(0), { r: 6, color: 'viz-ink' });
    V.marker(svg, 'dot', x(o.q), y(f(o.q)), { r: 6, color: 'c2', halo: true });
  });
  V.legend(H.stage, [{ label: H.say('be'), kind: 'dot', color: 'viz-ink' }, { label: H.say('now'), kind: 'dot', color: 'c2' }]);
  function all() {
    var o = read();
    draw();
    if (!o.ok) { ['be', 'day', 'profit', 'safe'].forEach(function (k) { H.put(k, '—'); }); H.put('note', H.say('bad')); return; }
    H.put('be', H.num(Math.ceil(o.be - 1e-9))); H.put('day', '≈ ' + H.num(o.be / 30)); H.put('profit', H.say('mil', { v: H.short(o.profit / 1000) }));
    H.put('safe', o.q > 0 ? H.pct((o.q - o.be) / o.q) : '—');
    if (o.profit > 0) { var d = o.q * o.cm / o.profit; H.put('note', H.say('note', { d: H.num(d, 2), p: H.pct(0.1 * d), r: H.short((o.profit - 0.1 * o.q * o.cm) / 1000) })); }
    else H.put('note', H.say('loss', { m: H.num(Math.ceil(o.be - o.q)) }));
  }
  H.on(['p', 'v', 'f', 'q'], all);
  all();
});
