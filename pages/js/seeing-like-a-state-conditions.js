/* Seeing Like a State — bốn điều kiện của Scott cùng đổ về một ô: thiếu một là chưa thành thảm hoạ toàn diện. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('fig-four');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]');
  var FOUR = [['Sắp xếp hành chính', 'cho năng lực'], ['Ý thức hệ hiện đại cao', 'cho ý muốn'], ['Nhà nước độc đoán', 'cho quyết tâm'], ['Xã hội dân sự kiệt sức', 'cho mặt bằng trống']];
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage, 270, 640), row = W >= 600, n = row ? 4 : 2, gap = 10, bw = (W - gap * (n - 1)) / n, bh = 62, rows = 4 / n;
    var yb = rows * (bh + gap) - gap, ym = yb + 20, ye = ym + 34, cx = W / 2, svg = V.svg(stage, { w: W, h: ye + 66, label: fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true });
    var mids = V.range(n).map(function (i) { return bw / 2 + i * (bw + gap); });
    /* Các nhánh gom về một trục rồi xuống ô cuối. */
    mids.forEach(function (x) { V.el('path', { class: 'k-dash-flow', d: 'M' + x + ' ' + yb + 'V' + ym + 'H' + cx, fill: 'none', stroke: 'var(--viz-axis)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg); });
    V.vector(svg, cx, ym, cx, ye, { color: 'c2', to: 2 });
    FOUR.forEach(function (f, i) {
      var x = (i % n) * (bw + gap), y = Math.floor(i / n) * (bh + gap);
      V.el('rect', { class: 'k-vcard', x: x + .5, y: y + .5, width: bw - 1, height: bh - 1, rx: 8 }, svg);
      V.text(svg, x + bw / 2, y + 27, f[0], { class: 'k-t-strong', 'text-anchor': 'middle' });
      V.text(svg, x + bw / 2, y + 46, f[1], { class: 'k-t-muted', 'text-anchor': 'middle' });
    });
    V.el('rect', { x: cx - 110, y: ye, width: 220, height: 38, rx: 8, fill: V.tint('c2', 16), stroke: 'var(--c2)', 'stroke-width': 1.25 }, svg);
    V.text(svg, cx, ye + 24, 'Thảm hoạ toàn diện', { class: 'k-t-strong', 'text-anchor': 'middle' });
    V.text(svg, cx, ye + 58, 'phải đủ cả bốn', { class: 'k-t-muted', 'text-anchor': 'middle' });
  });
});
