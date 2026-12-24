/* fields/physics/js/thumbs.js — hình thu nhỏ của các component Physics, 200 × 128, cùng nét với js/components/gallery-thumbs.js (Kit.thumbs.add). */
Kit.thumbs.add(function (d) {
  'use strict';
  var R = d.R, C = d.C, P = d.P, D = d.D, tb = d.tb, card = d.card, map = d.map, rep = d.rep, arrow = d.arrow, tip = d.tip, halo = d.halo, dot = d.dot, ring = d.ring, curve = d.curve, under = d.under;
  function line(x1, y1, x2, y2, c, w, da) { return P(D('M', x1, y1, 'L', x2, y2), da ? { s: c, w: w || 1, da: da } : { s: c, w: w || 1 }); }
  return {
    'phys-forces': function () {   // khối trên mặt nghiêng: trọng lực và hai thành phần, phản lực, ma sát
      var a = -Math.PI / 7.2, c = Math.cos(a), s = Math.sin(a), X = 100, Y = 57;
      function at(x, y) { return [X + x * c - y * s, Y + x * s + y * c]; }
      function box(x, y, w, h) { return 'M' + [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)].map(function (p) { return D(p[0], p[1]); }).join('L') + 'Z'; }
      function v(x, y, col, w) { var p = at(x, y); return arrow(X, Y, p[0], p[1], col, w, 6.5); }
      var l = at(-86, 15), r = at(84, 15), g = at(-23.2, 47.8), px = at(-23.2, 0), py = at(0, 47.8);
      return P(D('M', l[0], l[1], 'L', r[0], r[1], 'V', 116, 'H', l[0], 'Z'), { f: 'g1' }) + line(l[0], l[1], r[0], r[1], 'axis', 1.8) + P(box(-20, -15, 40, 30), { f: 'card', s: 'ink', w: 1.3 }) +
        line(g[0], g[1], px[0], px[1], 'axis', 1, '2 2.5') + line(g[0], g[1], py[0], py[1], 'axis', 1, '2 2.5') +
        v(0, 45.5, 'g3', 1.6) + v(-23.2, 0, 'g3', 1.6) + v(-23.2, 47.8, 'g4', 2.4) + v(0, -44, 'g4', 2.4) + v(42, 0, 'a', 2.6) + C(X, Y, 3, { f: 'ink' });
    }
  };
});
