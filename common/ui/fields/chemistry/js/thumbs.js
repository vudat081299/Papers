/* fields/chemistry/js/thumbs.js — hình thu nhỏ của các component Chemistry, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, dot = d.dot, fade = d.fade, arrow = d.arrow, map = d.map, rep = d.rep, seq = d.seq;
  return {
    'chem-periodic': function () {   // đúng dáng bảng 18 cột; Fe đang chọn, thẻ chi tiết ở chỗ trống phía trên
      var s = '', q = 9.6, x0 = 14, y0 = 13;
      function cell(r, c, f, y) { return R(x0 + c * q, y0 + r * q + (y || 0), q - 2.3, q - 2.3, 1.6, { f: f }); }
      function has(r, c) { return r === 0 ? c === 0 || c === 17 : r < 3 ? c < 2 || c > 11 : true; }
      seq(7).forEach(function (r) { seq(18).forEach(function (c) { if (has(r, c)) s += cell(r, c, c === 0 && r ? 'a' : c === 1 ? 'a1' : c < 12 ? 'g2' : c === 17 ? 'g5' : c === 16 ? 'g4' : c > 13 && r < 3 || r === 0 ? 'g3' : 'mute'); }); });
      s += rep(2, function (r) { return rep(15, function (c) { return cell(r + 7, c + 2, r ? 'g2' : 'g1', 4); }); });
      return s + R(x0 + 7 * q - 1.6, y0 + 3 * q - 1.6, q + 1, q + 1, 2.6, { f: 'g3', s: 'ink', w: 1.6 }) + card(44, 12, 22, 25, 4, 'g2', 'g3') + tb(50, 21, 10, 'ink', 5) + tb(51, 30, 8, 'mute', 2) + tb(73, 17, 30, 'ink') + tb(73, 25, 42) + tb(73, 32, 36);
    },
    'chem-molecule': function () {   // công thức khung của aspirin, đúng toạ độ js/smiles.js xếp ra; nhóm acid đang chọn
      var L = 25, A = [[4.5, -1.73], [4, -.87], [4.5, 0], [3, -.87], [2.5, 0], [3, .87], [2.5, 1.73], [1.5, 1.73], [1, .87], [1.5, 0], [1, -.87], [1.5, -1.73], [0, -.87]].map(function (p) { return [44 + p[0] * L, 64 - p[1] * L]; });
      function to(i, j, a, b) { return D('M', A[i][0] + (A[j][0] - A[i][0]) * a, A[i][1] + (A[j][1] - A[i][1]) * a, 'L', A[i][0] + (A[j][0] - A[i][0]) * b, A[i][1] + (A[j][1] - A[i][1]) * b); }
      function in2(i, j, x, y, k) { function p(q) { return [A[q][0] + (x - A[q][0]) * k, A[q][1] + (y - A[q][1]) * k]; } return D.apply(null, ['M'].concat(p(i), 'L', p(j))); }
      function path(ids) { return 'M' + ids.map(function (i) { return D(A[i][0], A[i][1]); }).join('L'); }
      function big(ids, c) { return '<g stroke-linejoin="round" stroke-linecap="round">' + P(path(ids), { s: c, w: 19 }) + '</g>'; }
      var cx = 44 + 2 * L, cy = 64 - .87 * L;
      return '<g transform="translate(0 6)">' + big([12, 10, 11], 'a1') + big([3, 1, 2], 'g1') + '<g stroke-linecap="round" stroke-linejoin="round">' + P(path([4, 5, 6, 7, 8, 9]) + 'Z' + to(0, 1, 0, 1) + to(1, 3, 0, .72) + to(3, 4, .28, 1) + to(9, 10, 0, 1) + to(10, 12, 0, .72), { s: 'ink', w: 1.9 }) +
        P(in2(4, 5, cx, cy, .2) + in2(6, 7, cx, cy, .2) + in2(8, 9, cx, cy, .2), { s: 'ink', w: 1.6 }) + '<g transform="translate(1.9 1.1)">' + P(to(1, 2, 0, .7), { s: 'ink', w: 1.6 }) + '</g><g transform="translate(-1.9 -1.1)">' + P(to(1, 2, 0, .7), { s: 'ink', w: 1.6 }) + '</g><g transform="translate(1.9 -1.1)">' + P(to(10, 11, 0, .7), { s: 'ink', w: 1.6 }) + '</g><g transform="translate(-1.9 1.1)">' + P(to(10, 11, 0, .7), { s: 'ink', w: 1.6 }) + '</g></g>' +
        map([[2, 'g4'], [3, 'g4'], [11, 'a'], [12, 'a']], function (o) { return C(A[o[0]][0], A[o[0]][1], 4.6, { f: o[1], s: 'card', w: 1.3 }); }) + '</g>';
    },
    'chem-equation': function () {   // bốn chất có số hệ số, mũi tên, ba hàng đếm; hàng giữa còn lệch
      function term(x, a) { return card(x, 14, 32, 40, 5) + tb(x + 7, 25, 18, 'ink', 5) + C(x + 8, 42, 4.2, { f: 'g1' }) + C(x + 24, 42, 4.2, { f: 'g1' }) + tb(x + 14, 42, 4, a || 'g4', 6); }
      function plus(x) { return P(D('M', x - 2.5, 34, 'h5M', x, 31.5, 'v5'), { s: 'axis', w: 1.2 }); }
      function bar(y, l, r) {
        var q = 8.4, bad = l !== r, c = bad ? 'a' : 'g4';
        return R(14, y, 72, 8, 2.5, { f: 'grid' }) + R(114, y, 72, 8, 2.5, { f: 'grid' }) + rep(l, function (i) { return R(86 - (i + 1) * q + 1.3, y, q - 2.4, 8, 1.6, { f: c }); }) + rep(r, function (i) { return R(114 + 1 + i * q, y, q - 2.4, 8, 1.6, { f: c }); }) + R(92, y - 2, 16, 12, 3.5, { f: bad ? 'a1' : 'g1' }) + tb(96, y + 4, 8, 'ink');
      }
      return term(14) + plus(51) + term(56) + d.arrow(92, 34, 108, 34, 'ink', 1.5, 5) + term(112, 'a') + plus(149) + term(154) + bar(68, 3, 3) + bar(85, 8, 6) + bar(102, 7, 7);
    },
    'chem-electrons': function () {   // cấu hình Cr: 3d⁵ 4s¹, sáu electron độc thân màu nhấn; thẻ nguyên tố ở góc
      var q = 14;
      function spin(x, y, up, c) { var t = up ? -1 : 1; return P(D('M', x, y - 4.2 * t, 'V', y + 4.2 * t, 'M', x - 2, y + 2 * t, 'L', x, y + 4.2 * t, 'L', x + 2, y + 2 * t), { s: c, w: 1.4 }); }
      function row(x, y, n, k) { return tb(x - 9, y + 6.5, 6, k ? 'ink' : 'mute', 2.4) + rep(n, function (i) { var a = k > i, b = k > n + i, c = x + i * q; return R(c + 1, y + .5, q - 2.2, 12, 2.4, { f: 'card', s: k ? 'g3' : 'grid', w: 1 }) + (a ? spin(c + (b ? 4.9 : 7), y + 6.5, true, b ? 'g4' : 'a') : '') + (b ? spin(c + 9.4, y + 6.5, false, 'g4') : ''); }); }
      return '<g stroke-linecap="round" stroke-linejoin="round">' + d.arrow(18, 113, 18, 15, 'axis', 1.1, 5) + row(34, 99, 1, 2) + row(34, 74, 1, 2) + row(62, 70, 3, 6) + row(34, 49, 1, 2) + row(62, 45, 3, 6) + row(34, 24, 1, 1) + row(62, 16, 3, 0) + row(116, 20, 5, 5) + '</g>' + card(116, 76, 70, 36, 5) + tb(123, 86, 14, 'mute') + tb(123, 100, 20, 'ink', 7) + tb(156, 101, 23);
    },
    'chem-energy': function () {   // đường không xúc tác và có xúc tác, Ea màu nhấn, ΔH ở sản phẩm
      function hill(t) { return D('M', 18, 74, 'H', 40, 'C', 62, 74, 66, t, 92, t, 'C', 122, t, 124, 100, 150, 100, 'H', 184); }
      return P(hill(22) + 'V114H18Z', { f: d.fade('g4', .22, .02) }) + map([38, 56, 92], function (y) { return P(D('M', 16, y, 'H', 186), { s: 'grid', w: .75 }); }) + P('M16 12V114H186', { s: 'axis', w: 1 }) +
        P(hill(44), { s: 'g3', w: 1.5, da: '4 3', k: 'k-th-flow' }) + P(D('M', 40, 74, 'H', 176), { s: 'axis', w: .9, da: '2.5 3' }) + P(hill(22), { s: 'g4', w: 2.3 }) + d.arrow(92, 74, 92, 26, 'a', 1.7, 6) + d.arrow(168, 74, 168, 98, 'g5', 1.6, 6) + tb(99, 56, 14, 'a', 3.4) + tb(24, 83, 14, 'ink') + tb(160, 107.5, 20, 'ink') + dot(40, 74, 3.2) + dot(92, 22, 3.8, 'a') + dot(150, 100, 3.2);
    },
    'chem-titration': function () {   // đường pH chữ S, dải chỉ thị, vạch điểm tương đương, bình đổi màu
      var S = 'M24 92C34 82 48 80 66 77C84 74 88 72 90 60V42C91 31 98 26 116 24C140 21.5 160 21 184 20.5';
      return R(24, 40, 160, 17, 0, { f: d.G([[0, 'a', .42], [1, 'a', .06]]) }) + map([24, 47, 70, 93], function (y) { return P(D('M', 24, y, 'H', 184), { s: 'grid', w: .75 }) + tb(14, y, 5, 'mute', 2); }) + P('M24 12V112H186', { s: 'axis', w: 1 }) +
        P('M90 14V112', { s: 'g5', w: 1, da: '3 3' }) + P(S, { s: 'g4', w: 2.4 }) + P('M146 66V77L133 100Q131 106 137 106H165Q171 106 169 100L156 77V66Z', { f: 'card' }) + P('M140.500 87H161.500L168 99.500Q170 105 164.500 105H137.500Q132 105 134 99.500Z', { f: 'a' }) +
        '<g stroke-linecap="round" stroke-linejoin="round">' + P('M143.500 66H158.500M146 66V77L133 100Q131 106 137 106H165Q171 106 169 100L156 77V66', { s: 'ink', w: 1.5 }) + '</g>' + C(57, 78.6, 3, { f: 'card', s: 'g4', w: 1.5 }) + d.halo(90, 49, 4, 'a');
    },
    'chem-hazard': function () {   // nhãn chai: hai hình đồ GHS (đỏ, đen, trắng theo chuẩn), từ cảnh báo, các câu H
      function ghs(x, y, k, sym) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M50 4.500 95.500 50 50 95.500 4.500 50Z" style="fill: #fff; stroke: #f00; stroke-width: 6"/><g style="fill: #000">' + sym + '</g></g>'; }
      var flame = '<path d="M50.08 21.52c-3.04 5.75.51 8.96-3.38 17.24-2.2-1.69-1.01-7.94-5.07-8.11.51 2.03.17 2.7 0 3.38-.5 2.87-1.35 5.24.51 8.79-2.87-1.36-3.04-3.89-5.4-5.58.5 2.7-.68 8.28 2.53 13.69-2.88-.34-3.89-1.35-6.93-4.4 3.2 16.9 5.74 17.41 17.74 18.43-1.01-.17-7.1-1.19-9.3-8.11 0-1.7-.16 1.52 5.76 1.69-3.72-5.92-2.7-4.74-2.37-8.12 1.69 2.2.34 2.54 4.56 4.23-1.35-4.4 2.2-7.27 1.35-12.34 1.02 2.2 4.4 1.86 4.23 12.34 2.87-3.21 3.04-1.02 4.4-4.4.16 1.86 1 4.23-2.88 8.29 1.02.33 2.7.5 5.24-1.36-2.53 3.05-.17 3.05-6.76 7.78 8.28.17 13.69-5.07 13.52-16.4-.34 1.02-.5 3.05-4.9 3.55 2.7-2.7 4.22-8.28 2.03-12.67-.85.67-2.03 4.05-4.9 4.9 1.35-2.37 1.01-5.41 1.01-5.41s.5-4.23-2.03-7.6c-.67 5.06-.67 7.77-3.89 8.44.51-2.87.68-4.39-1-7.77-1.7-3.55-3.73-7.1-4.07-10.48M36.4 67.83v3.04h28.9v-3.04z"/>', bang = '<path d="M49.97 25.17h-.34a8 8 0 0 0-5.1 2.05 4 4 0 0 0-1.08 1.91c-.06.19-.06.24-.06.6s0 .42.06.62c.03.24 3.3 22.26 3.33 22.63a3.6 3.6 0 0 0 4.05 3.08 3.6 3.6 0 0 0 3.05-3.08c.05-.46 3.3-22.42 3.35-22.64.04-.2.04-.28.04-.6 0-.39 0-.52-.09-.8a4 4 0 0 0-1.8-2.33 8.4 8.4 0 0 0-4.92-1.44h-.51zm.33 34.06h-.2a5.1 5.1 0 0 0-4.1 2.39 5.7 5.7 0 0 0-.94 3.93 5.8 5.8 0 0 0 1.94 3.7 5.3 5.3 0 0 0 3.37 1.24 5.4 5.4 0 0 0 4.37-2.38 5.8 5.8 0 0 0 .91-3.97 7 7 0 0 0-.54-1.86 5.4 5.4 0 0 0-4.76-3.05"/>';
      return card(14, 13, 172, 101, 7) + tb(26, 26, 52, 'ink', 5) + tb(150, 26, 24) + P('M26 36H174', { s: 'edge', w: 1 }) + ghs(20, 42, .48, flame) + ghs(62, 56, .48, bang) +
        tb(120, 49, 34, 'a', 6) + rep(4, function (i) { return tb(120, 62 + i * 9, 9, 'g4', 3) + tb(133, 62 + i * 9, [40, 31, 38, 24][i], 'mute', 3); }) + tb(120, 101, 9, 'g4', 3) + tb(133, 101, 34, 'mute', 3);
    },
    'chem-phase': function () {   // giản đồ pha của nước: rắn, lỏng, khí; điểm ba, điểm tới hạn, một đường đẳng áp
      var sub = 'M46 114C52 104 58 95 64 86', mel = 'L64 30C63.500 22 62 17 58 13', vap = 'M64 86C82 62 108 42 152 29';
      return P(sub + mel + 'H24V114Z', { f: 'g3', fo: .42 }) + P('M64 86L64 30C63.500 22 62 17 58 13H152V29C108 42 82 62 64 86Z', { f: 'g3', fo: .18 }) + P('M152 29V13H186V29Z', { f: 'g5', fo: .12 }) + P('M24 12V114H186', { s: 'axis', w: 1 }) +
        P('M152 13V29H186', { s: 'axis', w: 1, da: '3 3' }) + '<g stroke-linecap="round" stroke-linejoin="round">' + P(sub + mel, { s: 'g4', w: 2.3 }) + P(vap, { s: 'g4', w: 2.3 }) + '</g>' + P('M24 56H186', { s: 'a', w: 1.3, da: '4 3', k: 'k-th-flow' }) +
        dot(64, 86, 3.6, 'g5') + dot(152, 29, 3.6, 'g5') + C(64, 56, 2.8, { f: 'card', s: 'a', w: 1.5 }) + C(95.5, 56, 2.8, { f: 'card', s: 'a', w: 1.5 }) + d.halo(80, 56, 3.8, 'a') + tb(35, 44, 16, 'ink') + tb(94, 28, 20, 'ink') + tb(126, 84, 18, 'ink');
    }
  };
});
