/* pages/js/tennis-dashboard-dots.js — một con số đặt giữa các buổi khác: chấm nhạt là từng buổi, dải là nửa giữa, chấm đậm là buổi đang nói tới. Dùng ở Overview (danh sách buổi) và Session.
   TD.ui.dots(chỗ đặt, {past: [số], now, dom: [trái, phải], pad, label, tips: [chữ mỗi chấm]}): vẽ một lần ở bề rộng hiện có, gọi lại khi đổi cỡ. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, H = 30;
  U.dots = function (host, o) {
    var V = U.V, w = V.innerW(host, 80, 1400), y = H / 2, pad = o.pad || 12, x = V.linear(o.dom, [pad, w - pad]), sp = S.spread(o.past), svg;
    host.replaceChildren();
    svg = V.svg(host, { w: w, h: H, label: o.label });
    svg.setAttribute('aria-hidden', 'true');
    V.el('line', { x1: pad, x2: w - pad, y1: y, y2: y, stroke: 'var(--c-grid)', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
    if (sp.n > 3) V.el(
      'rect',
      { x: Math.min(x(sp.q1), x(sp.q3)), y: y - 8, width: Math.max(3, Math.abs(x(sp.q3) - x(sp.q1))), height: 16, rx: 4, fill: 'var(--ink)', 'fill-opacity': .09 }, svg
    );
    o.past.forEach(function (v, i) {
      var c = V.el('circle', { cx: x(v), cy: y, r: 3.2, fill: 'var(--ink-3)', 'fill-opacity': .45 }, svg);
      if (o.tips) V.el('title', { text: o.tips[i] }, c);
    });
    if (o.now != null) V.el('circle', { cx: x(o.now), cy: y, r: 6.5, fill: 'var(--ink)', stroke: 'var(--viz-bg)', 'stroke-width': 2 }, svg);
  };
})();
