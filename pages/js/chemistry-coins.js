/* Hình viz-coins: phân bố số mặt ngửa của N đồng xu, W = C(N, k), S = ln W (đơn vị k_B). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-coins');
  if (!C) return;
  var V = C.V, s = C.s;
  function lnC(n, k) { var a = 0; for (var i = 1; i <= k; i++) a += Math.log(n - k + i) - Math.log(i); return a; }
  function big(l) { return l < Math.log(1e6) ? V.fmt(Math.round(Math.exp(l)), 0) : (function () { var e = Math.floor(l / Math.LN10); return (Math.exp(l - e * Math.LN10)).toFixed(1) + ' × ' + V.pow10(e); })(); }
  C.mount({ sliders: [{ key: 'n', label: 'Coins', min: 4, max: 200, step: 2, value: 4, fmt: String }],
    readouts: [['w', 'Ways to get half heads'], ['one', 'Ways to get all heads'], ['in', 'Chance of 40–60% heads'], ['s', 'Entropy of half heads, ln W']] });
  C.run(function () {
    var n = s.n, svg = C.svg(250), F = V.frame(svg, { m: { t: 14, r: 14, b: 44, l: 14 } }), x = V.linear([0, 1], [F.x0 + 16, F.x1 - 16]), y = V.linear([0, 1], [F.y0, F.y1]), top = lnC(n, n / 2), near = 0, bw = Math.min(46, Math.max(1.6, (x(1) - x(0)) / n * .82));
    V.axes(svg, { x: x, y: null, frame: F, xTicks: [0, .25, .5, .75, 1], fmtX: function (v) { return v * 100 + '%'; }, xLabel: 'Share of heads' });
    for (var k = 0; k <= n; k++) {
      var l = lnC(n, k), f = k / n, inside = f >= .4 - 1e-9 && f <= .6 + 1e-9, hh = Math.exp(l - top);
      if (inside) near += Math.exp(l - n * Math.LN2);
      V.el('rect', { x: x(f) - bw / 2, y: y(hh), width: bw, height: Math.max(.01, F.y0 - y(hh)), rx: Math.min(4, bw / 3), fill: V.css(inside ? 'c2' : 'c1') }, svg);
      if (n <= 10) V.text(svg, x(f), y(hh) - 4 < 24 ? y(hh) + 16 : y(hh) - 5, V.fmt(Math.round(Math.exp(l)), 0), { 'text-anchor': 'middle', class: 'k-t-mono k-t-halo' });
    }
    C.put('w', big(top)); C.put('one', '1'); C.put('in', V.fmt(near * 100, 1) + '%'); C.put('s', V.fmt(top, 1));
  }, { w: '9.9 × 10⁵⁸', in: '100.0%', s: '135.7' });
});
