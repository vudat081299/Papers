/* Hình viz-maxwell: phân bố năng lượng Maxwell–Boltzmann và phần phân tử vượt Ea: erfc(√x) + 2√(x/π)·e⁻ˣ, x = Ea/RT. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-maxwell');
  if (!C) return;
  var V = C.V, s = C.s;
  var R = .0083145, REF = 300, MAX = 30;
  function f(E, T) { return 2 * Math.sqrt(E / Math.PI) * Math.pow(R * T, -1.5) * Math.exp(-E / (R * T)); }
  function erfc(z) {   // Numerical Recipes, sai số tương đối dưới 1.2e-7
    var t = 1 / (1 + z / 2), c = [-1.26551223, 1.00002368, .37409196, .09678418, -.18628806, .27886807, -1.13520398, 1.48851587, -.82215223, .17087277], p = 0;
    for (var i = 9; i >= 0; i--) p = p * t + c[i];
    return t * Math.exp(-z * z + p);
  }
  function tail(Ea, T) { var x = Ea / (R * T); return erfc(Math.sqrt(x)) + 2 * Math.sqrt(x / Math.PI) * Math.exp(-x); }
  function pct(v) { v *= 100; return V.fmt(v, v < 1 ? 3 : 1) + '%'; }
  C.mount({ sliders: [{ key: 'T', label: 'Temperature', min: 200, max: 600, step: 1, value: 400, fmt: function (v) { return v + ' K'; } }, { key: 'E', label: 'Ea', min: 5, max: 25, step: .5, value: 10, fmt: function (v) { return V.fmt(v, 1) + ' kJ/mol'; } }],
    readouts: [['now', 'Above Ea now'], ['ref', 'Above Ea at 300 K'], ['x', 'Ratio']] });
  C.run(function () {
    var svg = C.svg(290), F = V.frame(svg, { m: { t: 26, r: 14, b: 44, l: 34 } }), x = V.linear([0, MAX], [F.x0, F.x1]), y = V.linear([0, f(R * 200 / 2, 200) * 1.05], [F.y0, F.y1]), T = s.T, Ea = s.E;
    V.axes(svg, { x: x, y: y, frame: F, xTicks: [0, 5, 10, 15, 20, 25, 30], yTicks: [], xLabel: 'Molecular energy (kJ/mol)', yLabel: 'Share of molecules' });
    V.line(svg, V.fn(function (e) { return f(e, T); }, [Ea, MAX], 120), { x: x, y: y, color: 'c2', width: 0, area: .5, y0: 0 });
    V.line(svg, V.fn(function (e) { return f(e, REF); }, [0, MAX], 240), { x: x, y: y, color: 'viz-axis', width: 1.8, dash: '5 4' });
    V.line(svg, V.fn(function (e) { return f(e, T); }, [0, MAX], 240), { x: x, y: y, color: 'c1', width: 2.4 });
    V.refLine(svg, Ea, { x: x, frame: F, color: 'c2', label: 'Ea' });
    var a = tail(Ea, T), b = tail(Ea, REF);
    C.put('now', pct(a)); C.put('ref', pct(b)); C.put('x', '× ' + V.fmt(a / b, a / b < 10 ? 2 : 0));
  }, { now: '0.001%', ref: '0.001%', x: '× 100' });
});
