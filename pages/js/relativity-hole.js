/* Hình viz-hole: đồng hồ đứng yên ở r lần bán kính lỗ đen chạy bằng √(1 − 1/r) nhịp đồng hồ ở rất xa. Lời: khối viz-hole trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var MAX = 12, YEARS = 20;                     // hết trục khoảng cách; số năm bên ngoài của một lượt chạy (1 giây = 1 năm)
  function rate(r) { return Math.sqrt(1 - 1 / r); }
  window.REL.lab(Kit, 'viz-hole', {
    ranges: [['r', 'Khoảng cách tới tâm', 1.02, MAX, 0.02, 2, function (v) { return v.toFixed(2) + ' bán kính'; }]],
    reads: [['far', 'Đồng hồ ở rất xa'], ['near', 'Đồng hồ ở gần'], ['rate', 'Nhịp đồng hồ gần']],
    worst: { far: '20.0 năm', near: '19.1 năm', rate: '95.7%' },
    still: 10, end: function () { return YEARS; },
    paint: function (k, w) {
      var V = k.V, r = k.v.r, H = 360, svg = k.svg(w, H), rad = w < 480 ? 20 : 25, F = V.frame(svg, { m: { t: 150, r: rad * 3 + 16, b: 46, l: 44 } });
      var x = V.linear([0, MAX], [F.x0, F.x1]), y = V.linear([0, 1], [F.y0, F.y1]), pts = V.fn(rate, [1.0001, 2], 120).concat(V.fn(rate, [2, MAX], 60)), f = rate(r);
      k.out('rate', V.fmt(f * 100, f < 0.995 ? 1 : 2) + '%');
      V.text(svg, F.x0, 22, k.say('hole'), { class: 'k-t-strong' });
      V.axes(svg, { x: x, y: y, frame: F, xTicks: [1, 2, 4, 6, 8, 10, 12], yTicks: [0, 0.25, 0.5, 0.75, 1], fmtX: String, fmtY: function (v) { return Math.round(v * 100) + '%'; }, xLabel: w < 480 ? null : k.say('x') });
      if (w < 480) V.text(svg, w / 2, H - 6, k.say('x'), { class: 'k-t-muted', 'text-anchor': 'middle' });
      V.el('rect', { x: F.x0, y: 34, width: x(1) - F.x0, height: F.y0 - 34, fill: 'black', stroke: 'var(--viz-axis)' }, svg);
      V.line(svg, pts, { x: x, y: y, color: 'c1' });
      V.el('line', { x1: x(r), x2: x(r), y1: 88 + rad, y2: F.y0, stroke: V.css('c2'), 'stroke-width': 1.25, 'stroke-dasharray': '4 3' }, svg);
      V.marker(svg, 'dot', x(r), y(f), { r: 6, color: 'c2', halo: true });
      k.g = { near: Math.max(x(r), x(1) + 3), far: w - rad - 4, rad: rad, f: f, cy: 84 };
      face(k.g.near, 'c2'); face(k.g.far, 'viz-4');
      V.text(svg, k.g.far + rad, 84 - rad - 26, k.say('far'), { class: 'k-t-strong', 'text-anchor': 'end' });
      if (r < 10.4 || w >= 480) V.text(svg, Math.max(k.g.near, x(1) + 30), 84 - rad - (r > 9 ? 8 : 10), k.say('near'), { class: 'k-t-strong', 'text-anchor': 'middle' });
      function face(cx, color) {
        V.el('circle', { cx: cx, cy: 84, r: rad, fill: 'var(--viz-card)', stroke: V.css(color), 'stroke-width': 2.5 }, svg);
        V.range(12).forEach(function (i) { var a = i * Math.PI / 6; V.el('line', { x1: cx + Math.cos(a) * rad * 0.78, y1: 84 + Math.sin(a) * rad * 0.78, x2: cx + Math.cos(a) * rad * 0.9, y2: 84 + Math.sin(a) * rad * 0.9, stroke: 'var(--viz-axis)' }, svg); });
      }
      return V.el('g', null, svg);
    },
    move: function (k, g, t) {
      var V = k.V, c = k.g;
      k.out('far', V.fmt(t, 1) + ' năm'); k.out('near', V.fmt(t * c.f, 1) + ' năm');
      [[c.near, t * c.f, 'c2'], [c.far, t, 'viz-4']].forEach(function (q) {      // kim quay một vòng mỗi năm
        var a = q[1] * 2 * Math.PI - Math.PI / 2;
        V.el('line', { x1: q[0], y1: c.cy, x2: q[0] + Math.cos(a) * c.rad * 0.66, y2: c.cy + Math.sin(a) * c.rad * 0.66, stroke: V.css(q[2]), 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
        V.el('circle', { cx: q[0], cy: c.cy, r: 3, fill: V.css(q[2]) }, g);
      });
    }
  });
});
