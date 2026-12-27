/* Hệ hội tụ (năm đường xa nhau chụm lại) và hệ phân kỳ (năm đường sát nhau toả ra). Đường cong minh hoạ, toạ độ trong khung 160 × 140. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-converge');
  if (!fig) return;
  var IN = [[20, 28, 68, 70], [45, 48, 68, 70], [70, 70, 70, 70], [95, 92, 72, 70], [120, 112, 72, 70]], OUT = [[68, 68, 56, 16], [69, 69, 64, 43], [70, 70, 70, 70], [71, 71, 76, 97], [72, 72, 84, 124]];
  var box = fig.querySelector('[data-stage]').appendChild(Kit.h('div'));
  function draw() {
    V.clear(box);
    var w = V.innerW(box, 256, 900), gap = 14, pw = (w - gap) / 2, k = 1.3, s = V.svg(box, { w: w, h: 256, minFont: true, label: V.ui.text(fig, 'label').textContent });
    [['Hội tụ', 'đầu vào thô, kết quả tốt', IN, 'c1'], ['Phân kỳ', 'đầu vào kỹ, kết quả tồi', OUT, 'c2']].forEach(function (p, j) {
      var x0 = j * (pw + gap), top = 26, x = function (v) { return x0 + v * pw / 160; }, y = function (v) { return top + v * k; };
      V.el('rect', { x: x0 + 1, y: top, width: pw - 2, height: 140 * k, rx: 10, fill: V.css('viz-card'), stroke: V.css('viz-edge') }, s);
      V.text(s, x0 + pw / 2, 16, p[0], { class: 'k-t-strong', 'text-anchor': 'middle', style: 'fill: ' + V.textColor(p[3]) });
      p[2].forEach(function (c) {
        V.el('path', { d: 'M' + x(14) + ' ' + y(c[0]) + 'C' + x(66) + ' ' + y(c[1]) + ' ' + x(96) + ' ' + y(c[2]) + ' ' + x(146) + ' ' + y(c[3]), fill: 'none', stroke: V.css(p[3]), 'stroke-width': 2, 'stroke-linecap': 'round' }, s);
        V.marker(s, 'dot', x(14), y(c[0]), { r: 3.5, color: p[3] }); V.marker(s, 'dot', x(146), y(c[3]), { r: 3.5, color: p[3] });
      });
      V.text(s, x0 + 4, 224, 'đầu vào', { class: 'k-t-muted' });
      V.text(s, x0 + pw - 4, 224, 'kết quả', { class: 'k-t-muted', 'text-anchor': 'end' });
      V.text(s, x0 + pw / 2, 246, p[1], { class: 'k-t-muted', 'text-anchor': 'middle' });
    });
  }
  draw();
  V.onResize(box, draw);
});
