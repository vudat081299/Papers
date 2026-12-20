/* viz/format.js — định dạng số cho nhãn, readout. V.compact(x, digits) → 1e9 "1B", 3.22e10 "32.2B", 1.4e12 "1.4T", 5e5 "500K";
   digits = số chữ số có nghĩa (mặc định 3); nhỏ hơn 1000 thì chỉ làm tròn. Số định dạng chung (cố định / mũ): V.fmt ở axis.js. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  var UNITS = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  V.compact = function (x, digits) {
    var p = digits || 3, a = Math.abs(x), s = x < 0 ? '−' : '';
    if (x === 0) return '0';
    for (var i = 0; i < UNITS.length; i++) if (a >= UNITS[i][0] * 0.9995) return s + String(+(a / UNITS[i][0]).toPrecision(p)) + UNITS[i][1];
    return s + String(+a.toPrecision(p));
  };
})(window.Kit);
