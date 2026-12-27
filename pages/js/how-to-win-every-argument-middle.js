/* Hình "Kéo điểm giữa" trong thẻ 5.18: trục 0–50%, điểm giữa 25%. Chữ: texts của khối viz-middle. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-middle');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), alt = fig.querySelector('.k-details__body').textContent.trim();
  function say(k) { return V.ui.text(fig, k).textContent; }
  function draw() {
    V.clear(stage);
    var W = V.innerW(stage, 240, 600), svg = V.svg(stage, { w: W, h: 136, label: alt }), x = V.linear([0, 50], [14, W - 14]), y = 62;
    V.el('line', { x1: x(0), x2: x(50), y1: y, y2: y, stroke: V.css('viz-axis'), 'stroke-width': 1.5 }, svg);
    V.marker(svg, 'dot', x(0), y, { r: 5.5, color: 'viz-mute' });
    V.marker(svg, 'ring', x(50), y, { r: 5.5, color: 'viz-mute' });
    V.halo(svg, x(25), y, { r: 6, color: 'c2' }); V.marker(svg, 'dot', x(25), y, { r: 6, color: 'c2' });
    V.text(svg, 4, y - 14, say('zero'), { class: 'k-t-muted' });
    V.text(svg, W - 4, y - 14, say('fake'), { class: 'k-t-muted', 'text-anchor': 'end' });
    V.text(svg, x(25), y - 36, say('mid'), { class: 'k-t-strong', 'text-anchor': 'middle' });
    V.el('line', { x1: x(25), x2: x(25), y1: y - 30, y2: y - 12, stroke: V.css('c2'), 'stroke-width': 1.25 }, svg);
    V.el('path', { d: 'M' + x(0) + ' ' + (y + 16) + 'v8H' + x(25) + 'v-8', fill: 'none', stroke: V.css('c1'), 'stroke-width': 1.75 }, svg);
    V.text(svg, x(0), y + 44, say('real'));
  }
  V.onResize(stage, draw);
});
