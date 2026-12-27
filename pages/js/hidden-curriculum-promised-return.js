/* Lãi "cam kết" mỗi tháng quy ra năm, và số tiền phải có nếu lời hứa đúng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'lab-pz');
  if (!H) return;
  var V = H.V, m = .03, y = 5, SP = .1002;
  V.ui(H.fig, { ui: [V.ui.controls([H.range('Promised a month', 'm', .5, 10, .5, 3), H.input('You put in (million)', 'a', 100), H.range('After', 'y', 1, 10, 1, 5)]),
    V.ui.readouts([['yr', 'A year, compounded'], ['dbl', 'Doubles every'], ['end', 'They would owe you']]), H.note()] });
  var draw = H.chart(function (W, box) {
    var a = H.val('a'), svg = H.svg(box, W, 260), fr = V.frame(svg, { m: { l: 58, r: 14, t: 28, b: 38 } });
    if (!(a > 0)) return;
    var p = function (t) { return a * Math.pow(1 + m, 12 * t); }, s = function (t) { return a * Math.pow(1 + SP, t); }, top = Math.max(p(y), s(y)) * 1.05, x = V.linear([0, y], [fr.x0, fr.x1]), Y = V.linear([0, top], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: Y, frame: fr, xTicks: H.seq(0, y), yTicks: V.ticks(0, top, 4), xLabel: H.say('x') });
    V.text(svg, fr.x0, 16, H.say('y'), { class: 'k-t-muted' });
    V.line(svg, V.fn(s, [0, y]), { x: x, y: Y, color: 'c1', width: 2.2, dash: '6 4' });
    V.line(svg, V.fn(p, [0, y]), { x: x, y: Y, color: 'c2', width: 2.6 });
    V.marker(svg, 'dot', x(y), Y(p(y)), { color: 'c2', halo: true });
  });
  V.legend(H.stage, [{ label: H.say('p'), kind: 'line', color: 'c2' }, { label: H.say('s'), kind: 'dash', color: 'c1' }]);
  function all() {
    var a = H.val('a'), end = a * Math.pow(1 + m, 12 * y);
    draw();
    H.put('yr', H.pct(Math.pow(1 + m, 12) - 1)); H.put('dbl', H.say('mo', { v: H.num(Math.log(2) / Math.log(1 + m), 1) }));
    H.put('end', a > 0 ? H.say('mil', { v: H.num(end) }) : '—');
    H.put('note', a > 0 ? H.say('note', { g: H.num(end - a) }) : H.say('bad'));
  }
  H.on(['a'], all);
  H.slide('m', function (v) { m = v / 100; all(); }, function (v) { return v + '%'; });
  H.slide('y', function (v) { y = v; all(); }, function (v) { return v + (v === 1 ? ' year' : ' years'); });
  all();
});
