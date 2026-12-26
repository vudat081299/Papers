/* Hai chế độ tư duy: một điểm toả ra năm lựa chọn, rồi năm lựa chọn gom về một quyết định. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-two-modes');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; };
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 560, gap = narrow ? 14 : 52, pw = narrow ? W : (W - gap) / 2, ph = 226, H = narrow ? ph * 2 + gap + 34 : ph + 40;
    var svg = V.svg(stage, { w: W, h: H, minFont: true, label: S('open') + ', ' + S('close') });
    function fan(x, y, open) {
      var g = V.el('g', null, svg), a = open ? x + 34 : x + pw - 34, b = open ? x + pw - 34 : x + 34, mid = y + 108;
      V.card(g, x + 1, y + 1, pw - 2, ph - 4);
      V.text(g, x + pw / 2, y + 26, S(open ? 'open' : 'close'), { 'text-anchor': 'middle', class: 'k-t-strong' });
      [-54, -27, 0, 27, 54].forEach(function (d) {
        if (open) V.bez(g, a + 7, mid, b - 6, mid + d, { flow: true, head: true });
        else V.bez(g, b + 6, mid + d, a - 10, mid, { flow: true, head: true });
        V.marker(g, 'dot', b, mid + d, { r: 5, color: 'c1' });
      });
      V.marker(g, 'dot', a, mid, { r: 7, color: open ? 'c1' : 'c2', halo: !open });
      V.text(g, x + pw / 2, y + ph - 18, S(open ? 'open-note' : 'close-note'), { 'text-anchor': 'middle', class: 'k-t-muted' });
    }
    fan(0, 0, true);
    fan(narrow ? 0 : pw + gap, narrow ? ph + gap : 0, false);
    if (!narrow) V.vector(svg, pw + 8, 108, pw + gap - 8, 108, { color: 'viz-axis' });
    V.text(svg, W / 2, H - 8, S('loop'), { 'text-anchor': 'middle', class: 'k-t-muted' });
  });
});
