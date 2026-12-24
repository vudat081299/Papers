/* fields/physics/js/thumbs.js — hình thu nhỏ của các component Physics, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, map = d.map, rep = d.rep, arrow = d.arrow, tip = d.tip, halo = d.halo, dot = d.dot, ring = d.ring, curve = d.curve, under = d.under;
  function line(x1, y1, x2, y2, c, w, da) { return P(D('M', x1, y1, 'L', x2, y2), da ? { s: c, w: w || 1, da: da } : { s: c, w: w || 1 }); }
  return {
    'phys-forces': function () {   // khối trên mặt nghiêng: trọng lực và hai thành phần, phản lực, ma sát
      var a = -Math.PI / 7.2, c = Math.cos(a), s = Math.sin(a), X = 100, Y = 57;
      function at(x, y) { return [X + x * c - y * s, Y + x * s + y * c]; }
      function box(x, y, w, h) { return 'M' + [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)].map(function (p) { return D(p[0], p[1]); }).join('L') + 'Z'; }
      function v(x, y, col, w) { var p = at(x, y); return arrow(X, Y, p[0], p[1], col, w, 6.5); }
      var l = at(-86, 15), r = at(84, 15), g = at(-23.2, 47.8), px = at(-23.2, 0), py = at(0, 47.8);
      return P(D('M', l[0], l[1], 'L', r[0], r[1], 'V', 116, 'H', l[0], 'Z'), { f: 'g1' }) + line(l[0], l[1], r[0], r[1], 'axis', 1.8) + P(box(-20, -15, 40, 30), { f: 'card', s: 'ink', w: 1.3 }) +
        line(g[0], g[1], px[0], px[1], 'axis', 1, '2 2.5') + line(g[0], g[1], py[0], py[1], 'axis', 1, '2 2.5') +
        v(0, 45.5, 'g3', 1.6) + v(-23.2, 0, 'g3', 1.6) + v(-23.2, 47.8, 'g4', 2.4) + v(0, -44, 'g4', 2.4) + v(42, 0, 'a', 2.6) + C(X, Y, 3, { f: 'ink' });
    },
    'phys-motion': function () {   // x–t và v–t: tăng tốc, đi đều, hãm; con trỏ chung, diện tích dưới v–t
      var a = 24, b = 184, T = 10, X = function (t) { return a + (b - a) * t / T; }, cx = X(5.2);
      function v(t) { return t < 3 ? t / 3 : t < 7 ? 1 : (10 - t) / 3; }
      function x(t) { return t < 3 ? t * t / 6 : t < 7 ? 1.5 + (t - 3) : 7 - (10 - t) * (10 - t) / 6; }
      function xt(p) { return 56 - 40 * x((p - a) / (b - a) * T) / 7; }
      function vy(t) { return 112 - 34 * v(t); }
      return rep(3, function (i) { return line(a, 16 + i * 20, b, 16 + i * 20, i === 2 ? 'axis' : 'grid', i === 2 ? 1 : .75) + tb(a - 8, 16 + i * 20, 5, 'mute', 2); }) + rep(3, function (i) { return line(a, 78 + i * 17, b, 78 + i * 17, i === 2 ? 'axis' : 'grid', i === 2 ? 1 : .75) + tb(a - 8, 78 + i * 17, 5, 'mute', 2); }) +
        P(D('M', a, 112, 'L', X(3), vy(3), 'H', cx, 'V', 112, 'Z'), { f: 'g2', fo: .6 }) + line(cx, 13, cx, 112, 'ink', 1, '3 3') +
        P(curve(xt, a, b, 60), { s: 'g4', w: 2.3 }) + P(D('M', a, 112, 'L', X(3), vy(3), 'L', X(7), vy(7), 'L', b, 112), { s: 'g4', w: 2.3 }) + halo(cx, xt(cx), 4.2) + halo(cx, vy(5.2), 4.2);
    },
    'phys-projectile': function () {   // ba góc ném cùng tốc độ, vận tốc và hai thành phần trên đường cao nhất
      var k = 155, y0 = 110, x0 = 18;
      function q(deg) { var t = Math.tan(deg * Math.PI / 180), c = Math.cos(deg * Math.PI / 180); return { R: k * Math.sin(2 * deg * Math.PI / 180), y: function (x) { var u = x - x0; return y0 - (u * t - u * u / (2 * k * c * c)); } }; }
      var A = q(30), B = q(45), Z = q(62), px = x0 + 34, py = Z.y(px), pts = [];
      for (var i = 1; i < 8; i++) pts.push(x0 + Z.R * i / 8);
      return R(14, y0, 172, 4, 2, { f: 'g2' }) + P(curve(A.y, x0, x0 + A.R), { s: 'g3', w: 1.4 }) + P(curve(B.y, x0, x0 + B.R), { s: 'g3', w: 1.4 }) + P(curve(Z.y, x0, x0 + Z.R), { s: 'g4', w: 2.4 }) +
        map(pts, function (x) { return dot(x, Z.y(x), 2.7, 'g4'); }) + arrow(px, py, px + 25, py, 'g4', 1.4, 5) + arrow(px, py, px, py - 27, 'g4', 1.4, 5) + arrow(px, py, px + 25, py - 27, 'a', 2.4, 6.5) + halo(px, py, 5) + R(x0 + Z.R - 3, y0 - 3, 6, 6, 1.5, { f: 'g4', s: 'card', w: 1 });
    },
    'phys-energy': function () {   // đường trượt với xe, dưới là ba cột năng lượng và vùng chồng theo thời gian
      function h(x) { return 40 - 20 * Math.exp(-Math.pow((x - 14) / 26, 2)) * 1.35 - 15 * Math.exp(-Math.pow((x - 112) / 24, 2)); }
      var c = curve(h, 14, 186, 60), cx = 40, X0 = 84, X1 = 186, f = function (x) { return 1 - .34 * (x - X0) / (X1 - X0); };
      function u(x) { return 112 - 44 * f(x) * (.5 + .42 * Math.cos((x - X0) / 15.5)); }
      function m(x) { return 112 - 44 * f(x); }
      return P(under(c, 14, 186, 50), { f: 'g1' }) + P(c, { s: 'ink', w: 1.8 }) + arrow(cx + 6, h(cx) - 1, cx + 21, h(cx) + 9, 'g4', 1.8, 5.5) + halo(cx, h(cx) - 5, 4.6, 'g4') +
        line(14, 68, 186, 68, 'ink', 1, '3 3') + line(14, 112, 72, 112, 'axis') + R(18, 84, 13, 28, 2.5, { f: 'g4' }) + R(36, 93, 13, 19, 2.5, { f: 'g2' }) + R(54, 105, 13, 7, 2, { f: 'a' }) +
        R(X0, 68, X1 - X0, 44, 0, { f: 'a1' }) + P(under(curve(m, X0, X1), X0, X1, 112), { f: 'g3' }) + P(under(curve(u, X0, X1, 60), X0, X1, 112), { f: 'g1' }) + P(curve(m, X0, X1), { s: 'a', w: 1.8 }) + P(curve(u, X0, X1, 60), { s: 'g4', w: 1.5 }) + line(X0, 112, X1, 112, 'axis');
    },
    'phys-circuit': function () {   // pin, một điện trở, bóng đèn song song với điện trở; dòng là chấm
      function res(x, y) { return R(x - 13, y - 6, 26, 12, 1.5, { f: 'card', s: 'ink', w: 1.7 }); }
      function flow(p, g) { return P(p, { s: 'a', w: 4, da: '0 ' + g, k: 'k-th-flow' }).replace('/>', ' stroke-linecap="round"/>'); }
      var w = { s: 'ink', w: 1.7 };
      return P('M20 28H180V106H20Z', w) + P('M98 28V68H164V28', w) + flow('M92 106H20V28H98', 11) + flow('M98 28H164', 16) + flow('M98 30V68H164V28', 22) + flow('M164 28H180V106H104', 11) +
        C(131, 28, 16, { f: 'a', fo: .2, k: 'k-th-halo' }) + C(131, 28, 9.5, { f: 'card', s: 'ink', w: 1.7 }) + P('M124.300 21.300l13.400 13.400M137.700 21.300l-13.400 13.400', w) + res(58, 28) + res(131, 68) +
        tb(50, 14.500, 16, 'ink') + tb(125, 83, 12, 'ink') + C(98, 28, 2.8, { f: 'ink' }) + C(164, 28, 2.8, { f: 'ink' }) +
        R(94, 94, 10, 22, 0, { f: 'card' }) + line(94.500, 94, 94.500, 118, 'ink', 2) + line(103, 100, 103, 112, 'ink', 4);
    },
    'phys-field': function () {   // lưỡng cực: đường sức lần theo E thật, đẳng thế gần đúng là họ đường tròn quanh hai điện tích
      var a = 38, X = 100, Y = 64, s = '';
      function E(x, y) { var p = x - X + a, q = x - X - a, u = y - Y, m = Math.pow(p * p + u * u, -1.5), n = Math.pow(q * q + u * u, -1.5), ex = p * m - q * n, ey = u * m - u * n, r = Math.hypot(ex, ey); return [ex / r, ey / r]; }
      function trace(th, from) {   // from 1: từ điện tích dương theo chiều E; -1: từ điện tích âm ngược chiều E
        var x = X - from * a + 8 * Math.cos(th), y = Y + 8 * Math.sin(th), p = [[x, y]], i, e;
        for (i = 0; i < 400 && x > 14 && x < 186 && y > 12 && y < 116 && (i < 6 || Math.hypot(x - X - from * a, y - Y) > 8); i++) { e = E(x, y); e = E(x + from * e[0] * .75, y + from * e[1] * .75); x += from * e[0] * 1.5; y += from * e[1] * 1.5; p.push([x, y]); }
        i = Math.round(p.length * (Math.hypot(x - X - from * a, y - Y) > 9 ? .62 : .5)); e = E(p[i][0], p[i][1]);
        return P('M' + p.map(function (q) { return D(q[0], q[1]); }).join('L'), { s: 'g4', w: 1.5 }) + tip(p[i][0] + 2.5 * e[0], p[i][1] + 2.5 * e[1], Math.atan2(e[1], e[0]), 'g4', 5.5);
      }
      map([2, 3.4], function (k) { map([1, -1], function (g) { s += C(X + g * a * (k * k + 1) / (k * k - 1), Y, 2 * a * k / (k * k - 1), { s: 'mute', w: .9, f: 'none' }); return ''; }); return ''; });
      s += line(X, 12, X, 116, 'mute', 1.2) + map([0, .5, -.5, 1.02, -1.02, 1.6, -1.6, 2.3, -2.3, Math.PI], function (t) { return trace(t, 1); }) + map([1.6, -1.6, 2.3, -2.3, Math.PI], function (t) { return trace(Math.PI - t, -1); });
      return s + C(X - a, Y, 9, { f: 'a', s: 'card', w: 1.6 }) + C(X + a, Y, 9, { f: 'g5', s: 'card', w: 1.6 }) + P(D('M', X - a - 4, Y, 'h8M', X - a, Y - 4, 'v8M', X + a - 4, Y, 'h8'), { s: 'card', w: 2 });
    },
    'phys-rays': function () {   // thấu kính hội tụ: vật, ba tia, ảnh thật ngược chiều
      var Y = 62, L = 96, f = 29, o = 66, h = 30, di = f * o / (o - f), hi = h * di / o, x = L - o, e = 186;
      function out(y) { return Y + y + (hi - y) / di * (e - L); }
      function ray(y) { return P(D('M', x, Y - h, 'L', L, Y + y, 'L', e, out(y)), { s: 'g4', w: 1.5 }); }
      return line(14, Y, 186, Y, 'axis', 1.1) + P(D('M', L, 12, 'Q', L + 17, Y, L, 112, 'Q', L - 17, Y, L, 12, 'Z'), { f: 'g1', s: 'g3', w: 1.4 }) + ray(-h) + ray(0) + ray(hi) +
        tip((x + L) / 2 + 3, Y - h, 0, 'g4') + tip((x + L) / 2 + 3, Y - h / 2 + 1.4, Math.atan2(h, o), 'g4') + map([-f, f], function (v) { return dot(L + v, Y, 3, 'ink'); }) +
        arrow(x, Y, x, Y - h, 'g5', 3, 8) + arrow(L + di, Y, L + di, Y + hi, 'a', 3, 8);
    },
    'phys-wave': function () {   // sóng dừng: đường bao, sóng tổng ở một lúc, nút, một điểm bụng
      var a = 14, b = 186, l = (b - a) / 4, A = 44, Y = 64;
      function e(s) { return function (x) { return Y - s * A * Math.sin(Math.PI * (x - a) / l); }; }
      var env = curve(function (x) { return Y - A * Math.abs(Math.sin(Math.PI * (x - a) / l)); }, a, b, 96), dn = curve(function (x) { return Y + A * Math.abs(Math.sin(Math.PI * (x - a) / l)); }, a, b, 96), px = a + 1.5 * l;
      return P(env + 'Z' + dn + 'Z', { f: 'g1' }) + P(env, { s: 'g3', w: 1.1, da: '3 3' }) + P(dn, { s: 'g3', w: 1.1, da: '3 3' }) + line(a, Y, b, Y, 'axis') + P(curve(e(.32), a, b, 80), { s: 'g3', w: 1.4 }) + P(curve(e(.72), a, b, 80), { s: 'g4', w: 2.5 }) +
        line(px, Y - A - 4, px, Y + A + 4, 'ink', 1, '3 3') + map([1, 2, 3], function (i) { return ring(a + i * l, Y, 3.6, 'ink'); }) + halo(px, e(.72)(px), 5.2);
    }
  };
});
