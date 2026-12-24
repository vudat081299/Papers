/* fields/biology/js/thumbs.js — hình thu nhỏ của các component Biology, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, map = d.map, rep = d.rep;
  return {
    'bio-punnett': function () {   // Aa × Aa: ba ô ngọc, một ô san hô, thanh tỉ lệ 3 : 1
      function big(x, y, c) { return P(D('M', x - 6, y + 6, 'L', x, y - 7, 'L', x + 6, y + 6, 'M', x - 3.6, y + 1.6, 'H', x + 3.6), { s: c, w: 1.8 }); }
      function low(x, y, c) { return C(x - .6, y + 2, 4, { s: c, w: 1.8 }) + P(D('M', x + 3.6, y - 2, 'V', y + 6), { s: c, w: 1.8 }); }
      var s = map([0, 1], function (i) { return card(48 + i * 40, 12, 36, 17, 4) + card(26, 33 + i * 40, 18, 36, 4) + (i ? low(106, 20, 'axis') + low(35, 91, 'axis') : big(66, 20.5, 'ink') + big(35, 51, 'ink')); });
      s += map([[0, 0], [1, 0], [0, 1], [1, 1]], function (c) {
        var x = 48 + c[0] * 40, y = 33 + c[1] * 40, rr = c[0] && c[1];
        return R(x, y, 36, 36, 5, { f: rr ? 'a1' : c[0] || c[1] ? 'g1' : 'g2', s: rr ? 'a' : 'g3', w: 1.2 }) + (rr ? low(x + 10, y + 17, 'a') : big(x + 10.5, y + 18, 'g5')) + (c[0] || c[1] ? low(x + 26, y + 17, rr ? 'a' : 'g5') : big(x + 26, y + 18, 'g5'));
      });
      return s + rep(4, function (i) { return R(146, 34 + i * 19, 30, 16, 4, { f: i < 3 ? 'g3' : 'a' }); });
    }
  };
});
