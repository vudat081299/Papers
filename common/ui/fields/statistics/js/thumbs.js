/* fields/statistics/js/thumbs.js — hình thu nhỏ của các component Statistics, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, map = d.map, rep = d.rep;
  function bell(x, m, s) { return Math.exp(-(x - m) * (x - m) / 2 / s / s); }
  function base(y) { return P(D('M', 14, y, 'H', 186), { s: 'axis', w: 1 }); }
  return {
    'stat-tree': function () {   // hai tầng, một nhánh đang chọn chảy tới lá
      var y1 = [40, 88], y2 = [25, 53, 76, 104], on = [0, 1], s = '';
      map([0, 1], function (i) { s += P(d.bez(24, 64, 62, y1[i]), i === on[0] ? { s: 'a', w: 2.3, da: '5 3.4', k: 'k-th-flow' } : { s: 'g3', w: 1.6 }); });
      map([0, 1, 2, 3], function (i) { var act = i === on[1]; s += P(d.bez(92, y1[i >> 1], 118, y2[i]), act ? { s: 'a', w: 2.3, da: '5 3.4', k: 'k-th-flow' } : { s: 'g3', w: 1.6 }); });
      return s + C(22, 64, 4, { f: 'ink' }) + map([0, 1], function (i) { return d.card(62, y1[i] - 8, 30, 16, 5, i ? 'card' : 'a1', i ? 'edge' : 'a') + tb(70, y1[i], 14, 'ink'); }) +
        map([0, 1, 2, 3], function (i) { var a = i === on[1]; return d.card(118, y2[i] - 7.5, 28, 15, 5, a ? 'a1' : 'card', a ? 'a' : 'edge') + tb(126, y2[i], 12, a ? 'ink' : 'mute') + R(156, y2[i] - 7, 30, 14, 7, { f: a ? 'a' : 'g1', s: a ? 'a' : 'g3', w: 1 }) + tb(163, y2[i], 16, a ? 'card' : 'g4'); });
    },
    'stat-frequency': function () {   // lưới chấm: có bệnh ở trên, dương tính tô đặc
      var q = 8, x0 = 16, y = 18;
      return rep(8, function (i) { return C(x0 + 4 + q * i, y, 3, i < 7 ? { f: 'a' } : { f: 'a1', s: 'a', w: 1 }); }) +
        rep(21 * 11, function (i) { var c = i % 21, r = Math.floor(i / 21), pos = i < 30; return C(x0 + 4 + q * c, y + 14 + q * r, pos ? 3 : 2.5, pos ? { f: 'g4' } : { f: 'g1', s: 'g2', w: .8 }); });
    },
    'stat-venn': function () {   // hai vòng, phần giao tô đậm
      var r = 36, a = 80, b = 120, y = 66, h = Math.sqrt(r * r - 400), lens = D('M', 100, y - h, 'A', r, r, 0, 0, 1, 100, y + h, 'A', r, r, 0, 0, 1, 100, y - h, 'Z');
      return d.card(16, 14, 168, 100, 8) + C(a, y, r, { f: 'g1' }) + C(b, y, r, { f: 'g1' }) + P(lens, { f: 'g3' }) + C(a, y, r, { s: 'g4', w: 1.8, f: 'none' }) + C(b, y, r, { s: 'a', w: 2.6, f: 'none' }) +
        tb(56, y, 12, 'g4') + tb(132, y, 12, 'ink') + tb(93, y, 14, 'ink') + tb(60, 23, 18, 'ink') + tb(122, 23, 18, 'ink') + tb(164, 104, 10, 'mute');
    },
    'stat-distribution': function () {   // chuông, đuôi phải tô san hô, vạch kéo
      function f(x) { return 104 - 78 * bell(x, 96, 27); }
      var c = d.curve(f, 14, 186, 80), t = 132;
      return P(d.under(c, 14, 186, 104), { f: d.fade('g3', .42, .08) }) + P(d.under(d.curve(f, t, 186, 40), t, 186, 104), { f: 'a', fo: .6 }) + base(104) + P(c, { s: 'g4', w: 2.4 }) +
        P(D('M', t, 28, 'V', 104), { s: 'a', w: 1.8 }) + R(t - 15, 17, 30, 14, 7, { f: 'a' }) + tb(t - 9, 24, 18, 'card') + rep(5, function (i) { return tb(22 + i * 37, 112, 9, 'mute', 2.4); });
    },
    'stat-sampling': function () {   // tổng thể méo ở trên, mẫu ở giữa, chuông của trung bình ở dưới
      var p = d.curve(function (x) { return 40 - 28 * Math.exp(-(x - 16) / 38); }, 16, 186, 50), m = 56, H = [3, 8, 17, 28, 34, 30, 20, 11, 5, 2];
      return P(d.under(p, 16, 186, 40), { f: 'g2', fo: .6 }) + P(p, { s: 'g3', w: 1.8 }) + P(D('M', 16, 40, 'H', 186), { s: 'axis', w: 1 }) + map([22, 29, 38, 47, 66, 90, 104], function (x) { return C(x, 53, 3, { f: 'g4', fo: .75 }); }) +
        P(D('M', m, 58, 'V', 72), { s: 'a', w: 1.6, da: '3 2.5', k: 'k-th-flow' }) + d.tip(m, 76, Math.PI / 2, 'a', 5.5) + d.halo(m, 53, 4, 'a') +
        map(H, function (h) { var i = H.indexOf(h); return R(26 + i * 8, 114 - h, 6.4, h, 1, { f: 'g4' }); }) + P(d.curve(function (x) { return 114 - 35 * bell(x, 62, 16); }, 16, 112, 50), { s: 'alt', w: 1.7, da: '4 3' }) + P(D('M', 16, 114, 'H', 186), { s: 'axis', w: 1 });
    },
    'stat-intervals': function () {   // nhiều khoảng dọc, hai khoảng trượt giá trị thật
      return map(d.seq(17), function (i) {
        var x = 22 + i * 9.8, miss = i === 5 || i === 13, c = miss ? (i === 5 ? 90 : 38) : 64 + (d.noise(i + 3) - .5) * 34, h = 20 + d.noise(i + 40) * 6;
        return P(D('M', x, c - h, 'V', c + h), { s: miss ? 'a' : 'g3', w: miss ? 3 : 2 }) + C(x, c, miss ? 3 : 2.5, { f: miss ? 'a' : 'g4' });
      }) + P(D('M', 14, 64, 'H', 186), { s: 'ink', w: 1.4, da: '4 3' });
    },
    'stat-power': function () {   // H₀, H₁, ngưỡng, vùng α β power
      function f(m) { return function (x) { return 104 - 76 * bell(x, m, 22); }; }
      var a = 72, b = 124, k = 108, h1 = d.curve(f(b), 48, 186, 70);
      return P(d.under(d.curve(f(b), k, 186, 40), k, 186, 104), { f: 'g2' }) + P(d.under(d.curve(f(b), 48, k, 40), 48, k, 104), { f: 'mute', fo: .3 }) + P(d.under(d.curve(f(a), k, 150, 30), k, 150, 104), { f: 'a', fo: .8 }) + base(104) +
        P(d.curve(f(a), 14, 150, 70), { s: 'ink', w: 1.7 }) + P(h1, { s: 'g4', w: 2.4 }) + P(D('M', k, 18, 'V', 104), { s: 'a', w: 1.8, da: '4 3' }) + tb(a - 6, 19, 12, 'ink') + tb(b + 4, 19, 12, 'g4') + tb(k - 5, 112, 10, 'mute', 2.4);
    },
    'stat-test': function () {   // phân phối khi H₀ đúng, thống kê đã thấy, dòng kết quả
      function f(x) { return 84 - 62 * bell(x, 84, 23); }
      var c = d.curve(f, 14, 160, 70), t = 128;
      return P(d.under(d.curve(f, t, 160, 30), t, 160, 84), { f: 'a', fo: .7 }) + P(d.under(d.curve(f, 14, 40, 30), 14, 40, 84), { f: 'a', fo: .7 }) + P(D('M', 14, 84, 'H', 186), { s: 'axis', w: 1 }) + P(c, { s: 'g4', w: 2.4 }) + d.arrow(t, 40, t, 82, 'a', 2.2, 7) + tb(t - 10, 33, 24, 'ink') +
        d.card(14, 95, 172, 20, 6) + tb(22, 105, 34, 'ink') + tb(66, 105, 24, 'mute') + R(128, 99.5, 50, 11, 5.5, { f: 'g1' }) + tb(137, 105, 32, 'g4');
    },
    'stat-bayes': function () {   // prior đứt, likelihood chàm, posterior tô ngọc
      function f(m, s, h) { return function (x) { return 104 - h * bell(x, m, s); }; }
      var p = f(103, 15.5, 84), c = d.curve(p, 40, 170, 70);
      return P(d.under(c, 40, 170, 104), { f: d.fade('g3', .55, .15) }) + base(104) + P(d.curve(f(74, 25, 50), 14, 186, 70), { s: 'ink', w: 1.6, da: '4 3.5' }) + P(d.curve(f(122, 20, 66), 14, 186, 70), { s: 'alt', w: 1.8 }) + P(c, { s: 'g4', w: 2.6 }) +
        d.arrow(74, 45, 92, 34, 'a', 1.6, 5.5, '3 2.5') + rep(5, function (i) { return tb(22 + i * 37, 112, 9, 'mute', 2.4); });
    },
    'stat-resample': function () {   // hai hàng chấm lẫn màu, histogram, vạch đã thấy
      var A = [[24, 1], [44, 1], [58, 0], [76, 1], [96, 0], [130, 0], [158, 0]], B = [[34, 1], [52, 0], [66, 1], [88, 0], [104, 1], [122, 1], [176, 0]], H = [2, 5, 10, 18, 26, 33, 36, 32, 25, 17, 9, 5, 2];
      function row(L, y) { return map(L, function (q) { return C(q[0], y - 5, 3.6, { f: q[1] ? 'g4' : 'alt' }); }) + P(D('M', 14, y, 'H', 186), { s: 'axis', w: 1 }); }
      return row(A, 24) + row(B, 48) + P('M58 28C58 34 52 32 52 37', { s: 'a', w: 1.5, da: '3 2.5', k: 'k-th-flow' }) + P('M122 40C122 34 130 36 130 30', { s: 'a', w: 1.5, da: '3 2.5', k: 'k-th-flow' }) +
        map(d.seq(13), function (i) { return R(35 + i * 10, 112 - H[i] * 1.35, 8, H[i] * 1.35, 1, { f: i > 10 || i < 2 ? 'a' : 'g3' }); }) + base(112) + P(D('M', 144, 60, 'V', 112), { s: 'a', w: 2 }) + tb(149, 65, 22, 'ink');
    }
  };
});
