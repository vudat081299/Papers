/* Mua vàng: phần mất ngay do chênh lệch mua bán, và thời gian chờ hoà vốn. 1 lượng = 10 chỉ = 37.5 g; 1 ounce = 31.1034768 g. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'lab-gold');
  if (!H) return;
  var V = H.V;
  V.ui(H.fig, { ui: [V.ui.controls([H.input('You buy at', 'buy', 120), H.input('You sell at', 'sell', 117.5), H.input('Amount (chỉ)', 'chi', 5), H.range('Price grows', 'g', 0, 15, 1, 5)]),
    V.ui.readouts([['lost', 'Lost at once'], ['pct', 'Share lost'], ['wait', 'Wait to break even']]), H.note()] });
  var draw = H.chart(function (W, box) {
    var b = H.val('buy'), s = H.val('sell'), g = H.val('g') / 100, svg = H.svg(box, W, 230), fr = V.frame(svg, { m: { l: 50, r: 12, t: 28, b: 36 } });
    if (!(b > 0) || !(s > 0)) return;
    var x = V.linear([0, 5], [fr.x0, fr.x1]), end = s * Math.pow(1 + g, 5), lo = Math.min(b, s), hi = Math.max(b, end), pad = (hi - lo) * .12 || 1;
    var y = V.linear([lo - pad, hi + pad], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: [0, 1, 2, 3, 4, 5], yTicks: V.ticks(lo - pad, hi + pad, 4), xLabel: 'Years held' });
    V.text(svg, fr.x0, 16, 'Sell-back price (million/lượng)', { class: 'k-t-muted' });
    V.refLine(svg, b, { y: y, frame: fr });
    V.line(svg, V.fn(function (t) { return s * Math.pow(1 + g, t); }, [0, 5]), { x: x, y: y, color: 'c1', width: 2.5 });
    var yrs = g > 0 ? Math.log(b / s) / Math.log(1 + g) : Infinity;
    if (yrs >= 0 && yrs <= 5) V.marker(svg, 'dot', x(yrs), y(b), { color: 'c2', halo: true });
  });
  V.legend(H.stage, [{ label: 'sell-back price', kind: 'line', color: 'c1' }, { label: 'price you paid', kind: 'dash', color: 'viz-axis' }, { label: 'break-even', kind: 'dot', color: 'c2' }]);
  function all() {
    var b = H.val('buy'), s = H.val('sell'), c = H.val('chi'), g = H.val('g') / 100;
    draw();
    if (!(b > 0) || !(s > 0) || !(c > 0)) { ['lost', 'pct', 'wait'].forEach(function (k) { H.put(k, '—'); }); H.put('note', H.say('bad')); return; }
    var pay = b * c / 10, back = s * c / 10, gram = c * 3.75, yrs = g > 0 ? Math.log(b / s) / Math.log(1 + g) : Infinity;
    H.put('lost', H.say('mil', { v: H.short(pay - back) })); H.put('pct', H.pct(1 - s / b, 2));
    H.put('wait', s >= b ? H.say('mo', { v: 0 }) : yrs === Infinity ? H.say('never') : yrs < 1 ? H.say('mo', { v: H.num(yrs * 12, 1) }) : H.say('yr', { v: H.num(yrs, 1) }));
    H.put('note', s >= b ? H.say('odd') : H.say('note', { c: H.short(c), g: H.num(gram, 2), oz: H.num(gram / 31.1034768, 4), pay: H.short(pay), back: H.short(back), need: H.pct(b / s - 1, 2) }));
  }
  H.on(['buy', 'sell', 'chi'], all);
  H.slide('g', all, function (v) { return v + '% a year'; });
  all();
});
