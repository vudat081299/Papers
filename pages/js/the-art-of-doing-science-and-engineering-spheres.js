/* Hình vuông cạnh 4, bốn hình tròn bán kính 1 ở bốn góc, hình tròn ở tâm chạm cả bốn: bán kính √2 − 1. Ở n chiều bán kính ấy là √n − 1 (bảng dưới hình). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-spheres');
  if (!fig) return;
  var box = fig.querySelector('[data-stage]').appendChild(Kit.h('div'));
  function draw() {
    V.clear(box);
    var w = V.innerW(box, 256, 900), u = 60, cx = w / 2, cy = 2 * u + 8, r = Math.SQRT2 - 1, s = V.svg(box, { w: w, h: 4 * u + 16, minFont: true, label: V.ui.text(fig, 'label').textContent });
    V.el('rect', { x: cx - 2 * u, y: cy - 2 * u, width: 4 * u, height: 4 * u, rx: 2, fill: V.css('viz-card'), stroke: V.css('viz-ink'), 'stroke-width': 1.5 }, s);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { V.el('circle', { cx: cx + c[0] * u, cy: cy + c[1] * u, r: u, fill: V.tint('c1', 18), stroke: V.css('c1'), 'stroke-width': 1.5 }, s); });
    V.el('circle', { cx: cx, cy: cy, r: r * u, fill: V.tint('c2', 24), stroke: V.css('c2'), 'stroke-width': 2 }, s);
    V.text(s, cx, cy + 4, V.fmt(r, 2), { class: 'k-t-strong', 'text-anchor': 'middle' });
  }
  draw();
  V.onResize(box, draw);
});
