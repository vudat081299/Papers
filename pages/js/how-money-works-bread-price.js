/* Giá một ổ bánh mì ở Đức trên thang log: 163 mark (1922) và 200 tỷ mark (11/1923), cạnh hai mệnh giá. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-bread-price');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 320, minFont: true, label: name });
    var f = V.frame(svg, { m: { l: 66, r: 20, t: 34, b: 34 } }), x = V.linear([0, 1], [f.x0 + 10, f.x1 - 24]), y = V.log([20, 1e12], [f.y0, f.y1]);
    V.axes(svg, { x: null, y: y, frame: f, yTicks: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (e) { return Math.pow(10, e); }), fmtY: function (v) { var e = Math.round(Math.log10(v)); return e % 2 ? '' : S('t' + e); } });
    V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0, stroke: V.css('viz-axis') }, svg);
    [[1e4, 'note-10k'], [1e5, 'note-100k']].forEach(function (n) {
      V.refLine(svg, n[0], { y: y, frame: f, color: 'viz-ink' });
      V.text(svg, f.x1, y(n[0]) - 6, S(n[1]), { 'text-anchor': 'end', class: 'k-t-muted' });
    });
    V.line(svg, [[0, 163], [1, 2e11]], { x: x, y: y, color: 'c1', width: 2.75 });
    V.marker(svg, 'dot', x(0), y(163), { r: 5.5, color: 'c1' });
    V.marker(svg, 'dot', x(1), y(2e11), { r: 5.5, color: 'c2', halo: true });
    V.text(svg, x(0) + 14, y(163) + 8, S('start'), { class: 'k-t-strong' });
    V.text(svg, x(1) - 12, y(2e11) - 6, S('end'), { 'text-anchor': 'end', class: 'k-t-strong' });
    V.text(svg, x(0), f.y0 + 20, S('x0'), { 'text-anchor': 'middle', class: 'k-t-muted' });
    V.text(svg, x(1), f.y0 + 20, S('x1'), { 'text-anchor': 'middle', class: 'k-t-muted' });
  });
});
