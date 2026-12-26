/* Đường biên hiệu quả: A, C nằm trên đường, B nằm dưới và có hai cách sửa. Vị trí là minh hoạ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-efficient-frontier');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 330, minFont: true, label: name });
    var f = V.frame(svg, { m: { l: 18, r: 14, t: 40, b: 40 } }), x = V.linear([0, 10], [f.x0, f.x1]), y = V.linear([0, 10], [f.y0, f.y1]);
    var g = function (r) { return 3 * Math.sqrt(r) - .1; }, A = [2, g(2)], B = [4.6, g(2)], C = [7.4, g(7.4)], pts = V.fn(g, [.5, 9.4]);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [], yTicks: [], grid: false });
    V.text(svg, 0, 14, S('y'), { class: 'k-t-muted' });
    V.text(svg, f.x1, svg.H - 10, S('x'), { 'text-anchor': 'end', class: 'k-t-muted' });
    V.line(svg, pts, { x: x, y: y, color: 'c1', width: 2.75 });
    V.text(svg, x(9.4), y(g(9.4)) - 14, S('curve'), { 'text-anchor': 'end', class: 'k-t-strong' });
    V.vector(svg, x(B[0]), y(B[1]), x(B[0]), y(g(B[0])), { from: 16, to: 4, color: 'c2', width: 2 });
    V.vector(svg, x(B[0]), y(B[1]), x(A[0]), y(A[1]), { from: 16, to: 16, color: 'c2', width: 2 });
    (narrow ? S('up').split(/(?<=,) /) : [S('up')]).forEach(function (t, i) { V.text(svg, x(B[0]) + (narrow ? 18 : 12), y((B[1] + g(B[0])) / 2) + 14 + i * 16, t, { class: 'k-t-muted' }); });
    V.text(svg, narrow ? f.x1 : x(B[0]), y(B[1]) + 36, S('left'), { 'text-anchor': narrow ? 'end' : 'middle', class: 'k-t-muted' });
    [['A', A, 'c1'], ['B', B, 'c2'], ['C', C, 'c1']].forEach(function (p) { V.chip(svg, x(p[1][0]), y(p[1][1]), p[0], { color: p[2], solid: true, h: 24 }); });
  });
});
