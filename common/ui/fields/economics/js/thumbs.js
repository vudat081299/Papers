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
        P(D('M', x0 + q, a, 'L', x0 + qe, y(qe), 'L', x0 + q, b, 'Z'), { f: 'mute', fo: .75 }) +
        P(D('M', x0, a, 'H', x0 + q, 'M', x0, b, 'H', x0 + q, 'V', y1), { s: 'ink', w: .9, da: '2.5 2.5' }) + P(D('M', x0, y(0, 1), 'L', x0 + 146, y(146, 1)), { s: 'a', w: 2.3 }) + P(D('M', x0, y(0), 'L', x0 + 146, y(146)), { s: 'g4', w: 2.3 }) +
        P(D('M', x0 + q, a, 'V', b), { s: 'alt', w: 2.6 }) + d.dot(x0 + q, a, 3.4, 'g4') + d.dot(x0 + q, b, 3.4, 'a') + C(x0 + qe, y(qe), 3.6, { f: 'card', s: 'ink', w: 1.4 }) +
        map([a, b], function (v) { return tb(14, v, 8, 'ink', 2.4); }) + tb(x0 + q - 5, y1 + 7, 10, 'ink', 2.4);
    },
    'econ-ppf': function () {   // đường giới hạn cong, bậc thang chi phí cơ hội, một điểm bên trong
      var x0 = 26, y1 = 106, X = 138, Y = 84;
      function y(x) { return y1 - Y * Math.sqrt(1 - Math.pow((x - x0) / X, 2)); }
      var d1 = d.curve(y, x0, x0 + X, 90), a = 92, b = 128;
      return P(D('M', x0, 12, 'V', y1, 'H', 186), { s: 'axis', w: 1 }) + P(d.under(d1, x0, x0 + X, y1), { f: d.fade('g4', .3, .05) }) + P(D('M', x0, y(a), 'H', a, 'V', y1), { s: 'ink', w: .9, da: '2.5 2.5' }) +
        P(d1, { s: 'g4', w: 2.4 }) + d.arrow(a, y(a), a, y(b), 'ink', 1.5, 5) + d.arrow(a, y(b), b, y(b), 'ink', 1.5, 5) + tb(a - 17, (y(a) + y(b)) / 2 + 1, 12, 'ink') + tb(a + 11, y(b) + 7, 13, 'ink') + d.halo(a, y(a), 4.8) +
        C(58, 78, 3.6, { f: 'card', s: 'g4', w: 1.6 }) + tb(x0 + 60, y1 + 7, 14, 'ink', 2.4) + tb(12, 60, 9, 'ink', 2.4);
    },
    'econ-costs': function () {   // MC cắt ATC ở đáy, giá, phần lãi (cùng công thức với bản chạy)
      function X(q) { return 26 + q * 5.6; } function Y(v) { return 106 - v * 1.95; }
      function f(fn, a, b) { return d.curve(function (x) { return Y(fn((x - 26) / 5.6)); }, X(a), X(b), 60); }
      function avc(q) { return 12 - .9 * q + .04 * q * q; } function atc(q) { return 120 / q + avc(q); } function mc(q) { return 12 - 1.8 * q + .12 * q * q; }
      return P(D('M', 26, 12, 'V', 106, 'H', 186), { s: 'axis', w: 1 }) + R(26, Y(24), X(20) - 26, Y(16) - Y(24), 0, { f: 'g2', fo: .75 }) + P(D('M', X(20), Y(24), 'V', 106), { s: 'ink', w: .9, da: '2.5 2.5' }) +
        P(f(avc, 0, 28), { s: 'g3', w: 1.5, da: '4 3' }) + P(f(atc, 2.83, 28), { s: 'g4', w: 2.3 }) + P(D('M', 26, Y(24), 'H', X(28)), { s: 'alt', w: 2 }) + P(f(mc, 0, 25.8), { s: 'a', w: 2.3 }) +
        d.dot(X(20), Y(16), 3.2, 'g4') + d.halo(X(20), Y(24), 4.6, 'alt') + tb(X(20) - 5, 113, 10, 'ink', 2.4) + tb(14, Y(24), 8, 'ink', 2.4);
    }
  };
});
