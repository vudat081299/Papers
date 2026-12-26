/* Khoảng IQ của Peter (98) và Linda (101): đậm ±3 (50%), nhạt ±8.7 (95%). 8.7 = 3 × 1.96 / 0.6745. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  window.LIE_LAB(Kit, 'viz-peter-linda', {
    legend: [{ label: '±3 (50%)', color: 'c1' }, { label: '±8.7 (95%)', kind: 'band', color: 'c1' }],
    draw: function (k, w) {
      var V = k.V, s = k.svg(w, 148), f = V.frame(s, { m: { t: 10, r: 18, b: 26, l: 78 } }), x = V.linear([85, 115], [f.x0, f.x1]);
      V.axes(s, { x: x, y: null, frame: f, xTicks: [85, 90, 95, 100, 105, 110, 115] });
      [['Peter 98', 98, 40], ['Linda 101', 101, 88]].forEach(function (r) {
        V.el('rect', { x: x(r[1] - 8.7), y: r[2] - 11, width: x(8.7) - x(-8.7), height: 22, rx: 5, fill: V.tint('c1', 22) }, s);
        V.el('rect', { x: x(r[1] - 3), y: r[2] - 11, width: x(3) - x(-3), height: 22, rx: 5, fill: V.css('c1') }, s);
        V.marker(s, 'dot', x(r[1]), r[2], { r: 5, color: 'c2' });
        V.text(s, 2, r[2] + 4, r[0], { class: 'k-t-strong' });
      });
    }
  });
});
