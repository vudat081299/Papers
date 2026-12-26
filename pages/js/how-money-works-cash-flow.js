/* Bốn trạng thái dòng tiền: cột vào, cột ra cùng thang đo. Độ cao minh hoạ tỷ lệ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-cash-flow');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  var states = [['pos', 72, 46, 'ok'], ['flat', 58, 58, 'viz-axis'], ['neg', 44, 72, 'warn'], ['bust', 22, 78, 'danger']];   // [tên, tiền vào, tiền ra, màu]
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: narrow ? 452 : 226, minFont: true, label: name });
    var cols = narrow ? 2 : 4, cw = W / cols;
    states.forEach(function (s, i) {
      var cx = (i % cols + .5) * cw, y0 = Math.floor(i / cols) * 226, base = y0 + 148, bw = 34;
      V.text(svg, cx, y0 + 18, S(s[0]), { 'text-anchor': 'middle', class: 'k-t-strong' });
      [['in', s[1], -bw - 4, 'c1'], ['out', s[2], 4, 'viz-2']].forEach(function (b) {
        var h = b[1] * 1.4;
        V.el('rect', { x: cx + b[2], y: base - h, width: bw, height: h, rx: 4, fill: V.css(b[3]) }, svg);
        V.text(svg, cx + b[2] + bw / 2, base + 16, S(b[0]), { 'text-anchor': 'middle', class: 'k-t-muted' });
      });
      V.el('line', { x1: cx - bw - 14, x2: cx + bw + 14, y1: base, y2: base, stroke: V.css('viz-axis') }, svg);
      V.chip(svg, cx, base + 48, S(s[0] + '-end'), { color: s[3], class: 'k-t-strong', h: 26 });
    });
  });
});
