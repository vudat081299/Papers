/* Bốn bước dựng nên vách đá Siccar Point: lắng xuống, bị dựng đứng, bị bào phẳng, lớp mới phủ lên. Khung 160 × 110; hình vẽ giản lược, không có số đo. Lời: khối viz-siccar trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-siccar');
  if (!fig) return;
  var FW = 160, FH = 110, TONES = [18, 42, 26, 54, 34], JAG = [22, 34, 18, 30, 24, 36, 20, 32, 26, 34, 19], FLAT = 52;   // JAG: đỉnh lởm chởm của khung 2; FLAT: mặt bị bào phẳng
  var box = fig.querySelector('[data-stage]').appendChild(Kit.h('div')), alt = fig.querySelector('.k-details__body').textContent.trim();
  function say(k) { return V.ui.text(fig, k).textContent; }
  function tone(i) { return V.tint('viz-ink', TONES[i % TONES.length]); }
  /* Các lớp dựng đứng, mỗi khung hai lượt năm lớp; top(i): đỉnh ở mép trái của lớp thứ i. */
  function upright(g, top) {
    var w = FW / 10;
    for (var i = 0; i < 10; i++) {
      var x = i * w;
      V.el('path', { d: 'M' + x + ' ' + top(i) + 'L' + (x + w) + ' ' + top(i + 1) + 'V' + FH + 'H' + x + 'Z', fill: tone(i), stroke: V.css('viz-card'), 'stroke-width': 0.75 }, g);
    }
  }
  function flat() { return FLAT; }
  var STEP = [
    function (g) { for (var i = 0; i < 5; i++) V.el('rect', { x: 0, y: 55 + i * 11, width: FW, height: 11, fill: tone(i), stroke: V.css('viz-card'), 'stroke-width': 0.75 }, g); },
    function (g) { upright(g, function (i) { return JAG[i]; }); },
    function (g) {
      upright(g, flat);
      V.el('path', { d: 'M0 32q10 -7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0', fill: 'none', stroke: V.css('viz-3'), 'stroke-width': 2 }, g);
    },
    function (g) {
      upright(g, flat);
      V.el('path', { d: 'M0 24L' + FW + ' 38V' + FLAT + 'H0Z', fill: V.css('c2') }, g);
    }
  ];
  function draw() {
    V.clear(box);
    var W = V.innerW(box, 256, 760), cols = W >= 560 ? 4 : 2, gap = 12, cw = (W - gap * (cols - 1)) / cols, k = cw / FW, ch = FH * k, rh = ch + 44, s = V.svg(box, { w: W, h: rh * (4 / cols) - 10, minFont: true, label: alt });
    STEP.forEach(function (f, i) {
      var x = (i % cols) * (cw + gap), y = Math.floor(i / cols) * rh + 24;
      V.text(s, x + 2, y - 9, say('s' + (i + 1)), { class: 'k-t-strong' });
      var clip = V.clip(s, { x: x, y: y, width: cw, height: ch }, s, 8), g = V.el('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + k + ')' }, clip);
      V.el('rect', { x: 0, y: 0, width: FW, height: FH, fill: V.css('viz-card') }, g);
      f(g);
      V.el('rect', { x: x + 0.5, y: y + 0.5, width: cw - 1, height: ch - 1, rx: 8, fill: 'none', stroke: V.css('viz-edge') }, s);
      if (i === 3) V.text(s, x + cw - 6, y + 22 * k, say('red'), { class: 'k-t-strong', 'text-anchor': 'end', style: 'fill: ' + V.textColor('c2') });
    });
  }
  draw();
  V.onResize(box, draw);
});
