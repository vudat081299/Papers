/* Cập nhật niềm tin về một người bằng tỉ số cược: giữ lời nhân (1 − a)/(1 − b), thất hứa nhân a/b. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'lab-bayes');
  if (!H) return;
  var V = H.V, seq = [], MAX = 40;
  var PRE = { old: [90, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0]], fresh: [50, [0]], pattern: [90, [0, 1, 0, 1, 0]] };
  V.ui(H.fig, { ui: [
    V.ui.btns([{ label: 'Add: kept word', act: 'kept' }, { label: 'Add: broke word', act: 'broke' }, { label: 'Clear', act: 'clear', ghost: true }]),
    V.ui.btns([{ label: 'Old friend, one miss', act: 'old', ghost: true }, { label: 'New, breaks at once', act: 'fresh', ghost: true }, { label: 'Repeated breaks', act: 'pattern', ghost: true }]),
    V.ui.controls([H.range('Trust before', 'p', 1, 99, 1, 90), H.range('Reliable person misses', 'a', 1, 40, 1, 5), H.range('Unreliable person breaks', 'b', 10, 95, 1, 50)]),
    V.ui.readouts([['now', 'Trust now'], ['kept', 'Kept'], ['broke', 'Broken']]), H.note()] });
  function read() { return { p: H.val('p') / 100, a: H.val('a') / 100, b: H.val('b') / 100 }; }
  function trail(o) {
    var odds = o.p / (1 - o.p), out = [o.p];
    seq.forEach(function (k) { odds *= k ? (1 - o.a) / (1 - o.b) : o.a / o.b; out.push(odds / (1 + odds)); });
    return out;
  }
  var draw = H.chart(function (W, box) {
    var ys = trail(read()), n = Math.max(seq.length, 5), svg = H.svg(box, W, 250), fr = V.frame(svg, { m: { l: 46, r: 16, t: 14, b: 40 } });
    var x = V.linear([0, n], [fr.x0, fr.x1]), y = V.linear([0, 1], [fr.y0, fr.y1]), step = n <= 12 ? 1 : 5, xt = [];
    for (var k = 0; k <= n; k += step) xt.push(k);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: xt, yTicks: [0, .25, .5, .75, 1], fmtY: function (v) { return H.num(v * 100) + '%'; }, xLabel: H.say('x') });
    if (seq.length) V.line(svg, ys.map(function (v, i) { return [i, v]; }), { x: x, y: y, color: 'viz-ink', width: 1.8 });
    ys.forEach(function (v, i) { V.marker(svg, i === 0 ? 'ring' : seq[i - 1] ? 'dot' : 'square', x(i), y(v), { r: 5, color: i === 0 ? 'viz-ink' : seq[i - 1] ? 'c1' : 'c2' }); });
  });
  V.legend(H.stage, [{ label: H.say('kept'), kind: 'dot', color: 'c1' }, { label: H.say('broke'), kind: 'square', color: 'c2' }]);
  function all() {
    var o = read(), ys = trail(o), now = ys[ys.length - 1], kept = seq.filter(Boolean).length;
    H.put('now', H.pct(now, now >= 0.995 ? 2 : 1)); H.put('kept', String(kept)); H.put('broke', String(seq.length - kept));
    H.put('note', o.a >= o.b ? H.say('bad') : H.say('note', { k: H.num((1 - o.a) / (1 - o.b), 2), b: H.num(o.a / o.b, 2) }));
    H.find('[data-act=kept]').disabled = H.find('[data-act=broke]').disabled = seq.length >= MAX;
    draw();
  }
  var P = {};
  ['p', 'a', 'b'].forEach(function (k) { P[k] = H.slide(k, all, function (v) { return v + '%'; }); });
  H.fig.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'), a = b && b.dataset.act;
    if (!a) return;
    if (a === 'kept') seq.push(1); else if (a === 'broke') seq.push(0); else if (a === 'clear') seq = [];
    else if (PRE[a]) { seq = PRE[a][1].slice(); P.p.set(PRE[a][0]); P.a.set(5); P.b.set(50); } else return;
    all();
  });
  seq = PRE.old[1].slice(); all();
});
