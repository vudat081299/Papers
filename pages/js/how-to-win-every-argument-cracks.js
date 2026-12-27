/* Hình "Năm chỗ nứt": nhịp cầu nối Lý lẽ với Kết luận, năm vết nứt đánh số 1–5. Chữ: texts của khối viz-cracks. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-cracks');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), alt = fig.querySelector('.k-details__body').textContent.trim();
  function say(k) { return V.ui.text(fig, k).textContent; }
  function draw() {
    V.clear(stage);
    var W = V.innerW(stage, 280, 680), wide = W >= 520, H = 146, svg = V.svg(stage, { w: W, h: H, label: alt });
    var bw = wide ? 120 : 72, top = 62, deck = 28, x0 = 2 + bw, x1 = W - 2 - bw, step = (x1 - x0) / 6;
    V.el('rect', { x: x0, y: top, width: x1 - x0, height: deck, fill: V.tint('c1', 22) }, svg);
    V.el('path', { d: 'M' + x0 + ' ' + top + 'H' + x1 + 'M' + x0 + ' ' + (top + deck) + 'H' + x1, stroke: V.css('c1'), 'stroke-width': 1.5, fill: 'none' }, svg);
    [[2, 'from'], [x1, 'to']].forEach(function (b) {
      V.card(svg, b[0], top - 10, bw, deck + 20, { r: 8 });
      V.text(svg, b[0] + bw / 2, top + 18, say(b[1]), { class: 'k-t-strong', 'text-anchor': 'middle' });
    });
    for (var i = 1; i <= 5; i++) {
      var x = x0 + i * step, d = 'M' + (x - 3) + ' ' + (top - 3) + 'l6 9l-7 8l7 8l-6 10';
      V.el('path', { d: d, fill: 'none', stroke: V.css('viz-card'), 'stroke-width': 7, 'stroke-linejoin': 'round' }, svg);
      V.el('path', { d: d, fill: 'none', stroke: V.css('c2'), 'stroke-width': 2.25, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
      V.el('circle', { cx: x, cy: 34, r: 12, fill: V.tint('c2', 13), stroke: V.css('c2'), 'stroke-width': 1.5 }, svg);
      V.text(svg, x, 38.5, String(i), { class: 'k-t-strong', 'text-anchor': 'middle' });
    }
    var y = top + deck + 24, head = V.arrow(svg, { color: 'viz-axis', size: 7 });
    V.el('line', { x1: x0 + 12, x2: x1 - 12, y1: y, y2: y, stroke: V.css('viz-axis'), 'stroke-width': 1.5, 'marker-end': head }, svg);
    V.text(svg, (x0 + x1) / 2, y + 20, say('deck'), { 'text-anchor': 'middle' });
  }
  V.onResize(stage, draw);
});
