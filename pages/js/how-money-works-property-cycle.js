/* Một vòng giá bất động sản: sụt, phục hồi, bùng nổ, chậm lại, sụt; khoảng 18 năm. Hình minh hoạ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-property-cycle');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 310, minFont: true, label: name });
    var f = V.frame(svg, { m: { l: 16, r: 16, t: 66, b: 70 } }), x = V.linear([0, 18], [f.x0 + 6, f.x1 - 6]), y = V.linear([0, 1], [f.y0 - 16, f.y1]);
    var g = function (t) { return (1 - Math.cos(2 * Math.PI * t / 18)) / 2; };
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [], yTicks: [], grid: false });
    V.text(svg, 0, 14, S('y'), { class: 'k-t-muted' });
    V.line(svg, V.fn(g, [0, 18], 160), { x: x, y: y, color: 'c1', width: 2.75, area: true });
    [0, 9, 18].forEach(function (t) { V.marker(svg, 'dot', x(t), y(g(t)), { r: 5.5, color: t === 9 ? 'c2' : 'c1', halo: t === 9 }); });
    V.text(svg, x(9), f.y1 - 32, S('boom-note'), { 'text-anchor': 'middle', class: 'k-t-muted' });
    V.text(svg, x(9), f.y1 - 16, S('boom'), { 'text-anchor': 'middle', class: 'k-t-strong' });
    V.text(svg, x(4.5) - 12, y(.5), S('recover'), { 'text-anchor': 'end', class: 'k-t-strong' });
    V.text(svg, x(13.5) + 12, y(.5), S('slow'), { class: 'k-t-strong' });
    V.text(svg, x(0), y(0) - 14, S('bust'), { 'text-anchor': 'start', class: 'k-t-strong' });
    V.text(svg, x(18), y(0) - 14, S('bust'), { 'text-anchor': 'end', class: 'k-t-strong' });
    V.vector(svg, x(9), f.y0 + 26, x(0), f.y0 + 26, { color: 'viz-axis' });
    V.vector(svg, x(9), f.y0 + 26, x(18), f.y0 + 26, { color: 'viz-axis' });
    V.text(svg, x(9), f.y0 + 50, S('span'), { 'text-anchor': 'middle', class: 'k-t-strong' });
  });
});
