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
    },
    'lang-parallel': function () {   // hai cột, ba câu; một cặp cụm san hô nối nhau, một cặp ngọc
      return card(14, 13, 80, 102, 7) + card(106, 13, 80, 102, 7, 'g1', 'g2') +
        map([[27, [30, 26], [24, 34]], [63, [22, 34], [36, 20]], [97, [36, 18], [18, 38]]], function (r, i) {
          return run(23, r[0], [[r[1][0]], [r[1][1]]]) + tb(23, r[0] + 9, 40 + i * 6, 'mute') + run(115, r[0], [[r[2][0]], [r[2][1]]]) + tb(115, r[0] + 9, 52 - i * 7, 'mute') + (i < 2 ? P(D('M', 23, r[0] + 18, 'H', 85, 'M', 115, r[0] + 18, 'H', 177), { s: 'grid', w: 1 }) : ''); }) +
        P('M83 63C98 63 101 63 113 63', { s: 'a', w: 1.8 }) + R(46, 57.5, 38, 11, 3, { f: 'a1', s: 'a', w: 1.2 }) + tb(50, 63, 30, 'a') + R(113, 57.5, 40, 11, 3, { f: 'a1', s: 'a', w: 1.2 }) + tb(117, 63, 32, 'a') + P('M23 32.500H53M145 32.500H175', { s: 'g3', w: 1.6 });
    },
    'lang-annotated': function () {   // bốn dòng thơ, ba chỗ gạch chân khác kiểu, ba lời giải bên phải
      function n(x, y, c) { return C(x, y, 5, { f: 'card', s: c, w: 1.6 }) + C(x, y, 1.5, { f: c }); }
      return run(16, 28, [[24], [14], [30]]) + run(16, 52, [[18], [26], [24]]) + run(16, 76, [[30], [12], [20]]) + run(16, 100, [[14], [34], [22]]) +
        R(56, 21, 34, 13, 3, { f: 'a1' }) + tb(58, 28, 30, 'a') + P('M56 35H90', { s: 'a', w: 2, da: '4 2.500' }) + P('M38 59H64', { s: 'g4', w: 2 }) + P('M34 107H68M34 110H68', { s: 'g3', w: 1.3 }) +
        P('M91 28C98 28 98 26 104 26', { s: 'a', w: 1.4 }) + card(104, 13, 82, 31, 6, 'card', 'a') + n(114, 23, 'a') + tb(123, 23, 30, 'ink') + tb(123, 31, 54, 'mute') + tb(123, 37, 40, 'mute') +
        map([[50, 'g4', 24], [85, 'g3', 34]], function (r) { return card(104, r[0], 82, 30, 6) + n(114, r[0] + 10, r[1]) + tb(123, r[0] + 10, r[2], 'ink') + tb(123, r[0] + 18, 50, 'mute') + tb(123, r[0] + 24, 36, 'mute'); });
    },
    'lang-verse': function () {   // hai cặp lục bát: dấu B T, dây vần san hô
      var y = [32, 57, 82, 107], x0 = [28, 28, 28, 28], rh = [[0, 5], [1, 5], [1, 7], [2, 5], [3, 5]], X = function (k) { return 18 + k * 21.4; };
      function key(i, k) { return rh.some(function (r) { return r[0] === i && r[1] === k; }); }
      function wire(a, b) { var x1 = X(a[1]) + 7.5, x2 = X(b[1]) + 7.5, y1 = y[a[0]] + 5, y2 = y[b[0]] - 5; return P(D('M', x1, y1, 'C', x1, y1 + 9, x2, y2 - 9, x2, y2), { s: 'a', w: 2 }); }
      return wire(rh[0], rh[1]) + wire(rh[2], rh[3]) + wire(rh[3], rh[4]) + map(y, function (v, i) { return rep(i % 2 ? 8 : 6, function (k) {
        var on = key(i, k); return (on ? R(X(k) - 1.5, v - 5.5, 18, 11, 3, { f: 'a1', s: 'a', w: 1.2 }) : '') + tb(X(k) + (on ? 1.5 : 0), v, on ? 12 : 15, on ? 'a' : 'ink', 3.4) + (k % 2 ? C(X(k) + 7.5, v - 11, k === 3 ? 3 : 2.8, { f: k === 3 ? 'g5' : 'card', s: k === 3 ? 'g5' : 'g4', w: 1.5 }) : ''); }) +
        rep(i % 2 ? 3 : 2, function (k) { return P(D('M', X(k * 2 + 2) - 3.4, v - 7, 'v13'), { s: 'axis', w: 1 }); }); });
    },
    'lang-gloss': function () {   // một từ bốn hình vị, hai hàng thẳng cột, bản dịch dưới cùng
      var c = [[16, 38, 0], [60, 32, 1], [98, 44, 2], [148, 36, 1]];
      return tb(16, 22, 96, 'ink', 6) + map(c, function (m, i) { var hot = m[2] === 2; return card(m[0], 38, m[1], 50, 6, hot ? 'a1' : m[2] ? 'g1' : 'card', hot ? 'a' : m[2] ? 'g3' : 'edge') + tb(m[0] + 7, 52, m[1] - 14, hot ? 'a' : m[2] ? 'g5' : 'ink', 4.4) + P(D('M', m[0] + 5, 63, 'h', m[1] - 10), { s: hot ? 'a' : 'g2', w: 1 }) +
        R(m[0] + 7, 71, m[1] - 14, 7, 2, { f: hot ? 'a' : m[2] ? 'g4' : 'mute' }) + (i ? P(D('M', m[0] - 5, 63, 'h4'), { s: 'axis', w: 1.8 }) : ''); }) + tb(16, 106, 8, 'mute') + run(28, 106, [[34, 'axis'], [22, 'axis'], [44, 'axis']]);
    },
    'lang-tree': function () {   // S → NP VP → V NP; cụm NP cuối sáng san hô, mái tam giác
      function node(x, y, on) { return R(x - 12, y - 7, 24, 14, 7, { f: on ? 'a1' : 'card', s: on ? 'a' : 'g4', w: 1.5 }) + tb(x - 5.500, y, 11, on ? 'a' : 'g5', 3.4); }
      return P('M88 19L46 48M88 19L128 48M46 48V79M128 48L98 78M98 78V104', { s: 'g3', w: 2 }) + P('M128 48L158 78', { s: 'g3', w: 2 }) + P('M158 84L138 104H178Z', { f: 'a1', s: 'a', w: 1.8 }) +
        node(88, 19) + node(46, 48) + node(128, 48) + node(98, 78) + node(158, 78, 1) + tb(32, 86, 28, 'ink', 4) + tb(86, 111, 24, 'ink', 4) + run(138, 112, [[10, 'a'], [26, 'a']], 4);
    },
    'lang-paradigm': function () {   // ba cột, bốn hàng: thân mực, đuôi ngọc, một chỗ bất quy tắc san hô
      return card(14, 13, 172, 102, 7) + tb(56, 25, 26, 'ink', 4) + tb(100, 25, 22, 'ink', 4) + tb(144, 25, 28, 'ink', 4) + P('M20 34H180', { s: 'axis', w: 1.2 }) +
        rep(4, function (r) { var y = 45 + r * 19; return tb(22, y, [16, 12, 20, 15][r], 'mute') + (r < 3 ? P(D('M', 20, y + 9.5, 'H', 180), { s: 'grid', w: 1 }) : '') +
          map([0, 1, 2], function (c) { var x = 56 + c * 44, odd = c === 2 && r < 3, e = [9, 13, 10, 16][r], s = c === 1 ? 12 : 15; return odd ? tb(x, y, 5, 'ink', 4) + R(x + 6.500, y - 5, 10, 10, 2.5, { f: 'a' }) + tb(x + 18, y, 4, 'ink', 4) + R(x + 23.500, y - 5, e, 10, 2.5, { f: 'g2' }) : tb(x, y, s, 'ink', 4) + R(x + s + 1.500, y - 5, e, 10, 2.5, { f: 'g2' }); }); });
    },
    'lang-tones': function () {   // bốn ô thang năm bậc: ngang, lên, gãy (san hô), rơi
      var x = [14, 58, 102, 146], c = ['M20 32H48', 'M64 55L92 32', 'M108 63C114 72 116 78 120 78S130 56 136 42', 'M152 32L180 78'];
      return map(x, function (v, i) { var on = i === 2; return card(v, 22, 40, 66, 6, 'card', on ? 'a' : 'edge') + rep(5, function (k) { return P(D('M', v + 3, 32 + k * 11.5, 'h34'), { s: 'grid', w: 1 }); }) + (on ? '' : P('M' + (v + 6) + ' 63c6 9 8 15 12 15s10-22 16-36', { s: 'a', w: 1.3, da: '1.500 3.500' })) +
        P(c[i], { s: on ? 'a' : 'g4', w: 3.4 }) + tb(v + 9, 99, 22, on ? 'a' : 'ink', 5) + tb(v + 13, 109, 14, 'mute'); });
    }
  };
});
