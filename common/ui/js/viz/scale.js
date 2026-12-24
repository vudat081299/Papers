/* viz/scale.js — thang đo. Xuất: V.linear([d0, d1], [r0, r1]) → f(x) có f.invert(y), f.ticks(n), f.domain, f.range;
   V.band(n | ['A', 'B'], [r0, r1], pad) → {x(i), bw, center(i), step, n, names}: trục phân loại, đưa thẳng vào V.axes được; V.ticks(a, b, n) → mốc tròn đẹp (1, 2, 5 × 10^k). */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.ticks = function (a, b, n) {
    n = n || 5;
    if (a === b) return [a];
    var lo = Math.min(a, b), hi = Math.max(a, b);
    var raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    var step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
    var out = [], start = Math.ceil(lo / step) * step;
    for (var v = start; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(12));
    return out;
  };
  V.linear = function (d, r) {
    var f = function (x) { return r[0] + (x - d[0]) * (r[1] - r[0]) / ((d[1] - d[0]) || 1); };
    f.invert = function (y) { return d[0] + (y - r[0]) * (d[1] - d[0]) / ((r[1] - r[0]) || 1); };
    f.ticks = function (n) { return V.ticks(d[0], d[1], n); };
    f.domain = d; f.range = r;
    return f;
  };
  V.band = function (n, r, pad) {
    pad = pad == null ? 0.15 : pad;
    var names = Array.isArray(n) ? n : null;
    if (names) n = names.length;
    var step = (r[1] - r[0]) / Math.max(1, n), bw = step * (1 - pad);
    return { step: step, bw: bw, n: n, names: names, x: function (i) { return r[0] + i * step + (step - bw) / 2; }, center: function (i) { return r[0] + (i + 0.5) * step; } };
  };
})(window.Kit);
