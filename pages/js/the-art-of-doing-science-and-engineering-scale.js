/* Hai người chấm trên thang 1–10: 6 (lệch +1 so với mốc 5) và 2 (lệch −3); điểm chung (trung bình) 4 nằm dưới mốc. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-scale'), MINE = 2, YOURS = 6, MID = 5;
  if (!fig) return;
  var box = fig.querySelector('[data-stage]').appendChild(Kit.h('div'));
  function draw() {
    V.clear(box);
    var w = V.innerW(box, 256, 900), s = V.svg(box, { w: w, h: 170, minFont: true, label: V.ui.text(fig, 'label').textContent }), x = V.linear([1, 10], [20, w - 20]), y = 92, avg = (MINE + YOURS) / 2;
    V.axes(s, { x: x, y: null, frame: { x0: 20, x1: w - 20, y0: y, y1: 20, w: w - 40, h: y - 20 }, xTicks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
    V.el('line', { x1: x(MID), x2: x(MID), y1: 26, y2: y, stroke: V.css('viz-ink'), 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, s);
    V.el('line', { x1: x(MINE), x2: x(MID), y1: 62, y2: 62, stroke: V.css('viz-mute'), 'stroke-width': 3 }, s);
    V.el('line', { x1: x(MID), x2: x(YOURS), y1: 62, y2: 62, stroke: V.css('c1'), 'stroke-width': 3 }, s);
    V.text(s, x(MID), 18, 'mốc giữa ' + MID, { class: 'k-t-muted', 'text-anchor': 'middle' });
    V.text(s, x(MINE), 50, 'tôi: ' + MINE + ' (−' + (MID - MINE) + ')', { class: 'k-t-strong', 'text-anchor': 'middle' });
    V.text(s, x(MID) + 8, 50, 'bạn: ' + YOURS + ' (+' + (YOURS - MID) + ')', { class: 'k-t-strong', style: 'fill: ' + V.textColor('c1') });
    V.marker(s, 'dot', x(MINE), y, { r: 7, color: 'viz-mute' });
    V.marker(s, 'dot', x(YOURS), y, { r: 7, color: 'c1' });
    V.marker(s, 'dot', x(avg), y, { r: 7, color: 'c2' });
    V.el('line', { x1: x(avg), x2: x(avg), y1: y + 24, y2: y + 40, stroke: V.css('c2'), 'stroke-width': 1.25 }, s);
    V.text(s, x(avg), y + 56, 'điểm chung ' + avg, { class: 'k-t-strong', 'text-anchor': 'middle', style: 'fill: ' + V.textColor('c2') });
  }
  draw();
  V.onResize(box, draw);
});
