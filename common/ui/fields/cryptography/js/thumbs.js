/* fields/cryptography/js/thumbs.js — hình thu nhỏ của các component Cryptography, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). Bit, luỹ thừa, đường cong đều tính thật. */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, map = d.map, rep = d.rep;
  function plus(x, y, r, c) { return C(x, y, r, { f: 'card', s: c, w: 1.5 }) + P(D('M', x - r, y, 'H', x + r, 'M', x, y - r, 'V', y + r), { s: c, w: 1.5 }); }
  function go(x1, x2, y, c, da) { var s = x2 > x1 ? 1 : -1; return P(D('M', x1, y, 'H', x2 - s * 4), { s: c, w: 2, da: da, k: da ? 'k-th-flow' : null }) + d.tip(x2, y, s > 0 ? 0 : Math.PI, c, 6); }
  return {
    'crypto-xor': function () {   // 01000001 ⊕ 10011111 = 11011110: bit 1 tô đậm, kết quả san hô
      var A = [0, 1, 0, 0, 0, 0, 0, 1], K = [1, 0, 0, 1, 1, 1, 1, 1];
      function row(y, v, on, off, edge) { return rep(8, function (i) { return R(50 + i * 17, y, 15, 22, 4, { f: v[i] ? on : off, s: v[i] ? on : edge, w: 1 }); }); }
      return tb(16, 25, 22, 'ink') + row(14, A, 'g3', 'card', 'edge') + tb(16, 56, 16, 'ink') + row(45, K, 'g3', 'card', 'edge') + P('M16 78H186', { s: 'axis', w: 1.2 }) + plus(26, 78, 6, 'g4') +
        tb(16, 100, 22, 'a') + row(89, A.map(function (a, i) { return a ^ K[i]; }), 'a', 'a1', 'a1');
    },
    'crypto-modes': function () {   // CBC: khối bản mã nối sang phép XOR của khối sau
      return map([0, 1, 2], function (i) {
        var x = 26 + i * 56, c = x + 21, on = i > 0;
        return P(D('M', c, 32, 'V', 96), { s: on ? 'a' : 'axis', w: 1.8 }) + (i < 2 ? P(D('M', c, 90, 'H', x + 49, 'V', 48, 'H', x + 70), { s: 'a', w: 1.8, da: '4 3', k: 'k-th-flow' }) : '') +
          card(x, 12, 42, 20, 4) + tb(x + 6, 19, 30, 'ink') + tb(x + 6, 25.5, 30, 'mute') + plus(c, 48, 6.5, on ? 'a' : 'g4') + R(x + 5, 62, 32, 17, 5, { f: 'g4' }) + tb(x + 13, 70.5, 16, 'card') +
          R(x, 96, 42, 20, 4, { f: on ? 'a1' : 'g1', s: on ? 'a' : 'g3', w: 1.2 }) + tb(x + 6, 103, 30, on ? 'a' : 'g5') + tb(x + 6, 109.5, 30, on ? 'a' : 'g3');
      }) + P('M14 48H37', { s: 'axis', w: 1.8 });
    },
    'crypto-aes': function () {   // ShiftRows: hàng r quay trái r ô; một byte đi từ cột 2 về cột 0
      function grid(x, col, hot) { return rep(16, function (i) { var c = i >> 2, r = i % 4, on = i === hot; return R(x + c * 18, 29 + r * 18, 16, 16, 3.5, { f: on ? 'a' : ['g1', 'g2', 'g3', 'g4'][col(c, r)], s: on ? 'a' : 'none', w: 1 }); }); }
      return tb(38, 18, 24, 'ink') + tb(138, 18, 24, 'ink') + grid(14, function (c) { return c; }, 10) + go(90, 111, 64, 'axis') + grid(115, function (c, r) { return (c + r) % 4; }, 2);
    },
    'crypto-hash': function () {   // hai đầu vào khác một chữ; khoảng nửa số bit đổi màu
      function line(y, c) { return tb(22, y, 26, 'ink') + tb(52, y, 14, 'ink') + R(70, y - 3.5, 8, 7, 2, { f: c }) + tb(82, y, 20, 'ink'); }
      return card(14, 12, 104, 27, 5) + line(20.5, 'g4') + line(31, 'a') + P('M66 41V48', { s: 'axis', w: 1.6 }) + tb(130, 20.5, 36, 'mute') + tb(130, 31, 48, 'a') +
        rep(112, function (i) { var v = d.noise(i + 3), w = d.noise(i * 7 + 1); return R(14 + i % 16 * 10.9, 51 + (i >> 4) * 9.4, 8.5, 7, 2, { f: v < .5 ? 'a' : w < .5 ? 'g3' : 'mute' }); });
    },
    'crypto-modular': function () {   // 3ᵏ mod 17 trên mặt đồng hồ và trên trục k
      var v = [1]; while (v.length < 17) v.push(v[v.length - 1] * 3 % 17);
      function at(i) { var t = i / 17 * 2 * Math.PI - Math.PI / 2; return [64 + 47 * Math.cos(t), 64 + 47 * Math.sin(t)]; }
      function hop(i) { var p = at(v[i]), q = at(v[i + 1]); return P(D('M', p[0], p[1], 'Q', (p[0] + q[0]) / 2 * .7 + 19.2, (p[1] + q[1]) / 2 * .7 + 19.2, q[0], q[1]), { s: i === 4 ? 'a' : 'g3', w: i === 4 ? 2.4 : 1.6 }); }
      return C(64, 64, 47, { f: 'card', s: 'edge', w: 1.4 }) + rep(5, hop) + rep(17, function (i) { var p = at(i), k = v.indexOf(i); return k === 5 ? '' : k >= 0 && k < 5 ? d.dot(p[0], p[1], 4) : C(p[0], p[1], 2.4, { f: 'card', s: 'axis', w: 1.2 }); }) + d.halo(at(v[5])[0], at(v[5])[1], 4.4) +
        P('M128 14V106H186', { s: 'axis', w: 1 }) + P('M' + v.slice(0, 11).map(function (y, i) { return D(132 + i * 5.2, 106 - y * 5.3); }).join('L'), { s: 'g2', w: 1.2 }) + map(v.slice(0, 11), function (y, i) { return C(132 + i * 5.2, 106 - y * 5.3, i === 5 ? 3.6 : 2.4, { f: i === 5 ? 'a' : i < 5 ? 'g4' : 'g3' }); });
    },
    'crypto-pubkey': function () {   // các dòng tính, nhãn secret / public; bảng bình phương và nhân của dòng đang chọn
      return rep(5, function (i) {
        var y = 12 + i * 21, on = i === 3, sec = i % 3 === 0;
        return on ? R(14, y, 96, 18, 4, { f: 'a1', s: 'a', w: 1.4 }) + C(23, y + 9, 4, { f: 'a' }) + tb(32, y + 9, 38, 'a') + R(84, y + 4.5, 20, 9, 4.5, { f: 'g2' }) :
          card(14, y, 96, 18, 4) + C(23, y + 9, 4, { f: 'g2' }) + tb(32, y + 9, [34, 42, 28, 0, 40][i], 'ink') + R(84, y + 4.5, 20, 9, 4.5, sec ? { f: 'g2' } : { f: 'card', s: 'axis', w: 1 });
      }) + card(120, 12, 66, 102, 5) + R(120.5, 12.5, 65, 13, 4.5, { f: 'grid' }) + tb(127, 19, 10, 'ink') + tb(145, 19, 12, 'ink') + tb(165, 19, 14, 'ink') +
        map([1, 0, 1, 1, 0, 1], function (b, i) { var y = 27.5 + i * 14; return (b ? R(121, y, 64, 13, 0, { f: 'g1' }) : '') + C(131, y + 6.5, 3, { f: b ? 'g4' : 'card', s: b ? 'g4' : 'axis', w: 1.2 }) + tb(144, y + 6.5, 13, b ? 'g5' : 'mute') + (b ? tb(164, y + 6.5, 15, i === 5 ? 'a' : 'g5') : ''); });
    },
    'crypto-protocol': function () {   // hai bên trao đổi, kẻ nghe lén ở giữa
      return P('M38 26V116M162 26V116', { s: 'g3', w: 1.8 }) + P('M100 26V116', { s: 'a', w: 1.6, da: '4 3' }) +
        map([[38, 0], [100, 1], [162, 0]], function (p) { return R(p[0] - 22, 12, 44, 18, 5, { f: p[1] ? 'a1' : 'g1', s: p[1] ? 'a' : 'g3', w: 1.3, da: p[1] ? '4 3' : null }) + tb(p[0] - 10, 21, 20, p[1] ? 'a' : 'g5'); }) +
        go(38, 162, 54, 'g4') + go(162, 38, 78, 'g4', '4 3') + map([[56, 47, 32], [112, 71, 32]], function (t) { return tb(t[0], t[1], t[2], 'ink'); }) + d.ring(100, 54, 4, 'a') + d.ring(100, 78, 4, 'a') +
        map([38, 162], function (x) { return card(x - 20, 95, 40, 16, 5) + tb(x - 12, 103, 24, 'g4'); });
    },
    'crypto-curve': function () {   // y² = x³ − 2x + 2: đường thẳng qua P, Q, rồi lật
      function X(x) { return 84 + x * 34; } function Y(y) { return 64 - y * 15; } function f(x) { return Math.sqrt(Math.max(0, x * x * x - 2 * x + 2)); }
      var r = -1.7692924, pts = d.seq(61).map(function (i) { var x = r + 4.3 * Math.pow(i / 60, 2); return [x, f(x)]; }), p = [-1.6, f(-1.6)], q = [.2, f(.2)], s = (q[1] - p[1]) / (q[0] - p[0]), x3 = s * s - p[0] - q[0], y3 = p[1] + s * (x3 - p[0]);
      function L(x) { return D(X(x), Y(p[1] + s * (x - p[0]))); }
      return P('M14 64H186M84 12V116', { s: 'grid', w: 1 }) + P('M' + pts.slice().reverse().concat(pts.map(function (t) { return [t[0], -t[1]]; })).filter(function (t) { return Math.abs(t[1]) < 3.45; }).map(function (t) { return D(X(t[0]), Y(t[1])); }).join('L'), { s: 'g4', w: 2.4 }) +
        P('M' + L(-2.05) + 'L' + L(2.9), { s: 'axis', w: 1.6 }) + P(D('M', X(x3), Y(y3), 'V', Y(-y3)), { s: 'a', w: 1.8, da: '4 3', k: 'k-th-flow' }) + d.ring(X(x3), Y(y3), 3.6, 'axis') + d.dot(X(p[0]), Y(p[1]), 4.6) + d.dot(X(q[0]), Y(q[1]), 4.6) + d.halo(X(x3), Y(-y3), 5);
    },
    'crypto-shamir': function () {   // f(x) = 42 + 7x + 3x²: ba mảnh dựng lại bí mật ở x = 0
      function X(x) { return 38 + x * 27; } function f(x) { return 42 + 7 * x + 3 * x * x; } function Y(x) { return 108 - f(x) * .56; }
      var c = d.curve(function (x) { return Y((x - 38) / 27); }, 26, 180);
      return P('M20 108H186', { s: 'axis', w: 1 }) + P('M38 12V108', { s: 'axis', w: 1.2, da: '3 3' }) + P(d.under(c, 26, 180, 108), { f: d.fade('g3', .34) }) + P(c, { s: 'g4', w: 2.4 }) +
        map([2, 4], function (x) { return d.ring(X(x), Y(x), 4, 'axis'); }) + map([1, 3, 5], function (x) { return P(D('M', X(x), Y(x), 'V', 108), { s: 'g3', w: 1, da: '2 3' }) + d.dot(X(x), Y(x), 5); }) + d.halo(X(0), Y(0), 6);
    }
  };
});
