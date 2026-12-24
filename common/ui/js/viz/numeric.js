/* viz/numeric.js — toán nhỏ cho mô hình tương tác (mọi số trên viz phải tính thật, không ghi tay).
   V.range(n), V.softmax(arr, temperature), V.dot(a, b), V.matvec(M, v), V.matmul(A, B), V.transpose(M),
   V.rng(seed) → hàm ngẫu nhiên lặp lại được (mulberry32), V.randn(rng), V.round(x, d), V.argmax(arr), V.sum(arr),
   V.normal(x, mu, s) = mật độ phân phối chuẩn tại x. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.range = function (n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; };
  V.sum = function (a) { return a.reduce(function (s, x) { return s + x; }, 0); };
  V.argmax = function (a) { var k = 0; a.forEach(function (x, i) { if (x > a[k]) k = i; }); return k; };
  V.softmax = function (z, temp) {
    temp = temp == null ? 1 : Math.max(1e-6, temp);
    var m = Math.max.apply(null, z), e = z.map(function (x) { return Math.exp((x - m) / temp); }), s = V.sum(e);
    return e.map(function (x) { return x / s; });
  };
  V.dot = function (a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  V.matvec = function (M, v) { return M.map(function (row) { return V.dot(row, v); }); };
  V.transpose = function (M) { return (M[0] || []).map(function (_, j) { return M.map(function (r) { return r[j]; }); }); };
  V.matmul = function (A, B) { var BT = V.transpose(B); return A.map(function (r) { return BT.map(function (c) { return V.dot(r, c); }); }); };
  V.rng = function (seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  V.randn = function (rng) {
    rng = rng || Math.random;
    var u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  V.normal = function (x, mu, s) { var u = (x - mu) / s; return Math.exp(-0.5 * u * u) / (s * Math.sqrt(2 * Math.PI)); };
  V.round = function (x, d) { var p = Math.pow(10, d || 0); return Math.round(x * p) / p; };
})(window.Kit);
