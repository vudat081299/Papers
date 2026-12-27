/* pages/js/tennis-tracking-core.js — phép tính chung cho các hình của tennis-tracking.html (window.TENNIS), không đụng DOM.
   CAMERA: ma trận đổi (x, y, 1) trên mặt sân (mét) ra điểm ảnh 1920 × 1080, tính từ file hiệu chuẩn thật của bản thử
   (CalTennis, Demler và cs., 2026, CC BY-NC 4.0; camera NW ngày 27/02/2026). */
(function () {
  'use strict';
  var T = window.TENNIS = {};
  T.CAMERA = [[-1746.880146974856, 1004.1858968754015, 38149.64966335688], [3.499032140051632, -77.57194263266746, 4320.694362926696], [-0.8049992878467318, -0.529718029237468, 32.161437093694296]];
  T.L = 23.77; T.W = 10.97;
  T.apply = function (H, p) {
    var w = H[2][0] * p[0] + H[2][1] * p[1] + H[2][2];
    return [(H[0][0] * p[0] + H[0][1] * p[1] + H[0][2]) / w, (H[1][0] * p[0] + H[1][1] * p[1] + H[1][2]) / w];
  };
  /** Số ngẫu nhiên có hạt giống (mulberry32), để hình ra cùng kết quả mỗi lần mở. */
  T.rng = function (a) {
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };
  T.gauss = function (r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); };
  T.quantile = function (a, q) { var s = a.slice().sort(function (x, y) { return x - y; }), i = (s.length - 1) * q, j = Math.floor(i); return s[j] + (s[Math.min(j + 1, s.length - 1)] - s[j]) * (i - j); };
  /** Giải A·X = B (B nhiều cột) bằng khử Gauss có chọn trụ; null khi suy biến. */
  T.solve = function (A, B) {
    var n = A.length, M = A.map(function (r, i) { return r.concat(B[i]); }), i, j, k;
    for (i = 0; i < n; i++) {
      for (k = i, j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[k][i])) k = j;
      if (Math.abs(M[k][i]) < 1e-12) return null;
      var row = M[k]; M[k] = M[i]; M[i] = row;
      for (j = 0; j < n; j++) if (j !== i) { var f = M[j][i] / M[i][i]; if (f) for (k = i; k < M[j].length; k++) M[j][k] -= f * M[i][k]; }
    }
    return M.map(function (r, i) { return r.slice(n).map(function (v) { return v / r[i]; }); });
  };
  function mul(A, B) { return A.map(function (r) { return B[0].map(function (_, j) { return r.reduce(function (s, v, k) { return s + v * B[k][j]; }, 0); }); }); }
  function tr(A) { return A[0].map(function (_, j) { return A.map(function (r) { return r[j]; }); }); }
  T.inv = function (A) { return T.solve(A, A.map(function (r, i) { return r.map(function (_, j) { return +(i === j); }); })); };

  /** Hồi quy logistic (Newton); X có cột 1 đầu tiên. → {b, se} */
  T.logit = function (X, y) {
    var p = X[0].length, b = X[0].map(function () { return 0; }), H, g, i, j, k, it;
    for (it = 0; it < 30; it++) {
      H = b.map(function (_, r) { return b.map(function (_, c) { return r === c ? 1e-6 : 0; }); }); g = b.map(function () { return [0]; });
      for (i = 0; i < X.length; i++) {
        var z = 0; for (j = 0; j < p; j++) z += X[i][j] * b[j];
        var q = 1 / (1 + Math.exp(-z)), w = q * (1 - q);
        for (j = 0; j < p; j++) { g[j][0] += X[i][j] * (y[i] - q); for (k = 0; k < p; k++) H[j][k] += w * X[i][j] * X[i][k]; }
      }
      var s = T.solve(H, g); if (!s) return null;
      var m = 0; for (j = 0; j < p; j++) { b[j] += s[j][0]; m = Math.max(m, Math.abs(s[j][0])); }
      if (m < 1e-8) break;
    }
    var C = T.inv(H);
    return C && { b: b, se: b.map(function (_, i) { return Math.sqrt(C[i][i]); }) };
  };

  function norm(P) {
    var n = P.length, cx = 0, cy = 0, d = 0;
    P.forEach(function (p) { cx += p[0] / n; cy += p[1] / n; });
    P.forEach(function (p) { d += Math.hypot(p[0] - cx, p[1] - cy) / n; });
    var s = Math.SQRT2 / d;
    return { M: [[s, 0, -s * cx], [0, s, -s * cy], [0, 0, 1]], P: P.map(function (p) { return [s * (p[0] - cx), s * (p[1] - cy)]; }) };
  }
  /** Phép đổi ảnh → sân khớp nhất qua các cặp điểm (≥ 4), bình phương nhỏ nhất, có chuẩn hoá; null khi suy biến. */
  T.homography = function (img, court) {
    var a = norm(img), b = norm(court), A = [], B = [];
    a.P.forEach(function (p, i) {
      var u = b.P[i][0], v = b.P[i][1];
      A.push([p[0], p[1], 1, 0, 0, 0, -u * p[0], -u * p[1]]); B.push([u]);
      A.push([0, 0, 0, p[0], p[1], 1, -v * p[0], -v * p[1]]); B.push([v]);
    });
    var At = tr(A), h = T.solve(mul(At, A), mul(At, B)); if (!h) return null;
    h = h.map(function (r) { return r[0]; });
    return mul(T.inv(b.M), mul([[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]], a.M));
  };

  /** Kalman vận tốc không đổi cho một trục, chạy xuôi rồi ngược (RTS). r: nhiễu đo (m), a: gia tốc (m/s²). → vị trí đã mượt */
  T.kalman = function (t, z, r, a) {
    var n = t.length, F = [], xs = [], Ps = [], xp = [], Pp = [], x = [z[0], 0], P = [[r * r, 0], [0, 4]], i;
    for (i = 0; i < n; i++) {
      if (i) {
        var d = t[i] - t[i - 1], f = [[1, d], [0, 1]], q = a * a, Q = [[q * d * d * d * d / 4, q * d * d * d / 2], [q * d * d * d / 2, q * d * d]];
        x = [x[0] + d * x[1], x[1]]; P = mul(mul(f, P), tr(f)).map(function (row, k) { return row.map(function (v, l) { return v + Q[k][l]; }); }); F[i] = f;
      }
      xp[i] = x; Pp[i] = P;
      var S = P[0][0] + r * r, K = [P[0][0] / S, P[1][0] / S], e = z[i] - x[0];
      x = [x[0] + K[0] * e, x[1] + K[1] * e];
      P = [[(1 - K[0]) * P[0][0], (1 - K[0]) * P[0][1]], [P[1][0] - K[1] * P[0][0], P[1][1] - K[1] * P[0][1]]];
      xs[i] = x; Ps[i] = P;
    }
    for (i = n - 2; i >= 0; i--) {
      var C = mul(mul(Ps[i], tr(F[i + 1])), T.inv(Pp[i + 1])), dx = [xs[i + 1][0] - xp[i + 1][0], xs[i + 1][1] - xp[i + 1][1]];
      xs[i] = [xs[i][0] + C[0][0] * dx[0] + C[0][1] * dx[1], xs[i][1] + C[1][0] * dx[0] + C[1][1] * dx[1]];
    }
    return xs.map(function (v) { return v[0]; });
  };

  /** Các giao điểm vạch sân: [tên, x, y]; và các vạch. */
  var S = 1.372, W = T.W, C = W / 2, L = T.L;
  T.POINTS = [];
  [['Near baseline', 0], ['Net', L / 2], ['Far baseline', L]].forEach(function (r) { [0, S, W - S, W].forEach(function (y) { T.POINTS.push([r[0], r[1], y]); }); });
  [L / 2 - 6.4, L / 2 + 6.4].forEach(function (x) { [S, C, W - S].forEach(function (y) { T.POINTS.push(['Service line', x, y]); }); });
  T.LINES = [[[0, 0], [L, 0]], [[0, S], [L, S]], [[0, W - S], [L, W - S]], [[0, W], [L, W]], [[0, 0], [0, W]], [[L, 0], [L, W]],
    [[L / 2 - 6.4, S], [L / 2 - 6.4, W - S]], [[L / 2 + 6.4, S], [L / 2 + 6.4, W - S]], [[L / 2 - 6.4, C], [L / 2 + 6.4, C]]];
})();
