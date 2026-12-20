/* viz/scale-log.js — thang log10. V.log([d0, d1], [r0, r1]) → f(x) = r0 + (log x − log d0)·(r1 − r0)/(log d1 − log d0);
   f.invert(y), f.ticks() (các bậc 10^k trong miền), f.minor() (2…9 × 10^k trong miền), f.domain, f.range.
   Miền phải dương. Vạch phụ trên trục: V.axes(…, {xMinor: true}). */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.log = function (d, r) {
    var l0 = Math.log10(d[0]), l1 = Math.log10(d[1]);
    var f = function (x) { return r[0] + (Math.log10(x) - l0) * (r[1] - r[0]) / (l1 - l0); };
    f.invert = function (y) { return Math.pow(10, l0 + (y - r[0]) * (l1 - l0) / (r[1] - r[0])); };
    var lo = Math.min(d[0], d[1]), hi = Math.max(d[0], d[1]);
    var e0 = Math.floor(Math.log10(lo) + 1e-9), e1 = Math.ceil(Math.log10(hi) - 1e-9);
    f.ticks = function () {
      var out = [];
      for (var e = e0; e <= e1; e++) { var v = Math.pow(10, e); if (v >= lo * (1 - 1e-9) && v <= hi * (1 + 1e-9)) out.push(v); }
      return out;
    };
    f.minor = function () {
      var out = [];
      for (var e = e0; e < e1; e++) for (var k = 2; k <= 9; k++) { var v = k * Math.pow(10, e); if (v > lo && v < hi) out.push(v); }
      return out;
    };
    f.domain = d; f.range = r; f.isLog = true;
    return f;
  };
})(window.Kit);
