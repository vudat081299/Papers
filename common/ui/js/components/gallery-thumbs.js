/* components/gallery-thumbs.js — hình thu nhỏ của từng loại diagram, cho lưới gallery.js (data-thumb="tên").
   Mỗi hình là bản thu nhỏ của diagram thật trên khung 200 × 128 (vùng vẽ 14…186 × 12…116), không chữ: chữ thay bằng vạch tb().
   Màu: chỉ token --viz-* (tokens/colors.css), gọi bằng tên ngắn: g1…g5 (ngọc, nhạt → đậm), a / a1 (màu điểm và nền nhạt của nó), card, edge, grid,
   axis, ink, mute; số 0…1 là một bậc trên thang màu g1 → g5 (ô heatmap). Mỗi hình: ngọc + một màu điểm. IRIS: các hình dùng màu điểm chàm thay cho san hô.
   Nét: lưới .75, trục 1, đường chính 2.2. Đường cong tính bằng công thức thật (curve), điểm lấy từ chính công thức ấy.
   Thêm hình: T['tên'] = function () { return chuỗi phần tử; }. Id gradient tự sinh, không trùng giữa các SVG.
   Bộ theo ngành thêm hình của mình từ file riêng: Kit.thumbs.add(function (d) { return { 'bio-punnett': function () { return d.card(…) + d.tb(…); } }; },
     { iris: ['bio-punnett'] }) — d: mọi hàm vẽ dưới đây (el, R, C, P, D, tb, card, dot, ring, halo, tip, arrow, chip, bracket, cells, axes, curve, under, bez, vez, G, fade, map, seq, rep, noise, tok).
   Xuất: Kit.thumbs.svg(tên) → chuỗi SVG, Kit.thumbs.names(), add. */
