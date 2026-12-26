/* Seeing Like a State — ruộng ở Novoselok: trước cải cách mỗi hộ A, B, C có dải ở cả ba vùng đất; sau khi gom thửa mỗi hộ một khối trong một vùng. Sơ đồ minh hoạ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('fig-strip');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]');
  var ZONES = ['Đất cao', 'Đất trũng', 'Đồng cỏ'], BEFORE = ['ABCACBCAB', 'BCABACACB', 'CABCBABAC'];
  var AFTER = ['Hộ A · năm hạn mất mùa', 'Hộ B · năm lụt mất mùa', 'Hộ C · chỉ còn đồng cỏ'];
  var TONE = { A: 'c1', B: 'c2', C: 'viz-axis' }, H = 30, GAP = 4;
  function cell(svg, x, y, w, id, text) {
    V.el('rect', { x: x, y: y, width: w, height: H, rx: 3, fill: V.tint(TONE[id], id === 'C' ? 14 : 24), stroke: V.css(TONE[id]) }, svg);
    V.text(svg, x + w / 2, y + H / 2 + 4.5, text, { class: 'k-t-strong', 'text-anchor': 'middle' });
  }
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage, 270, 640), step = Math.floor((W - 69) / 9), x0 = W - step * 9 + 3, y2 = 158;
    var svg = V.svg(stage, { w: W, h: 286, label: fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true });
    [['before', 14], ['after', y2]].forEach(function (t) { V.text(svg, 0, t[1], V.ui.text(fig, t[0]).textContent, { class: 'k-t-strong' }); });
    ZONES.forEach(function (z, r) {
      var y = 26 + r * (H + GAP), yb = y + y2 - 14;
      [y, yb].forEach(function (v) { V.text(svg, 0, v + H / 2 + 4.5, z, { class: 'k-t-muted' }); });
      BEFORE[r].split('').forEach(function (id, i) { cell(svg, x0 + i * step, y, step - 3, id, id); });
      cell(svg, x0, yb, step * 9 - 3, 'ABC'[r], AFTER[r]);
    });
  });
});
