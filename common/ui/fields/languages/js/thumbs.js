/* fields/languages/js/thumbs.js — hình thu nhỏ của các component Languages, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, map = d.map, rep = d.rep;
  /* chuỗi "từ" bằng vạch: [bề rộng, màu] nối nhau, cách 4 */
  function run(x, y, list, h) { return map(list, function (w) { var s = tb(x, y, w[0], w[1] || 'ink', h || 3.4); x += w[0] + 4; return s; }); }
  function speaker(x, y, c) { return P(D('M', x, y - 2.6, 'v5.2h3l4 3.400v-12l-4 3.400z'), { f: c, s: c, w: .8 }) + P(D('M', x + 10, y - 3.4, 'a4.8 4.8 0 0 1 0 6.800M', x + 12.6, y - 6, 'a8.500 8.500 0 0 1 0 12'), { s: c, w: 1.5 }); }
  return {
    'lang-vocab': function () {   // chữ to, chấm trọng âm san hô, phiên âm + loa, hai nghĩa có ví dụ
      return card(14, 13, 172, 102, 8) + tb(26, 29, 52, 'ink', 9) + C(92, 29, 6, { f: 'a' }) + C(104, 29, 3, { f: 'card', s: 'g3', w: 1.5 }) + tb(26, 44, 24, 'g4') + R(118, 21, 56, 20, 10, { f: 'g1' }) + tb(127, 31, 22, 'g5') + speaker(155, 31, 'g4') + P('M26 55H174', { s: 'grid', w: 1 }) +
        map([[66, 44], [92, 58]], function (r) { return C(29.5, r[0], 3, { f: 'g3' }) + tb(39, r[0], r[1], 'ink') + P(D('M', 40, r[0] + 7, 'v11'), { s: 'g2', w: 2 }) + run(47, r[0] + 9.5, [[22], [16, 'g4'], [30]], 2.6) + tb(47, r[0] + 15.5, 48, 'mute', 2.4); });
    }
  };
});
