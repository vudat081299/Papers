/* Một đường cầu cắt hai đường cung: cung dịch sang phải thì giá thấp hơn, lượng nhiều hơn. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-supply-demand');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 320, minFont: true, label: name });
    var f = V.frame(svg, { m: { l: 46, r: 40, t: 40, b: 40 } }), x = V.linear([0, 10], [f.x0, f.x1]), y = V.linear([0, 10], [f.y0, f.y1]);
    // Cầu: giá = 9 − 0.8 · lượng. Cung: giá = 1.7 · (lượng − gốc), gốc dịch từ 1 sang 3.4.
    var top = 9.6, k = 1.7, D = function (q) { return 9 - .8 * q; }, eq = function (o) { var q = (9 + k * o) / (k + .8); return [q, D(q)]; }, o1 = 1, o2 = 3.4, e1 = eq(o1), e2 = eq(o2);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [], yTicks: [], grid: false });
    V.text(svg, f.x0, f.y1 - 12, S('y'), { 'text-anchor': 'middle', class: 'k-t-muted' });
    V.text(svg, f.x1, f.y0 + 28, S('x'), { 'text-anchor': 'end', class: 'k-t-muted' });
    [[e1, 'high'], [e2, 'low']].forEach(function (p) {
      V.el('path', { d: 'M' + f.x0 + ',' + y(p[0][1]) + ' H' + x(p[0][0]) + ' V' + f.y0, fill: 'none', stroke: V.css('viz-axis'), 'stroke-dasharray': '4 4' }, svg);
      V.text(svg, f.x0 - 8, y(p[0][1]) + 4, S(p[1]), { 'text-anchor': 'end', class: 'k-t-muted' });
    });
    V.line(svg, [[0, D(0)], [9.8, D(9.8)]], { x: x, y: y, color: 'c1', width: 2.5 });
    V.line(svg, [[o1, 0], [o1 + top / k, top]], { x: x, y: y, color: 'viz-4', width: 2.5 });
    V.line(svg, [[o2, 0], [o2 + top / k, top]], { x: x, y: y, color: 'c2', width: 2.5, dash: '6 5', flow: true });
    V.text(svg, x(9.8), y(D(9.8)) - 10, S('demand'), { 'text-anchor': 'middle', class: 'k-t-strong' });
    V.text(svg, x(o1 + top / k), y(top) - 9, S('supply-low'), { 'text-anchor': narrow ? 'end' : 'middle', class: 'k-t-strong' });
    V.text(svg, x(o2 + top / k), y(top) - 9, S('supply-high'), { 'text-anchor': 'middle', class: 'k-t-strong' });
    V.vector(svg, x(o1 + .45 / k), y(.45), x(o2 + .45 / k), y(.45), { from: 6, to: 6, color: 'viz-ink' });
    V.text(svg, x((o1 + o2) / 2 + .2), f.y0 + 18, S('shift'), { 'text-anchor': 'middle', class: 'k-t-muted' });
    // Màn hẹp: nhãn ① hai dòng nằm trên vạch ngang bên trái, nhãn ② hai dòng bên phải, để không đè đường nào.
    [[e1, 'n1'], [e2, 'n2']].forEach(function (p, i) {
      var lines = narrow ? S(p[1]).split(/(?<=,) /) : [S(p[1])], left = narrow && !i;
      lines.forEach(function (t, j) { V.text(svg, left ? f.x0 + 5 : x(p[0][0]) + (narrow ? 20 : 34), y(p[0][1]) + (left ? -21 : narrow ? -6 : 2) + 15 * j, t, { class: 'k-t-strong' }); });
    });
    V.chip(svg, x(e1[0]), y(e1[1]), '1', { color: 'viz-4', solid: true });
    V.chip(svg, x(e2[0]), y(e2[1]), '2', { color: 'c2', solid: true });
  });
});
