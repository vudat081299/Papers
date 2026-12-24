/* components/gallery-thumbs.js — hình thu nhỏ của từng loại diagram, cho lưới gallery.js (data-thumb="tên").
   Cùng khung 160 × 100, nét 2–3, không chữ; màu là token nên đổi theo theme. Chỉ gợi hình dáng, không mang số liệu.
   Thêm hình: một dòng T['tên'] = [phần tử…]. Xuất: Kit.thumbs.svg(tên) → chuỗi SVG, Kit.thumbs.names(). */
Kit.define('thumbs', function () {
  'use strict';
  var COL = { m: 'var(--ink-4)', g: 'var(--line)', s: 'var(--surface)', k: 'var(--ink-2)', n: 'none' };
  function col(c) { return COL[c] || (/^\d$/.test(c) ? 'var(--c' + c + ')' : c); }
  /** Đường: L('M0 0L10 10', màu, dày, nét đứt) */
  function L(d, c, w, dash) { return '<path d="' + d + '" fill="none" stroke="' + col(c || 'm') + '" stroke-width="' + (w || 2) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; }
  function F(d, c, o) { return '<path d="' + d + '" fill="' + col(c) + '" fill-opacity="' + (o || 1) + '"/>'; }
  /** Chấm: C(x, y, r, màu nền, màu viền) */
  function C(x, y, r, c, st) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + col(c || '1') + '"' + (st ? ' stroke="' + col(st) + '" stroke-width="2"' : '') + '/>'; }
  /** Khung: R(x, y, rộng, cao, {f: nền, o: độ đục, s: viền, r: bo góc, d: nét đứt}) */
  function R(x, y, w, h, o) {
    o = o || {};
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (o.r == null ? 3 : o.r) + '" fill="' + col(o.f || 's') + '"' + (o.o ? ' fill-opacity="' + o.o + '"' : '') +
      (o.s ? ' stroke="' + col(o.s) + '" stroke-width="' + (o.w || 1.75) + '"' : '') + (o.d ? ' stroke-dasharray="' + o.d + '"' : '') + '/>';
  }
  /** Mũi tên thẳng */
  function A(x1, y1, x2, y2, c, w, dash) {
    var a = Math.atan2(y2 - y1, x2 - x1), s = 7, p = function (t) { return (x2 - s * Math.cos(a + t)).toFixed(1) + ' ' + (y2 - s * Math.sin(a + t)).toFixed(1); };
    return L('M' + x1 + ' ' + y1 + 'L' + (x2 - 4 * Math.cos(a)).toFixed(1) + ' ' + (y2 - 4 * Math.sin(a)).toFixed(1), c, w, dash) + F('M' + x2 + ' ' + y2 + 'L' + p(.45) + 'L' + p(-.45) + 'Z', c || 'm');
  }
  function map(a, fn) { return a.map(fn).join(''); }
  function seq(n) { return Array.apply(null, Array(n)).map(function (_, i) { return i; }); }
  function grid(x, y, s, M, c, gap) { return map(M, function (row, i) { return map(row, function (v, j) { return R(x + j * (s + (gap || 2)), y + i * (s + (gap || 2)), s, s, v ? { f: c, o: v, r: 2 } : { f: 'g', o: .55, r: 2 }); }); }); }
  function bracket(x, y, w, h) { return L('M' + (x + 5) + ' ' + y + 'H' + x + 'V' + (y + h) + 'H' + (x + 5) + 'M' + (x + w - 5) + ' ' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + (x + w - 5), 'm', 2); }
  function txt(x, y, w, c) { return R(x, y, w, 4, { f: c || 'm', o: c ? 1 : .55, r: 2 }); }
  var AX = L('M22 12V86H146', 'm', 1.75);

  var T = {};
  /* Mạng, đồ thị */
  T.network = function () {
    var I = [30, 70], H = [18, 50, 82];
    return map(I, function (a, i) { return map(H, function (b, j) { return L('M30 ' + a + 'L80 ' + b, (i + j) % 3 === 1 ? 2 : 1, 1.5 + (i + 2 * j) % 3); }); }) +
      map(H, function (b, j) { return L('M80 ' + b + 'L130 50', j === 1 ? 2 : 1, 3 - j * .7); }) + map(I, function (a) { return C(30, a, 9, 's', 3); }) + map(H, function (b) { return C(80, b, 9, 's', 'k'); }) + C(130, 50, 11, 's', 4);
  };
  T['comp-graph'] = function () {
    return A(30, 24, 57, 40) + A(30, 64, 57, 50) + A(76, 45, 103, 45) + L('M112 60C104 84 80 84 70 62', 2, 2.25, '5 4') + F('M67.500 56L74.500 61L66.500 65Z', 2) + C(24, 21, 9, 's', 'k') + C(24, 67, 9, 's', 'k') + C(66, 45, 10, 's', 1) + R(104, 32, 34, 26, { s: 1 });
  };
  T.routing = function () {
    var Y = [16, 39, 62, 85], E = [22, 50, 78], to = [[0, 1], [0, 2], [1, 2], [2, 0]];
    return map(Y, function (y, i) { return map(to[i], function (e, k) { return L('M44 ' + y + 'C78 ' + y + ' 74 ' + E[e] + ' 106 ' + E[e], [1, 2, 3, 4][i], k ? 1.75 : 3); }); }) +
      map(Y, function (y) { return R(18, y - 7, 26, 14, { r: 7, s: 'k' }); }) + map(E, function (y) { return R(106, y - 10, 36, 20, { s: 'k' }); });
  };
  /* Sơ đồ khối */
  T.blocks = function () {
    return R(56, 8, 62, 16, { s: 'm', d: '4 3' }) + A(87, 24, 87, 37) + R(56, 38, 62, 18, { s: 1, f: 1, o: .16 }) + A(87, 56, 87, 71) + C(87, 80, 8, 's', 'k') + L('M83 80H91M87 76V84', 'k', 1.75) + L('M87 30H36V80H78', 'm', 2);
  };
  T['blocks-columns'] = function () {
    return map([16, 42, 68], function (y, i) { return R(18, y, 48, 16, i === 1 ? { s: 1, f: 1, o: .16 } : { s: 'm' }) + (i < 2 ? L('M42 ' + (y + 16) + 'V' + (y + 26), 'm') : ''); }) +
      map([8, 31, 54, 77], function (y, i) { return R(96, y, 48, 15, i === 1 ? { s: 2, f: 2, o: .16 } : { s: 'm' }) + (i < 3 ? L('M120 ' + (y + 15) + 'V' + (y + 23), 'm') : ''); }) + L('M66 76H81V38.500H88', 2, 2.25) + F('M95 38.500L87 34.500V42.500Z', 2);
  };
  /* Đường, biểu đồ */
  T['function'] = function () { return AX + L('M34 16C50 98 118 98 134 16', 1, 3) + L('M41 42Q56 28 56 68Q68 44 72 76', 2, 1.75, '4 3') + C(41, 42, 3.5, 2) + C(56, 68, 3.5, 2) + C(73, 76, 6, 2, 's'); };
  T['curve-family'] = function () {
    return R(72, 12, 26, 74, { f: 1, o: .14, r: 0 }) + AX + L('M28 26C52 52 82 56 140 18', 5, 2.5) + L('M28 38C56 66 92 68 140 38', 1, 2.5) + L('M28 50C62 82 100 82 140 62', 3, 2.5) + map([[69, 44, 5], [83, 60, 1], [100, 74, 3]], function (p) { return F('M' + p[0] + ' ' + (p[1] - 6) + 'l6 6l-6 6l-6 -6Z', p[2]); });
  };
  T['log-log'] = function () {
    return L('M20 14V84H78', 'm', 1.75) + map([34, 46, 53, 58, 72], function (x) { return L('M' + x + ' 84V88', 'm', 1.5); }) + L('M20 24L76 70', 1, 3) + C(48, 47, 5, 2, 's') + L('M92 84H146', 'm', 1.75) + map([[96, 34, 52], [114, 56, 26], [132, 44, 66]], function (b) { return R(b[0], b[1], 6, 84 - b[1], { f: 1, r: 1 }) + R(b[0] + 7, b[2], 6, 84 - b[2], { f: 2, r: 1 }); });
  };
  T.tangent = function () { return AX + L('M28 16C38 66 70 76 142 80', 1, 3) + L('M30 36L82 88', 2, 2.5) + C(52, 60, 6, 2, 's'); };
  T.distributions = function () { return AX + F('M66 86C86 86 90 22 104 22S122 86 142 86Z', 3, .22) + L('M66 86C86 86 90 22 104 22S122 86 142 86', 3, 2.75) + L('M24 86C48 86 50 44 68 44S90 86 114 86', 1, 2.75); };
  T['trade-off'] = function () { return AX + L('M22 26H146', 'm', 1.75, '5 4') + L('M22 86C28 48 70 30 142 27', 1, 3) + C(50, 47, 6.5, 2, 's'); };
  T.legend = function () { return R(28, 20, 16, 12, { f: 1 }) + txt(56, 24, 70) + L('M27 50H45', 2, 3) + txt(56, 48, 54) + C(36, 75, 6, 4) + txt(56, 73, 62); };
  T.calculator = function () { return R(20, 12, 54, 18, { s: 'k' }) + txt(27, 19, 18, 'k') + R(86, 12, 54, 18, { s: 'k' }) + L('M126 19l4 4l4 -4', 'k', 1.75) + map([[42, 116, 'm'], [56, 74, 1], [70, 46, 1], [84, 24, 1]], function (b) { return R(20, b[0], 120, 8, { f: 'g', o: .6, r: 2 }) + R(20, b[0], b[1], 8, { f: b[2], r: 2 }); }); };
  /* Điểm, vùng */
  T.vectors = function () { return AX + A(42, 72, 64, 34, 2, 2.5) + A(96, 78, 118, 40, 2, 2.5, '5 4') + C(42, 72, 5) + C(66, 30, 5) + C(96, 78, 5) + C(120, 35, 6, 4) + C(130, 66, 4, 'm') + C(34, 24, 4, 'm'); };
  T['line-fit'] = function () { var P = [[36, 74, 74], [54, 54, 65], [72, 66, 56], [90, 38, 47], [108, 46, 38], [126, 20, 29]]; return AX + map(P, function (p) { return L('M' + p[0] + ' ' + p[1] + 'V' + p[2], 'm', 1.75); }) + L('M26 79L142 21', 2, 3) + map(P, function (p) { return C(p[0], p[1], 4.5); }); };
  T.regions = function () { return R(22, 10, 124, 78, { f: 's', r: 4 }) + F('M64 10H142A4 4 0 0 1 146 14V84A4 4 0 0 1 142 88H118Z', 2, .28) + L('M64 10L118 88', 'k', 2.5) + map([[104, 28], [126, 46], [122, 72]], function (p) { return C(p[0], p[1], 5, 2); }) + map([[42, 30], [58, 54], [40, 70]], function (p) { return R(p[0] - 5, p[1] - 5, 10, 10, { s: 1, w: 2.5, r: 0 }); }); };
  T['number-line'] = function () { return L('M18 30H142M18 74H142', 'm', 2) + map([20, 50, 80, 110, 140], function (x) { return L('M' + x + ' 70V78', 'm', 2); }) + map([[32, 21], [62, 51], [98, 109], [132, 139]], function (p) { return A(p[0], 36, p[1], 67, 2, 2) + C(p[0], 30, 5.5) + R(p[1] - 5, 69, 10, 10, { f: 2, r: 1 }); }); };
  /* Ma trận, lưới */
  T.heatmap = function () { return grid(18, 14, 16, [[1, 0, 0, 0], [.35, .85, 0, 0], [.2, .6, .5, 0], [.15, .3, .9, .4]], 1) + map([[14, 14], [32, 26], [50, 52], [68, 36]], function (b) { return R(100, b[0] + 3, 44, 10, { f: 'g', o: .6, r: 2 }) + R(100, b[0] + 3, b[1] * .8, 10, { f: 1, r: 2 }); }); };
  T['matrix-arcs'] = function () { return bracket(16, 12, 44, 46) + grid(22, 16, 10, [[.7, .2], [.3, .9], [.6, .5]], 1, 4) + grid(98, 14, 13, [[1, 0, 0], [.4, .8, 0], [.3, .6, .5]], 1) + L('M34 80C48 58 104 58 122 80', 1, 1.75) + L('M80 80C90 66 112 66 122 80', 1, 3.5) + map([22, 66, 110], function (x, i) { return R(x, 80, 26, 12, i === 2 ? { s: 2, f: 2, o: .16 } : { s: 'm' }); }); };
  T.lookup = function () { return bracket(18, 14, 66, 72) + map([20, 36, 52, 68], function (y, i) { return map([25, 43, 61], function (x) { return R(x, y, 16, 12, i === 1 ? { f: 3, o: .85, r: 2 } : { f: 'g', o: .6, r: 2 }); }); }) + A(88, 42, 102, 42, 3, 2.5) + map([106, 120, 134], function (x) { return R(x, 36, 12, 12, { f: 3, o: .85, r: 2 }); }); };
  T['sliding-window'] = function () { var M = [[0, 0, 0, 0, 0], [0, .8, .8, .8, 0], [0, 0, 0, .8, 0], [0, 0, .8, 0, 0], [0, .8, 0, 0, 0]]; return grid(16, 14, 13, M, 'k', 1.5) + R(15, 13, 44, 44, { f: 'n', s: 4, w: 3, r: 2 }) + A(91, 50, 105, 50) + grid(110, 32, 11, [[.9, .4, .2], [.3, .8, .5], [.6, .2, .9]], 1) + R(109, 31, 13, 13, { f: 'n', s: 4, w: 3, r: 2 }); };
  T.stride = function () { return map([[18, 14], [53, 31], [88, 48]], function (p) { return R(p[0], p[1], 53, 11, { s: 1, f: 1, o: .2 }) + L('M' + p[0] + ' ' + (p[1] + 11) + 'V70', 'm', 1.25, '2 3'); }) + map(seq(7), function (i) { return R(18 + i * 17.6, 70, 17.6, 14, { f: 'g', s: 'm', r: 0, w: 1.5 }); }); };
  T['layer-bars'] = function () { return map(seq(9), function (i) { return R(24 + i * 13, 18, 8, 36 - i * 4, { f: 2, r: 1 }) + R(24 + i * 13, 70 - 2 - i * .5, 8, 4 + i * .5, { f: 1, r: 1 }) + R(24 + i * 13, 80, 8, 6, { s: 'm', r: 1, w: 1.5 }); }) + L('M18 17H144M18 73H144', 'm', 1.75); };
  /* Token, chữ */
  function chips(L_) { return map(L_, function (c) { return R(c[0], c[1], c[2], 18, c[4] || { f: c[3], o: .22, s: c[3], r: 4 }) + txt(c[0] + 6, c[1] + 7, c[2] - 12, c[3]); }); }
  T.tokens = function () { return chips([[18, 26, 40, 1], [63, 26, 24, 2], [92, 26, 48, 3], [18, 54, 28, 4], [51, 54, 50, 5], [106, 54, 26, 6]]); };
  T['token-states'] = function () { return chips([[14, 22, 30, 1], [48, 22, 30, 1], [82, 22, 30, 2, { f: 2, o: .4, s: 2, r: 4 }], [116, 22, 30, 'm', { s: 1, d: '4 3', r: 4 }]]) + map([14, 48], function (x) { return R(x, 44, 30, 4, { f: 3, r: 1 }); }) + L('M18 82H50V70H82V62H146', 2, 2.25); };
  T.merge = function () { return map([20, 42, 64, 86, 108], function (x, i) { return R(x, 14, 18, 18, i === 1 || i === 2 ? { f: 2, o: .22, s: 2, r: 4 } : { f: 's', s: 'm', r: 4 }) + txt(x + 5, 21, 8, i === 1 || i === 2 ? 2 : null); }) + A(51, 36, 62, 60, 2, 2.25) + A(73, 36, 64, 60, 2, 2.25) + map([20, 86, 108], function (x) { return R(x, 64, 18, 18, { f: 's', s: 'm', r: 4 }) + txt(x + 5, 71, 8); }) + R(42, 64, 40, 18, { f: 2, o: .3, s: 2, r: 4 }) + txt(49, 71, 26, 2); };
  T.prompt = function () { return map([[12, 74], [36, 58], [60, 30]], function (p, i) { return R(20, p[0], 120, 19, i === 2 ? { s: 2, d: '5 4', r: 4 } : { s: 'm', r: 4 }) + txt(28, p[0] + 7.500, p[1], i === 2 ? 2 : 'k') + (i < 2 ? txt(116, p[0] + 7.500, 16) : ''); }) + L('M64 65V74', 2, 2.5); };
  T.ranking = function () { return map([1, 3, 2], function (c, i) { var y = 12 + i * 26; return R(20, y, 120, 21, { s: 'm', r: 4 }) + C(33, y + 10.500, 4.5, c) + txt(44, y + 8.500, [44, 34, 50][i], 'k') + L('M112 ' + (y + 13) + 'l4 -5l4 5M126 ' + (y + 8) + 'l4 5l4 -5', 'k', 1.75); }); };

  return {
    names: function () { return Object.keys(T); },
    svg: function (name) { return T[name] ? '<svg viewBox="0 0 160 100" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">' + T[name]() + '</svg>' : ''; }
  };
});
