/* fields/economics/js/thumbs.js — hình thu nhỏ của các component Economics, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, map = d.map;
  return {
    'econ-market': function () {   // cung, cầu, thuế: hai thặng dư, phần thuế, tam giác mất đi
      var x0 = 26, y1 = 106;
      function y(q, s) { return s ? 100 - q * .56 : 18 + q * .56; }   // q tính theo px từ gốc
      var q = 46, qe = 73.2, a = y(q), b = y(q, 1);
      return P(D('M', x0, 12, 'V', y1, 'H', 186), { s: 'axis', w: 1 }) +
        P(D('M', x0, y(0), 'L', x0 + q, a, 'H', x0, 'Z'), { f: 'g2', fo: .8 }) + P(D('M', x0, y(0, 1), 'L', x0 + q, b, 'H', x0, 'Z'), { f: 'a1' }) + R(x0, a, q, b - a, 0, { f: 'alt-soft' }) +
        P(D('M', x0 + q, a, 'L', x0 + qe, y(qe), 'L', x0 + q, b, 'Z'), { f: 'mute', fo: .3 }) + map([5, 10, 15, 20], function (i) { var t = 27.2 - i, h = (b - a) / 2 * t / 27.2, m = y(qe); return P(D('M', x0 + q + i - 3, m + h, 'L', x0 + q + i + Math.min(3, t - 3), m - h * .8), { s: 'ink', w: .9 }); }) +
        P(D('M', x0, a, 'H', x0 + q, 'M', x0, b, 'H', x0 + q, 'V', y1), { s: 'ink', w: .9, da: '2.5 2.5' }) + P(D('M', x0, y(0, 1), 'L', x0 + 146, y(146, 1)), { s: 'a', w: 2.3 }) + P(D('M', x0, y(0), 'L', x0 + 146, y(146)), { s: 'g4', w: 2.3 }) +
        P(D('M', x0 + q, a, 'V', b), { s: 'alt', w: 2.6 }) + d.dot(x0 + q, a, 3.4, 'g4') + d.dot(x0 + q, b, 3.4, 'a') + C(x0 + qe, y(qe), 3.6, { f: 'card', s: 'ink', w: 1.4 }) +
        map([a, b], function (v) { return tb(14, v, 8, 'ink', 2.4); }) + tb(x0 + q - 5, y1 + 7, 10, 'ink', 2.4);
    },
    'econ-ppf': function () {   // đường giới hạn cong, bậc thang chi phí cơ hội, một điểm bên trong
      var x0 = 26, y1 = 106, X = 138, Y = 84;
      function y(x) { return y1 - Y * Math.sqrt(1 - Math.pow((x - x0) / X, 2)); }
      var d1 = d.curve(y, x0, x0 + X, 90), a = 92, b = 128;
      return P(D('M', x0, 12, 'V', y1, 'H', 186), { s: 'axis', w: 1 }) + P(d.under(d1, x0, x0 + X, y1), { f: d.fade('g4', .3, .05) }) + P(D('M', x0, y(a), 'H', a, 'V', y1), { s: 'ink', w: .9, da: '2.5 2.5' }) +
        P(d1, { s: 'g4', w: 2.4 }) + d.arrow(a, y(a), a, y(b), 'ink', 1.5, 5) + d.arrow(a, y(b), b, y(b), 'ink', 1.5, 5) + tb(a - 17, (y(a) + y(b)) / 2 + 1, 12, 'ink') + tb(a + 11, y(b) + 7, 13, 'ink') + d.halo(a, y(a), 4.8, 'g4') +
        C(58, 78, 3.6, { f: 'card', s: 'g4', w: 1.6 }) + tb(x0 + 60, y1 + 7, 14, 'ink', 2.4) + tb(12, 60, 9, 'ink', 2.4);
    },
    'econ-costs': function () {   // MC cắt ATC ở đáy, giá, phần lãi (cùng công thức với bản chạy)
      function X(q) { return 26 + q * 5.6; } function Y(v) { return 106 - v * 1.95; }
      function f(fn, a, b) { return d.curve(function (x) { return Y(fn((x - 26) / 5.6)); }, X(a), X(b), 60); }
      function avc(q) { return 12 - .9 * q + .04 * q * q; } function atc(q) { return 120 / q + avc(q); } function mc(q) { return 12 - 1.8 * q + .12 * q * q; }
      return P(D('M', 26, 12, 'V', 106, 'H', 186), { s: 'axis', w: 1 }) + R(26, Y(24), X(20) - 26, Y(16) - Y(24), 0, { f: 'g2', fo: .75 }) + P(D('M', X(20), Y(24), 'V', 106), { s: 'ink', w: .9, da: '2.5 2.5' }) +
        P(f(avc, 0, 28), { s: 'g3', w: 1.5, da: '4 3' }) + P(f(atc, 2.83, 28), { s: 'g4', w: 2.3 }) + P(D('M', 26, Y(24), 'H', X(28)), { s: 'alt', w: 2 }) + P(f(mc, 0, 25.8), { s: 'a', w: 2.3 }) +
        d.dot(X(20), Y(16), 3.2, 'g4') + d.halo(X(20), Y(24), 4.6, 'alt') + tb(X(20) - 5, 113, 10, 'ink', 2.4) + tb(14, Y(24), 8, 'ink', 2.4);
    },
    'econ-payoff': function () {   // ma trận 2 × 2, ô chia chéo, một ô Nash
      var x0 = 52, y0 = 28, w = 62, h = 41, g = 5, best = [[1, 0], [0, 1]];
      function cell(r, c) {
        var x = x0 + c * (w + g), y = y0 + r * (h + g), nash = r && c;
        return d.card(x, y, w, h, 5) + P(D('M', x + 1, y + 2, 'V', y + h - 5, 'Q', x + 1, y + h - 1, x + 5, y + h - 1, 'H', x + w - 2, 'Z'), { f: 'g1', fo: .75 }) + P(D('M', x + 2, y + 1, 'L', x + w - 2, y + h - 1), { s: 'edge', w: 1 }) +
          (r ? R(x + 6, y + h - 16, 20, 10, 5, { f: 'g3' }) + tb(x + 11, y + h - 11, 10, 'card', 2.6) : tb(x + 9, y + h - 11, 13, 'g4')) + (c ? R(x + w - 26, y + 6, 20, 10, 5, { f: 'a' }) + tb(x + w - 21, y + 11, 10, 'card', 2.6) : tb(x + w - 22, y + 11, 13, 'a')) +
          (nash ? R(x, y, w, h, 5, { s: 'alt', w: 2.4 }) : '');
      }
      return tb(x0 + 20, 18, 22, 'a') + tb(x0 + w + g + 20, 18, 22, 'a') + tb(20, y0 + h / 2, 24, 'g4') + tb(20, y0 + h * 1.5 + g, 24, 'g4') + map([[0, 0], [0, 1], [1, 0], [1, 1]], function (q) { return cell(q[0], q[1]); });
    },
    'econ-lorenz': function () {   // đường chéo, đường Lorenz, vùng A
      var x0 = 46, y1 = 110, W = 116, H = 94, L = [0, .03, .112, .252, .477, 1];
      function X(i) { return x0 + W * i / 5; } function Y(v) { return y1 - H * v; }
      var ln = 'M' + L.map(function (v, i) { return D(X(i), Y(v)); }).join('L');
      return map([1, 2, 3, 4], function (i) { return P(D('M', X(i), y1, 'V', y1 - H, 'M', x0, Y(i / 5), 'H', x0 + W), { s: 'grid', w: .8 }); }) + P(ln + 'Z', { f: d.fade('g3', .55, .2) }) + P(D('M', x0, y1 - H, 'V', y1, 'H', x0 + W), { s: 'axis', w: 1 }) +
        P(D('M', x0, y1, 'L', x0 + W, y1 - H), { s: 'ink', w: 1.2, da: '3.5 3' }) + P(ln, { s: 'g4', w: 2.4 }) + map([1, 3, 4], function (i) { return d.dot(X(i), Y(L[i]), 3.2, 'g4'); }) + P(D('M', x0, Y(L[2]), 'H', X(2), 'V', y1), { s: 'ink', w: .9, da: '2.5 2.5' }) + d.halo(X(2), Y(L[2]), 4.6, 'g4') + tb(30, y1 - H + 2, 10, 'ink', 2.4) + tb(30, Y(L[2]), 10, 'ink', 2.4);
    },
    'econ-statement': function () {   // các dòng, thác nước, hai dòng tổng
      var rows = [[0, 40, 0, 58, 'g3'], [0, 48, 24, 34, 'a'], [1, 32, 0, 24, 'g4'], [0, 30, 12, 12, 'a'], [0, 24, 7, 5, 'a'], [1, 38, 0, 7, 'g4']];
      return d.card(18, 14, 164, 100, 7) + map(rows, function (r) {
        var y = 25 + rows.indexOf(r) * 15.6, t = r[0];
        return (t ? P(D('M', 144, y - 7.6, 'H', 174), { s: 'ink', w: .9 }) : '') + tb(t ? 26 : 30, y, r[1], t ? 'ink' : 'mute', t ? 3.4 : 2.8) + R(82 + r[2], y - 3.6, r[3], 7.2, 1.6, { f: r[4], fo: r[4] === 'a' ? .75 : 1 }) + tb(t ? 150 : 153, y, t ? 22 : 19, t ? 'ink' : 'mute', t ? 3.4 : 2.8);
      }) + P(D('M', 82, 18, 'V', 110), { s: 'axis', w: 1 }) + P(D('M', 146, 109.4, 'H', 174, 'M', 146, 111.4, 'H', 174), { s: 'ink', w: .8 });
    },
    'econ-cashflow': function () {   // tiền ra ở mốc 0, tiền vào các năm, dời về hôm nay
      var y = 74, x = [32, 65, 98, 131, 164];
      return R(18, 16, 28, 98, 6, { f: 'alt-soft', s: 'alt', w: .9, da: '3 3' }) + P(D('M', 20, y, 'H', 180), { s: 'ink', w: 1.2 }) + R(24, y, 16, 32, 2, { f: 'a1' }) + d.arrow(32, y, 32, 106, 'a', 2.1, 7) +
        map([1, 2, 3, 4], function (i) { var h = 26 * Math.pow(.86, i); return R(x[i] - 8, y - h, 16, h, 2, { f: 'g2' }) + d.arrow(x[i], y, x[i], y - 30, 'g4', 2.1, 7) + tb(x[i] - 4, y + 9, 8, 'ink', 2.4); }) +
        P(D('M', 164, 38, 'C', 160, 16, 44, 14, 33, 52), { s: 'alt', w: 1.5, da: '4 3', k: 'k-th-flow' }) + C(32, 56, 3.8, { f: 'alt', s: 'card', w: 1.4 });
    },
    'econ-circular': function () {   // bốn khu vực, tiền vòng ngoài, hàng vòng trong
      function box(x, y, c) { return d.card(x - 21, y - 9, 42, 18, 5) + tb(x - 12, y, 24, c || 'ink'); }
      function arc(a, t, c, da) { return P(a, da ? { s: c, w: 1.5, da: '4 3', k: 'k-th-flow' } : { s: c, w: 2.1 }) + d.tip(t[0], t[1], t[2], c, 6); }
      return arc(D('M', 164, 52, 'Q', 158, 26, 126, 21), [122, 20, 3.3], 'g4') + arc(D('M', 78, 20, 'Q', 44, 26, 37, 49), [36, 53, 1.8], 'g4') + arc(D('M', 36, 76, 'Q', 42, 102, 74, 107), [78, 108, .16], 'g4') + arc(D('M', 122, 108, 'Q', 156, 102, 163, 79), [164, 75, -1.35], 'g4') +
        arc(D('M', 114, 32, 'L', 140, 50), [144, 53, .64], 'a', 1) + arc(D('M', 56, 53, 'L', 82, 35), [86, 32, -.64], 'a', 1) + arc(D('M', 86, 96, 'L', 60, 78), [56, 75, 3.78], 'a', 1) + arc(D('M', 144, 75, 'L', 118, 93), [114, 96, 2.5], 'a', 1) +
        box(100, 21) + box(37, 64, 'g4') + box(163, 64, 'g4') + box(100, 107);
    }
  };
});