Kit.define('thumbs', function () {
  'use strict';
  var defs = '', uid = 0, accent = 'a';
  var IRIS = /^(vectors|regions|number-line|heatmap|matrix-arcs|lookup|sliding-window|stride|chart-groups)$/;
  var ATTR = { f: 'fill', fo: 'fill-opacity', s: 'stroke', so: 'stroke-opacity', w: 'stroke-width', da: 'stroke-dasharray', o: 'opacity', k: 'class', tf: 'transform' };

  function n2(v) { return Math.round(v * 100) / 100; }
  /* Màu lấy từ --viz-* của trang (cùng bộ với Kit.viz), nên data-k-palette đổi được cả hình thu nhỏ. */
  function tok(c) { return 'var(--viz-' + (/^g\d$/.test(c) ? c.slice(1) : c === 'a' ? (accent === 'b' ? 'alt' : 'hot') : c === 'a1' ? (accent === 'b' ? 'alt-soft' : 'hot-soft') : c) + ')'; }
  function col(c) {
    if (typeof c !== 'number') return /^(none|url)/.test(c) ? c : tok(c);
    var lo = c < .5;
    return 'color-mix(in oklab,' + tok(lo ? 'g3' : 'g5') + ' ' + Math.round((lo ? c : c - .5) * 200) + '%,' + tok(lo ? 'g1' : 'g3') + ')';
  }
  /* Phần tử: R khung, C tròn, P đường. a = {f nền, fo, s viền, so, w dày, da nét đứt, o, k class, tf} */
  function el(tag, geo, a) {
    var s = '<' + tag, k;
    for (k in geo) s += ' ' + k + '="' + (typeof geo[k] === 'number' ? n2(geo[k]) : geo[k]) + '"';
    for (k in a) s += ' ' + ATTR[k] + '="' + (k === 'f' || k === 's' ? col(a[k]) : typeof a[k] === 'number' ? n2(a[k]) : a[k]) + '"';
    return s + '/>';
  }
  function R(x, y, w, h, r, a) { return el('rect', { x: x, y: y, width: w, height: h, rx: r }, a); }
  function C(x, y, r, a) { return el('circle', { cx: x, cy: y, r: r }, a); }
  function P(d, a) { return el('path', { d: d }, a); }
  function D() { return Array.prototype.map.call(arguments, function (v) { return typeof v === 'number' ? n2(v) : v; }).join(' '); }   // ghép lệnh path, làm tròn số
  function map(a, fn) { return a.map(fn).join(''); }
  function seq(n) { return Array.apply(null, Array(n)).map(function (_, i) { return i; }); }
  function rep(n, fn) { return map(seq(n), fn); }
  function noise(i) { var s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }   // số "ngẫu nhiên" cố định theo i
  /** Gradient: G([[vị trí, màu, độ đục]…], [x1, y1, x2, y2]); bỏ khung thì chạy từ trên xuống theo hình. */
  function G(stops, u) {
    var id = 'k-th' + (++uid);
    defs += '<linearGradient id="' + id + '"' + (u ? ' gradientUnits="userSpaceOnUse" x1="' + n2(u[0]) + '" y1="' + n2(u[1]) + '" x2="' + n2(u[2]) + '" y2="' + n2(u[3]) + '"' : ' x2="0" y2="1"') + '>' +
      map(stops, function (s) { return '<stop offset="' + n2(s[0]) + '" stop-color="' + col(s[1]) + '" stop-opacity="' + s[2] + '"/>'; }) + '</linearGradient>';
    return 'url(#' + id + ')';
  }
  function fade(c, a, b) { return G([[0, c, a], [1, c, b || 0]]); }
  function curve(f, a, b, n) { n = n || 48; return 'M' + seq(n + 1).map(function (i) { var x = a + (b - a) * i / n; return D(x, f(x)); }).join('L'); }
  function under(d, a, b, y) { return d + D('L', b, y, 'L', a, y, 'Z'); }
  function bez(x1, y1, x2, y2) { var m = (x1 + x2) / 2; return D('M', x1, y1, 'C', m, y1, m, y2, x2, y2); }     // cong ngang
  function vez(x1, y1, x2, y2) { var m = (y1 + y2) / 2; return D('M', x1, y1, 'C', x1, m, x2, m, x2, y2); }     // cong dọc
  /* Mảnh ghép */
  function tb(x, y, w, c, h) { return R(x, y - (h || 3) / 2, w, h || 3, (h || 3) / 2, { f: c || 'mute' }); }     // vạch giả chữ, y là tâm
  function card(x, y, w, h, r, f, s, da) {
    return R(x, y + 2.4, w, h, r, { f: 'shadow', fo: .5 }) + R(x, y + 1, w, h, r, { f: 'shadow' }) + R(x, y, w, h, r, da ? { f: f || 'card', s: s || 'edge', w: 1.2, da: da, k: 'k-th-flow' } : { f: f || 'card', s: s || 'edge', w: 1 });
  }
  function dot(x, y, r, c) { return C(x, y, r, { f: c || 'g4', s: 'card', w: 1.3 }); }
  function ring(x, y, r, c) { return C(x, y, r, { f: 'card', s: c || 'g4', w: 1.6 }); }
  function halo(x, y, r, c) { return C(x, y, r * 2.2, { f: c || 'a', fo: .17, k: 'k-th-halo' }) + C(x, y, r, { f: c || 'a', s: 'card', w: 1.6 }); }
  function tip(x, y, a, c, s) {
    s = s || 5; function p(t) { return [x - s * Math.cos(a + t), y - s * Math.sin(a + t)]; }
    return P(D.apply(null, ['M', x, y, 'L'].concat(p(.46), 'L', p(-.46), 'Z')), { f: c, s: c, w: .6 });
  }
  function arrow(x1, y1, x2, y2, c, w, s, da) {
    var a = Math.atan2(y2 - y1, x2 - x1); s = s || 5;
    return P(D('M', x1, y1, 'L', x2 - (s - 1) * Math.cos(a), y2 - (s - 1) * Math.sin(a)), da ? { s: c, w: w || 1.1, da: da, k: 'k-th-flow' } : { s: c, w: w || 1.1 }) + tip(x2, y2, a, c, s);
  }
  function chip(x, y, w, h, f, s, t) { return card(x, y, w, h, 4.5, f, s) + tb(x + 5, y + h / 2, w - 10, t); }
  function bracket(x, y, w, h) { return P(D('M', x + 4, y, 'H', x, 'V', y + h, 'H', x + 4, 'M', x + w - 4, y, 'H', x + w, 'V', y + h, 'H', x + w - 4), { s: 'axis', w: 1.3 }); }
  function cells(x, y, q, M, gap) { return map(M, function (row, i) { return map(row, function (v, j) { return R(x + j * q, y + i * q, q - (gap || 2.4), q - (gap || 2.4), q > 9 ? 2 : 1.6, { f: v == null ? 'grid' : v }); }); }); }
  /** Trục: lưới ngang mờ, vạch chia, vạch giả số. */
  function axes(x0, x1, y0, y1, nx, ny) {
    nx = nx || 6; ny = ny || 4;
    return rep(ny, function (i) { var y = y0 + (y1 - y0) * i / ny; return P(D('M', x0, y, 'H', x1), { s: 'grid', w: .75 }) + tb(x0 - 8, y, 5, 'mute', 2); }) +
      rep(nx, function (i) { var x = x0 + (x1 - x0) * (i + .5) / nx; return P(D('M', x, y1, 'v3'), { s: 'axis', w: .9 }) + tb(x - 3, y1 + 7, 6, 'mute', 2); }) + P(D('M', x0, y1, 'H', x1), { s: 'axis', w: 1 });
  }

  var T = {};
  /* ---- Mạng, đồ thị ---- */
  T.network = function () {
    var X = [24, 75, 126, 176], N = [4, 6, 6, 3], hot = [1, 3, 2, 1], e = [], l, i, j, w, h;
    function y(l, i) { return 64 + (i - (N[l] - 1) / 2) * 18.8; }
    for (l = 0; l < 3; l++) for (i = 0; i < N[l]; i++) for (j = 0; j < N[l + 1]; j++) {
      w = noise(l * 50 + i * 7 + j * 3 + 2); h = hot[l] === i && hot[l + 1] === j;
      e.push([h ? 2 : w, P(bez(X[l], y(l, i), X[l + 1], y(l + 1, j)), h ? { s: 'a', w: 2.3 } : { s: w > .5 ? 'g4' : 'g3', w: .5 + w * w * 1.6, so: .13 + w * w * .55 })]);
    }
    e.sort(function (a, b) { return a[0] - b[0]; });   // cạnh đậm nằm trên cạnh nhạt
    return map(e, function (p) { return p[1]; }) + map(X, function (x, l) { return rep(N[l], function (i) { return hot[l] === i ? halo(x, y(l, i), 5.8) : C(x, y(l, i) + 1.2, 6.2, { f: 'shadow' }) + C(x, y(l, i), 5.9, { f: 'card', s: 'g4', w: 1.2 }) + C(x, y(l, i), 3.5, { f: noise(l * 9 + i) }); }); });
  };
  T['comp-graph'] = function () {
    function node(x, y, r, inner, s, f) { return C(x, y + 1.6, r, { f: 'shadow' }) + C(x, y, r, { f: f || 'card', s: s || 'edge', w: 1.2 }) + inner; }
    function leaf(x, y) { return node(x, y, 10, tb(x - 4.5, y - 2, 9, 'ink') + tb(x - 2.5, y + 3, 5, 'mute', 2)); }
    function op(x, y, d) { return node(x, y, 12, P(d, { s: 'g5', w: 1.8 }), 'g4', 'g1'); }
    return arrow(33, 42, 65, 60, 'axis') + arrow(33, 86, 65, 70, 'axis') + arrow(88, 65, 110, 65, 'axis') + arrow(134, 65, 151, 65, 'axis') + arrow(84, 103, 113, 74, 'axis') + arrow(169, 97, 169, 80, 'axis') +
      P('M169 50C167 22 128 20 123.500 45', { s: 'a', w: 1.8, da: '4 3', k: 'k-th-flow' }) + tip(123, 50, 1.68, 'a', 6) + P('M121 50C116 22 82 20 77.500 45', { s: 'a', w: 1.8, da: '4 3', k: 'k-th-flow' }) + tip(77, 50, 1.68, 'a', 6) +
      card(139, 17, 17, 9, 4.5, 'a1', 'a') + tb(143, 21.5, 9, 'a', 2) + card(91, 17, 17, 9, 4.5, 'a1', 'a') + tb(95, 21.5, 9, 'a', 2) +
      leaf(24, 37) + leaf(24, 91) + leaf(76, 109) + leaf(169, 107) + op(76, 65, 'M72 61l8 8M80 61l-8 8') + op(122, 65, 'M116.500 65h11M122 59.500v11') +
      card(152, 51, 34, 28, 6, 'card', 'g4') + tb(159, 60, 20, 'ink') + P('M158 72C163 74 165 65 169 65S175 74 180 72', { s: 'g3', w: 1.6 });
  };
  T.routing = function () {
    var Y = seq(6).map(function (i) { return 17 + i * 18.8; }), E = [23, 50.500, 78, 105.500], to = [[0, 1], [0, 2], [1, 3], [2, 0], [3, 2], [3, 1]], load = [.95, .7, .6, .8], used = [0, 0, 0, 0];
    return map(to, function (t, i) { return map(t, function (e, k) { var y2 = E[e] - 6 + 6 * used[e]++, bad = i === 3 && k; return P(bez(46, Y[i], 134, y2), bad ? { s: 'a', w: 1.9, da: '4 3', k: 'k-th-flow' } : { s: G([[0, 'g2', 1], [1, k ? 'g3' : 'g4', 1]], [46, 0, 134, 0]), w: k ? 1.3 : 2.7 }) + (bad ? tip(138, y2, 0, 'a') : C(135, y2, 1.7, { f: k ? 'g3' : 'g4' })); }); }) +
      map(Y, function (y, i) { return card(14, y - 6.5, 32, 13, 6.5, i === 3 ? 'a1' : 'card', i === 3 ? 'a' : 'edge') + C(21.5, y, 2.2, { f: i === 3 ? 'a' : 'g3' }) + tb(27, y, [12, 9, 11, 8, 13, 10][i], i === 3 ? 'a' : 'ink'); }) +
      map(E, function (y, i) { return card(138, y - 11, 48, 22, 5) + tb(144, y - 4.5, 17, 'ink') + tb(173, y - 4.5, 7) + R(144, y + 2, 36, 4.5, 2.2, { f: 'grid' }) + R(144, y + 2, 36 * load[i], 4.5, 2.2, { f: i ? 'g3' : 'a' }); });
  };
  /* ---- Sơ đồ khối ---- */
  function layer(x, y, w, c, on) { return card(x, y, w, 15.5, 4.5, on ? 'a1' : 'card', on ? 'a' : 'edge') + C(x + 9, y + 7.75, 2.7, { f: c }) + tb(x + 16, y + 7.75, w * .4, on ? 'a' : 'ink') + tb(x + w - 15, y + 7.75, 9); }
  function frame(x, y, w, h) { return R(x, y, w, h, 7, { f: 'g1', fo: .55, s: 'g3', so: .55, w: 1, da: '3 2.5' }); }
  function down(x, a, b) { return arrow(x, a, x, b, 'axis', 1.1, 4.5); }
  T.blocks = function () {
    function plus(y) { return C(112, y + 1.2, 6, { f: 'shadow' }) + C(112, y, 6, { f: 'card', s: 'g4', w: 1.3 }) + P(D('M', 109, y, 'h6M', 112, y - 3, 'v6'), { s: 'g4', w: 1.4 }); }
    function skip(a, b) { return P(D('M', 112, a, 'H', 50, 'q-6 0 -6 6V', b - 6, 'q0 6 6 6H', 102), { s: 'a', w: 1.8 }) + tip(106, b, 0, 'a', 5.5); }
    return R(38, 31, 144, 84, 8, { s: 'g3', so: .25, w: 1 }) + R(35, 27.5, 144, 84, 8, { s: 'g3', so: .45, w: 1 }) + frame(32, 24, 144, 84) + down(112, 18, 36) + down(112, 51, 56) + down(112, 68, 76) + down(112, 91, 95) + down(112, 107, 122) +
      skip(29, 62) + skip(71.5, 101) + card(84, 8, 56, 11, 5.5) + tb(94, 13.5, 36) + layer(64, 36, 96, 'g4') + layer(64, 76, 96, 'g3') + plus(62) + plus(101);
  };
  T['blocks-columns'] = function () {
    return frame(12, 26, 80, 52) + frame(108, 26, 80, 74) + down(52, 21, 33) + down(52, 48, 55) + down(52, 70, 89) + down(148, 21, 33) + down(148, 48, 55) + down(148, 70, 77) + down(148, 92, 107) +
      layer(20, 7, 64, 'mute') + layer(20, 33, 64, 'g4') + layer(20, 55, 64, 'g3') + layer(20, 89, 64, 'g5') + layer(116, 7, 64, 'mute') + layer(116, 33, 64, 'g4') + layer(116, 55, 64, 'a', 1) + layer(116, 77, 64, 'g3') +
      map([.25, .4, .2, 1, .5, .3, .15], function (v, i) { var h = 11 * v; return R(127 + i * 6.2, 120 - h, 4.6, h, 1.2, { f: i === 3 ? 'g4' : 'g2' }); }) + P('M84 96.750H94Q100 96.750 100 90.750V68.750Q100 62.750 106 62.750H111', { s: 'a', w: 2 }) + tip(116, 62.75, 0, 'a', 6);
  };
  /* ---- Đường, biểu đồ ---- */
  T['function'] = function () {
    var u = -.95, pts = [], i;
    function sx(u) { return 103 + u * 78; } function f(u) { return u * u * (1 - .35 * u); } function y(u) { return 97 - f(u) * 68; }
    for (i = 0; i < 4; i++) { pts.push([sx(u), y(u)]); u -= .13 * (2 * u - 1.05 * u * u); }   // gradient descent thật trên f
    var d = curve(function (x) { return y((x - 103) / 78); }, 27, 186), z = pts[3];
    return axes(24, 186, 14, 106) + P(under(d, 27, 186, 106), { f: fade('g4', .26) }) + P('M103 97V106', { s: 'g4', w: 1, da: '2 2' }) + P(d, { s: 'g4', w: 2.3 }) +
      map(pts.slice(1), function (p, i) { var q = pts[i]; return P(D('M', q[0], q[1], 'Q', q[0] + (p[0] - q[0]) * .75, q[1] - 6, p[0], p[1]), { s: 'a', w: 1.3, da: '2.5 2.5', k: 'k-th-flow' }); }) + map(pts.slice(0, 3), function (p, i) { return C(p[0], p[1], 3.2, { f: 'card' }) + C(p[0], p[1], 3.2, { f: 'a', fo: .35 + i * .15, s: 'a', w: 1 }); }) + halo(z[0], z[1], 4.8);
  };
  T['curve-family'] = function () {   // loss của Chinchilla theo số parameter N, ba ngân sách compute
    var X0 = 24, X1 = 186, Y0 = 14, Y1 = 106, s, B = [1e21, 1e22, 1e23], K = ['g2', 'g3', 'g4'];
    function f(b) { return function (x) { var N = Math.pow(10, 8 + 3 * (x - X0) / (X1 - X0)); return Y1 - (406.4 / Math.pow(N, .34) + 410.7 / Math.pow(b / (6 * N), .28) - .06) * 66; }; }
    var low = B.map(function (b) { var g = f(b), m = X0, x; for (x = X0; x < X1; x += .25) if (g(x) > g(m)) m = x; return [m, g(m)]; });
    s = axes(X0, X1, Y0, Y1) + R(low[1][0] - 17, Y0, 34, Y1 - Y0, 0, { f: fade('a', .2, .05) }) + P(D('M', X0, 101.5, 'H', X1), { s: 'axis', w: 1, da: '3 3' });
    s += map(B, function (b, i) { var d = curve(f(b), X0, X1); return (i === 2 ? P(under(d, X0, X1, Y1), { f: fade('g4', .24) }) : '') + P(d, { s: K[i], w: 2.2 }); });
    return s + P(D('M', low[0][0], low[0][1], 'L', low[1][0], low[1][1], 'L', low[2][0], low[2][1]), { s: 'a', w: 1.1, da: '2 2.5' }) + ring(low[0][0], low[0][1], 3, 'a') + ring(low[2][0], low[2][1], 3, 'a') + halo(low[1][0], low[1][1], 4.6);
  };
  T['log-log'] = function () {
    function ly(x) { return 24 + (x - 18) * .82; }
    var bars = [[.42, .3], [.62, .4], [.95, .52], [.7, .34]];
    return rep(3, function (d) { return rep(9, function (k) { var t = (d + Math.log(k + 1) / Math.LN10) / 3; return P(D('M', 18 + 84 * t, 14, 'V', 106), { s: 'grid', w: k ? .5 : 1 }) + P(D('M', 18, 106 - 92 * t, 'H', 102), { s: 'grid', w: k ? .5 : 1 }); }); }) +
      P(D('M', 18, ly(18) - 5, 'L', 60, ly(60) - 3, 'L', 102, ly(102) - 6, 'V', ly(102) + 6, 'L', 60, ly(60) + 3, 'L', 18, ly(18) + 5, 'Z'), { f: 'g3', fo: .2 }) + P(D('M', 18, ly(18), 'L', 102, ly(102)), { s: 'g4', w: 2.2 }) + map([26, 37, 48, 73, 84, 95], function (x, i) { return C(x, ly(x) + [-6, 5, -5, 6, -7, 5][i], 2, { f: 'g3' }); }) + halo(60, ly(60), 4.4) +
      P('M18 14V106H102M116 106H186', { s: 'axis', w: 1 }) + rep(4, function (i) { return tb(18 + 28 * i - 3 + (i ? 0 : 3), 113, 6, 'mute', 2) + P(D('M', 116, 14 + 23 * i, 'H', 186), { s: 'grid', w: .75 }); }) +
      map(bars, function (b, i) { var x = 118 + i * 17.3; return R(x, 106 - 92 * b[0], 6.6, 92 * b[0], 1.5, { f: i === 2 ? 'a' : G([[0, 'g4', 1], [1, 'g3', 1]]) }) + R(x + 7.6, 106 - 92 * b[1], 6.6, 92 * b[1], 1.5, { f: 'g2' }) + tb(x + 3, 113, 8, 'mute', 2); });
  };
  T.tangent = function () {   // −ln x, ln(1 − x) hai bên vạch 0 và tiếp tuyến thật tại x = .17
    function X(x) { return 24 + x * 162; } function Y(y) { return 76 - y * 17.5; }
    var d = curve(function (p) { return Y(-Math.log((p - 24) / 162)); }, X(.029), 186, 90);
    function tan(x, a, b) { return D('M', X(a), Y(-Math.log(x) - (a - x) / x), 'L', X(b), Y(-Math.log(x) - (b - x) / x)); }
    var y0 = -Math.log(.17), y1 = y0 - .16 / .17;
    return axes(24, 186, 14, 108) + P('M24 76H186', { s: 'axis', w: 1 }) + P(curve(function (p) { return Y(Math.log(1 - (p - 24) / 162)); }, 24, X(.835), 90), { s: 'g2', w: 1.8 }) + P(under(d, X(.029), 186, 76), { f: fade('g4', .26) }) + P(D('M', X(.17), Y(y0), 'V', Y(y1), 'H', X(.33), 'Z'), { f: 'a', fo: .13 }) + P(D('M', X(.17), Y(y0), 'V', Y(y1), 'H', X(.33)), { s: 'a', w: 1.1, da: '2.5 2.5' }) + P(d, { s: 'g4', w: 2.3 }) +
      P(tan(.17, .02, .5), { s: 'a', w: 2.1 }) + halo(X(.17), Y(y0), 4.8);
  };
  T.distributions = function () {
    function g(m, s, h) { return function (x) { return 88 - h * Math.exp(-(x - m) * (x - m) / (2 * s * s)); }; }
    var a = g(70, 21, 44), b = g(130, 14, 70), da = curve(a, 14, 140), db = curve(b, 82, 178);
    return rep(4, function (i) { return P(D('M', 14, 14 + 18.5 * i, 'H', 186), { s: 'grid', w: .75 }); }) + rep(22, function (i) { var x = 88 + i * 4, h = (88 - b(x + 1.5)) * (.84 + noise(i) * .26); return h < 1 ? '' : R(x, 88 - h, 3, h, .8, { f: 'g3', fo: .25 }); }) +
      P(under(da, 14, 140, 88), { f: fade('a', .36, .04) }) + P(under(db, 82, 178, 88), { f: fade('g4', .4, .05) }) + P('M14 88H186', { s: 'axis', w: 1 }) + P(da, { s: 'a', w: 2 }) + P(db, { s: 'g4', w: 2.3 }) + P(D('M', 70, a(70), 'V', 88), { s: 'a', w: 1, da: '2 2.5' }) + P(D('M', 130, b(130), 'V', 88), { s: 'g4', w: 1, da: '2 2.5' }) + ring(70, a(70), 2.8, 'a') + ring(130, b(130), 2.8) +
      P('M14 114H186', { s: 'axis', w: 1 }) + rep(13, function (i) { var z = (i - 6) / 2.8; return arrow(70 + z * 21, 112, 130 + z * 14, 92.5, 'g3', .7, 2.6) + C(70 + z * 21, 114, 1.7, { f: 'a' }); });
  };
  T['trade-off'] = function () {
    function f(x) { return 106 - 78 * (1 - Math.exp(-(x - 24) / 24)); }
    var d = curve(f, 24, 122), x = 44;
    return axes(24, 122, 14, 106, 4) + P(D('M', x, f(x), 'V', 106, 'M', x, f(x), 'H', 24), { s: 'a', w: 1, da: '2 2.5' }) + P(under(d, 24, 122, 106), { f: fade('g4', .26) }) + P('M24 28H122', { s: 'g5', w: 1.1, da: '4 3' }) + P(d, { s: 'g4', w: 2.3 }) + map([30, 60, 78, 99], function (x) { return dot(x, f(x), 2.4, 'g3'); }) + halo(x, f(x), 4.8) +
      card(134, 14, 54, 92, 6) + tb(141, 24, 24, 'ink') + map([.95, .7, .5, .34], function (v, i) { var y = 36 + i * 17.5; return tb(141, y, 10 + (i % 2) * 4, 'mute', 2) + R(141, y + 4, 40, 5, 2.5, { f: 'grid' }) + R(141, y + 4, 40 * v, 5, 2.5, { f: i ? 'g3' : 'a' }); });
  };
  T.calculator = function () {   // bốn cỡ 28, 14, 7, 3.5 so với giới hạn 16
    function field(x, on) { return R(x, 21, 71, 17, 4.5, { f: 'bg', s: on ? 'g4' : 'edge', w: on ? 1.3 : 1 }) + tb(x + 7, 29.5, on ? 18 : 28, 'ink'); }
    return card(14, 11, 172, 105, 8) + field(24, 1) + P('M52.500 25.500V33.500', { s: 'g4', w: 1.2 }) + field(105) + P('M165 28l3 3l3 -3', { s: 'axis', w: 1.4 }) + P('M87.500 28l2 -2l2 2M87.500 31l2 2l2 -2', { s: 'axis', w: 1.1 }) +
      map([28, 14, 7, 3.5], function (v, i) { var y = 48 + i * 16; return tb(24, y + 4.5, [15, 12, 14, 10][i], 'ink', 2.6) + R(46, y, 116, 9, 2.5, { f: 'grid' }) + (i ? R(46, y, v * 4, 9, 2.5, { f: G([[0, 'g3', 1], [1, 'g4', 1]], [46, 0, 130, 0]) }) : R(46, y, 112, 9, 2.5, { f: 'a', fo: .35 }) + R(46, y, 64, 9, 2.5, { f: 'a' })) + tb(168, y + 4.5, [9, 8, 6, 7][i], 'mute', 2.6); }) +
      P('M110 43V109', { s: 'a', w: 1.3, da: '3 2.5', k: 'k-th-flow' });
  };
  T.legend = function () {
    var S = [
      R(0, 0, 14, 10, 2.5, { f: 'g4' }), P('M0 5H14', { s: 'g4', w: 2.4 }), P('M0 5H14', { s: 'a', w: 2.2, da: '3.500 3.500' }), R(0, 0, 14, 10, 2.5, { f: 'a1', s: 'a', w: 1 }),
      P('M0 10V6C4 6 4 1 7 1S10 6 14 6V10Z', { f: 'g2' }) + P('M0 6C4 6 4 1 7 1S10 6 14 6', { s: 'g4', w: 1.6 }), C(7, 5, 4.4, { f: 'g3' }), C(7, 5, 3.8, { f: 'card', s: 'a', w: 2 }), P('M7 -.5L12.500 5L7 10.500L1.500 5Z', { f: 'g5' }),
      R(0, 0, 14, 10, 2.5, { f: 'grid', s: 'axis', w: 1, da: '2.5 2' }), P('M1 9L6 1M5 9L10 1M9 9L14 1', { s: 'axis', w: 1.2 }), R(2.5, .5, 9, 9, 1.5, { f: 'card', s: 'g4', w: 1.8 }), R(0, 1, 14, 8, 2.5, { f: G([[0, 'g1', 1], [.5, 'g3', 1], [1, 'g5', 1]], [0, 0, 14, 0]) })];
    return card(14, 12, 172, 104, 8) + tb(25, 24, 34, 'ink') + tb(63, 24, 14) + P('M25 33H175', { s: 'grid', w: 1 }) + map(S, function (s, i) { var x = 25 + Math.floor(i / 4) * 52, y = 41 + (i % 4) * 18; return '<g transform="translate(' + x + ' ' + y + ')">' + s + tb(20, 5, 16 + noise(i + 3) * 11, i % 4 ? 'mute' : 'ink') + '</g>'; });
  };
  T.palettes = function () {   // cùng một hình trên bốn bảng màu dựng sẵn: chỉ khác data-k-palette
    return map([['', 14, 14], ['iris', 103, 14], ['ocean', 14, 67], ['ember', 103, 67]], function (p) {
      var x = p[1], y = p[2];
      function f(t) { return y + 36 - 27 * Math.exp(-Math.pow((t - x - 26) / 11, 2)); }
      return '<g' + (p[0] ? ' data-k-palette="' + p[0] + '"' : '') + '>' + card(x, y, 83, 47, 6) + P(curve(f, x + 6, x + 48, 24) + 'V' + (y + 38) + 'H' + (x + 6) + 'Z', { f: 'g3', fo: .22 }) + P(curve(f, x + 6, x + 48, 24), { s: 'g4', w: 1.8 }) +
        P(D('M', x + 6, y + 38, 'H', x + 48), { s: 'axis', w: 1 }) + halo(x + 36, f(x + 36), 2.8) + map([.18, .5, .85, .5, .85, .3], function (v, i) { return R(x + 55 + i % 2 * 11.4, y + 6.8 + Math.floor(i / 2) * 11.4, 9, 9, 2, { f: v }); }) + '</g>';
    });
  };
  /* ---- Điểm, vùng ---- */
  T.vectors = function () {
    return rep(9, function (i) { return P(D('M', 20 + i * 20, 12, 'V', 116), { s: 'grid', w: .75 }); }) + rep(6, function (i) { return P(D('M', 14, 14 + i * 20, 'H', 186), { s: 'grid', w: .75 }); }) + P('M40 12V116M14 94H186', { s: 'axis', w: 1 }) +
      map([[24, 30], [32, 22], [36, 38], [152, 98], [164, 104], [172, 92], [60, 106], [176, 26], [166, 36], [100, 20]], function (p, i) { return C(p[0], p[1], 2.6, { f: i < 3 ? 'g2' : i < 6 ? 'g3' : 'mute' }); }) +
      P('M58 84L118 98L144 44L84 30Z', { f: 'g3', fo: .13 }) + P('M58 84L118 98M84 30L144 44', { s: 'g3', w: 1, da: '2 3' }) + arrow(58, 84, 82.3, 33.5, 'g4', 2.2, 7) + arrow(118, 98, 141.5, 49.2, 'a', 2.2, 7, '4 3') +
      dot(58, 84, 4) + dot(84, 30, 4) + dot(118, 98, 4) + halo(144, 44, 4.8) + tb(46, 78, 8, 'ink', 2.6) + tb(90, 25, 11, 'ink', 2.6) + tb(125, 102, 13, 'ink', 2.6) + tb(155, 44, 14, 'a', 2.6);
  };
  T['line-fit'] = function () {   // hồi quy bình phương nhỏ nhất thật, dải tin cậy thật
    var P0 = seq(15).map(function (i) { var x = 32 + i * 10.3; return [x, 95 - (x - 24) * .42 + (noise(i * 3 + 5) - .5) * 38]; }), n = P0.length, mx = 0, my = 0, sxx = 0, sxy = 0, se = 0;
    P0.forEach(function (p) { mx += p[0] / n; my += p[1] / n; }); P0.forEach(function (p) { sxx += (p[0] - mx) * (p[0] - mx); sxy += (p[0] - mx) * (p[1] - my); });
    function f(x) { return my + sxy / sxx * (x - mx); }
    P0.forEach(function (p) { se += Math.pow(p[1] - f(p[0]), 2) / (n - 2); }); se = Math.sqrt(se);
    function b(k) { return function (x) { return f(x) + k * se * Math.sqrt(1 / n + (x - mx) * (x - mx) / sxx); }; }
    return axes(24, 186, 14, 106) + P(curve(b(1.9), 24, 186, 24) + curve(b(-1.9), 186, 24, 24).replace('M', 'L') + 'Z', { f: 'a', fo: .16 }) + map(P0, function (p) { return P(D('M', p[0], p[1], 'V', f(p[0])), { s: 'axis', w: 1 }); }) + P(D('M', 24, f(24), 'L', 186, f(186)), { s: 'a', w: 2.2 }) + map(P0, function (p) { return dot(p[0], p[1], 3.6, 'g4'); });
  };
  T.regions = function () {   // nền = sigmoid theo khoảng cách tới đường biên
    var st = seq(13).map(function (i) { var p = 1 / (1 + Math.exp(-(i / 12 - .5) * 11)); return [i / 12, p < .5 ? 'g3' : 'a', n2(.04 + Math.abs(p - .5) * .6)]; });
    function side(k) { return D('M', 78 + k, 12, 'L', 122 + k, 116); }
    return R(14, 12, 172, 104, 7, { f: 'card', s: 'edge', w: 1 }) + R(14, 12, 172, 104, 7, { f: G(st, [48, 86, 152, 42]) }) + P(side(-17) + side(17), { s: 'axis', w: 1, da: '3 3' }) + P(side(0), { s: 'card', w: 5 }) + P(side(0), { s: 'ink', w: 2 }) +
      map([[28, 28], [46, 40], [62, 24], [30, 58], [56, 62], [76, 74], [36, 88], [60, 98], [88, 102], [24, 106]], function (p) { return R(p[0] - 3.4, p[1] - 3.4, 6.8, 6.8, 1.6, { f: 'g4', s: 'card', w: 1.2 }); }) + map([[112, 26], [134, 38], [156, 24], [174, 44], [124, 60], [150, 64], [170, 78], [146, 92], [172, 104]], function (p) { return dot(p[0], p[1], 3.8, 'a'); }) + C(84, 44, 7, { s: 'a', w: 1.2, da: '2.5 2', k: 'k-th-flow' }) + dot(84, 44, 3.8, 'a');
  };
  T['number-line'] = function () {   // làm tròn thật tới 7 mức
    var W = [-.86, -.55, -.42, -.24, -.12, -.03, .1, .21, .3, .47, .62, .93], n = [0, 0, 0, 0, 0, 0, 0], hot = 9;
    function X(v) { return 100 + v * 80; } function lv(v) { return Math.round(v * 3); }
    var d = curve(function (x) { var v = (x - 100) / 80; return 42 - 28 * Math.exp(-v * v / .24); }, 14, 186);
    W.forEach(function (v) { n[lv(v) + 3]++; });
    return P(under(d, 14, 186, 42), { f: fade('g4', .3, .03) }) + P(d, { s: 'g3', w: 1.4 }) + P('M14 42H186M14 100H186', { s: 'axis', w: 1 }) + rep(17, function (i) { return P(D('M', 20 + i * 10, 42, 'v', i % 4 ? 2.5 : 4.5), { s: 'axis', w: .8 }); }) +
      map(W, function (v, i) { return P(vez(X(v), 45, X(lv(v) / 3), 91), i === hot ? { s: 'a', w: 2 } : { s: G([[0, 'g3', .75], [1, 'g4', .75]], [0, 45, 0, 91]), w: 1.3 }); }) + map(W, function (v, i) { return i === hot ? halo(X(v), 42, 4) : dot(X(v), 42, 3.4, 'g3'); }) +
      map(n, function (c, i) { var x = X((i - 3) / 3), q = 4.5 + c * 1.5, on = i === lv(W[hot]) + 3; return P(D('M', x, 100, 'V', 111), { s: 'axis', w: 1 }) + (c ? R(x - q, 100 - q, q * 2, q * 2, 2.4, { f: on ? 'a' : 'g4', s: 'card', w: 1.3 }) : ring(x, 100, 3, 'axis')) + tb(x - 4, 115, 8, 'mute', 2.2); });
  };
  /* ---- Ma trận, lưới ---- */
  T.heatmap = function () {   // softmax thật của từng hàng, tam giác dưới (causal)
    var n = 8, q = 11.8, W = seq(n).map(function (i) { var r = seq(i + 1).map(function (j) { return Math.exp(2.4 * noise(i * 8 + j * 5 + 3) + (i === j ? .6 : 0)); }), t = r.reduce(function (a, b) { return a + b; }); return r.map(function (v) { return v / t; }); });
    var top = Math.max.apply(null, W[5]);
    return rep(n, function (i) { return tb(12 + (i % 3) * 2.5, 21 + i * q + 5.3, 14 - (i % 3) * 2.5, i === 5 ? 'a' : 'mute', 2.6) + tb(30 + i * q + 2, 14, 6.6, 'mute', 2.6); }) +
      cells(30, 21, q, W.map(function (r) { return seq(n).map(function (j) { return j < r.length ? Math.min(1, r[j] * 1.8 + .03) : null; }); })) + P(D('M', 126.5, 78.6, 'C', 131, 78.6, 129, 20, 134, 20, 'V', 116, 'C', 129, 116, 131, 93.6, 126.5, 93.6, 'Z'), { f: 'a', fo: .16 }) + R(28.2, 21 + 5 * q - 1.8, 8 * q + 2.4, q + 2.4, 3.4, { s: 'a', w: 1.7 }) +
      rep(n, function (i) { var y = 21 + i * q + 1.6, w = i < 6 ? W[5][i] : 0; return R(137, y, 49, 7.4, 2.2, { f: 'grid' }) + (w ? R(137, y, w / top * 45, 7.4, 2.2, { f: w === top ? 'a' : G([[0, 'g2', 1], [1, 'g3', 1]], [137, 0, 180, 0]) }) : ''); });
  };
  T['matrix-arcs'] = function () {   // tích hai ma trận tính thật
    var A = seq(4).map(function (i) { return seq(3).map(function (j) { return noise(i * 3 + j + 1); }); }), B = seq(3).map(function (i) { return seq(4).map(function (j) { return noise(i * 4 + j + 31); }); });
    var M = A.map(function (r) { return seq(4).map(function (j) { return r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]; }); }), hi = Math.max.apply(null, [].concat.apply([], M)), w = [.2, .5, .12, .9, 0, .3];
    function cx(i) { return 27 + i * 29.2; }
    return bracket(17, 10, 40, 46) + cells(22, 13, 10.4, A) + P('M63 30.500l5 5M68 30.500l-5 5', { s: 'axis', w: 1.4 }) + bracket(74, 15, 50, 36) + cells(79, 18, 10.4, B) + P('M130 31h6M130 35h6', { s: 'axis', w: 1.4 }) + cells(143, 12, 11.2, M.map(function (r) { return r.map(function (v) { return Math.pow(v / hi, 1.6); }); })) +
      map(w, function (v, i) { var h = Math.abs(i - 4) * 9 + 6; return v ? P(D('M', cx(i), 101, 'C', cx(i), 101 - h, cx(4), 101 - h, cx(4), 101), { s: i === 3 ? 'a' : 'g3', w: .8 + v * 2.6, so: .45 + v * .5 }) : ''; }) + map(w, function (v, i) { return card(cx(i) - 12, 102, 24, 14, 4.5, i === 4 ? 'a1' : 'card', i === 4 ? 'a' : 'edge') + tb(cx(i) - 6, 109, 12, i === 4 ? 'a' : 'ink'); });
  };
  T.lookup = function () {
    var q = 13.6, M = seq(7).map(function (i) { return seq(6).map(function (j) { return noise(i * 6 + j + 2) * .95; }); }), y = 17 + 3 * q;
    return cells(17, 17, q, seq(7).map(function () { return [null]; })) + R(17, y, q - 2.4, q - 2.4, 2, { f: 'a' }) + bracket(41, 13, 6 * q + 9, 7 * q + 6.8) + cells(46, 17, q, M.map(function (r) { return r.map(function (v) { return v * .36; }); })) + R(46, y, 6 * q, q, 2, { f: 'card' }) + cells(46, y, q, [M[3]]) +
      P(D('M', 47 + 6 * q, y - 1.6, 'C', 150, y - 1.6, 144, 22, 166, 22, 'V', 105.4, 'C', 144, 105.4, 150, y + q + .4, 47 + 6 * q, y + q + .4, 'Z'), { f: G([[0, 'a', .32], [1, 'a', .06]], [128, 0, 166, 0]) }) + R(44.2, y - 1.8, 6 * q + 2.6, q + 2.4, 3.4, { s: 'a', w: 1.7 }) + P(D('M', 31.5, y + 6, 'H', 39), { s: 'a', w: 1.3, da: '2 2.5' }) +
      card(163, 19.5, 19, 88, 5, 'card', 'a') + cells(166.5, 23, q, M[3].map(function (v) { return [v]; }));
  };
  T['sliding-window'] = function () {   // tích chập thật: kernel cạnh dọc trên hình số 7
    var I = ['0000000', '0111110', '0000110', '0001100', '0011000', '0011000', '0000000'].map(function (r) { return r.split('').map(Number); }), Kn = [1, 2, 1], q = 12.4, r = 1, c = 4, O;
    O = seq(5).map(function (i) { return seq(5).map(function (j) { var s = 0; Kn.forEach(function (k, a) { s += k * (I[i + a][j] - I[i + a][j + 2]); }); return Math.abs(s) / 4; }); });
    var x = 14 + c * q, y = 21 + r * q, u = 125 + c * q, v = 33.4 + r * q, w = 3 * q, e = q - 2.4;
    return cells(14, 21, q, I.map(function (row, i) { return row.map(function (b, j) { return b ? .62 + noise(i * 7 + j) * .38 : null; }); })) + P(D('M', x + w, y, 'L', u, v, 'V', v + e, 'L', x + w, y + w, 'Z'), { f: 'a', fo: .16 }) +
      cells(125, 33.4, q, O.map(function (row) { return row.map(function (v) { return v ? .1 + v * .85 : null; }); })) + P(D('M', x + w, y, 'L', u, v - .5, 'M', x + w, y + w - 1, 'L', u, v + e + .5), { s: 'a', w: 1 }) +
      R(x - 1.2, y - 1.2, w + 1.2, w + 1.2, 3.5, { f: 'a', fo: .16, s: 'a', w: 1.9 }) + R(u - 1.2, v - 1.2, q + 1.2, q + 1.2, 3.2, { s: 'a', w: 1.9 });
  };
  T.stride = function () {   // 9 ô (2 ô padding), kernel 3, stride 2 → 4 vị trí
    var q = 19;
    return rep(4, function (i) {
      var x = 14.5 + i * 2 * q, y = 14 + i * 19, on = i === 3;
      return P(D('M', x, y + 14, 'V', 98, 'M', x + 3 * q, y + 14, 'V', 98), { s: on ? 'a' : 'g3', w: 1, so: .7, da: '2 2.5' }) + (on ? R(x, y + 14, 3 * q, 98 - y - 14, 0, { f: fade('a', .22, .05) }) : '') + R(x, y + 1.6, 3 * q, 14, 4, { f: 'shadow' }) + R(x, y, 3 * q, 14, 4, { f: on ? 'a1' : i * .13 + .08, s: on ? 'a' : 'g4', w: 1.3 }) +
        P(D('M', x + q, y + 3, 'v8M', x + 2 * q, y + 3, 'v8'), { s: on ? 'a' : 'g4', w: .8, so: .6 }) + rep(3, function (k) { return tb(x + k * q + 6.5, y + 7, 6, on ? 'a' : 'g5', 2.4); });
    }) + rep(9, function (i) { var p = !i || i === 8; return R(14.5 + i * q + 1.2, 98, q - 2.4, 17, 3, p ? { f: 'none', s: 'axis', w: 1, da: '2.5 2' } : { f: i > 5 ? 'a1' : 'card', s: i > 5 ? 'a' : 'edge', w: 1 }) + (p ? '' : tb(14.5 + i * q + 6, 106.5, 7, i > 5 ? 'a' : 'ink', 2.6)); });
  };
  T['layer-bars'] = function () {   // cấp số nhân trên thang log: chiều cao đổi đều, về 1 ở layer cuối
    return map([28, 40, 52], function (y) { return P(D('M', 14, y, 'H', 186), { s: 'grid', w: .75 }); }) + rep(16, function (i) {
      var x = 17 + i * 10.6, h = 42 * (1 - i / 16);
      return R(x, 16, 7, h, 1.6, { f: 'a', fo: .35 + .65 * (1 - i / 16) }) + R(x, 63, 7, 5, 1.4, { f: 'card', s: 'axis', w: .9 }) + R(x, 96 - 26 + i * 1.35, 7, 26 - i * 1.35, 1.6, { f: G([[0, 'g4', 1], [1, 'g3', 1]]) }) + R(x, 101, 7, 5, 1.4, { f: 'card', s: 'g4', w: 1 }) + (i < 15 ? P(D('M', x + 3.5, 107.5, 'q5.3 8 10.6 0'), { s: 'g3', w: 1.2 }) : '');
    }) + P('M14 16H186M14 96H186', { s: 'axis', w: 1 }) + P('M14 75H186', { s: 'grid', w: .75 });
  };
  /* ---- Token, chữ ---- */
  T.tokens = function () {
    var S = { g: ['g1', 'g3', 'g4'], h: ['g2', 'g3', 'g5'], c: ['card', 'edge', 'ink'], a: ['a1', 'a', 'a'] }, rows = [['g', 34, 'c', 22, 'h', 44, 'g', 26, 'c', 30], ['a', 48, 'g', 20, 'c', 38, 'h', 50], ['c', 26, 'h', 30, 'g', 52, 'a', 24, 'c', 24], ['g', 42, 'c', 32, 'g', 24]];
    return map(rows, function (r, i) { var x = 14, y = 13 + i * 27, s = '', j, t; for (j = 0; j < r.length; j += 2) { t = S[r[j]]; s += chip(x, y, r[j + 1], 16.5, t[0], t[1], t[2]) + tb(x + 5, y + 21.5, 7, 'mute', 2); x += r[j + 1] + 4; } return s; }) + P('M121 95V110', { s: 'a', w: 1.8 });
  };
  T['token-states'] = function () {   // bậc thang KV cache: mỗi bước chỉ tính một ô mới
    var q = 29.2;
    return rep(6, function (i) { var x = 14 + i * q; return i === 5 ? card(x, 12, 26, 17, 4.5, 'card', 'g3', '3 2.5') + tb(x + 7, 20.5, 12) : chip(x, 12, 26, 17, i === 4 ? 'a1' : 'g1', i === 4 ? 'a' : 'g3', i === 4 ? 'a' : 'g4') + tb(x + 3, 34, 20, i === 4 ? 'a' : 'g3', 2.6); }) +
      rep(5, function (r) { return rep(6, function (i) { return R(14 + i * q, 43 + r * 15, 26, 12, 3, i > r ? { f: 'grid', fo: .7 } : i === r ? { f: 'a', o: .45 + r * .1375 } : { f: .16 + (r - i) * .1 }) + (i <= r ? tb(20 + i * q, 49 + r * 15, 14, i === r ? 'card' : 'g5', 2) : ''); }); });
  };
  T['token-steps'] = function () {   // dãy token đang có, rồi bậc thang prompt + từng bước
    var q = 14.4, n0 = 4;
    return map([[14, 20, 'g1', 'g3'], [38, 30, 'g1', 'g3'], [72, 24, 'g1', 'g3'], [100, 32, 'g1', 'g3'], [136, 24, 'a1', 'a']], function (c) { return chip(c[0], 12, c[1], 15, c[2], c[3], c[2] === 'a1' ? 'a' : 'g4') + tb(c[0] + 2, 31, c[1] - 4, c[3], 2.4); }) + card(164, 12, 22, 15, 4.5, 'card', 'g3', '3 2.5') + tb(170, 19.5, 10) +
      rep(9, function (r) { return rep(12, function (i) { var n = n0 + r, now = r ? i === n - 1 : i < n; return R(14 + i * q, 40 + r * 7.7, 12, 5.8, 1.6, r > 6 || i >= n ? { f: 'grid', fo: .7 } : now ? { f: 'a', o: .45 + r * .09 } : { f: .16 + (r - Math.max(0, i - n0 + 1)) * .09 }); }); }) +
      P(D('M', 14, 111, 'v3H', 11 + n0 * q, 'v-3', 'M', 14 + n0 * q, 111, 'v3H', 184, 'v-3'), { s: 'axis', w: 1 });
  };
  T.merge = function () {   // BPE: ký tự → cặp → token
    var W = [seq(8).map(function () { return 18; }), [18, 40, 18, 40, 40], [62, 18, 84]], Y = [13, 54, 95], L = [[[0], [1, 2], [3], [4, 5], [6, 7]], [[0, 1], [2], [3, 4]]], g = 4;
    var pos = W.map(function (r, l) { var x = 100 - (r.reduce(function (a, b) { return a + b; }) + g * (r.length - 1)) / 2; return r.map(function (w) { var p = [x, w]; x += w + g; return p; }); });
    return map(L, function (rows, l) { return map(rows, function (ps, k) { var t = pos[l + 1][k], sum = ps.reduce(function (a, p) { return a + pos[l][p][1]; }, 0), x = t[0], hot = ps.length > 1, c = !hot ? 'mute' : l ? 'g3' : 'a', y0 = Y[l] + 21, y1 = Y[l + 1], m = (y0 + y1) / 2; return map(ps, function (p) { var a = pos[l][p], u = t[1] * a[1] / sum; x += u; return P(D('M', a[0] + 1, y0, 'C', a[0] + 1, m, x - u, m, x - u, y1, 'H', x, 'C', x, m, a[0] + a[1] - 1, m, a[0] + a[1] - 1, y0, 'Z'), { f: fade(c, .12, hot ? .45 : .28) }); }); }); }) +
      map(pos, function (r, l) { return map(r, function (p, i) { var hot = l && L[l - 1][i].length > 1; return hot ? chip(p[0], Y[l], p[1], 21, l > 1 ? 'g1' : 'a1', l > 1 ? 'g4' : 'a', l > 1 ? 'g4' : 'a') : chip(p[0], Y[l], p[1], 21, 'card', 'edge', 'ink'); }); });
  };
  T.prompt = function () {
    return R(20, 8, 160, 40, 7, { f: 'card', s: 'edge', w: 1, o: .6 }) + card(14, 13, 172, 103, 8) + C(26, 25, 3.6, { f: 'g4' }) + tb(34, 25, 58, 'ink', 3.4) + tb(97, 25, 26) + tb(162, 25, 14) + P('M14 36H186', { s: 'grid', w: 1 }) +
      map([[44, 38, 46], [64, 30, 54]], function (r) { return R(22, r[0], 156, 15.5, 4.5, { f: 'g1', fo: .8 }) + tb(29, r[0] + 7.75, r[1], 'g4') + arrow(80, r[0] + 7.75, 92, r[0] + 7.75, 'g3', 1.2, 4.5) + tb(100, r[0] + 7.75, r[2], 'g4') + tb(163, r[0] + 7.75, 9, 'g2'); }) +
      card(22, 86, 156, 21, 5, 'a1', 'a', '4 3') + tb(29, 96.5, 34, 'a', 3.4) + arrow(70, 96.5, 82, 96.5, 'a', 1.2, 4.5) + map([[90, 16, 1], [109, 11, .6], [123, 18, .3]], function (t) { return R(t[0], 92, t[1], 9, 2.5, { f: 'a', fo: t[2] }); }) + P('M147 91V102', { s: 'a', w: 1.8 });
  };
  T.labelled = function () {      // núi lửa cắt ngang: chấm đánh số, danh sách tên bên phải
    var rows = [[52, 34], [82, 50], [52, 88], [106, 60]];
    return card(14, 12, 118, 104, 7) + C(66, 26, 9, { f: 'mute' }) + C(76, 22, 8, { f: 'mute' }) + C(82, 29, 7, { f: 'mute' }) + P('M22 92 62 40H82L124 92Z', { f: 'g2' }) + P('M36 92 65 48H79L110 92Z', { f: 'g1' }) + R(14.5, 91, 117, 24.5, 4, { f: 'g3', fo: .55 }) +
      P('M69 40h6l3 58h-12Z', { f: 'a' }) + P('M44 105c8 -13 48 -13 56 0c-8 9 -48 9 -56 0Z', { f: 'a' }) + P('M75 40c8 6 12 16 21 23', { s: 'a', w: 3.4 }) +
      map(rows, function (r, i) { return i === 1 ? halo(r[0] + 8, r[1], 5) : C(r[0], r[1], 5, { f: 'card', s: 'g4', w: 1.5 }); }) +
      rep(5, function (i) { var y = 22 + i * 21; return (i === 1 ? R(140, y - 8, 46, 16, 4, { f: 'a1', s: 'a', w: 1 }) : '') + C(147, y, 3, { f: i === 1 ? 'a' : 'g3' }) + tb(154, y, [26, 24, 20, 27, 18][i], i === 1 ? 'a' : 'ink'); });
  };
  /* Sơ đồ phân tích thiết kế (uml-*.js): nét mảnh, không mảng màu; thứ đang chọn là mảng đặc màu chữ, chỉ nét "chưa có" mang màu điểm */
  function umlBox(x, y, w, h, on) { return R(x, y, w, h, 6, { f: on ? 'ink' : 'card', s: on ? 'ink' : 'g4', w: 1.3 }) + tb(x + w * .22, y + h / 2, w * .56, on ? 'card' : 'ink'); }
  function umlAsk(x, y, w, h) { return P(D('M', x, y, 'l', 8, -h / 2, 'h', w - 16, 'l', 8, h / 2, 'l', -8, h / 2, 'h', 16 - w, 'Z'), { f: 'card', s: 'g4', w: 1.3 }) + tb(x + w * .28, y, w * .44); }
  function umlGo(x1, y1, x2, y2, c) { return arrow(x1, y1, x2, y2, c || 'g4', 1.4, 5); }
  function umlWay(d, x, y, a) { return P(d, { s: 'g4', w: 1.4 }) + tip(x, y, a, 'g4', 5); }
  function umlHead(x, tall) { return R(x - 6, tall ? 10 : 13, 12, tall ? 18 : 12, 3, { f: 'card', s: 'g4', w: 1.4 }); }
  T['uml-map'] = function () {      // ba máy vẽ bằng nét, hai đường đang có, một đường chưa có
    var o = { f: 'card', s: 'ink', w: 1.6 };
    return R(18, 34, 32, 58, 7, o) + tb(29, 39, 10, 'ink', 1.6) + P('M84 46C84 36 116 36 116 46V82C116 92 84 92 84 82ZM84 46C84 56 116 56 116 46', o) + R(146, 42, 40, 44, 5, o) + P('M146 52H186', o) + map([34, 100, 166], function (x) { return tb(x - 11, 102, 22, 'ink', 3.4); }) +
      arrow(54, 56, 79, 56, 'g4', 1.5, 5.5, '4 3') + arrow(120, 56, 142, 56, 'g4', 1.5, 5.5, '4 3') + P('M79 76H60', { s: 'a', w: 1.6, da: '1.5 3' }) + tip(55, 76, Math.PI, 'a', 5.5);
  };
  T['uml-usecase'] = function () {  // người bên trái, khung hệ thống, hai nhóm việc xếp thành dòng
    return R(48, 14, 138, 100, 10, { f: 'none', s: 'g3', w: 1.3 }) + C(28, 54, 6, { f: 'none', s: 'ink', w: 1.5 }) + P('M17 76C17 62 39 62 39 76M39 68H48', { f: 'none', s: 'ink', w: 1.5 }) + R(56, 37, 58, 13, 4, { f: 'ink' }) +
      map([62, 124], function (x, k) { return tb(x, 27, 26, 'mute') + rep(4, function (i) { var y = 43.5 + i * 17, on = !k && !i; return tb(x, y, [30, 24, 34, 22][(i + k) % 4], on ? 'card' : 'ink') + R(x + 43, y - 4, 5, 8, 1.5, { f: 'none', s: on ? 'card' : 'g4', w: 1.1 }) + (on ? '' : P(D('M', x, y + 8.5, 'h', 50), { s: 'grid', w: .9 })); }); });
  };
  T['uml-sequence'] = function () { // ba cột, bước đang chọn là một dải, tin của nó là nét đứt
    return R(14, 52, 172, 30, 6, { f: 'g1', fo: .7 }) + map([34, 90, 146], function (x, i) { return P(D('M', x, 32, 'V', 116), { s: 'g2', w: 1.5 }) + umlHead(x, i === 1); }) + umlGo(34, 44, 89, 44) + arrow(90, 62, 145, 62, 'ink', 1.7, 5.5, '5 3') + arrow(146, 75, 91, 75, 'ink', 1.7, 5.5, '5 3') + umlGo(146, 94, 91, 94) + umlGo(90, 108, 35, 108) + C(163, 62, 5, { f: 'ink' }) + tb(171, 62, 12, 'ink') + ring(163, 94, 4.5) + tb(171, 94, 12);
  };
  T['uml-activity'] = function () { // ba làn, việc đi từ trên xuống, có một câu hỏi
    return map([71, 129], function (x) { return P(D('M', x, 12, 'V', 116), { s: 'g2', w: 1.2 }); }) + map([42, 100, 158], function (x, i) { return umlHead(x, i === 1); }) + C(42, 38, 4, { f: 'ink' }) + umlWay('M42 42V46H100V49', 100, 52, Math.PI / 2) + umlBox(79, 53, 42, 15, 1) + umlGo(100, 68, 100, 75) + umlAsk(77, 84, 46, 17) + umlGo(123, 84, 136, 84) + umlBox(137, 76, 42, 16) + umlWay('M100 92.500V105H66', 64, 105, Math.PI) + umlBox(21, 97, 42, 15);
  };
  T['uml-decision'] = function () { // trục câu hỏi đi xuống, câu trả lời Không rẽ phải
    return map([26, 58], function (y) { return umlAsk(22, y, 84, 20) + umlGo(106, y, 128, y) + tb(134, y, 44) + umlGo(64, y + 10, 64, y + 21); }) + umlBox(22, 80, 84, 18, 1) + umlGo(64, 98, 64, 106) + ring(64, 111, 4.5, 'ink') + C(64, 111, 2.2, { f: 'ink' });
  };
  T['uml-state'] = function () {    // bốn trạng thái, một cái đang chọn
    return C(39, 14, 3.5, { f: 'ink' }) + umlGo(39, 17, 39, 29) + umlBox(14, 30, 50, 24) + umlBox(136, 30, 50, 24, 1) + umlBox(136, 86, 50, 24) + umlBox(14, 86, 50, 24) + arrow(64, 37, 135, 37, 'ink', 1.7, 5.5, '5 3') + arrow(136, 47, 65, 47, 'ink', 1.7, 5.5, '5 3') + umlGo(161, 54, 161, 85) + umlGo(136, 98, 65, 98) + umlGo(39, 86, 39, 55);
  };
  T['uml-class'] = function () {    // một lớp chứa hai lớp
    function c(x, y, h, n, on) { return R(x, y, 62, h, 6, { f: on ? 'ink' : 'card', s: on ? 'ink' : 'g4', w: 1.3 }) + P(D('M', x, y + 15, 'H', x + 62), { s: on ? 'card' : 'g2', w: 1 }) + tb(x + 9, y + 8, 30, on ? 'card' : 'ink', 3.4) + rep(n, function (i) { return tb(x + 9, y + 24 + i * 9, [26, 38, 20, 32][i], on ? 'g3' : 'mute'); }); }
    return P('M88 24H107V80H123M107 24H123', { f: 'none', s: 'ink', w: 1.5 }) + c(14, 14, 58, 4, 1) + c(124, 14, 42, 2) + c(124, 70, 44, 2) + P('M77 24 83 20.500 89 24 83 27.500Z', { f: 'ink' });
  };
  T['uml-layers'] = function () {   // ba tầng, tầng trên gọi tầng dưới
    return map([8, 46, 84], function (y, i) { return R(14, y, 172, 30, 8, { f: 'none', s: 'g2', w: 1.3 }) + map([[62], [24, 78, 132], [51, 105]][i], function (x) { return umlBox(x, y + 7.5, i ? 44 : 76, 15, !i); }); }) + umlGo(100, 38.500, 100, 45) + umlGo(100, 76.500, 100, 83) + umlGo(68, 61, 77, 61) + umlGo(122, 61, 131, 61);
  };
  T.contract = function () {        // bảng cột: tên, kiểu, giới hạn; một hàng mở được
    return tb(14, 20, 34, 'ink', 4) + P('M14 32H186', { s: 'ink', w: 1.5 }) + map([45, 62, 79, 96], function (y, i) { return tb(14, y, [40, 30, 46, 34][i], i === 2 ? 'a' : 'ink', 3.4) + tb(76, y, [22, 28, 24, 18][i], 'g4', 3) + tb(118, y, [44, 34, 52, 40][i], 'mute', 3) + P(D('M14', y + 8.5, 'H186'), { s: 'g2', w: 1 }); }) + P('M66 75.500 69.500 79 66 82.500', { f: 'none', s: 'a', w: 1.6 });
  };
  T['data-check'] = function () {   // bảng có một cột và một ô bôi đỏ
    var X = [22, 62, 102, 142], bad = function (r, c) { return c === 2 || (r === 1 && c === 1); };
    return card(14, 14, 172, 100, 7) + R(14.5, 14.5, 171, 20, 6, { f: 'g1' }) + map(X, function (x, c) { return (c === 2 ? R(x - 4, 14.5, 40, 99, 0, { f: 'a1' }) : '') + tb(x, 25, [22, 26, 24, 28][c], c === 2 ? 'a' : 'g4', 3.4); }) +
      rep(4, function (r) { var y = 46 + r * 18; return map(X, function (x, c) { return (r === 1 && c === 1 ? R(x - 4, y - 8, 36, 16, 3, { f: 'a1', s: 'a', w: 1.2 }) : '') + tb(x, y, [26, 18, 22, 14][(c + r) % 4], bad(r, c) ? 'a' : 'ink', 3); }) + (r ? P(D('M14', y - 9, 'H186'), { s: 'grid', w: 1 }) : ''); });
  };
  T.ranking = function () {
    function row(x, y, i, on) {
      return card(x, y, 160, 21, 5.5, on ? 'a1' : 'card', on ? 'a' : 'edge') + C(x + 13, y + 10.5, 6, { f: on ? 'a' : 'g1' }) + tb(x + 10.5, y + 10.5, 5, on ? 'card' : 'g4', 2.4) + tb(x + 26, y + 7.6, [40, 32, 44, 36][i], 'ink') + tb(x + 26, y + 13.8, [26, 38, 22, 30][i], 'mute', 2.4) +
        R(x + 80, y + 8, 46, 5, 2.5, { f: 'grid' }) + R(x + 80, y + 8, 46 * [.92, .74, .5, .26][i], 5, 2.5, { f: on ? 'a' : 'g3' }) + P(D('M', x + 135, y + 12.2, 'l3 -3.4l3 3.4M', x + 146, y + 8.8, 'l3 3.4l3 -3.4'), { s: on ? 'a' : 'axis', w: 1.4 });
    }
    return row(16, 12, 0) + R(16, 39, 160, 21, 5.5, { f: 'grid', fo: .6, s: 'axis', w: 1, so: .6, da: '3 3' }) + row(16, 66, 2) + row(16, 93, 3) + '<g transform="rotate(-1.6 104 48)">' + row(26, 36, 1, 1) + '</g>';
  };

  /* ---- Biểu đồ từ số liệu (chart.js): cùng số liệu với bản mở ---- */
  function up(x, y, w, y0, f, o) { return P(D('M', x, y0, 'V', y + 2.5, 'Q', x, y, x + 2.5, y, 'H', x + w - 2.5, 'Q', x + w, y, x + w, y + 2.5, 'V', y0, 'Z'), { f: f, fo: o || 1 }); }   // cột: đầu trên bo góc
  function pole(c, d) { return G([[0, c, 1], [1, c, d || .72]]); }
  T['chart-bar'] = function () {   // mười chữ cái hay gặp nhất
    return map([12.7, 9.06, 8.17, 7.51, 6.97, 6.75, 6.33, 6.09, 5.99, 4.25], function (v, i) { var x = 16 + i * 17.1, y = 106 - v * 6.5; return up(x, y, 13, 106, pole(i ? 'g4' : 'a'), i ? .66 : 1) + tb(x + 2.500, y - 5, 8, i ? 'mute' : 'a', 2.4) + tb(x + 4, 114, 5, i ? 'mute' : 'ink', 2.4); }) + P('M14 106H186', { s: 'axis', w: 1 });
  };
  T['chart-groups'] = function () {   // tỉ lệ nhận vào sáu khoa
    var A = [[62.1, 82.4], [63, 68], [36.9, 34.1], [33.1, 34.9], [27.7, 23.9], [5.9, 7]];
    return rep(4, function (i) { return P(D('M', 24, 14 + 23 * i, 'H', 186), { s: 'grid', w: .75 }) + tb(16, 14 + 23 * i, 5, 'mute', 2); }) + P('M24 106H186', { s: 'axis', w: 1 }) + map(A, function (b, i) { var x = 29 + i * 26.4; return up(x, 106 - b[0] * .92, 9.4, 106, pole('g4')) + up(x + 11, 106 - b[1] * .92, 9.4, 106, pole('a')) + tb(x + 7, 114, 6, 'ink', 2.4); });
  };
  T['chart-line'] = function () {   // tuổi thọ 1952–2007, ba nước
    var S = [['g4', [63, 65.5, 68.7, 71.4, 73.4, 75.4, 77.1, 78.7, 79.4, 80.7, 82, 82.6]], ['a', [40.4, 42.9, 45.4, 47.8, 50.3, 55.8, 58.8, 62.8, 67.7, 70.7, 73, 74.2]], ['alt', [40, 41.5, 43, 44.1, 44.6, 45, 46.2, 44, 23.6, 36.1, 43.4, 46.2]]];
    return axes(24, 182, 14, 106) + map(S.reverse(), function (s) { var q = s[1].map(function (v, i) { return [27 + i * 13.6, 106 - (v - 20) * 1.34]; }); return P('M' + q.map(function (p) { return D(p[0], p[1]); }).join('L'), { s: s[0], w: 2.2 }) + map(q, function (p, i) { return i === 11 ? dot(p[0], p[1], 3.4, s[0]) : ''; }); });
  };
  T['chart-area'] = function () {   // điện ở Iowa 2001–2017: hoá thạch, hạt nhân, tái tạo
    var F = [35.4, 36, 36.2, 36.2, 36.9, 37, 41.4, 42.7, 38.6, 42.8, 39.4, 37.4, 34.9, 35.3, 32.3, 28.4, 29.3], N = [3.9, 4.6, 4, 4.9, 4.5, 5.1, 4.5, 5.3, 4.7, 4.5, 5.2, 4.3, 5.3, 4.2, 5.2, 4.7, 5.2], W = [1.4, 2, 1.9, 2.1, 2.7, 3.4, 3.9, 5.1, 8.6, 10.3, 11.8, 14.9, 16.5, 17.5, 19.1, 21.2, 21.9];
    function top(a) { return a.map(function (v, i) { return D(24 + i * 10.1, 106 - v * 1.52); }); }
    function sum(a, b) { return a.map(function (v, i) { return v + b[i]; }); }
    var z = F.map(function () { return 0; }), n = sum(F, N), w = sum(n, W);
    return axes(24, 186, 14, 106) + map([[z, F, 'g4'], [F, n, 'g2'], [n, w, 'a']], function (l) { return P('M' + top(l[1]).join('L') + 'L' + top(l[0]).reverse().join('L') + 'Z', { f: G([[0, l[2], .95], [1, l[2], .74]]), s: 'card', w: 1.4 }); });
  };
  T['chart-scatter'] = function () {   // chim cánh cụt: chiều dài cánh, khối lượng
    var Q = [[11,31,0],[25,56,0],[21,32,0],[24,43,0],[17,32,0],[8,35,0],[10,26,0],[26,49,0],[21,42,0],[21,30,0],[25,49,0],[18,41,0],[27,42,0],[25,38,0],[24,26,0],[35,46,0],[26,47,0],[20,45,0],[27,59,0],[26,40,0],[28,24,0],[25,46,0],[29,51,0],[23,45,0],[15,28,0],[31,38,0],[40,53,1],[46,80,1],[51,100,1],[45,66,1],[50,80,1],[50,76,1],[55,84,1],[55,76,1],[55,65,1],[54,80,1],[60,84,1],[51,65,1],[50,92,1],[54,74,1],[60,80,1],[56,70,1],[58,81,1],[49,78,1],[60,78,1],[45,61,1],[23,28,2],[25,42,2],[20,26,2],[11,27,2],[30,22,2],[17,20,2],[22,3,2],[26,29,2],[29,20,2],[21,18,2],[25,28,2]];
    return rep(5, function (i) { return P(D('M', 24, 14 + 23 * i, 'H', 186, 'M', 24 + 40.5 * i, 14, 'V', 106), { s: 'grid', w: .75 }); }) + rep(4, function (i) { return tb(15, 14 + 23 * i, 6, 'mute', 2); }) + P('M24 106H186', { s: 'axis', w: 1 }) + rep(4, function (i) { return tb(41 + 40.5 * i, 113, 7, 'mute', 2); }) +
      map(Q, function (q) { var x = 27 + q[0] * 2.5, y = 103 - q[1] * .86; return q[2] === 1 ? R(x - 2.3, y - 2.3, 4.6, 4.6, .8, { f: 'a', s: 'card', w: .8 }) : q[2] ? P(D('M', x, y - 3.1, 'l3.1 3.1l-3.1 3.1l-3.1-3.1Z'), { f: 'alt', s: 'card', w: .8 }) : C(x, y, 2.5, { f: 'g4', s: 'card', w: .8 }); });
  };
  T['chart-donut'] = function () {   // nguyên tố trong vỏ Trái Đất
    var V = [46.1, 28.2, 8.23, 5.63, 4.15, 7.5], K = ['g5', 'g4', 'g3', 'g2', .16, 'mute'], a = -Math.PI / 2, t = V.reduce(function (p, q) { return p + q; }, 0);
    function pt(b, r) { return D(66 + r * Math.cos(b), 64 + r * Math.sin(b)); }
    return map(V, function (v, i) { var b = a + v / t * 6.28319, big = v / t > .5 ? 1 : 0, d = 'M' + pt(a, 48) + 'A48 48 0 ' + big + ' 1 ' + pt(b, 48) + 'L' + pt(b, 30) + 'A30 30 0 ' + big + ' 0 ' + pt(a, 30) + 'Z'; a = b; return P(d, { f: K[i], s: 'card', w: 1.8 }); }) + tb(54, 61, 24, 'ink', 5) + tb(58, 70, 16, 'mute', 2.6) +
      map(V, function (v, i) { var y = 24 + i * 16; return R(130, y - 3.2, 6.4, 6.4, 1.8, { f: K[i] }) + tb(141, y, [20, 17, 23, 12, 18, 14][i], i ? 'mute' : 'ink') + tb(174, y, 10, 'ink', 2.6); });
  };
  T['chart-histogram'] = function () {   // 272 lần chờ Old Faithful, trung bình 70.9 phút
    return axes(24, 186, 14, 106, 6, 4) + map([1, 20, 32, 24, 17, 9, 23, 54, 57, 23, 11, 1], function (v, i) { return up(24.6 + i * 13.5, 106 - v * 1.5, 12.3, 106, pole('g4')); }) + P('M107.500 12V106', { s: 'a', w: 1.5, da: '4 3', k: 'k-th-flow' });
  };
  T['chart-box'] = function () {   // năm loạt đo tốc độ ánh sáng của Michelson: râu, tứ phân vị, trung vị, điểm lẻ
    var B = [[740, 850, 940, 980, 1070, [650]], [760, 800, 845, 885, 960, []], [840, 840, 855, 880, 910, [620, 720, 950, 970]], [720, 767, 815, 865, 920, []], [740, 807, 810, 870, 950, []]];
    function y(v) { return 106 - (v - 600) * .184; }
    return axes(24, 186, 14, 106, 5, 4) + map(B, function (b, i) {
      var x = 40.2 + i * 32.4; return P(D('M', x, y(b[0]), 'V', y(b[1]), 'M', x, y(b[3]), 'V', y(b[4]), 'M', x - 4, y(b[0]), 'h8M', x - 4, y(b[4]), 'h8'), { s: 'g4', w: 1.4 }) + R(x - 9, y(b[3]), 18, y(b[1]) - y(b[3]), 3, { f: 'g1', s: 'g4', w: 1.4 }) + P(D('M', x - 9, y(b[2]), 'h18'), { s: 'g4', w: 2.6 }) + map(b[5], function (v) { return C(x, y(v), 1.9, { f: 'card', s: 'g4', w: 1.2 }); });
    }) + P(D('M', 24, y(734.5), 'H', 186), { s: 'a', w: 1.5, da: '4 3', k: 'k-th-flow' });
  };

  var KIT = { el: el, R: R, C: C, P: P, D: D, tb: tb, card: card, dot: dot, ring: ring, halo: halo, tip: tip, arrow: arrow, chip: chip, bracket: bracket, cells: cells, axes: axes,
    curve: curve, under: under, bez: bez, vez: vez, G: G, fade: fade, map: map, seq: seq, rep: rep, noise: noise, tok: tok };
  var iris = {};
  return {
    names: function () { return Object.keys(T); },
    add: function (make, o) { Object.assign(T, make(KIT)); ((o && o.iris) || []).forEach(function (n) { iris[n] = 1; }); },
    svg: function (name) {
      if (!T[name]) return '';
      defs = ''; accent = IRIS.test(name) || iris[name] ? 'b' : 'a';
      var body = T[name]();
      return '<svg viewBox="0 0 200 128" fill="none" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">' + (defs ? '<defs>' + defs + '</defs>' : '') + body + '</svg>';
    }
  };
});
