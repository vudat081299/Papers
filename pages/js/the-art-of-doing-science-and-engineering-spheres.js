/* Trái: hình vuông cạnh 4, bốn hình tròn bán kính 1 ở bốn góc, hình tròn ở tâm chạm cả bốn: bán kính √2 − 1.
   Phải (dưới, ở màn hẹp): bán kính quả cầu giữa ở n chiều, √n − 1, so với mặt hộp ở cách tâm 2. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-spheres'), NS = [2, 3, 4, 9, 10], HALF = 2;
  if (!fig) return;
  function middle(n) { return Math.sqrt(n) - 1; }
  var box = fig.querySelector('[data-stage]').appendChild(Kit.h('div'));
  function draw() {
    V.clear(box);
    var w = V.innerW(box, 256, 760), wide = w >= 560, u = wide ? 56 : 48, bh = 4 * u + 2, r = Math.SQRT2 - 1, top = 30;
    var s = V.svg(box, { w: w, h: wide ? top + bh + 44 : top + bh + 40 + 222, minFont: true, label: V.ui.text(fig, 'label').textContent });
    var cx = wide ? 2 * u + 8 : w / 2, cy = top + 2 * u;
    V.text(s, cx, 16, 'Hai chiều', { class: 'k-t-strong', 'text-anchor': 'middle' });
    V.el('rect', { x: cx - 2 * u, y: cy - 2 * u, width: 4 * u, height: 4 * u, rx: 2, fill: V.css('viz-card'), stroke: V.css('viz-ink'), 'stroke-width': 1.5 }, s);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { V.el('circle', { cx: cx + c[0] * u, cy: cy + c[1] * u, r: u, fill: V.tint('c1', 18), stroke: V.css('c1'), 'stroke-width': 1.5 }, s); });
    V.el('circle', { cx: cx, cy: cy, r: r * u, fill: V.tint('c2', 24), stroke: V.css('c2'), 'stroke-width': 2 }, s);
    V.text(s, cx, cy + 4, V.fmt(r, 2), { class: 'k-t-strong', 'text-anchor': 'middle' });
    /* cột: bán kính quả cầu giữa theo số chiều */
    var x0 = wide ? 4 * u + 56 : 8, x1 = w - 8, base = wide ? top + bh : top + bh + 40 + 178, H = wide ? 168 : 146, y = V.linear([0, 2.4], [base, base - H]), step = (x1 - x0) / NS.length, bw = Math.min(46, step * 0.6);
    V.text(s, (x0 + x1) / 2, wide ? 16 : top + bh + 32, 'Quả cầu ở giữa to dần', { class: 'k-t-strong', 'text-anchor': 'middle' });
    NS.forEach(function (n, i) {
      var v = middle(n), c = x0 + (i + 0.5) * step, out = v > HALF;
      V.el('rect', { x: c - bw / 2, y: y(v), width: bw, height: base - y(v), rx: 3, fill: V.css(out ? 'c2' : 'viz-2') }, s);
      V.text(s, c, base + 17, String(n), { class: 'k-t-strong', 'text-anchor': 'middle' });
      V.text(s, c, y(v) - 7, V.fmt(v, 2) + (out ? ' · lòi ra' : ''), { class: 'k-t-strong k-t-halo', 'text-anchor': 'middle', style: out ? 'fill: ' + V.textColor('c2') : null });
    });
    V.el('line', { x1: x0, x2: x1, y1: base, y2: base, stroke: V.css('viz-axis'), 'stroke-width': 1 }, s);
    V.el('line', { x1: x0, x2: x1, y1: y(HALF), y2: y(HALF), stroke: V.css('viz-ink'), 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, s);
    V.text(s, x0, y(HALF) - 7, 'mặt hộp: 2', { class: 'k-t-muted k-t-halo' });
    V.text(s, (x0 + x1) / 2, base + 36, 'số chiều', { class: 'k-t-muted', 'text-anchor': 'middle' });
  }
  draw();
  V.onResize(box, draw);
});
