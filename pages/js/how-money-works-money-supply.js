/* M0 ⊂ M1 ⊂ M2 ⊂ M3: bốn vòng bao nhau trên cùng một thanh. Độ rộng các đoạn là minh hoạ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-money-supply');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 330, minFont: true, label: name });
    var x0 = 2, w = (W - 40) / 4, y = 142, h = 50, tones = ['viz-5', 'viz-4', 'viz-3', 'viz-2'];
    ['M0', 'M1', 'M2', 'M3'].forEach(function (m, i) {
      var end = x0 + w * (i + 1), yy = y - 18 - i * 30;
      V.el('path', { d: 'M' + x0 + ',' + (yy + 10) + ' V' + yy + ' H' + end + ' V' + (yy + 10), fill: 'none', stroke: V.css(i ? 'viz-axis' : 'c2'), 'stroke-width': 1.75, 'stroke-linejoin': 'round' }, svg);
      V.text(svg, end + 7, yy + 6, S(m), { class: 'k-t-strong' });
    });
    tones.forEach(function (t, i) {
      var x = x0 + w * i, words = S('s' + i).split(' '), k = words.length > 2 ? 2 : words.length;
      V.el('rect', { x: x, y: y, width: w - 2, height: h, rx: 4, fill: V.css(t) }, svg);
      [words.slice(0, k).join(' '), words.slice(k).join(' ')].forEach(function (s, j) { if (s) V.text(svg, x + w / 2 - 1, y + h + 20 + j * 15, s, { 'text-anchor': 'middle', class: 'k-t-muted' }); });
    });
    [['narrow', 0], ['broad', 2]].forEach(function (g) {
      var a = x0 + w * g[1], yy = y + h + 52;
      V.el('line', { x1: a, x2: a + 2 * w - 10, y1: yy, y2: yy, stroke: V.css('viz-axis'), 'stroke-dasharray': '4 4' }, svg);
      V.text(svg, a + w - 5, yy + 20, S(g[0]), { 'text-anchor': 'middle', class: 'k-t-strong' });
    });
    V.vector(svg, x0, y + h + 96, x0 + 4 * w, y + h + 96, { color: 'viz-axis' });
    V.text(svg, x0, y + h + 116, S('easy'), { class: 'k-t-muted' });
    V.text(svg, x0 + 4 * w, y + h + 116, S('hard'), { 'text-anchor': 'end', class: 'k-t-muted' });
  });
});
