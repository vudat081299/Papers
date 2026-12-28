/* components/ui-thumbs.js — hình thu nhỏ của các component giao diện (nút, bảng, popup…), cùng ngôn ngữ với gallery-thumbs.js (hình của các diagram).
   Khung 200 × 128, vùng vẽ 14…186 × 12…116, không chữ: chữ thay bằng vạch tb(). Màu: token --viz-* gọi bằng tên ngắn: g1…g5, a / a1 (san hô: lỗi, nguy hiểm, con trỏ; trạng thái đang chọn thì dùng ngọc như component thật),
   card, edge, grid, axis, ink, mute, shadow. Thêm hình: T['tên'] = function () { return chuỗi phần tử; }.
   Tên không trùng với gallery-thumbs.js.
   Xuất: Kit.uiThumbs.svg(tên) → chuỗi SVG ('' khi không có tên ấy), names(). gallery.js tìm ở đây trước, rồi tới gallery-thumbs.js. */
Kit.define('ui-thumbs', function () {
  'use strict';
  var ATTR = { f: 'fill', fo: 'fill-opacity', s: 'stroke', w: 'stroke-width', da: 'stroke-dasharray', o: 'opacity', k: 'class', tf: 'transform' };
  var uid = 0;
  function n2(v) { return Math.round(v * 100) / 100; }
  var V = { g1: '1', g2: '2', g3: '3', g4: '4', g5: '5', a: 'hot', a1: 'hot-soft', b: 'alt', b1: 'alt-soft' };
  function col(c) { return c === 'none' || c.slice(0, 3) === 'url' ? c : 'var(--viz-' + (V[c] || c) + ')'; }
  function el(tag, geo, a) {
    var s = '<' + tag, k;
    for (k in geo) s += ' ' + k + '="' + (typeof geo[k] === 'number' ? n2(geo[k]) : geo[k]) + '"';
    for (k in a) s += ' ' + ATTR[k] + '="' + (k === 'f' || k === 's' ? col(a[k]) : a[k]) + '"';
    return s + '/>';
  }
  function R(x, y, w, h, r, a) { return el('rect', { x: x, y: y, width: w, height: h, rx: r }, a); }
  function C(x, y, r, a) { return el('circle', { cx: x, cy: y, r: r }, a); }
  function P(d, a) { return el('path', { d: d }, a); }
  function each(list, fn) { return list.map(fn).join(''); }
  function tb(x, y, w, c, h) { return R(x, y - (h || 3) / 2, w, h || 3, (h || 3) / 2, { f: c || 'mute' }); }                     // vạch giả chữ, y là tâm
  function lines(x, y, ws, gap, c) { return each(ws, function (w, i) { return tb(x, y + i * (gap || 7), w, c); }); }
  function card(x, y, w, h, r, f, s) { return R(x, y + 2.4, w, h, r, { f: 'shadow', fo: .5 }) + R(x, y + 1, w, h, r, { f: 'shadow' }) + R(x, y, w, h, r, { f: f || 'card', s: s || 'edge', w: 1 }); }
  function mark(d, c, w) { return P(d, { s: c, w: w || 1.6 }); }
  function check(x, y, c, k) { k = k || 1; return mark('M' + n2(x - 3 * k) + ' ' + n2(y + .3 * k) + 'l' + 2.2 * k + ' ' + 2.2 * k + 'l' + 4 * k + ' -' + 4.6 * k, c, 1.6 * Math.max(1, k * .9)); }
  function cross(x, y, c) { return mark('M' + (x - 2.4) + ' ' + (y - 2.4) + 'l4.8 4.8m0 -4.8l-4.8 4.8', c); }
  function chev(x, y, c, dir) { return mark({ d: 'M' + (x - 2.8) + ' ' + (y - 1.4) + 'l2.8 2.8 2.8 -2.8', r: 'M' + (x - 1.4) + ' ' + (y - 2.8) + 'l2.8 2.8 -2.8 2.8', l: 'M' + (x + 1.4) + ' ' + (y - 2.8) + 'l-2.8 2.8 2.8 2.8' }[dir || 'd'], c || 'axis', 1.4); }
  function ring(x, y, r, c) { return C(x, y, r, { f: 'card', s: c || 'g4', w: 1.6 }); }
  function halo(x, y, r, c) { return C(x, y, r * 2.1, { f: c || 'a', fo: .17, k: 'k-th-halo' }) + C(x, y, r, { f: c || 'a', s: 'card', w: 1.6 }); }
  function arrow(x1, x2, y, c, w) { return P('M' + x1 + ' ' + y + 'H' + (x2 - 1), { s: c || 'axis', w: w || 1.2 }) + mark('M' + (x2 - 4) + ' ' + (y - 3) + 'l3.2 3 -3.2 3', c || 'axis', w || 1.2); }
  function btn(x, y, w, h, on) { return card(x, y, w, h, h / 3.4, on || 'card', on || 'edge') + tb(x + w * .26, y + h / 2, w * .48, on ? 'card' : 'ink'); }
  function cursor(x, y) { return P('M' + x + ' ' + y + 'l0 12 3.2 -2.7 2.1 4.6 2.2 -1 -2.1 -4.5 4.2 -.4z', { f: 'ink', s: 'card', w: 1.1 }); }
  function fade(c, a, b) { var id = 'k-ut' + (++uid); return ['url(#' + id + ')', '<defs><linearGradient id="' + id + '" x2="0" y2="1"><stop stop-color="' + col(c) + '" stop-opacity="' + a + '"/><stop offset="1" stop-color="' + col(c) + '" stop-opacity="' + (b || 0) + '"/></linearGradient></defs>']; }
  function pane(x, y, w, h) { return card(x, y, w, h, 7) + P('M' + x + ' ' + (y + 13) + 'h' + w, { s: 'edge', w: 1 }) + C(x + 8, y + 6.5, 1.9, { f: 'g4' }) + tb(x + 14, y + 6.5, 16, 'ink') + tb(x + 36, y + 6.5, 9) + tb(x + 49, y + 6.5, 9); }   // khung trang có thanh trên
  function hill(x, y, w, h) { var g = fade('g4', .3); return g[1] + P('M' + x + ' ' + (y + h * .85) + 'q' + w * .3 + ' -' + h * .95 + ' ' + w * .55 + ' -' + h * .35 + 't' + w * .45 + ' -' + h * .3 + 'V' + (y + h) + 'H' + x + 'z', { f: g[0] }) + P('M' + x + ' ' + (y + h * .85) + 'q' + w * .3 + ' -' + h * .95 + ' ' + w * .55 + ' -' + h * .35 + 't' + w * .45 + ' -' + h * .3, { s: 'g4', w: 1.6 }); }
  function folder(x, y, c) { return P('M' + x + ' ' + (y - 3.6) + 'h3.4l1.4 1.6h5.4v6h-10.2z', { f: c || 'g2', s: 'g4', w: 1 }); }
  function file(x, y) { return P('M' + (x + 1) + ' ' + (y - 4.4) + 'h4.6l2.6 2.6v6.2h-7.2z', { f: 'card', s: 'axis', w: 1 }); }

  var T = {};
  /* ---- Nền tảng ---- */
  T['design-tokens'] = function () {
    return each(['g1', 'g2', 'g3', 'g4', 'g5'], function (c, i) { return R(16 + i * 34.5, 14, 30, 30, 7, { f: 'shadow' }) + R(16 + i * 34.5, 13, 30, 30, 7, { f: c, s: 'edge', w: .8 }) + tb(20 + i * 34.5, 50, 17, 'mute', 2.4); }) +
      card(16, 60, 78, 54, 7) + tb(24, 72, 44, 'ink', 8) + tb(24, 85, 34, 'ink', 5.5) + tb(24, 96, 26, 'ink', 4) + tb(24, 105, 19, 'ink', 2.6) +
      each([8, 15, 25, 40, 60], function (w, i) { return R(108, 63 + i * 11, w, 6, 2, { f: i === 4 ? 'a' : 'g3' }) + tb(174, 66 + i * 11, 10, 'mute', 2.4); });
  };
  T.markdown = function () { return card(14, 16, 74, 96, 7) + each([[0, 'g4', 34], [1, 'mute', 50], [1, 'mute', 42], [0, 'g4', 26], [2, 'mute', 38], [2, 'mute', 30], [2, 'mute', 34]], function (l, i) { var y = 30 + i * 11.6; return (l[0] === 1 ? '' : l[0] === 0 ? mark('M25 ' + (y - 3) + 'v6M28.5 ' + (y - 3) + 'v6M23.5 ' + (y - 1) + 'h6.5M23.5 ' + (y + 1.2) + 'h6.5', 'a', 1) : C(26.5, y, 1.5, { f: 'a' })) + tb(l[0] === 1 ? 24 : 34, y, l[2], l[0] ? l[1] : 'ink', l[0] ? 3 : 4); }) + arrow(94, 112, 64, 'a', 1.8) + card(118, 12, 68, 104, 7) + tb(127, 25, 36, 'ink', 6.5) + lines(127, 37, [50, 42], 7) + tb(127, 58, 28, 'g4', 4.5) + each([0, 1, 2], function (i) { return C(129, 70 + i * 9, 1.8, { f: 'g3' }) + tb(135, 70 + i * 9, [38, 30, 34][i]); }) + R(127, 97, 50, 12, 3.5, { f: 'g1', s: 'g2', w: 1 }) + tb(133, 103, 28, 'g4', 2.6); };
  T.icons = function () {
    var I = ['M-5 0h10M-5 -4.5h10M-5 4.5h10', 'M-1 -5a4 4 0 1 0 .01 0M2 2l3.5 3.5', 'M-5 1l3 3 7 -8', 'M-3 -5v10l8 -5z', 'M-5 -5l10 10M5 -5l-10 10', 'M-5 -2l5 5 5 -5', 'M0 -5a5 5 0 1 0 5 5a4 4 0 0 1 -5 -5z', 'M-5 -1v-4h7v2M-2 -2h7v7h-7z'.replace(/7/g, '6.5'), 'M-3 -5v10M3 -5v10', 'M-5 0a5 5 0 1 0 2 -4M-5 -5v3h3', 'M-6 -5h12v10h-12zM-2 -5v10', 'M-1 -5l-5 5 5 5M2 -5l5 5 -5 5'];
    return each(I, function (d, i) { var x = 16 + (i % 4) * 43.2, y = 13 + Math.floor(i / 4) * 35, on = i === 6; return card(x, y, 38, 30, 7, on ? 'a1' : 'card', on ? 'a' : 'edge') + '<g transform="translate(' + n2(x + 19) + ' ' + (y + 15) + ')">' + mark(d, on ? 'a' : i % 3 ? 'ink' : 'g4', 1.7) + '</g>'; });
  };
  T.content = function () {
    return card(14, 16, 74, 96, 7) + mark('M27 26c-3 0 -1.5 5 -4 5c2.5 0 1 5 4 5', 'g4', 1.4) + mark('M24 90c3 0 1.5 5 4 5c-2.5 0 -1 5 -4 5', 'g4', 1.4) + each([[34, 'g4', 34], [40, 'g3', 28], [40, 'a', 18], [40, 'g3', 32], [34, 'g4', 26], [40, 'g3', 22]], function (l, i) { return tb(l[0], 41 + i * 8.6, 9, 'ink') + tb(l[0] + 12, 41 + i * 8.6, l[2] - 8, l[1]); }) +
      arrow(94, 112, 64, 'a', 1.8) + card(118, 12, 68, 104, 7) + tb(126, 24, 34, 'ink', 6) + lines(126, 35, [50, 44, 30], 6.5) + R(126, 55, 52, 19, 4, { f: 'g1', s: 'g2', w: 1 }) + C(134, 64.5, 3.2, { f: 'g4' }) + tb(141, 62, 28, 'g4') + tb(141, 68, 20, 'g3') + hill(126, 82, 52, 26);
  };
  /* ---- Trang, điều hướng ---- */
  T.shell = function () {
    return pane(14, 12, 172, 104) + P('M14 25h96', { s: 'g4', w: 2 }) + tb(26, 39, 58, 'ink', 7) + lines(26, 51, [84, 78, 88, 52], 7) + R(26, 80, 88, 24, 5, { f: 'g1', s: 'g2', w: 1 }) + lines(34, 88, [50, 36], 8, 'g3') +
      P('M136 36V104', { s: 'edge', w: 1.2 }) + P('M136 52V62', { s: 'g4', w: 2.4 }) + each([26, 20, 30, 22, 28, 16], function (w, i) { return tb(i === 2 || i === 4 ? 148 : 143, 39 + i * 12, w, i === 1 ? 'g5' : 'mute'); });
  };
  T.toc = function () {      // bài mờ bên trái, mục lục phóng to bên phải: mục đã qua, mục đang đọc, mục con
    return card(14, 14, 172, 100, 8) + tb(26, 28, 40, 'axis', 5) + lines(26, 39, [58, 52], 7, 'grid') + R(20, 51, 72, 34, 6, { f: 'g1' }) + tb(26, 60, 34, 'g5', 5) + lines(26, 70, [58, 46], 7, 'g3') + tb(26, 95, 30, 'axis', 5) + tb(26, 105, 54, 'grid') +
      P('M106 26V103', { s: 'edge', w: 1.4 }) + P('M106 48V62', { s: 'g4', w: 3 }) + each([['ink', 38], ['ink', 30], ['g5', 52], ['mute', 34], ['mute', 28], ['mute', 44]], function (r, i) { var on = i === 2, sub = i === 1 || i === 3 || i === 4; return tb(sub ? 124 : 115, 30 + i * 12.5, r[1], on ? 'g4' : i < 2 ? 'axis' : 'mute', on ? 5 : 3); });
  };
  T.sidebar = function () {
    return card(14, 14, 172, 100, 8) + P('M22 14h48v100h-48q-8 0 -8 -8v-84q0 -8 8 -8z', { f: 'g1', fo: .6 }) + P('M70 14.5V113.5', { s: 'g3', w: 1.2 }) + tb(23, 25, 22, 'ink') + R(55, 21, 9, 8, 2, { f: 'card', s: 'g4', w: 1.2 }) + P('M58.4 21v8', { s: 'g4', w: 1.2 }) + P('M14 34h56', { s: 'g2', w: 1 }) + each([0, 1, 2, 3, 4, 5], function (i) { var x = [24, 32, 32, 24, 32, 24][i], y = 43 + i * 11.6, on = i === 2; return (on ? R(20, y - 5, 45, 10, 3.5, { f: 'card', s: 'g4', w: 1 }) : '') + (i % 3 ? file(x, y) : folder(x, y)) + tb(x + 13, y, [18, 14, 15, 20, 12, 16][i], on ? 'g4' : 'axis'); }) +
      tb(84, 30, 46, 'ink', 6) + lines(84, 42, [88, 80, 86, 48], 7) + hill(84, 74, 90, 30) + R(67.8, 57, 4.4, 17, 2.2, { f: 'card', s: 'a', w: 1.4 });
  };
  T.tree = function () {
    var rows = [[0, 1, 44], [1, 1, 34], [2, 0, 48], [2, 0, 40], [1, 1, 30], [2, 0, 36], [0, 0, 42]];
    return P('M29 26V79.2M29 34.8h11M29 79.2h11M49 41V64.4M49 49.6h12M49 64.4h9M49 85.5V94h12', { s: 'g3', w: 1.1 }) + each(rows, function (r, i) { var x = 24 + r[0] * 20, y = 20 + i * 14.8, on = i === 3; return (on ? R(x - 5, y - 6.5, 100, 13, 4.5, { f: 'g1', s: 'g4', w: 1.1 }) : '') + (r[1] ? folder(x, y) : file(x + 1, y)) + tb(x + 16, y, r[2], on ? 'g5' : r[1] ? 'ink' : 'axis') + (i === 2 ? C(x + 84, y, 4.6, { f: 'a1' }) + tb(x + 81, y, 6, 'a', 2.4) : on ? tb(x + 78, y, 10, 'g4') : ''); });
  };
  T.part = function () {   // hai phần: vạch đậm, số phần và dải đoạn, tên phần, các mục bên dưới
    return each([[16, 1], [70, 2]], function (r) {
      var y = r[0];
      return P('M18 ' + y + 'H182', { s: 'ink', w: 2 }) + tb(18, y + 9, 26, 'g4', 3) + each([0, 1, 2], function (k) { return R(52 + k * 16, y + 7.5, 13, 3, 1.5, { f: k < r[1] ? 'g4' : 'g2' }); }) + tb(18, y + 19, 74, 'ink', 6) +
        each([0, 1], function (k) { return card(18 + k * 84, y + 27, 80, 20, 5) + tb(25 + k * 84, y + 34, 34, 'g5') + tb(25 + k * 84, y + 41, 58, 'grid'); });
    });
  };
  T['section-index'] = function () {
    return card(14, 12, 172, 18, 6) + C(25, 20.6, 3.2, { s: 'g4', w: 1.5 }) + mark('M27.6 23.2l2.6 2.6', 'g4', 1.5) + tb(36, 21, 44) + each([0, 1, 2, 3, 4, 5], function (i) { var x = 14 + (i % 3) * 59, y = 38 + Math.floor(i / 3) * 40, on = i === 1; return card(x, y, 54, 34, 6, 'card', on ? 'g4' : 'edge') + R(x + 6, y + 7, 16, 20, 4, { f: 'g1' }) + (i % 2 ? each([5, 10, 7], function (h, k) { return R(x + 9 + k * 4, y + 23 - h, 2.6, h, 1, { f: on && k === 1 ? 'a' : 'g3' }); }) : C(x + 14, y + 17, 4, { f: i ? 'g3' : 'g4' })) + tb(x + 27, y + 13, 20, 'ink') + tb(x + 27, y + 21, 12); });
  };
  T.pager = function () {
    return lines(30, 24, [140, 128, 136, 84], 8, 'grid') + P('M14 58H186', { s: 'edge', w: 1 }) + card(14, 69, 82, 40, 7) + arrow(24, 34, 80, 'axis').replace(/M30 77l3.2? 3 -3.2? 3/, 'M28 77l-3.2 3 3.2 3') + tb(39, 80, 22) + tb(24, 95, 52, 'ink') + card(104, 69, 82, 40, 7, 'card', 'g4') + arrow(166, 176, 80, 'g4', 1.6) + tb(142, 80, 18, 'g3') + tb(118, 95, 58, 'ink');
  };
  T.footer = function () {
    return card(14, 12, 172, 104, 8) + lines(26, 26, [100, 134, 120, 142, 76], 8, 'grid') + P('M14.5 80h171v27q0 8.5 -8 8.5h-155q-8 0 -8 -8.5z', { f: 'g1', fo: .7 }) + P('M14 80H186', { s: 'g3', w: 1.2 }) + C(28, 97.5, 3, { f: 'g4' }) + tb(36, 97.5, 38, 'ink') + tb(118, 96, 22, 'g4') + P('M118 101h22', { s: 'g3', w: .9 }) + tb(148, 96, 26, 'g4') + P('M148 101h26', { s: 'g3', w: .9 });
  };
  T.cards = function () {
    return each([0, 1, 2, 3], function (i) { var x = 14 + (i % 2) * 89, y = 12 + Math.floor(i / 2) * 54, on = i === 1; return card(x, y, 83, 48, 7, 'card', on ? 'g4' : 'edge') + R(x + 1, y + 1, 81, 22, 6, { f: 'g1', fo: .8 }) + (i === 0 ? hill(x + 8, y + 5, 66, 17) : i === 1 ? each([8, 13, 6, 10, 15], function (h, k) { return R(x + 22 + k * 9, y + 20 - h, 6, h, 1.4, { f: k === 4 ? 'a' : 'g3' }); }) : i === 2 ? each([0, 1, 2, 3, 4, 5], function (k) { return R(x + 21 + k * 7.2, y + 5 + (k % 2) * 7, 6, 6, 1.4, { f: ['g4', 'g2', 'g3', 'g5', 'g2', 'g4'][k] }); }) : each([0, 1, 2], function (k) { return ring(x + 20 + k * 21, y + 12, 4.4) + (k < 2 ? P('M' + (x + 25 + k * 21) + ' ' + (y + 12) + 'h11', { s: 'g3', w: 1.2 }) : ''); })) + tb(x + 8, y + 32, 40, 'ink') + tb(x + 8, y + 40, 56) + tb(x + 66, y + 32, 9, 'g3'); });
  };
  T.hub = function () {
    return card(14, 12, 172, 104, 9, 'card', 'g3') + P('M24 34H92M106 34H176', { s: 'g4', w: 1.6 }) + tb(24, 24, 32, 'g4') + tb(24, 42, 40, 'ink') + tb(106, 42, 30, 'ink') + each([0, 1, 2, 3], function (i) { var y = 57 + i * 14.5, on = i === 1; return (on ? R(20, y - 6.5, 76, 13, 4, { f: 'g1' }) : '') + R(24, y - 4.5, 9, 9, 2.5, { f: on ? 'g4' : 'card', s: on ? 'g4' : 'edge', w: 1 }) + tb(38, y, [28, 32, 24, 30][i], on ? 'g5' : 'ink') + tb(76, y, 15); }) +
      P('M112 100C112 48 170 48 170 100', { s: 'a', w: 2 }) + P('M126 100C126 64 170 64 170 100', { s: 'g3', w: 1.2 }) + P('M141 100C141 78 170 78 170 100', { s: 'g3', w: 1.2 }) + P('M155 100C155 88 170 88 170 100', { s: 'g2', w: 1.2 }) + each([112, 126, 141, 155, 170], function (x, i) { return C(x, 101, i === 4 || !i ? 3 : 2.2, { f: i === 4 || !i ? 'a' : 'axis' }) + tb(x - 4, 108, 8, 'mute', 2); });
  };
  /* ---- Khối chữ ---- */
  T.hero = function () { return tb(22, 23, 24, 'g3') + C(51, 23, 1.2, { f: 'axis' }) + tb(56, 23, 30) + tb(22, 41, 128, 'ink', 12) + tb(22, 60, 58, 'mute', 4.5) + lines(22, 73, [144, 104], 8) + each([0, 1, 2, 3, 4], function (i) { return C(25 + i * 9, 93, 2.6, { f: i < 4 ? 'g4' : 'mute' }); }) + tb(74, 93, 24) + R(22, 102, 46, 14, 4.5, { f: 'g4' }) + tb(33, 109, 24, 'card') + R(74, 102, 40, 14, 4.5, { f: 'card', s: 'edge', w: 1 }) + tb(84, 109, 20, 'ink'); };
  T.tldr = function () { var g = fade('g2', 0, .42); return card(14, 14, 172, 98, 10) + g[1] + R(14.5, 14.5, 171, 97, 9.5, { f: g[0], s: 'g3', w: 1.4 }) + ring(29, 28, 3.6) + tb(37, 28, 22, 'g4') + tb(26, 43, 132, 'ink', 6.5) + tb(26, 55, 92, 'ink', 6.5) + each([118, 134, 84], function (w, i) { return C(29, 72 + i * 13, 2.6, { f: 'g3' }) + tb(37, 72 + i * 13, w, 'axis'); }); };
  T.callouts = function () {
    return each([['b', 'b1', 58], ['g4', 'g1', 74], ['a', 'a1', 46]], function (c, i) { var y = 12 + i * 36; return card(14, y, 172, 30, 7) + R(20, y + 6, 18, 18, 5, { f: c[1] }) + (i === 0 ? C(29, y + 15, 5, { s: c[0], w: 1.4 }) + mark('M29 ' + (y + 14.5) + 'v3M29 ' + (y + 12) + 'v.01', c[0], 1.5) : i === 1 ? check(29, y + 15, c[0], 1.1) : mark('M29 ' + (y + 9.5) + 'l5.5 10h-11zM29 ' + (y + 14) + 'v2', c[0], 1.4)) + tb(47, y + 11, c[2] - 16, 'ink') + tb(47, y + 20, [118, 96, 108][i]); });
  };
  T.think = function () {   // các nút nối nhau: hỏi, nghĩ, quyết (nút đặc)
    var g = fade('g2', .5, .12);
    return card(14, 12, 172, 104, 10) + g[1] + R(14.5, 12.5, 171, 103, 9.5, { f: g[0], s: 'g3', w: 1.2 }) + P('M35 32V96', { s: 'g3', w: 2 }) + ring(35, 31, 8, 'g3') + mark('M32.8 29.200a2.3 2.3 0 1 1 3.3 2.100c-.8 .5 -1.1 .8 -1.1 1.600M35 35.200v.01', 'g4', 1.4) + ring(35, 63, 8, 'g3') +
      each([31.4, 35, 38.6], function (x) { return C(x, 63, 1.1, { f: 'g4' }); }) + C(35, 96, 12, { f: 'g3', fo: .35, k: 'k-th-halo' }) + C(35, 96, 8, { f: 'g4' }) + check(35, 96, 'card') +
      tb(54, 25, 18, 'g4', 2.4) + tb(54, 34, 104, 'ink', 6) + tb(54, 57, 14, 'g4', 2.4) + lines(54, 65, [112, 72], 7) + tb(54, 91, 18, 'g4', 2.4) + tb(54, 100, 88, 'ink', 5);
  };
  T.entry = function () {   // thẻ: số, tên, một dòng định nghĩa, rồi hai ô nhãn trái, chữ phải
    return card(14, 13, 172, 102, 9) + tb(25, 28, 11, 'g4', 4.5) + tb(41, 28, 62, 'ink', 6) + tb(109, 28, 30) + lines(25, 41, [148, 112], 7) +
      each([60, 87], function (y, i) { return P('M25 ' + (y - 3) + 'H175', { s: 'grid', w: 1.2 }) + tb(25, y + 5, i ? 24 : 18, 'g4', 4) + lines(62, y + 5, i ? [104, 70] : [112, 92], 8); });
  };
  T['read-mark'] = function () {   // bài bên trái có nút tích, mục lục bên phải có dấu tích
    return card(14, 14, 104, 100, 7) + tb(24, 28, 48, 'ink', 6) + lines(24, 41, [82, 74, 84, 52], 8) + card(24, 80, 58, 22, 7, 'g1', 'g4') + check(35, 91, 'g4', 1.2) + tb(44, 91, 28, 'g4', 4) +
      each([0, 1, 2, 3], function (i) { var y = 30 + i * 22, on = i < 2; return tb(130, y, [34, 26, 38, 30][i], on ? 'ink' : 'mute', 4) + (on ? check(178, y, 'g4', 1.2) : ''); });
  };
  T.cover = function () {   // ba bìa đứng trên kệ, bìa giữa nhô lên
    return R(14, 104, 172, 5, 1.5, { f: 'edge' }) + each([[20, 24, 'g5', 'g3'], [76, 16, 'a', 'card'], [132, 24, 'g2', 'g5']], function (c, i) {
      var x = c[0], y = c[1], ink = i === 2 ? 'ink' : 'card';
      return R(x, y + 2, 48, 78, 3, { f: 'shadow' }) + R(x, y, 48, 78, 3, { f: c[2] }) + P('M' + (x + 4) + ' ' + y + 'v78', { s: ink, w: 1, o: .4 }) + tb(x + 10, y + 13, 28, ink, 5) + tb(x + 10, y + 22, 20, ink, 5) + tb(x + 10, y + 32, 16, ink, 2.4)
        + each([12, 20, 30], function (h, k) { return R(x + 11 + k * 11, y + 74 - h, 8, h, 1, { f: c[3], fo: k === 2 ? 1 : .55 }); });
    });
  };
  T.units = function () {   // 60 ô: phần đầu dùng được, vài ô hỏng, phần sau tách riêng
    var bad = [4, 6, 15, 29], i, s = '';
    for (i = 0; i < 60; i++) {
      var x = 16 + (i % 12) * 14, y = 20 + Math.floor(i / 12) * 14, no = bad.indexOf(i) >= 0;
      s += i > 30 && i < 48 || i > 50 ? R(x + .5, y + .5, 11, 11, 2.5, { f: 'b1', s: 'b', w: 1 }) : R(x, y, 12, 12, 2.5, { f: no ? 'a' : 'g4' }) + (no ? cross(x + 6, y + 6, 'card') : '');
    }
    return s + each([['g4', 34], ['a', 20], ['b', 30]], function (k, j) { return R(16 + j * 58, 100, 7, 7, 2, { f: k[0] }) + tb(27 + j * 58, 103.5, k[1], 'mute'); });
  };
  T.definitions = function () { return card(14, 14, 172, 100, 8) + each([34, 26, 38, 30], function (w, i) { var y = 27 + i * 24.7; return (i ? P('M24 ' + (y - 12.3) + 'H176', { s: 'grid', w: 1.2 }) : '') + tb(26, y - 1, w, 'g4', 4) + lines(80, y - 3, i % 2 ? [92, 56] : [84, 70], 7); }) + P('M71 22V106', { s: 'grid', w: 1 }); };
  T.terms = function () { return lines(18, 78, [58], 1) + tb(82, 78, 34, 'g4') + P('M82 84h34', { s: 'g4', w: 1.6, da: '1.5 3' }) + tb(122, 78, 56) + lines(18, 92, [160, 142], 11) + tb(18, 114, 60) + P('M93 64l6 7 6 -7z', { f: 'card', s: 'g3', w: 1.1 }) + card(42, 14, 114, 50, 8, 'card', 'g3') + P('M94 63.5h10', { s: 'card', w: 2 }) + tb(52, 26, 38, 'ink', 4) + tb(95, 26, 24) + lines(52, 38, [92, 84, 50], 8); };
  T.expand = function () { function row(y, h, on) { return card(14, y, 172, h, 7, 'card', on ? 'g3' : 'edge') + C(27, y + 11.5, 5.6, { f: 'card', s: on ? 'g4' : 'axis', w: 1.2 }) + chev(27, y + 11.5, on ? 'g4' : 'axis', on ? 'd' : 'r') + tb(39, y + 11.5, on ? 62 : 48, 'ink') + tb(160, y + 11.5, 16, on ? 'g3' : 'mute'); } return row(11, 23) + row(40, 48, 1) + P('M14 63h172', { s: 'grid', w: 1 }) + lines(39, 71, [128, 88], 8) + row(94, 23); };
  T.formula = function () { var g = fade('g2', 0, .4); return card(14, 13, 172, 102, 8) + g[1] + P('M14.5 21q0 -7.5 7.5 -7.5h156q7.5 0 7.5 7.5v50h-171z', { f: g[0] }) + P('M14 71h172', { s: 'edge', w: 1 }) + tb(30, 43, 38, 'ink', 5) + tb(75, 40.5, 9, 'axis', 2) + tb(75, 45.5, 9, 'axis', 2) + mark('M99 26q-6 17 0 34M157 26q6 17 0 34', 'ink', 1.7) + tb(110, 33, 36, 'g4', 5) + P('M106 43h45', { s: 'ink', w: 1.6 }) + mark('M113 53l3 5 4 -10h24', 'a', 1.7) + tb(125, 54, 14, 'a', 4.5) + tb(168, 43, 8, 'ink', 5) + each([0, 1], function (i) { return tb(28, 83 + i * 13, 16, i ? 'a' : 'g4', 4) + tb(54, 83 + i * 13, i ? 74 : 104); }) + tb(54, 107, 48); };
  T.code = function () { var L = [[0, 'g4', 16, 'ink', 38], [1, 'ink', 26, 'g3', 44], [1, 'ink', 20, 'a', 30], [2, 'g3', 36, 'ink', 28], [1, 'g4', 18, 'ink', 48], [0, 'g4', 12, 'g3', 22]]; return card(14, 13, 172, 102, 8) + P('M14.5 32v-11q0 -7.5 7.5 -7.5h156q7.5 0 7.5 7.5v11z', { f: 'g1', fo: .7 }) + P('M14 32h172', { s: 'edge', w: 1 }) + tb(26, 22.5, 26, 'g4') + R(166, 18, 8, 8, 2, { s: 'axis', w: 1.2 }) + R(163, 21, 8, 8, 2, { f: 'card', s: 'axis', w: 1.2 }) + each(L, function (l, i) { var y = 43 + i * 12.2, x = 26 + l[0] * 13; return tb(x, y, l[2], l[1], 3.4) + tb(x + l[2] + 5, y, l[4], l[3], 3.4); }); };
  /* ---- Giải thích, so sánh ---- */
  T.sheet = function () { var X = [24, 78, 116, 150]; return card(14, 13, 172, 102, 8) + P('M14.5 31v-10q0 -7.5 7.5 -7.5h156q7.5 0 7.5 7.5v10z', { f: 'grid', fo: .7 }) + each(X, function (x, i) { return tb(x, 22.5, i ? 20 : 30, 'ink'); }) + mark('M100 24.5l2.5 -3 2.5 3', 'g4', 1.3) + each([0, 1, 2, 3, 4, 5], function (r) { var y = 38 + r * 14, on = r === 2; return (on ? R(14.5, y - 7, 171, 14, 0, { f: 'g1' }) + C(19, y, 1.8, { f: 'g4' }) : P('M14 ' + (y - 7) + 'H186', { s: 'grid', w: 1 })) + tb(24, y, [34, 26, 38, 30, 24, 36][r], on ? 'g5' : 'ink') + each([0, 1, 2], function (c) { var w = [14, 18, 10, 16, 12, 20][(r + c * 2) % 6]; return tb(X[c + 1] + 20 - w, y, w, on ? 'g4' : 'axis'); }); }); };
  T.compare = function () { function side(x, ok) { var c = ok ? 'g4' : 'a'; return card(x, 18, 80, 92, 8, 'card', ok ? 'g3' : 'a') + tb(x + 11, 32, 36, 'ink', 4.5) + C(x + 66, 32, 6.5, { f: ok ? 'g1' : 'a1' }) + (ok ? check(x + 66, 32, c) : cross(x + 66, 32, c)) + lines(x + 11, 46, [58, 50, 34], 8) + each(ok ? [9, 15, 22, 29] : [9, 12, 10, 7], function (h, i) { return R(x + 12 + i * 14.5, 101 - h, 10, h, 2, { f: ok ? (i === 3 ? 'g4' : 'g2') : (i === 3 ? 'a' : 'grid') }); }); } return side(14, 0) + side(106, 1); };
  T.flow = function () { return each([0, 1, 2], function (i) { var x = 14 + i * 62.5, on = i === 1; return card(x, 32, 47, 64, 7, on ? 'g1' : 'card', on ? 'g4' : 'edge') + (on ? C(x + 14, 47, 7, { f: 'g4' }) + tb(x + 11.5, 47, 5, 'card') : ring(x + 14, 47, 6.6, 'g3') + tb(x + 11.5, 47, 5, 'g4')) + tb(x + 26, 47, 14, 'ink') + lines(x + 8, 65, [31, 26, 18], 9, on ? 'g3' : 'mute') + (i < 2 ? arrow(x + 49, x + 60.5, 64, 'g4', 1.7) : ''); }); };
  T.stepper = function () { return card(14, 13, 172, 102, 8) + tb(24, 27, 20, 'axis') + P('M56 27H110', { s: 'g3', w: 2 }) + P('M110 27H174', { s: 'grid', w: 2 }) + C(56, 27, 4, { f: 'g3' }) + C(83, 27, 4, { f: 'g3' }) + C(142, 27, 4, { f: 'card', s: 'mute', w: 1.6 }) + C(173, 27, 4, { f: 'card', s: 'mute', w: 1.6 }) + C(112, 27, 9.5, { f: 'g4', fo: .16, k: 'k-th-halo' }) + C(112, 27, 4.4, { f: 'card', s: 'g4', w: 2.6 }) + P('M14 40h172M14 89h172', { s: 'grid', w: 1 }) + tb(26, 51, 70, 'ink', 5) + lines(26, 64, [142, 126, 88], 8) + R(24, 95, 34, 13, 4, { f: 'card', s: 'edge', w: 1 }) + tb(33, 101.5, 16, 'axis') + R(140, 95, 36, 13, 4, { f: 'g4' }) + tb(149, 101.5, 11, 'card') + chev(166, 101.5, 'card', 'r'); };
  T.tabs = function () { return R(14, 14, 118, 20, 7, { f: 'grid' }) + card(52, 16.5, 41, 15, 5) + tb(24, 24, 20, 'axis') + tb(62, 24, 21, 'g4') + tb(103, 24, 20, 'axis') + card(14, 43, 172, 72, 8) + tb(26, 57, 48, 'ink', 5) + lines(26, 69, [62, 54, 60, 36], 9) + hill(104, 54, 70, 50) + C(143, 73, 7, { f: 'a', fo: .17, k: 'k-th-halo' }) + C(143, 73, 3.4, { f: 'a', s: 'card', w: 1.4 }); };
  T['lang-switch'] = function () { return card(14, 13, 172, 102, 8) + P('M14 45h172', { s: 'grid', w: 1 }) + R(24, 24, 10, 10, 3, { f: 'g4' }) + tb(40, 29, 22, 'ink') + R(88, 19, 88, 20, 6, { f: 'grid' }) + card(90.5, 21.5, 41, 15, 5) + tb(101, 29, 20, 'g4') + tb(143, 29, 22, 'axis') + tb(26, 60, 64, 'ink', 5) + lines(26, 73, [142, 126, 134, 88], 10); };
  T.quiz = function () { return tb(18, 19, 118, 'ink', 5) + tb(18, 29, 66, 'ink', 5) + each([0, 1, 2], function (i) { var y = 41 + i * 26, c = ['edge', 'g4', 'a'][i]; return card(14, y, 172, 20, 6, ['card', 'g1', 'a1'][i], c) + R(21, y + 4.5, 11, 11, 3.2, { f: i ? c : 'card', s: c, w: 1 }) + (i === 1 ? check(26.5, y + 10, 'card', .9) : i === 2 ? cross(26.5, y + 10, 'card') : tb(24, y + 10, 5, 'axis')) + tb(41, y + 10, [94, 116, 72][i], i ? c : 'axis'); }); };
  T.papers = function () { return each([0, 1], function (i) { var y = 13 + i * 54; return card(14, y, 172, 47, 7) + tb(24, y + 13, 24, i ? 'g3' : 'g4', 6) + tb(24, y + 23, 15) + P('M58 ' + (y + 8) + 'v31', { s: 'grid', w: 1.2 }) + tb(68, y + 12, 92 - i * 16, 'ink', 4) + P('M68 ' + (y + 17) + 'h' + (92 - i * 16), { s: 'mute', w: 1.1 }) + tb(68, y + 25, 104) + R(68, y + 32, 28, 8.5, 4.2, { f: 'g1', s: 'g2', w: .9 }) + tb(74, y + 36.2, 16, 'g4', 2.4) + R(100, y + 32, 22, 8.5, 4.2, { f: 'g1', s: 'g2', w: .9 }) + tb(106, y + 36.2, 10, 'g4', 2.4); }); };
  T.gallery = function () { return each([0, 1, 2, 3], function (i) { var x = 14 + i * 44; return card(x, 12, 39, 42, 6, 'card', i === 1 ? 'g4' : 'edge') + R(x + 1, 13, 37, 27, 5, { f: 'g1', fo: .8 }) + (i === 0 ? hill(x + 5, 17, 29, 20) : i === 1 ? each([7, 13, 18, 10], function (h, k) { return R(x + 7 + k * 6.8, 37 - h, 4.6, h, 1, { f: k === 2 ? 'a' : 'g3' }); }) : i === 2 ? each([0, 1, 2, 3, 4, 5, 6, 7, 8], function (k) { return R(x + 9 + (k % 3) * 8, 15 + Math.floor(k / 3) * 8, 5.6, 5.6, 1.4, { f: ['g4', 'g1', 'g2', 'g3', 'g5', 'g2', 'g2', 'g3', 'g4'][k] }); }) : ring(x + 10, 27, 4) + P('M' + (x + 14) + ' 27h10', { s: 'g3', w: 1.2 }) + ring(x + 29, 27, 4)) + tb(x + 6, 47, 22, 'ink', 2.6); }) + P('M71 57l7 7 7 -7z', { f: 'g4' }) + card(26, 66, 148, 50, 9) + tb(38, 78, 40, 'ink', 4.5) + cross(163, 78, 'axis') + P('M26 87h148', { s: 'grid', w: 1 }) + hill(38, 91, 84, 20) + lines(132, 95, [32, 26, 30], 7); };
  /* ---- Điều khiển, nhãn ---- */
  T.buttons = function () { return btn(16, 18, 76, 26, 'g4') + btn(102, 18, 76, 26) + btn(16, 56, 54, 20, 'a') + card(80, 56, 42, 20, 6, 'g1', 'g4') + tb(91, 66, 20, 'g4') + card(132, 56, 20, 20, 6) + mark('M138 66h8M142 62v8', 'ink') + card(158, 56, 20, 20, 6) + chev(168, 66, 'ink') + R(16, 89, 96, 21, 7, { f: 'grid' }) + card(18.5, 91.5, 32, 16, 5) + tb(26, 99.5, 17, 'g4') + tb(59, 99.5, 16, 'axis') + tb(88, 99.5, 16, 'axis') + cursor(80, 34); };
  T.dropdown = function () { return tb(24, 16, 34) + card(24, 23, 118, 20, 6, 'card', 'g4') + tb(33, 33, 52, 'ink') + mark('M128.5 34.5l3 -3 3 3', 'g4', 1.5) + card(24, 48, 118, 68, 8) + each([0, 1, 2, 3], function (i) { var y = 59 + i * 15.3, on = i === 1; return (on ? R(28, y - 6.5, 110, 13, 4, { f: 'g1' }) + check(130, y, 'g4') : '') + (i === 3 ? P('M28 ' + (y - 7.7) + 'h110', { s: 'grid', w: 1 }) : '') + tb(35, y, [40, 56, 46, 34][i], on ? 'g4' : i === 3 ? 'a' : 'ink'); }) + cursor(152, 74) + tb(154, 33, 24, 'grid') + tb(154, 41, 16, 'grid'); };
  T.inputs = function () { return tb(18, 17, 36) + card(16, 23, 80, 20, 6, 'card', 'g4') + tb(25, 33, 34, 'ink') + P('M63 28v10', { s: 'a', w: 1.6 }) + tb(106, 17, 28) + card(104, 23, 80, 20, 6) + tb(113, 33, 26) + mark('M171 31.5l2.5 -2.5 2.5 2.5M171 35l2.5 2.5 2.5 -2.5', 'axis', 1.2) + tb(18, 57, 44) + card(16, 63, 80, 20, 6, 'a1', 'a') + tb(25, 73, 18, 'a') + tb(18, 91, 52, 'a', 2.6) + tb(106, 57, 32) + card(104, 63, 80, 50, 6) + lines(113, 74, [58, 62, 50, 24], 8.5, 'ink') + mark('M181 107l-5 5M181 103l-9 9', 'axis', 1) + R(16, 101, 34, 12, 4, { f: 'g4' }) + tb(25, 107, 16, 'card'); };
  T.slider = function () { function row(y, t, c, on) { var x = 20 + 160 * t; return tb(20, y - 15, 40, 'ink') + tb(160, y - 15, 20, on ? c : 'axis') + tb(20, y, 160, 'grid', 4) + tb(20, y, 160 * t, c, 4) + (on ? C(x, y, 13, { f: c, fo: .16, k: 'k-th-halo' }) : '') + C(x, y + 1.2, 6.6, { f: 'shadow' }) + C(x, y, 6, { f: 'card', s: c, w: 2.4 }); } return row(37, .32, 'g3') + row(73, .66, 'g4', 1) + row(109, .48, 'g4'); };
  T.choice = function () { function box(x, y, on) { return R(x, y, 13, 13, 3.6, { f: on ? 'g4' : 'card', s: on ? 'g4' : 'axis', w: 1.4 }) + (on ? check(x + 6.5, y + 6.5, 'card', 1.05) : ''); } function sw(x, y, on) { return R(x, y, 28, 16, 8, { f: on ? 'g4' : 'card', s: on ? 'g4' : 'axis', w: 1.3 }) + C(x + (on ? 20 : 8), y + 8, 5, { f: on ? 'card' : 'axis' }); } return card(14, 13, 82, 60, 8) + box(24, 22, 1) + tb(45, 28.5, 38, 'ink') + box(24, 38, 0) + mark('M27 44.6q1.6 .6 3.2 4.2q3 -7.6 9.6 -12.8', 'g4', 2) + tb(45, 44.5, 30, 'ink') + box(24, 54, 0) + tb(45, 60.5, 34, 'axis') + card(104, 13, 82, 60, 8) + each([0, 1, 2], function (i) { var y = 28.5 + i * 16; return C(121, y, 6.5, { f: i === 1 ? 'g4' : 'card', s: i === 1 ? 'g4' : 'axis', w: 1.4 }) + (i === 1 ? C(121, y, 2.7, { f: 'card' }) : '') + tb(135, y, [34, 38, 28][i], i === 1 ? 'ink' : 'axis'); }) + card(14, 83, 172, 31, 8) + sw(24, 90.5, 1) + tb(59, 98.5, 34, 'ink') + sw(106, 90.5, 0) + tb(141, 98.5, 32, 'axis'); };
  T.search = function () { return card(14, 14, 172, 26, 8, 'card', 'g4') + C(28, 26, 4.6, { s: 'g4', w: 1.7 }) + mark('M31.5 29.5l3.5 3.5', 'g4', 1.8) + tb(42, 27, 42, 'ink') + P('M89 21v12', { s: 'a', w: 1.6 }) + R(166, 20.5, 12, 13, 3, { f: 'card', s: 'edge', w: 1 }) + mark('M173.5 24l-3 6', 'axis', 1.2) + R(14.5, 50, 171, 65, 9, { f: 'g1', fo: .55, s: 'g3', w: 1.2, da: '4 3.5' }) + tb(68, 65, 64, 'ink', 4.5) + tb(48, 77, 104) + card(77, 87, 46, 17, 5.5) + tb(88, 95.5, 24, 'ink'); };
  T.modal = function () { return pane(14, 10, 172, 108) + lines(26, 34, [96, 120, 88], 8) + R(14.5, 10.5, 171, 107, 7, { f: 'ink', fo: .22 }) + card(38, 32, 124, 74, 10) + tb(50, 45, 52, 'ink', 5) + cross(149, 45, 'ink') + P('M38 56h124', { s: 'grid', w: 1 }) + lines(50, 66, [98, 90, 56], 8) + R(116, 88, 36, 12, 4, { f: 'g4' }) + tb(126, 94, 16, 'card') + R(78, 88, 32, 12, 4, { f: 'card', s: 'edge', w: 1 }) + tb(87, 94, 14, 'ink'); };
  T.badges = function () {
    function level(x, n) { return card(x, 14, 50, 17, 8.5) + each([4, 7, 10], function (h, i) { return R(x + 9 + i * 4, 27.5 - h, 2.8, h, .8, { f: i < n ? 'g4' : 'mute' }); }) + tb(x + 25, 22.5, 17, 'ink', 2.6); }
    function star(x, y, on) { var d = '', i, r, t; for (i = 0; i < 10; i++) { r = i % 2 ? 3.1 : 7; t = Math.PI * (i / 5 - .5); d += (i ? 'L' : 'M') + n2(x + r * Math.cos(t)) + ' ' + n2(y + r * Math.sin(t)); } return P(d + 'z', { f: on ? 'g4' : 'mute' }); }
    return level(16, 1) + level(75, 2) + level(134, 3) + R(16, 53, 46, 17, 8.5, { f: 'grid' }) + tb(26, 61.5, 26, 'ink') + R(68, 53, 40, 17, 8.5, { f: 'g1' }) + tb(78, 61.5, 20, 'g4') + R(114.5, 53.5, 44, 16, 8, { f: 'none', s: 'edge', w: 1.2 }) + tb(125, 61.5, 23, 'axis') + each([0, 1, 2, 3, 4], function (i) { return star(24 + i * 19, 100, i < 4); }) + each([0, 1, 2], function (i) { return card(124 + i * 21, 92, 16.5, 16, 4) + tb(128.5 + i * 21, 99.5, 7.5, i ? 'ink' : 'g4'); });
  };
  /* ---- Ảnh, trích dẫn, nguồn, video ---- */
  T.figure = function () {   // lát cắt lá: hàng tế bào giậu, tế bào xốp
    var cell = each([0, 1, 2, 3, 4, 5, 6, 7, 8], function (i) { var x = 25 + i * 17; return R(x, 34, 14, 27, 6, { f: 'g2', s: 'g4', w: 1 }) + each([40, 47.5, 55], function (y) { return C(x + 4.6, y, 1.7, { f: 'g4' }) + C(x + 9.6, y + 1.5, 1.7, { f: 'g4' }); }); });
    var sp = each([[38, 72, 12], [66, 77, 13], [96, 71, 12], [150, 73, 13], [124, 79, 9]], function (e) { return el('ellipse', { cx: e[0], cy: e[1], rx: e[2], ry: 6.4 }, { f: 'g2', s: 'g4', w: 1 }) + C(e[0] - 4, e[1] - 1, 1.7, { f: 'g4' }) + C(e[0] + 4, e[1] + 1.4, 1.7, { f: 'g4' }); });
    return card(14, 12, 172, 78, 8) + R(20, 18, 160, 66, 5, { f: 'g1' }) + each([0, 1, 2, 3, 4, 5], function (i) { return R(24 + i * 25.7, 22, 23, 9, 3, { f: 'card', s: 'g3', w: 1 }); }) + cell + sp +
      R(162, 66, 18, 18, 5, { f: 'card', s: 'edge', w: 1 }) + C(170, 74, 3.4, { s: 'g4', w: 1.5 }) + mark('M172.6 76.6l2.6 2.6', 'g4', 1.6) + tb(16, 101, 24, 'g4', 4) + tb(46, 101, 118) + tb(16, 111, 64, 'mute', 2.4);
  };
  T.quote = function () {
    function q(x) { return P('M' + (x + 9) + ' 27c-6 2.4 -9 6.4 -9 12.4a5.3 5.3 0 1 0 5.3 -5.3c.2 -2.4 1.7 -4.1 4.7 -5.3z', { f: 'g3' }); }
    return card(14, 14, 172, 100, 10) + q(25) + q(38) + tb(60, 33, 108, 'ink', 6) + tb(60, 46, 94, 'ink', 6) + tb(60, 59, 62, 'ink', 6) + tb(60, 76, 100) + tb(60, 85, 72) + tb(60, 101, 30, 'g4', 4) + C(97, 101, 1.2, { f: 'axis' }) + tb(103, 101, 42, 'mute', 3.4);
  };
  T.footnotes = function () {
    function br(x, y, c) { return mark('M' + (x + 2) + ' ' + (y - 4) + 'h-2v8h2M' + (x + 7) + ' ' + (y - 4) + 'h2v8h-2', c, 1.3) + C(x + 4.5, y, 1.5, { f: c }); }
    return lines(18, 19, [92], 8) + br(113, 16, 'a') + tb(128, 19, 54) + lines(18, 30, [160, 60], 11) + br(82, 38, 'g4') + tb(97, 41, 74) + P('M117.5 23C117.5 58 30 50 30 71', { s: 'a', w: 1.4, da: '3 3' }) + mark('M27 68l3 3.5 3 -3.5', 'a', 1.4) +
      P('M14 59H186', { s: 'edge', w: 1 }) + R(14, 73, 172, 19, 5, { f: 'a1' }) + br(21, 82.5, 'a') + tb(40, 80, 112, 'ink') + tb(40, 86.5, 70) + mark('M173 86v-7M170.5 81l2.5 -2.5 2.5 2.5', 'a', 1.4) + br(21, 105, 'g4') + tb(40, 102.5, 96, 'ink') + tb(40, 109, 84) + mark('M173 108.5v-7M170.5 103.5l2.5 -2.5 2.5 2.5', 'g4', 1.4);
  };
  T.media = function () {
    return card(14, 12, 172, 72, 8) + R(14.5, 12.5, 171, 71, 7.5, { f: 'g1' }) + C(56, 48, 25, { s: 'g3', w: 1.2, da: '2 4' }) + C(56, 48, 8, { f: 'g4' }) + C(56, 73, 4.5, { f: 'ink' }) + C(144, 48, 19, { f: 'g3' }) + P('M144 29a19 19 0 0 1 0 38z', { f: 'card' }) +
      C(100, 48, 13, { f: 'g4' }) + P('M96.5 42v12l9.5 -6z', { f: 'card' }) + each([0, 1, 2], function (i) { var y = 93 + i * 10.5, on = i === 1; return (on ? R(14, y - 5, 172, 10, 3.5, { f: 'g1' }) : '') + tb(20, y, 14, 'g4', 3) + tb(42, y, [96, 118, 84][i], on ? 'ink' : 'mute', 3); });
  };
  T['before-after'] = function () {   // cùng một thung lũng: chữ V | chữ U
    var id = 'k-ut' + (++uid);
    return card(14, 12, 172, 104, 9) + '<clipPath id="' + id + '"><rect x="14.5" y="12.5" width="171" height="103" rx="8.5"/></clipPath><g clip-path="url(#' + id + ')">' +
      R(14, 12, 172, 104, 0, { f: 'g1' }) + P('M14 48Q58 50 96 98L100 116H14z', { f: 'g3' }) + P('M14 74Q56 78 84 116H14z', { f: 'g4' }) + P('M100 60L70 46 40 40 14 46V48Q58 50 100 104z', { f: 'g2' }) + P('M99 72q-6 10 0 18t-2 26', { s: 'b', w: 3 }) +
      R(100, 12, 86, 104, 0, { f: 'b1' }) + P('M100 54L116 28 131 46 148 34 170 52 186 44V116H100z', { f: 'mute' }) + P('M116 28l8 9.6 -5 3 -4 -3 -5 4.5 -3 -1z', { f: 'card' }) + P('M100 92Q136 100 146 62 152 44 186 40V116H100z', { f: 'g4' }) + P('M100 88Q134 98 143 72L152 116H100z', { f: 'g2' }) + el('ellipse', { cx: 112, cy: 104, rx: 20, ry: 5.5 }, { f: 'b' }) + '</g>' +
      R(98.5, 12.5, 3, 103, 0, { f: 'card' }) + C(100, 64, 11, { f: 'card', s: 'g4', w: 1.8 }) + chev(95.5, 64, 'g4', 'l') + chev(104.5, 64, 'g4', 'r') + R(20, 18, 34, 11, 5.5, { f: 'card' }) + tb(27, 23.5, 20, 'ink') + R(147, 18, 33, 11, 5.5, { f: 'card' }) + tb(154, 23.5, 19, 'ink');
  };
  /* ---- Bài tập ---- */
  T.numeric = function () {
    return tb(18, 21, 132, 'ink', 5) + tb(18, 32, 78, 'ink', 5) + R(16, 45, 88, 30, 7, { f: 'g1', s: 'g4', w: 1.6 }) + mark('M29 54.5l4.5 -3v15M45 54q4 -5 7 -1t-7 13h9M62 66.5v.01M76 52h-7l-1 6q6 -2.5 8 2t-8.5 6', 'ink', 2) +
      card(112, 45, 44, 30, 7) + tb(121, 60, 16, 'ink', 4) + chev(145, 60, 'axis') + R(164, 50, 20, 20, 6, { f: 'g4' }) + check(174.5, 60.5, 'card', 1.4) + P('M20 100H180', { s: 'grid', w: 4 }) + P('M82 100H118', { s: 'g3', w: 8, o: .55 }) + P('M100 91v18', { s: 'g4', w: 2 }) + halo(109, 100, 4.2) + each([20, 60, 140, 180], function (x) { return P('M' + x + ' 96v8', { s: 'axis', w: 1.2 }); });
  };
  T.multi = function () {
    return tb(18, 18, 124, 'ink', 5) + each([1, 0, 1, 1], function (on, i) { var y = 29 + i * 22.5; return card(14, y, 172, 18, 6, on ? 'g1' : 'card', on ? 'g4' : 'edge') + R(21, y + 3.5, 11, 11, 3, { f: on ? 'g4' : 'card', s: on ? 'g4' : 'axis', w: 1.2 }) + (on ? check(26.5, y + 9, 'card') : '') + tb(40, y + 9, [74, 96, 58, 84][i], on ? 'ink' : 'mute'); });
  };
  T.match = function () {
    var Y = [24, 52, 80, 108].map(function (y) { return y - 2; }), to = [1, 0, 3, 2];
    return each([0, 1, 2], function (i) { var a = Y[i], b = Y[to[i]]; return P('M76 ' + a + 'C100 ' + a + ' 100 ' + b + ' 124 ' + b, { s: 'g3', w: 2.2 }); }) + P('M76 106C94 106 98 92 108 86', { s: 'a', w: 2.2, da: '1 5' }) + C(109, 85.5, 3.6, { f: 'a' }) +
      each(Y, function (y, i) { var r = to.indexOf(i), hot = i === 3, free = r === 3; return card(14, y - 10, 62, 20, 6, hot ? 'a1' : 'card', hot ? 'a' : 'edge') + tb(22, y, [34, 26, 38, 30][i], 'ink') + C(76, y, 5.5, { f: hot ? 'card' : 'g4', s: hot ? 'a' : 'g4', w: 1.6 }) + card(124, y - 10, 62, 20, 6) + tb(137, y, [40, 32, 26, 36][i]) + C(124, y, 5.5, { f: free ? 'card' : 'g4', s: free ? 'axis' : 'g4', w: 1.6 }); });
  };
  T.order = function () {
    function row(y, w, on) { return card(14, y, 172, 20, 6, 'card', on ? 'a' : 'edge') + C(27, y + 10, 6.2, { f: on ? 'a1' : 'g1' }) + tb(24.5, y + 10, 5, on ? 'a' : 'g4') + tb(41, y + 10, w, 'ink') + mark('M157 ' + (y + 12) + 'l3 -4 3 4M170 ' + (y + 8) + 'l3 4 3 -4', 'axis', 1.4); }
    return row(12, 74) + R(14, 38, 172, 20, 6, { f: 'grid', s: 'axis', w: 1, da: '3 3' }) + row(64, 86) + row(90, 58) + '<g transform="translate(5 -3) rotate(-2 100 48)">' + row(38, 96, 1) + '</g>' + cursor(134, 48);
  };
  T.cloze = function () {
    function slot(x, y, w, on) { return R(x, y - 8, w, 16, 5, { f: on ? 'g1' : 'card', s: on ? 'g4' : 'a', w: 1.4, da: on ? 'none' : '3 3' }) + (on ? tb(x + 9, y, w - 18, 'g4', 4) : ''); }
    return tb(18, 24, 40) + slot(64, 24, 48, 1) + tb(118, 24, 62) + tb(18, 48, 74) + slot(98, 48, 44) + tb(148, 48, 30) + tb(18, 70, 58) + R(14, 83, 172, 32, 8, { f: 'grid', fo: .8 }) + each([[21, 42], [69, 48], [123, 56]], function (c, i) { var on = i === 1; return card(c[0], 91, c[1], 16, 8, on ? 'a1' : 'card', on ? 'a' : 'edge') + tb(c[0] + 11, 99, c[1] - 22, on ? 'a' : 'ink', 3.4); }) + cursor(108, 101);
  };
  T.flashcards = function () {
    return '<g transform="rotate(7 100 60)">' + card(40, 18, 124, 74, 9, 'g1', 'g3') + '</g><g transform="rotate(-4 100 60)">' + card(36, 18, 124, 74, 9) + '</g>' + card(38, 16, 124, 76, 9, 'card', 'g4') + tb(66, 44, 68, 'ink', 9) + tb(80, 59, 40) + mark('M142 80a6 6 0 1 1 1.5 -5.5M144 70.5v4.2h-4.2', 'g4', 1.5) +
      each([0, 1, 2, 3, 4, 5], function (i) { return R(38 + i * 21, 108, 18, 5, 2.5, { f: i < 2 ? 'g3' : i === 2 ? 'a' : i === 3 ? 'axis' : 'grid' }); });
  };
  T.exercise = function () {
    return card(14, 12, 172, 104, 9) + P('M14.5 36v-15q0 -8.5 8.5 -8.5h154q8.5 0 8.5 8.5v15z', { f: 'g1', fo: .7 }) + tb(24, 22, 56, 'ink', 5) + tb(150, 22, 26, 'g4', 5) + each(['g3', 'g3', 'a', 'grid'], function (c, i) { return R(24 + i * 38.7, 30, 36, 4, 2, { f: c }); }) +
      each([['g4', 78], ['g4', 62], ['a', 88], ['', 70]], function (r, i) { var y = 49 + i * 18.5; return (i ? P('M14 ' + (y - 9.3) + 'H186', { s: 'grid', w: 1 }) : P('M14 38H186', { s: 'edge', w: 1 })) + tb(24, y, r[1], r[0] ? 'ink' : 'mute') + (r[0] ? C(170, y, 6, { f: r[0] === 'a' ? 'a1' : 'g1' }) + (r[0] === 'a' ? cross(170, y, 'a') : check(170, y, 'g4')) : C(170, y, 5.5, { s: 'mute', w: 1.3 })); });
  };

  return {
    names: function () { return Object.keys(T); },
    svg: function (name) { return T[name] ? '<svg viewBox="0 0 200 128" fill="none" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">' + T[name]() + '</svg>' : ''; }
  };
});
