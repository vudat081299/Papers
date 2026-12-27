/* Hình viz-twin: hai đường đi qua không-thời gian, trục đứng (năm) và trục ngang (năm ánh sáng) cùng tỷ lệ. Lời: khối viz-twin trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var RUN = 7;            // giây trên màn hình cho cả chuyến đi
  function step(T) { return [0.5, 1, 2, 5, 10, 20, 50].filter(function (s) { return T / s <= 14; })[0]; }
  window.REL.lab(Kit, 'viz-twin', {
    ranges: [['b', 'Tốc độ tên lửa', 0.3, 0.999, 0.001, 0.99, function (v) { return v.toFixed(3) + ' c'; }],
      ['d', 'Tới sao', 1, 20, 1, 4, function (v) { return v + ' năm ánh sáng'; }]],
    reads: [['home', 'Người ở nhà già thêm'], ['ship', 'Người trên tên lửa già thêm'], ['gap', 'Chênh lệch']],
    worst: { home: '133.3 năm', ship: '127.2 năm', gap: '38.4 năm' },
    still: RUN, fresh: true, end: function () { return RUN + 1.2; },
    paint: function (k, w) {
      var V = k.V, b = k.v.b, D = k.v.d, T = 2 * D / b, tau = T / window.REL.gamma(b), wide = w >= 520, H = wide ? 372 : 468, svg = k.svg(w, H);
      var y0 = 340, y1 = 40, s = (y0 - y1) / T, xh = wide ? 96 : 70, xs = xh + D * s, st = step(T), items = [];
      k.g = { T: T, tau: tau, y0: y0, s: s, xh: xh, xs: xs, D: D, b: b, wide: wide, w: w };
      k.out('home', V.fmt(T, 1) + ' năm'); k.out('ship', V.fmt(tau, tau < 10 ? 2 : 1) + ' năm'); k.out('gap', V.fmt(T - tau, 1) + ' năm');
      V.el('line', { x1: xs, x2: xs, y1: y0, y2: y1, stroke: 'var(--viz-grid)', 'stroke-width': 1.5 }, svg);
      V.el('path', { d: 'M' + xh + ' ' + y0 + 'l' + (T / 2 * s) + ' ' + (-T / 2 * s) + 'L' + xh + ' ' + y1, fill: 'none', stroke: 'var(--viz-axis)', 'stroke-width': 1.25, 'stroke-dasharray': '4 4' }, svg);
      V.el('line', { x1: xh, x2: xh, y1: y0, y2: y1, stroke: V.css('c1'), 'stroke-width': 2.5 }, svg);
      V.el('path', { d: 'M' + xh + ' ' + y0 + 'L' + xs + ' ' + (y0 + y1) / 2 + 'L' + xh + ' ' + y1, fill: 'none', stroke: V.css('c2'), 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, svg);
      V.range(Math.floor(T / st) + 1).forEach(function (i) {
        var y = y0 - i * st * s;
        V.el('line', { x1: xh - 9, x2: xh, y1: y, y2: y, stroke: V.css('c1'), 'stroke-width': 2 }, svg);
        if (i % 2 === 0) V.text(svg, xh - 14, y + 4, String(i * st), { class: 'k-t-muted', 'text-anchor': 'end' });
      });
      V.range(Math.floor(tau / st + 1e-9) + 1).forEach(function (i) { var p = ship(k.g, i * st / tau); V.marker(svg, 'ring', p[0], p[1], { r: 4, color: 'c2' }); });
      V.text(svg, 2, 16, k.say('time') + ' (năm)', { class: 'k-t-muted' });
      V.text(svg, xh, y0 + 20, k.say('home'), { class: 'k-t-muted', 'text-anchor': 'middle' });
      V.text(svg, Math.max(xs, xh + 62), y0 + 20, k.say('star'), { class: 'k-t-muted', 'text-anchor': 'middle' });
      if (wide || w > 330) V.text(svg, xh + T / 2 * s + 8, (y0 + y1) / 2 + 4, k.say('light'), { class: 'k-t-muted' });
      return V.el('g', null, svg);
    },
    move: function (k, g, t) {
      var V = k.V, c = k.g, u = Math.min(t / RUN, 1), p = ship(c, u);
      V.marker(g, 'dot', c.xh, c.y0 - c.T * u * c.s, { r: 6, color: 'c1' });
      V.marker(g, 'dot', p[0], p[1], { r: 6, color: 'c2', halo: true });
      var bx = c.wide ? 326 : 2, bw = c.w - bx - 4, y = c.wide ? 120 : 386;
      [['home2', c.T * u, 'c1'], ['ship2', c.tau * u, 'c2']].forEach(function (r, i) {
        var yy = y + i * (c.wide ? 84 : 44), txt = V.fmt(r[1], r[1] < 10 ? 2 : 1) + ' năm';
        V.text(g, bx, yy, k.say(r[0]), { class: 'k-t-strong' });
        V.text(g, bx + bw, yy, txt, { class: 'k-t-strong', 'text-anchor': 'end', style: { fill: V.textColor(r[2]) } });
        V.el('rect', { x: bx, y: yy + 9, width: bw, height: c.wide ? 20 : 12, rx: 4, fill: 'var(--viz-grid)' }, g);
        V.el('rect', { x: bx, y: yy + 9, width: Math.max(2, bw * r[1] / c.T), height: c.wide ? 20 : 12, rx: 4, fill: V.css(r[2]) }, g);
      });
    }
  });
  function ship(c, u) { var f = u < 0.5 ? 2 * u : 2 - 2 * u; return [c.xh + (c.xs - c.xh) * f, c.y0 - c.T * u * c.s]; }
});
