/* Kahneman — đường cong giá trị của thuyết triển vọng, tham số Tversky và Kahneman 1992: v(x) = x^0.88 khi được, −2.25·(−x)^0.88 khi mất.
   Nét đứt: −(−x)^0.88, nếu mất chỉ đau bằng được vui. v(100) ≈ 57.5, v(−100) ≈ −129.4. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'kahneman-vf');
  if (!B) return;
  var A = 0.88, LAM = 2.25;
  function gain(x) { return Math.pow(x, A); }
  function loss(x) { return -LAM * Math.pow(-x, A); }
  function mild(x) { return -Math.pow(-x, A); }
  B.chart(function (W, box) {
    var H = 300, svg = V.svg(box, { w: W, h: H, label: B.fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true });
    var x = V.linear([-100, 100], [8, W - 8]), y = V.linear([-138, 75], [H - 8, 8]), ox = x(0), oy = y(0);
    function ln(a, b, c, d, dash) { V.el('line', { x1: a, y1: b, x2: c, y2: d, stroke: 'var(--viz-axis)', 'stroke-dasharray': dash || null }, svg); }
    ln(x(-100), oy, x(100), oy); ln(ox, 8, ox, H - 8);
    ln(x(100), oy, x(100), y(gain(100)), '2 3'); ln(x(-100), oy, x(-100), y(loss(-100)), '2 3');
    /* Khoảng hở giữa hai đường bên trái là né mất mát. */
    var below = V.fn(loss, [-100, 0], 60), above = V.fn(mild, [-100, 0], 60).reverse();
    V.el('path', { d: V.path(below.concat(above), x, y) + 'Z', fill: 'var(--c2)', 'fill-opacity': .1 }, svg);
    V.line(svg, V.fn(mild, [-100, 0]), { x: x, y: y, color: 'viz-ink', dash: '4 3', width: 1.5 });
    V.line(svg, V.fn(gain, [0, 100]), { x: x, y: y, color: 'c1', width: 2.75 });
    V.line(svg, V.fn(loss, [-100, 0]), { x: x, y: y, color: 'c2', width: 2.75 });
    V.marker(svg, 'dot', ox, oy, { color: 'viz-ink' });
    function t(px, py, s, anchor, cls) { V.text(svg, px, py, s, { class: cls || 'k-t-muted', 'text-anchor': anchor || 'start' }); }
    t(ox + 8, 20, 'vui'); t(ox + 8, H - 12, 'đau');
    t(x(100), oy + 17, 'được 100', 'end'); t(x(-100) + 6, oy - 8, 'mất 100');
    t(ox - 10, oy - (W < 520 ? 27 : 10), 'điểm tham chiếu', 'end', 'k-t-strong');
    t(x(96), oy - 24, 'càng xa gốc', 'end'); t(x(96), oy - 9, 'càng phẳng dần', 'end');
    V.legend(box, [{ label: 'cảm giác được–mất', kind: 'line' }, { label: 'nếu mất chỉ đau bằng được vui', kind: 'dash', color: 'viz-ink' }]);
  });
});
