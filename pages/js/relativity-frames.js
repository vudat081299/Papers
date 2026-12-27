/* Hình viz-frames: một cú tung bóng, nhìn từ sân ga hoặc từ trên tàu. Quỹ đạo tính theo g = 9.8 m/s². Lời: khối viz-frames trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var G = 9.8, FLY = 1.2, U0 = G * FLY / 2, HAND = 1.1, CAR = 3.4, WORLD = 9.4;    // giây bay, vận tốc tung, độ cao tay, dài toa tàu, bề rộng cảnh (m)
  function high(t) { return HAND + U0 * t - G * t * t / 2; }
  window.REL.lab(Kit, 'viz-frames', {
    choice: ['view', 'Đứng nhìn từ', [['ground', 'Sân ga'], ['train', 'Trên tàu']], 'ground'],
    ranges: [['kmh', 'Tốc độ tàu', 0, 18, 1, 10, function (v) { return v + ' km/h'; }]],
    reads: [['side', 'Bạn thấy bóng đi ngang'], ['up', 'Bóng lên cao thêm'], ['time', 'Thời gian bay']],
    still: 0.75, end: function () { return FLY + 0.5; },
    paint: function (k, w) {
      var V = k.V, m = w / WORLD, H = Math.round(3.5 * m + 74), y0 = H - 34, svg = k.svg(w, H), v = k.v.kmh / 3.6, ground = k.v.view === 'ground';
      k.out('side', V.fmt(ground ? v * FLY : 0, 2) + ' m'); k.out('up', V.fmt(U0 * U0 / 2 / G, 2) + ' m'); k.out('time', V.fmt(FLY, 2) + ' s');
      k.g = { m: m, y0: y0, v: v, ground: ground, w: w, x0: ground ? 0.95 : (WORLD - CAR) / 2 };
      V.text(svg, 0, 16, k.say(v === 0 ? 'still' : k.v.view), { class: 'k-t-strong' });
      V.el('line', { x1: 0, x2: w, y1: y0, y2: y0, stroke: 'var(--viz-axis)', 'stroke-width': 1.5 }, svg);
      return V.el('g', null, svg);
    },
    move: function (k, g, time) {
      var V = k.V, c = k.g, m = c.m, t = Math.min(time, FLY), X = function (x) { return x * m; }, Y = function (y) { return c.y0 - y * m; };
      var shift = c.ground ? 0 : -c.v * t, car = c.x0 + (c.ground ? c.v * t : 0), hand = CAR * 0.5, i;
      for (i = -1; i < 7; i++) {            // cột bên đường: đứng yên với sân ga, trôi về sau với người trên tàu
        var px = X(i * 2.4 + 0.45 + shift);
        if (px < 4 || px > c.w - 4) continue;
        V.el('path', { d: 'M' + px + ' ' + c.y0 + 'v' + -2.6 * m, stroke: 'var(--viz-grid)', 'stroke-width': 3 }, g);
        V.el('circle', { cx: px, cy: Y(2.75), r: 0.16 * m, fill: 'var(--viz-grid)' }, g);
      }
      V.el('rect', { x: X(car), y: Y(0.62), width: CAR * m, height: 0.34 * m, rx: 4, fill: V.css('viz-2'), stroke: V.css('viz-4'), 'stroke-width': 1.5 }, g);
      [0.6, CAR - 0.6].forEach(function (d) { V.el('circle', { cx: X(car + d), cy: Y(0.16), r: 0.16 * m, fill: V.css('viz-5') }, g); });
      person(car + hand - 0.34, 0.62, 'viz-5');
      if (c.ground) { person(0.4, 0, 'viz-axis'); V.text(g, X(0.4), c.y0 + 18, k.say('you'), { class: 'k-t-muted', 'text-anchor': 'middle' }); }
      else V.text(g, X(car + hand - 0.34), c.y0 + 18, k.say('you'), { class: 'k-t-muted', 'text-anchor': 'middle' });
      function person(x, y, color) {
        V.el('circle', { cx: X(x), cy: Y(y + 0.86), r: 0.15 * m, fill: V.css(color) }, g);
        V.el('rect', { x: X(x - 0.14), y: Y(y + 0.66), width: 0.28 * m, height: 0.66 * m, rx: 0.1 * m, fill: V.css(color) }, g);
      }
      function ball(s) { return [X(c.x0 + hand + (c.ground ? c.v * s : 0)), Y(high(s) + 0.2)]; }
      V.el('path', { d: 'M' + V.range(41).map(function (j) { return ball(FLY * j / 40).join(' '); }).join('L'), fill: 'none', stroke: V.css('c2'), 'stroke-width': 1.75, 'stroke-dasharray': '4 4' }, g);
      for (i = 0; i * 0.1 <= t + 1e-9; i++) { var q = ball(i * 0.1); V.el('circle', { cx: q[0], cy: q[1], r: 4, fill: V.tint('c2', 45) }, g); }
      var b = ball(t);
      V.marker(g, 'dot', b[0], b[1], { r: 7, color: 'c2', halo: true });
    }
  });
});
