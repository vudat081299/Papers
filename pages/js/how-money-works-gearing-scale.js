/* Thang đòn bẩy 0–100%: hai công ty và ngưỡng 25% theo thông lệ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-gearing-scale');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 186, minFont: true, label: name });
    var x = V.linear([0, 100], [16, W - 22]), y = 78, h = 26;
    V.el('rect', { x: x(0), y: y, width: x(100) - x(0), height: h, rx: 5, class: 'k-track' }, svg);
    V.el('rect', { x: x(0), y: y, width: x(25) - x(0), height: h, rx: 5, fill: V.tint('c1', 34) }, svg);
    V.el('line', { x1: x(25), x2: x(25), y1: y - 5, y2: y + h + 5, stroke: V.css('viz-ink'), 'stroke-dasharray': '4 3', 'stroke-width': 1.4 }, svg);
    [['soft', 1.2 / (2 + 2.455 + 1.2) * 100, 18], ['water', 360 / (82 + 120 + 360) * 100, narrow ? 40 : 18]].forEach(function (c, i) {
      var cx = x(c[1]);
      V.el('line', { x1: cx, x2: cx, y1: c[2] + 8, y2: y + 4, stroke: V.css('viz-axis'), 'stroke-dasharray': '3 3' }, svg);
      V.text(svg, i ? cx : 16, c[2], S(c[0]), { 'text-anchor': i ? 'middle' : 'start', class: 'k-t-strong' });
      V.marker(svg, i ? 'ring' : 'dot', cx, y + h / 2, { r: 7, color: i ? 'c2' : 'c1' });
    });
    [0, 25, 50, 75, 100].forEach(function (v) { V.text(svg, x(v), y + h + 20, v + '%', { 'text-anchor': 'middle', class: 'k-t-muted' }); });
    V.text(svg, x(0), y + h + 50, S('rule'), { class: 'k-t-strong' });
  });
});
