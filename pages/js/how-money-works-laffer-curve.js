/* Đường cong Laffer dạng parabol t(1 − t): hai đầu bằng 0, đỉnh nằm trong một dải chứ không phải một điểm. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-laffer-curve');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 300, minFont: true, label: name });
    var f = V.frame(svg, { m: { l: 42, r: 24, t: 50, b: 46 } }), x = V.linear([0, 100], [f.x0, f.x1]), y = V.linear([0, 1], [f.y0, f.y1]);
    V.region(svg, [35, 65], { x: x, frame: f, color: 'c2', opacity: .2 });
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [0, 50, 100], yTicks: [0, 1], grid: false, fmtX: function (v) { return S('x' + v); }, fmtY: function (v) { return S(v ? 'high' : 'zero'); }, xLabel: S('x') });
    V.line(svg, V.fn(function (t) { return 4 * t / 100 * (1 - t / 100); }, [0, 100]), { x: x, y: y, color: 'c1', width: 2.75 });
    [0, 100].forEach(function (t) { V.marker(svg, 'dot', x(t), y(0), { r: 5, color: 'c1' }); });
    V.text(svg, 0, 14, S('y'), { class: 'k-t-muted' });
    V.text(svg, x(50), 38, S('band'), { 'text-anchor': 'middle', class: 'k-t-strong' });
  });
});
