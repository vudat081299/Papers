/* Hình viz-sound: các vòng sóng âm quanh một chiếc còi chạy sang phải; vị trí mỗi vòng tính thẳng từ lúc nó được phát. Lời: khối viz-sound trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var F0 = 700, C = 343, EVERY = 0.4;        // Hz, m/s, giây trên màn hình giữa hai vòng
  function hz(k, f) { return k.V.fmt(f, 0) + ' Hz' + (f > 20000 ? ' · ' + k.say('ultra') : ''); }
  window.REL.lab(Kit, 'viz-sound', {
    ranges: [['m', 'Tốc độ còi', 0, 1.6, 0.01, 0.55, function (v) { return k343(v) + ' m/s · Mach ' + v.toFixed(2); }]],
    reads: [['front', 'Nghe ở phía trước'], ['back', 'Nghe ở phía sau'], ['own', 'Còi phát ra']],
    worst: { front: '70,000 Hz · tai không nghe được' },
    still: 0, end: function (k) { return k.g.span / k.g.v; },
    paint: function (k, w) {
      var V = k.V, M = k.v.m, H = 270, svg = k.svg(w, H), cs = Math.max(54, w * 0.12), v = Math.max(M * cs, 1e-6), road = H - 26;
      k.out('front', M >= 1 ? k.say('boom') : hz(k, F0 / (1 - M))); k.out('back', hz(k, F0 / (1 + M))); k.out('own', '700 Hz');
      var clip = V.clip(svg, { x: 0, y: 0, width: w, height: road }, svg, 8);
      V.el('line', { x1: 0, x2: w, y1: road, y2: road, stroke: 'var(--viz-axis)', 'stroke-width': 1.5 }, svg);
      k.g = { w: w, cs: cs, v: M ? v : 1, still: !M, span: w + 80, y: 128, M: M };
      V.text(svg, w - 4, H - 6, k.say('front'), { class: 'k-t-muted', 'text-anchor': 'end' });
      V.text(svg, 4, H - 6, k.say('back'), { class: 'k-t-muted' });
      return V.el('g', null, clip);
    },
    move: function (k, g, t) {
      var V = k.V, c = k.g, home = c.w * (c.M < 1 ? 0.5 : 0.72) + 40, x = c.still ? c.w / 2 : (home + c.v * t) % c.span - 40, age = t % EVERY, reach = Math.hypot(c.w, 260) * (c.M < 1 ? 1 : 2.4);
      for (var a = age, n = 0; a * c.cs * Math.max(0.3, Math.abs(1 - c.M)) < reach && n < 90; a += EVERY, n++) {
        var r = a * c.cs;
        V.el('circle', { cx: x - (c.still ? 0 : c.v) * a, cy: c.y, r: r, fill: 'none', stroke: V.css('c1'), 'stroke-width': 1.5, opacity: Math.max(0.16, 0.85 - r / c.w * 0.7) }, g);
      }
      if (c.M > 1) {
        var th = Math.asin(1 / c.M), far = c.w * 1.6;
        [-1, 1].forEach(function (s) { V.el('line', { x1: x, y1: c.y, x2: x - far * Math.cos(th), y2: c.y + s * far * Math.sin(th), stroke: V.css('c2'), 'stroke-width': 2.5 }, g); });
      }
      V.el('rect', { x: x - 17, y: c.y - 9, width: 34, height: 18, rx: 5, fill: 'var(--viz-card)', stroke: V.css('c2'), 'stroke-width': 2 }, g);
      V.el('path', { d: 'M' + (x - 5) + ' ' + (c.y - 4) + 'l8 4l-8 4z', fill: V.css('c2') }, g);
    }
  });
  function k343(m) { return Math.round(m * C); }
});
