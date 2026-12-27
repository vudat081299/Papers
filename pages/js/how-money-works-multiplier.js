/* $100 qua ba vòng: người đầu tiêu hết so với giữ lại một nửa (viền nét đứt = phần người đầu giữ lại). Độ dài thanh theo đúng số tiền đổi tay. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-multiplier');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: 330, minFont: true, label: name });
    var gap = 12, bw = (W - 2 * gap) / 3, h = 34;
    [1, 2, 3].forEach(function (r, i) {
      var cx = i * (bw + gap) + bw / 2, who = S('r' + r + '-who'), cut = who.indexOf(' → ');
      V.text(svg, cx, 14, S('r' + r), { 'text-anchor': 'middle', class: 'k-t-strong' });
      (cut < 0 ? [who] : [who.slice(0, cut + 2), who.slice(cut + 3)]).forEach(function (t, j) { V.text(svg, cx, 31 + j * 15, t, { 'text-anchor': 'middle', class: 'k-t-muted' }); });
    });
    [['all', 1, 76, 'c1'], ['half', .5, 208, 'c2']].forEach(function (row) {
      var y = row[2];
      V.text(svg, 0, y, S(row[0]), { class: 'k-t-strong' });
      [0, 1, 2].forEach(function (i) {
        var x = i * (bw + gap), w = bw * row[1];
        if (row[1] < 1 && !i) V.el('rect', { x: x + .75, y: y + 12.75, width: bw - 1.5, height: h - 1.5, rx: 5, fill: 'none', stroke: V.css('viz-axis'), 'stroke-dasharray': '4 4' }, svg);
        V.el('rect', { x: x, y: y + 12, width: w, height: h, rx: 5, fill: V.tone(svg, row[3], 'x') }, svg);
        V.text(svg, x + w / 2, y + 64, '$' + 100 * row[1], { 'text-anchor': 'middle', class: 'k-t-strong' });
      });
      V.text(svg, W, y + 90, S(row[0] + '-sum'), { 'text-anchor': 'end', class: 'k-t-strong' });
    });
  });
});
