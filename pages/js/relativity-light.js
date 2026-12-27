/* Hình viz-light: tia sáng bắn từ tên lửa, so cách cộng tốc độ của quả bóng với ánh sáng thật; hệ của người đứng ngoài. Lời: khối viz-light trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var CROSS = 2.6;                      // giây trên màn hình để ánh sáng thật băng hết làn
  window.REL.lab(Kit, 'viz-light', {
    ranges: [['b', 'Tốc độ tên lửa', 0, 0.9, 0.01, 0.5, function (v) { return v.toFixed(2) + ' c'; }]],
    reads: [['ball', 'Nếu như quả bóng'], ['real', 'Thật sự đo được'], ['gap', 'Quả bóng tới sớm hơn']],
    worst: { gap: '33% thời gian' },
    still: CROSS * 0.62, end: function () { return CROSS + 0.6; },
    paint: function (k, w) {
      var V = k.V, b = k.v.b, svg = k.svg(w, 252), x0 = 16, x1 = w - 42;
      k.out('ball', V.fmt(1 + b, 2) + ' c'); k.out('real', '1.00 c'); k.out('gap', b ? V.fmt(100 * (1 - 1 / (1 + b)), 0) + '% thời gian' : k.say('none'));
      k.g = { x0: x0, x1: x1, lanes: [[72, 'ball', 'viz-axis', 1 + b], [186, 'real', 'c2', 1]] };
      k.g.lanes.forEach(function (l) {
        V.text(svg, 2, l[0] - 42, k.say(l[1]) + ' · ' + V.fmt(l[3], 2) + ' c', { class: 'k-t-strong' });
        V.el('rect', { x: 1, y: l[0] - 30, width: w - 2, height: 66, rx: 8, fill: 'var(--viz-card)', stroke: 'var(--viz-edge)' }, svg);
        V.el('line', { x1: x1, x2: x1, y1: l[0] - 22, y2: l[0] + 28, stroke: 'var(--viz-axis)', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, svg);
        V.text(svg, w - 8, l[0] + 7, k.say('finish'), { class: 'k-t-muted', 'text-anchor': 'end' });
      });
      return V.el('g', null, svg);
    },
    move: function (k, g, t) {
      var V = k.V, c = k.g, u = Math.min(t / CROSS, 1), L = c.x1 - c.x0, rk = 34;
      c.lanes.forEach(function (l) {
        var y = l[0], tail = c.x0 + u * k.v.b * (L - rk), f = Math.min(u * l[3], 1), start = c.x0 + rk, x = start + f * (c.x1 - start);
        V.el('path', { d: window.REL.rocket(tail, y + 17, rk, 16), fill: V.css('viz-2'), stroke: V.css('viz-4'), 'stroke-width': 1.5 }, g);
        V.el('line', { x1: start, x2: x, y1: y - 10, y2: y - 10, stroke: V.css(l[2]), 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
        V.marker(g, 'dot', x, y - 10, { r: 6, color: l[2], halo: l[1] === 'real' });
      });
    }
  });
});
