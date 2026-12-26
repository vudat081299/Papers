/* Hình "Two separate axes": mặt phẳng nghe thuyết phục (ngang) × có chứng minh được (dọc); ngụy biện là ô dưới bên phải. Chữ: texts của khối viz-two-axes. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-two-axes');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), alt = fig.querySelector('.k-details__body').textContent.trim();
  function say(k) { return V.ui.text(fig, k).textContent; }
  var CELLS = [
    { c: 0, r: 0, keys: ['tl1', 'tl2 tl3'] }, { c: 1, r: 0, keys: ['tr1', 'tr2'] },
    { c: 0, r: 1, keys: ['bl1', 'bl2'] }, { c: 1, r: 1, keys: ['br1', 'br2 br3', 'br4'], on: true }
  ];
  /* Chữ canh giữa, tự xuống dòng trong bề rộng w; trả số dòng. */
  function wrap(g, str, w, cls) {
    var out = [], t = null;
    str.split(' ').forEach(function (word) {
      var next = t ? t.textContent + ' ' + word : word;
      if (t) { var old = t.textContent; t.textContent = next; if (t.getComputedTextLength() <= w) return; t.textContent = old; }
      t = V.text(g, 0, 0, word, { 'text-anchor': 'middle', class: cls });
      out.push(t);
    });
    return out;
  }
  function draw() {
    V.clear(stage);
    var W = V.innerW(stage, 280, 680), narrow = W < 520, H = narrow ? 400 : 380, svg = V.svg(stage, { w: W, h: H, label: alt });
    var L = 34, T = 8, B = 56, GAP = 8, cw = (W - L - 4 - GAP) / 2, ch = (H - T - B - GAP) / 2;
    CELLS.forEach(function (q) {
      var x = L + q.c * (cw + GAP), y = T + q.r * (ch + GAP), g = V.el('g', null, svg);
      V.card(g, x, y, cw, ch, q.on ? { r: 10, fill: V.tint('c2', 13), stroke: 'var(--c2)', width: 2 } : { r: 10 });
      var lines = [];
      q.keys.forEach(function (k, i) { lines = lines.concat(wrap(g, k.split(' ').map(say).join(' '), cw - 20, i ? 'k-t-muted' : 'k-t-strong')); });
      var y0 = y + ch / 2 - (lines.length - 1) * 9 + 4;
      lines.forEach(function (t, i) { t.setAttribute('x', x + cw / 2); t.setAttribute('y', y0 + i * 18); });
    });
    var yb = H - B + 10, ax = V.el('g', { class: 'k-axis' }, svg), head = V.arrow(svg, { color: 'viz-axis', size: 7 });
    V.el('line', { x1: L, x2: W - 6, y1: yb, y2: yb, 'marker-end': head }, ax);
    V.el('line', { x1: L - 10, x2: L - 10, y1: H - B, y2: T + 6, 'marker-end': head }, ax);
    V.text(svg, L, yb + 18, say('xLo'), { class: 'k-t-muted' });
    V.text(svg, W - 4, yb + 18, say('xHi'), { class: 'k-t-muted', 'text-anchor': 'end' });
    V.text(svg, L + (W - L) / 2, yb + 38, say('xAxis'), { 'text-anchor': 'middle' });
    V.text(svg, 0, 0, say('yAxis'), { 'text-anchor': 'middle', transform: 'translate(13 ' + (T + (H - T - B) / 2) + ') rotate(-90)' });
  }
  V.onResize(stage, draw);
});
