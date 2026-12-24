/* fields/history/js/thumbs.js — hình thu nhỏ của các component History, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, map = d.map, rep = d.rep;
  return {
    'hist-timeline': function () {   // ba làn: khoảng là thanh, mốc là chấm; mốc đang chọn dóng lên trục
      var y = [34, 63, 92];
      return map(y, function (v) { return R(14, v, 172, 25, 6, { f: 'grid', fo: .6 }); }) + P('M14 21H186', { s: 'axis', w: 1 }) +
        map([30, 62, 126, 158], function (x) { return P(D('M', x, 21, 'V', 117), { s: 'grid', w: .9 }) + P(D('M', x, 18, 'v3'), { s: 'axis' }) + tb(x - 6, 14, 12, 'mute', 2.4); }) +
        P('M94 21V117', { s: 'a', w: 1.3, da: '3 2.5' }) + C(94, 21, 3, { f: 'a' }) +
        R(22, 40, 46, 13, 4.5, { f: 'g2', s: 'g3' }) + tb(28, 46.5, 24, 'g5') + R(112, 40, 62, 13, 4.5, { f: 'g2', s: 'g3' }) + tb(118, 46.5, 34, 'g5') +
        d.dot(34, 75.5, 4.2) + tb(42, 75.5, 26, 'ink') + d.halo(94, 75.5, 4.6) + tb(105, 75.5, 32, 'ink') +
        R(50, 98, 84, 13, 4.5, { f: 'g3', fo: .75, s: 'g4' }) + tb(56, 104.5, 30, 'g5') + d.dot(154, 104.5, 4.2) + tb(162, 104.5, 17, 'ink');
    }
  };
});
