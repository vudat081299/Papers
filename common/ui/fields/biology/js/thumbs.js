/* fields/biology/js/thumbs.js — hình thu nhỏ của các component Biology, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, map = d.map, rep = d.rep;
  return {
    'bio-cell': function () {   // tế bào động vật: màng, nhân, ER, ty thể san hô
      function mi(x, y, a, L) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ')">' + R(-L / 2, -7.5, L, 15, 7.5, { f: 'a' }) + R(-L / 2 + 2.2, -5.3, L - 4.4, 10.6, 5.3, { f: 'a1' }) + rep(3, function (i) { return P(D('M', -L / 4 + i * L / 4, i % 2 ? -4.6 : 4.6, 'V', i % 2 ? 1.6 : -1.6), { s: 'a', w: 1.8 }); }) + '</g>'; }
      return P('M28 66C26 34 58 14 100 13S176 32 174 64S146 116 100 115S30 98 28 66Z', { f: 'g1', s: 'g3', w: 3.4 }) +
        map([[34, 1.35], [40, 1.2]], function (r) { return P(D('M', 88 + r[0] * Math.cos(Math.PI - r[1]), 63 + r[0] * Math.sin(Math.PI - r[1]), 'A', r[0], r[0], 0, 0, 1, 88 + r[0] * Math.cos(Math.PI + r[1]), 63 - r[0] * Math.sin(r[1])), { s: 'g3', w: 3 }); }) +
        C(88, 63, 26, { f: 'g2', s: 'g4', w: 2.2 }) + C(94, 58, 8.5, { f: 'g4' }) + mi(135, 38, 18, 32) + mi(142, 88, -34, 32) + mi(58, 98, 16, 24) +
        rep(4, function (i) { return P(D('M', 128 + i * 5.5, 56 - i * .6, 'q', 6, 7, 0, 15), { s: 'g4', w: 2 }); }) + d.halo(110, 98, 4.6);
    },
    'bio-punnett': function () {   // Aa × Aa: ba ô ngọc, một ô san hô, thanh tỉ lệ 3 : 1
      function big(x, y, c) { return P(D('M', x - 6, y + 6, 'L', x, y - 7, 'L', x + 6, y + 6, 'M', x - 3.6, y + 1.6, 'H', x + 3.6), { s: c, w: 1.8 }); }
      function low(x, y, c) { return C(x - .6, y + 2, 4, { s: c, w: 1.8 }) + P(D('M', x + 3.6, y - 2, 'V', y + 6), { s: c, w: 1.8 }); }
      var s = map([0, 1], function (i) { return card(48 + i * 40, 12, 36, 17, 4) + card(26, 33 + i * 40, 18, 36, 4) + (i ? low(106, 20, 'axis') + low(35, 91, 'axis') : big(66, 20.5, 'ink') + big(35, 51, 'ink')); });
      s += map([[0, 0], [1, 0], [0, 1], [1, 1]], function (c) {
        var x = 48 + c[0] * 40, y = 33 + c[1] * 40, rr = c[0] && c[1];
        return R(x, y, 36, 36, 5, { f: rr ? 'a1' : c[0] || c[1] ? 'g1' : 'g2', s: rr ? 'a' : 'g3', w: 1.2 }) + (rr ? low(x + 10, y + 17, 'a') : big(x + 10.5, y + 18, 'g5')) + (c[0] || c[1] ? low(x + 26, y + 17, rr ? 'a' : 'g5') : big(x + 26, y + 18, 'g5'));
      });
      return s + rep(4, function (i) { return R(146, 34 + i * 19, 30, 16, 4, { f: i < 3 ? 'g3' : 'a' }); });
    },
    'bio-pedigree': function () {   // ba thế hệ: một nam mắc bệnh, mẹ mang gene
      function sq(x, y, on) { return R(x - 7, y - 7, 14, 14, 1.5, { f: on ? 'g4' : 'card', s: on ? 'g4' : 'g5', w: 1.8 }); }
      function ci(x, y, on, dot) { return C(x, y, 7.5, { f: on ? 'g4' : 'card', s: on ? 'g4' : 'g5', w: 1.8 }) + (dot ? C(x, y, 3, { f: 'a' }) : ''); }
      return P('M82 22H118M100 22V44M46 44H154M46 44V63M100 44V63M154 44V63M100 63H128M114 63V86M86 86H142M86 86V105M114 86V105M142 86V105', { s: 'axis', w: 1.6 }) +
        sq(82, 22) + ci(118, 22, 0, 1) + sq(46, 63, 1) + ci(100, 63, 0, 1) + sq(128, 63) + ci(154, 63) + ci(86, 105) + sq(114, 105) + sq(142, 105, 1);
    },
    'bio-sequence': function () {   // bốn codon: chữ base là vạch, mRNA là dải, amino acid là chip; một codon đổi
      return map([0, 1, 2, 3], function (i) {
        var x = 20 + i * 41, on = i === 2;
        return (on ? R(x - 3, 13, 41, 102, 7, { f: 'card', s: 'g3', w: 1.4 }) : '') +
          rep(3, function (k) { var m = on && k === 1; return R(x + 1 + k * 11.6, 22, 9, 14, 2.5, { f: m ? 'a' : 'g4' }) + R(x + 1 + k * 11.6, 41, 9, 14, 2.5, { f: m ? 'a1' : 'mute' }); }) +
          R(x, 63, 35, 14, 4, { f: 'g1', s: 'g2', w: 1 }) + tb(x + 7, 70, 21, on ? 'a' : 'g4') + R(x, 89, 35, 18, 9, { f: on ? 'a1' : 'g2', s: on ? 'a' : 'g3', w: 1.4 }) + tb(x + 9, 98, 17, on ? 'a' : 'g5');
      });
    },
    'bio-codons': function () {   // bốn cột bốn hàng, mỗi ô bốn codon; một họ codon san hô
      return rep(3, function (r) { return rep(4, function (c) {
        var x = 16 + c * 43, y = 14 + r * 34, hot = r === 1 && c === 1, cool = (r + c) % 3 === 2;
        return card(x, y, 39, 30, 5) + rep(3, function (k) { return R(x + 4, y + 4 + k * 7.8, 31, 5.8, 2, { f: hot ? 'a' : cool ? 'mute' : k === 2 && r === 0 && c === 3 ? 'g5' : 'g2' }); });
      }); });
    },
    'bio-phylo': function () {   // cây sáu ngọn; đường nối hai loài san hô, tổ tiên chung là chấm to
      var y = [18, 38, 58, 78, 98];
      return P('M16 40H30M30 18V62M30 18H150M30 62H58M58 38V80M58 38H150M58 80H86', { s: 'g4', w: 2.4 }) + P('M116 78V58H150M86 80V68M86 80V98', { s: 'g4', w: 2.4 }) +
        P('M150 78H116V68H86V98H150', { s: 'a', w: 3.6 }) + C(30, 40, 3.6, { f: 'card', s: 'g4', w: 1.8 }) + C(58, 62, 3.6, { f: 'card', s: 'g4', w: 1.8 }) +
        map(y, function (v, i) { var on = i > 2; return C(150, v, 4, { f: on ? 'a' : 'g4', s: 'card', w: 1.4 }) + tb(159, v, [26, 20, 25, 27, 18][i], on ? 'a' : 'ink'); }) + d.halo(86, 82, 5.4);
    },
    'bio-cycle': function () {   // vòng hai màu: 2n ngọc, n san hô; năm giai đoạn
      function at(t) { var a = -Math.PI / 2 + t / 5 * 2 * Math.PI; return [100 + 62 * Math.cos(a), 64 + 42 * Math.sin(a)]; }
      function arc(a, b, c) { var p = at(a), q = at(b); return P(D('M', p[0], p[1], 'A', 62, 42, 0, b - a > 2.5 ? 1 : 0, 1, q[0], q[1]), { s: c, w: 5 }); }
      return arc(3.5, 5.5, 'g3') + arc(.5, 3.5, 'a') + map([0, 1, 2, 3, 4], function (i) { var p = at(i), n = i > 0 && i < 4; return R(p[0] - 19, p[1] - 9, 38, 18, 9, { f: i ? 'card' : 'g1', s: n ? 'a' : 'g4', w: 1.8 }) + C(p[0] - 10.5, p[1], 2.8, { f: n ? 'a' : 'g4' }) + tb(p[0] - 4, p[1], 16, 'ink'); }) + tb(82, 60, 36, 'ink') + tb(90, 70, 20, 'mute');
    },
    'bio-foodweb': function () {   // bốn bậc, dây đi từ dưới lên; một loài đang chọn
      function pill(x, y, w, k) { return R(x - w / 2, y - 8, w, 16, 8, { f: k === 'on' ? 'g4' : k === 'by' ? 'a1' : k === 'food' ? 'g2' : 'card', s: k === 'by' ? 'a' : k ? 'g4' : 'g3', w: 1.4 }) + tb(x - w / 4, y, w / 2, k === 'on' ? 'card' : k === 'by' ? 'a' : 'g5'); }
      function up(x1, y1, x2, y2, c, w) { var m = (y1 + y2) / 2; return P(D('M', x1, y1, 'C', x1, m, x2, m, x2, y2), { s: c, w: w || 1.6 }); }
      return up(56, 100, 60, 78, 'axis') + up(60, 62, 44, 50, 'axis') + up(44, 34, 88, 28, 'axis') + up(62, 100, 128, 78, 'g4', 2.6) + up(140, 100, 136, 78, 'g4', 2.6) + up(126, 62, 52, 50, 'a', 2.6) + up(132, 62, 104, 50, 'a', 2.6) + up(138, 62, 160, 50, 'a', 2.6) + up(160, 34, 112, 28, 'axis') + up(104, 34, 100, 28, 'axis') +
        pill(100, 20, 46) + pill(44, 42, 40, 'by') + pill(104, 42, 40, 'by') + pill(160, 42, 40, 'by') + pill(60, 70, 40) + pill(132, 70, 46, 'on') + pill(58, 108, 46, 'food') + pill(140, 108, 40, 'food');
    },
    'bio-taxa': function () {   // bậc chung vắt qua ba cột, tách dần xuống dưới
      return map([0, 1, 2], function (i) { return tb(52 + i * 47, 18, 26, 'ink') + rep(4, function (k) { return R(52 + i * 47 + k * 9.4, 25, 7.6, 6, 1.5, { f: k === [2, 1, 0][i] ? (i < 2 ? 'a' : 'g4') : 'mute' }); }); }) +
        rep(5, function (r) { var y = 38 + r * 16; return tb(16, y + 6, 24, 'mute') +
          map(r < 2 ? [[0, 3, 1]] : r < 4 ? [[0, 2, 1], [2, 1, 0]] : [[0, 1, 0], [1, 1, 0], [2, 1, 0]], function (c) { var x = 48 + c[0] * 47, w = c[1] * 47 - 4; return R(x, y, w, 12.5, 3.5, { f: c[2] ? 'g2' : 'card', s: c[2] ? 'g3' : 'edge', w: 1.2 }) + tb(x + w / 2 - 9, y + 6.2, 18, c[2] ? 'g5' : 'ink'); }); });
    }
  };
});
