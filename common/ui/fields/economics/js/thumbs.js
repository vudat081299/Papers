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
    }
  };
});
