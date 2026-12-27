/* Seeing Like a State — bốn điều kiện của Scott cùng đổ về một ô: thiếu một là chưa thành thảm hoạ toàn diện. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('fig-four');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]');
  var FOUR = [['Bản đồ,|sổ sách', 'làm được'], ['Tin tuyệt đối|vào thiết kế', 'muốn làm'], ['Nhà nước|cưỡng ép', 'dám làm'], ['Dân không còn|sức chống', 'không ai cản']];
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage, 270, 640), row = W >= 600, n = row ? 4 : 2, gap = 14, bw = (W - gap * (n - 1)) / n, two = bw < 200, bh = two ? 80 : 62, rows = 4 / n;
    var yb = rows * (bh + gap) - gap, ym = yb + 20, ye = ym + 34, cx = W / 2, svg = V.svg(stage, { w: W, h: ye + 66, label: fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true });
    var mids = V.range(n).map(function (i) { return bw / 2 + i * (bw + gap); });
    /* Các nhánh gom về một trục rồi xuống ô cuối. */
    mids.forEach(function (x) { V.el('path', { class: 'k-dash-flow', d: 'M' + x + ' ' + yb + 'V' + ym + 'H' + cx, fill: 'none', stroke: 'var(--viz-axis)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg); });
    /* Ô hàng trên nối xuống ô ngay dưới. */
    if (rows > 1) mids.forEach(function (x) { V.el('path', { class: 'k-dash-flow', d: 'M' + x + ' ' + bh + 'V' + (bh + gap), stroke: 'var(--viz-axis)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg); });
    V.vector(svg, cx, ym, cx, ye, { color: 'c2', to: 2 });
    FOUR.forEach(function (f, i) {
      var x = (i % n) * (bw + gap), y = Math.floor(i / n) * (bh + gap);
      V.el('rect', { class: 'k-vcard', x: x + .5, y: y + .5, width: bw - 1, height: bh - 1, rx: 8 }, svg);
      (two ? f[0].split('|') : [f[0].replace('|', ' ')]).forEach(function (t, j) { V.text(svg, x + bw / 2, y + 27 + 18 * j, t, { class: 'k-t-strong', 'text-anchor': 'middle' }); });
      V.text(svg, x + bw / 2, y + bh - 16, f[1], { class: 'k-t-muted', 'text-anchor': 'middle' });
    });
    V.el('rect', { x: cx - 110, y: ye, width: 220, height: 38, rx: 8, fill: V.tint('c2', 16), stroke: 'var(--c2)', 'stroke-width': 1.25 }, svg);
    V.text(svg, cx, ye + 24, 'Thảm hoạ toàn diện', { class: 'k-t-strong', 'text-anchor': 'middle' });
    V.text(svg, cx, ye + 58, 'phải đủ cả bốn', { class: 'k-t-muted', 'text-anchor': 'middle' });
  });
});
