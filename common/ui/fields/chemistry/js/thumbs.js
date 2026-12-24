/* fields/chemistry/js/thumbs.js — hình thu nhỏ của các component Chemistry, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, map = d.map, rep = d.rep, seq = d.seq;
  return {
    'chem-periodic': function () {   // đúng dáng bảng 18 cột; Fe đang chọn, thẻ chi tiết ở chỗ trống phía trên
      var s = '', q = 9.6, x0 = 14, y0 = 13;
      function cell(r, c, f, y) { return R(x0 + c * q, y0 + r * q + (y || 0), q - 1.4, q - 1.4, 1.8, { f: f }); }
      function has(r, c) { return r === 0 ? c === 0 || c === 17 : r < 3 ? c < 2 || c > 11 : true; }
      seq(7).forEach(function (r) { seq(18).forEach(function (c) { if (has(r, c)) s += cell(r, c, c === 0 && r ? 'a' : c === 1 ? 'a1' : c < 12 ? 'g2' : c === 17 ? 'g5' : c === 16 ? 'g4' : c > 13 && r < 3 || r === 0 ? 'g3' : 'mute'); }); });
      s += rep(2, function (r) { return rep(15, function (c) { return cell(r + 7, c + 2, r ? 'g2' : 'g1', 4); }); });
      return s + R(x0 + 7 * q - 1.6, y0 + 3 * q - 1.6, q + 1.8, q + 1.8, 2.6, { f: 'g3', s: 'ink', w: 1.6 }) + card(44, 12, 22, 25, 4, 'g2', 'g3') + tb(50, 21, 10, 'ink', 5) + tb(51, 30, 8, 'mute', 2) + tb(73, 17, 30, 'ink') + tb(73, 25, 42) + tb(73, 32, 36);
    }
  };
});
