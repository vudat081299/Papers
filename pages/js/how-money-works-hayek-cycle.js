/* Sóng GDP: cắt lãi suất ở đáy, nâng lãi suất ở đỉnh. Hình minh hoạ, không phải dữ liệu. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-hayek-cycle');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 290, minFont: true, label: name });
    var f = V.frame(svg, { m: { l: 16, r: 16, t: 58, b: 74 } }), x = V.linear([0, 5], [f.x0 + 8, f.x1]), y = V.linear([-1, 1], [f.y0 - 6, f.y1]);
    // Mỗi đơn vị trên trục là nửa chu kỳ; đáy ở số chẵn, đỉnh ở số lẻ.
    var g = function (t) { return -Math.cos(Math.PI * t) * .92 + .03 * t; };
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [], yTicks: [], grid: false });
    V.text(svg, f.x0 - 8, 16, S('y'), { class: 'k-t-muted' });
    V.text(svg, f.x1, svg.H - 8, S('x'), { 'text-anchor': 'end', class: 'k-t-muted' });
    V.line(svg, V.fn(g, [0, 4.75], 160), { x: x, y: y, color: 'c1', width: 2.5, area: true });
    [0, 1, 2, 3, 4].forEach(function (t) { V.marker(svg, 'dot', x(t), y(g(t)), { r: 5, color: t % 2 ? 'c2' : 'c1', halo: t === 2 || t === 3 }); });
    [['up', 2.5], ['down', 3.5]].forEach(function (p) {
      var lines = narrow ? S(p[0]).split(/(?<=,) /) : [S(p[0])], left = p[0] === 'up';
      lines.forEach(function (t, i) { V.text(svg, narrow ? x(left ? 2.68 : 3.32) + (left ? -7 : 7) : x(p[1]) + (left ? -12 : 12), narrow ? y(.8) + i * 15 : y(g(p[1])) - (left ? 14 : 6), t, { 'text-anchor': left ? 'end' : 'start', class: 'k-t-muted' }); });
    });
    V.text(svg, x(2), f.y0 + 22, S('cut'), { 'text-anchor': 'middle', class: 'k-t-strong' });
    V.text(svg, x(2), f.y0 + 38, S('cut-note'), { 'text-anchor': 'middle', class: 'k-t-muted' });
    V.text(svg, x(3), f.y1 - 34, S('raise-note'), { 'text-anchor': 'middle', class: 'k-t-muted' });
    V.text(svg, x(3), f.y1 - 18, S('raise'), { 'text-anchor': 'middle', class: 'k-t-strong' });
  });
});
