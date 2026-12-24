/* fields/calculus/js/thumbs.js — hình thu nhỏ của các component Calculus, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). Đường cong tính thật. */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, rep = d.rep, map = d.map, arrow = d.arrow, halo = d.halo, tb = d.tb, dot = d.dot, ring = d.ring, curve = d.curve, under = d.under;
  function line(x1, y1, x2, y2, c, w, da) { return P(D('M', x1, y1, 'L', x2, y2), da ? { s: c, w: w || 1, da: da } : { s: c, w: w || 1 }); }
  return {
    'calc-limit': function () {   // sin x / x: dải epsilon ngang, delta dọc, vòng rỗng ở 0, hai điểm tiến vào
      var X = 100, y0 = 88, k = 66, u = 13.5, f = function (x) { var t = (x - X) / u; return y0 - k * (Math.abs(t) < 1e-6 ? 1 : Math.sin(t) / t); }, e = k * .22, dl = 16;
      return rep(4, function (i) { return line(14, 22 + i * 22, 186, 22 + i * 22, 'grid', .75); }) + R(14, y0 - k - e + 4, 172, 2 * e - 4, 0, { f: 'alt-soft' }) + R(X - dl, 12, 2 * dl, 104, 0, { f: 'a1' }) +
        line(14, y0, 186, y0, 'axis') + line(14, y0 - k, 186, y0 - k, 'alt', 1.2, '4 3') + line(X, 12, X, 116, 'axis', 1, '3 3') + P(curve(f, 14, 186, 120), { s: 'g4', w: 2.4 }) +
        line(X - 11, y0, X - 11, f(X - 11), 'a') + line(X + 11, y0, X + 11, f(X + 11), 'a') + halo(X - 11, f(X - 11), 4) + halo(X + 11, f(X + 11), 4) + ring(X, y0 - k, 3.6, 'g4');
    },
    'calc-graphs': function () {   // x³ − 3x và 3x² − 3: tiếp tuyến ở trên, độ cao của điểm ở dưới
      var a = 22, b = 186, x = function (p) { return -2.15 + 4.3 * (p - a) / (b - a); }, X = function (t) { return a + (t + 2.15) / 4.3 * (b - a); }, f = function (p) { var t = x(p); return 37 - 8.4 * (t * t * t - 3 * t); }, g = function (p) { var t = x(p); return 104 - 3.55 * (3 * t * t - 3); }, c = 1.55, cx = X(c), m = (3 * c * c - 3) * 8.4 * 4.3 / (b - a);
      return line(a, 37, b, 37, 'grid') + line(a, 104, b, 104, 'axis') + line(a, 10, a, 62, 'axis') + line(a, 70, a, 118, 'axis') +
        P(under(curve(g, a, X(-1)), a, X(-1), 104), { f: 'g1' }) + P(under(curve(g, X(1), b), X(1), b, 104), { f: 'g1' }) + P(under(curve(g, X(-1), X(1)), X(-1), X(1), 104), { f: 'a1' }) +
        line(cx, 10, cx, 118, 'ink', 1, '3 3') + P(curve(f, a, b, 60), { s: 'g4', w: 2.3 }) + P(curve(g, a, b, 60), { s: 'g4', w: 2.3 }) + line(cx - 26, f(cx) + 26 * m, cx + 20, f(cx) - 20 * m, 'a', 1.9) +
        line(cx, 104, cx, g(cx), 'a', 3) + halo(cx, f(cx), 4.2) + halo(cx, g(cx), 4.2);
    },
    'calc-variation': function () {   // bảng biến thiên của hàm bậc ba: + 0 − 0 +
      function minus(x) { return line(x - 4, 51, x + 4, 51, 'a', 2); } function plus(x) { return line(x - 4, 51, x + 4, 51, 'g4', 2) + line(x, 47, x, 55, 'g4', 2); }
      return R(12, 14, 176, 102, 7, { f: 'card', s: 'edge', w: 1 }) + P('M12 21a7 7 0 0 1 7-7H36V116H19a7 7 0 0 1-7-7Z', { f: 'g1' }) + line(12, 38, 188, 38, 'edge') + line(12, 64, 188, 64, 'edge') + line(36, 14, 36, 116, 'edge') +
        tb(20, 26, 8, 'g4') + tb(20, 51, 8, 'g4') + tb(20, 90, 8, 'g4') + tb(42, 26, 13, 'ink') + tb(85, 26, 8, 'ink') + tb(131, 26, 8, 'ink') + tb(169, 26, 13, 'ink') +
        plus(68) + ring(89, 51, 3, 'ink') + minus(112) + ring(135, 51, 3, 'ink') + plus(156) +
        arrow(49, 104, 80, 81, 'g4', 2, 6.5) + arrow(97, 80, 127, 102, 'a', 2, 6.5) + arrow(143, 103, 174, 81, 'g4', 2, 6.5) + halo(89, 76, 4.2) + dot(135, 106, 3.6, 'g4');
    },
    'calc-riemann': function () {   // tổng điểm giữa, một phần âm
      var a = 30, b = 174, n = 8, w = 18, z = 84, f = function (x) { var t = (x - a) / (b - a) * 2; return z - 21.500 * (t * t - 1); };
      return rep(4, function (i) { return line(16, 20 + i * 22, 186, 20 + i * 22, 'grid', .75); }) + rep(n, function (i) { var m = a + (i + .5) * w, y = f(m), neg = y > z; return R(a + i * w, neg ? z : y, w, Math.abs(y - z), 0, { f: neg ? 'a' : 'g3', fo: .42, s: neg ? 'a' : 'g4', w: 1 }); }) +
        line(16, z, 186, z, 'axis', 1.2) + P(curve(f, 18, 182, 60), { s: 'g4', w: 2.4 }) + rep(n, function (i) { var m = a + (i + .5) * w; return dot(m, f(m), i === 6 ? 0 : 2.3, 'a'); }) + halo(a + 6.5 * w, f(a + 6.5 * w), 4);
    },
    'calc-taylor': function () {   // sin x và đa thức bậc 1, 3, 5, 7
      var X = 100, Y = 64, u = 15.5, k = 30, cf = [1, -1 / 6, 1 / 120, -1 / 5040];
      function p(n) { return function (x) { var t = (x - X) / u, s = 0; for (var i = 0; i < n; i++) s += cf[i] * Math.pow(t, 2 * i + 1); return Y - k * s; }; }
      function half(n) { var g = p(n), a = X; while (a > 14 && Math.abs(g(a - .5) - Y) < 50) a -= .5; return curve(g, a, 2 * X - a, 90); }
      return line(14, Y, 186, Y, 'axis') + line(X, 12, X, 116, 'axis') + P(half(1), { s: 'g2', w: 1.4 }) + P(half(2), { s: 'g3', w: 1.4 }) + P(curve(function (x) { return Y - k * Math.sin((x - X) / u); }, 14, 186, 90), { s: 'g4', w: 2.4 }) + P(half(4), { s: 'a', w: 2 }) + halo(X, Y, 4.4);
    },
    'calc-revolve': function () {   // y = √x quay quanh trục hoành: các đĩa, một đĩa nổi
      var x0 = 34, n = 7, w = 17, Y = 64, s = '';
      for (var i = 0; i < n; i++) {
        var r = 47 * Math.sqrt((i + .5) / n), q = r * .3, a = x0 + i * w, b = a + w, on = i === 4;
        s += P('M' + a + ' ' + D(Y - r) + 'H' + b + 'A' + D(q) + ' ' + D(r) + ' 0 0 1 ' + b + ' ' + D(Y + r) + 'H' + a + 'A' + D(q) + ' ' + D(r) + ' 0 0 1 ' + a + ' ' + D(Y - r) + 'Z', { f: on ? 'a' : i % 2 ? 'g3' : 'g4', fo: on ? 1 : .9 });
        s += '<ellipse cx="' + b + '" cy="' + Y + '" rx="' + D(q) + '" ry="' + D(r) + '" style="fill:var(--viz-' + (on ? 'hot-soft' : i === n - 1 ? 2 : 3) + ');stroke:var(--viz-card);stroke-width:1"/>';
      }
      return line(12, Y, 40, Y, 'alt', 1.6, '5 3') + s + P(D('M', x0 + n * w, Y, 'V', Y - 45), { s: 'ink', w: 1.4 }) + C(x0 + n * w, Y, 2.4, { f: 'ink' }) + line(x0 + n * w, Y, 190, Y, 'alt', 1.6, '5 3');
    },
    'calc-slope': function () {   // y' = x − y: trường hướng, nghiệm, bước Euler
      var X = function (x) { return 100 + 28 * x; }, Y = function (y) { return 64 - 20 * y; }, s = '', x, y;
      for (var i = 0; i < 9; i++) for (var j = 0; j < 6; j++) { var px = 20 + i * 20, py = 14 + j * 20, m = ((px - 100) / 28 - (64 - py) / 20) * 20 / 28, h = Math.hypot(1, m); s += P(D('M', px - 6 / h, py + 6 * m / h, 'L', px + 6 / h, py - 6 * m / h), { s: 'g3', w: 1.3 }); }
      var f = function (p) { var t = (p - 100) / 28; return Y(t - 1 + 4.2 * Math.exp(-(t + 2.4))); }, e = 'M' + D(X(-2.4), Y(.8)), pts = []; x = -2.4; y = .8;
      for (i = 0; i < 9; i++) { y += .6 * (x - y); x += .6; pts.push([X(x), Y(y)]); e += 'L' + D(X(x), Y(y)); }
      return s + P(curve(f, X(-2.4), 186, 60), { s: 'a', w: 2.4 }) + P(e, { s: 'a', w: 1.4, da: '4 3', k: 'k-th-flow' }) + map(pts, function (p) { return ring(p[0], p[1], 2.3, 'a'); }) + halo(X(-2.4), Y(.8), 4.6);
    },
    'calc-contour': function () {   // đường mức của một thung lũng nghiêng, gradient vuông góc với mức
      var X = 92, Y = 68, a = -.42, s = R(12, 10, 176, 108, 6, { f: 'g3', fo: .55 }), l = [[92, 52], [73, 41], [55, 31], [38, 21.500], [21, 12]], c = Math.cos(a), n = Math.sin(a);
      s = '<clipPath id="k-th-calc-contour"><rect x="12" y="10" width="176" height="108" rx="6"/></clipPath>' + s + '<g clip-path="url(#k-th-calc-contour)">' + l.map(function (q, i) { return '<ellipse cx="' + X + '" cy="' + Y + '" rx="' + q[0] + '" ry="' + q[1] + '" transform="rotate(-24 ' + X + ' ' + Y + ')" style="fill:var(--viz-' + [2, 2, 1, 1, 'card'][i] + ');fill-opacity:' + [.55, .8, .8, 1, .9][i] + ';stroke:var(--viz-4);stroke-width:' + (i === 2 ? 2.4 : 1) + '"/>'; }).join('') + '</g>';
      var t = -.35, ex = 55 * Math.cos(t), ey = 31 * Math.sin(t), px = X + ex * c - ey * n, py = Y + ex * n + ey * c, gx = ex / (55 * 55), gy = ey / (31 * 31), g = Math.hypot(gx, gy), vx = (gx * c - gy * n) / g, vy = (gx * n + gy * c) / g;
      return s + C(X, Y, 3, { f: 'ink' }) + arrow(px, py, px + 27 * vx, py + 27 * vy, 'a', 2.6, 7) + halo(px, py, 4.8);
    },
    'calc-steps': function () {   // các dòng lời giải: tên quy tắc, rồi phần sắp biến đổi tô màu điểm
      return map([12, 47, 82], function (y, i) {
        var on = i === 2, p = i === 0 ? [[24, 'ink'], [46, 'a']] : i === 1 ? [[18, 'a'], [22, 'ink'], [0], [24, 'ink'], [18, 'a']] : [[34, 'ink'], [0], [40, 'ink']], x = 60, s = '';
        p.forEach(function (q) { if (!q[0]) { s += line(x + 1, y + 16, x + 9, y + 16, 'ink', 1.6) + line(x + 5, y + 12, x + 5, y + 20, 'ink', 1.6); x += 16; return; } s += tb(x, y + 16, q[0], q[1], 6); x += q[0] + 6; });
        return R(14, y, 172, 32, 6, { f: on ? 'g1' : 'card', s: on ? 'g3' : 'edge', w: 1 }) + C(28, y + 16, 5, { f: on ? 'g4' : 'g2' }) + tb(39, y + 16, 12, on ? 'g4' : 'g3', 4) + s;
      }) + halo(28, 98, 4.6);
    }
  };
});
