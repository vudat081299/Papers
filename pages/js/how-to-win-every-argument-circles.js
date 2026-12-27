/* Hình "Vòng trong vòng": ba khung, khung hẹp thì xếp dọc. Chữ: texts của khối viz-circles.
   a, b: vòng nhỏ nằm trọn trong vòng lớn, một chấm ở ngoài vòng nhỏ; c: hai vòng nhỏ rời nhau. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-circles');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), alt = fig.querySelector('.k-details__body').textContent.trim();
  function say(k) { return V.ui.text(fig, k).textContent; }
  function mid(g, x, y, k, cls) { return V.text(g, x, y, say(k), { class: cls || null, 'text-anchor': 'middle' }); }
  function ring(g, x, y, r, on) { V.el('circle', { cx: x, cy: y, r: r, fill: V.tint(on ? 'c2' : 'c1', on ? 13 : 10), stroke: V.css(on ? 'c2' : 'c1'), 'stroke-width': 1.75 }, g); }
  function draw() {
    V.clear(stage);
    var W = V.innerW(stage, 280, 780), cols = W >= 600 ? 3 : 1, gap = 12, cw = (W - gap * (cols - 1)) / cols, ch = 262, R = 86;
    var svg = V.svg(stage, { w: W, h: cols === 3 ? ch : 3 * ch + 2 * gap, label: alt });
    ['a', 'b', 'c'].forEach(function (p, i) {
      var x = cols === 3 ? i * (cw + gap) : 0, y = cols === 3 ? 0 : i * (ch + gap), cx = x + cw / 2, cy = y + 136, g = V.el('g', null, svg);
      V.card(g, x + 1, y + 1, cw - 2, ch - 2, { r: 10 });
      mid(g, cx, y + 26, p + '-title', 'k-t-strong');
      ring(g, cx, cy, R);
      mid(g, cx, cy - R + 24, p + '-big');
      if (p === 'c') {
        ring(g, cx - 40, cy + 10, 30, true); ring(g, cx + 40, cy + 10, 30, true);
        mid(g, cx - 40, cy + 14, 'c-in'); mid(g, cx + 40, cy + 14, 'c-in2');
      } else {
        ring(g, cx, cy - 14, 36);
        mid(g, cx, cy - 10, p + '-in');
        V.halo(g, cx, cy + 40, { r: 5.5, color: 'c2' }); V.marker(g, 'dot', cx, cy + 40, { r: 5.5, color: 'c2' });
        mid(g, cx, cy + 62, p + '-dot');
      }
      mid(g, cx, y + ch - 14, p + '-foot', 'k-t-muted');
    });
  }
  V.onResize(stage, draw);
});
