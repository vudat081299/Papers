/* Simler và Hanson — đường cong sức khoẻ theo chi tiêu y tế (dáng minh hoạ): dốc ở phần đầu, gần phẳng ở phần biên nơi hai thí nghiệm RAND, Oregon đo. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'elephant-in-the-brain-fig');
  if (!B) return;
  /* Đường Bézier (40, 180) → (320, 44) của hình gốc, đổi về khung 0…1. */
  var P = [[0, 0], [40 / 290, 110 / 160], [90 / 290, 128 / 160], [280 / 290, 136 / 160]];
  function at(t) { var s = 1 - t, k = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; return [0, 1].map(function (d) { return k.reduce(function (a, w, i) { return a + w * P[i][d]; }, 0); }); }
  B.chart(function (W, box) {
    var H = 250, svg = V.svg(box, { w: W, h: H, label: B.fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true });
    var f = V.frame(svg, { m: { l: 8, r: 8, t: 22, b: 26 } }), x = V.linear([0, 1], [f.x0, f.x1]), y = V.linear([0, 1], [f.y0, f.y1]);
    V.el('path', { d: 'M' + f.x0 + ' ' + f.y1 + 'V' + f.y0 + 'H' + f.x1, fill: 'none', stroke: 'var(--viz-axis)', 'stroke-width': 1.5 }, svg);
    V.line(svg, V.range(81).map(function (i) { return at(i / 80); }), { x: x, y: y, color: 'viz-ink', width: 2.5 });
    [[.1, 'c1'], [.27, 'c1'], [.76, 'c2'], [.9, 'c2']].forEach(function (q) { var p = at(q[0]); V.marker(svg, 'dot', x(p[0]), y(p[1]), { color: q[1], halo: true }); });
    V.text(svg, 4, 13, 'Sức khoẻ', { class: 'k-t-muted' });
    V.text(svg, f.x1, H - 6, 'Chi tiêu y tế →', { class: 'k-t-muted', 'text-anchor': 'end' });
    function two(px, py, a, b, c, anchor) { [a, b].forEach(function (s, i) { V.text(svg, px, py + i * 17, s, { class: 'k-t-strong', style: 'fill: ' + V.textColor(c), 'text-anchor': anchor }); }); }
    two(x(.2), y(.3), 'Phần đầu: thêm ít,', 'sức khoẻ tăng nhiều', 'c1', 'start');
    two(x(.72), y(.62), 'Phần biên: RAND, Oregon', 'thêm nhiều, tăng ít', 'c2', 'middle');
  });
});
