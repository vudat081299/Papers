/* viz-pe — giá = EPS × P/E là diện tích hình chữ nhật. Gốc: 5,000 đ × 12 = 60,000 đ. Mặc định +20%, −25% → 6,000 × 9 = 54,000 đ (−10%). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, P = window.FER_PCT;
  window.FER_LAB(Kit, 'viz-pe', {
    ranges: [['e', 'Lợi nhuận mỗi cổ phiếu (EPS)', -40, 60, 5, 20, function (v) { return P(v); }], ['m', 'Mức thị trường chịu trả (P/E)', -50, 40, 5, -25, function (v) { return P(v); }]],
    reads: [['now', 'EPS × P/E', '8,000 × 16.8'], ['price', 'Giá cổ phiếu', '134,400 đ'], ['chg', 'So với 60,000 đ', '+124%']],
    legend: [{ label: 'trước', kind: 'dash', color: 'viz-ink' }, { label: 'sau', kind: 'square', color: 'c2' }],
    notes: ['derate', 'rerate', 'both-up', 'both-down', 'eps-win', 'pe-win', 'flat'],
    draw: function (k, w) {
      var V = k.V, e = k.v.e, m = k.v.m, E = 5000 * (1 + e / 100), M = 12 * (1 + m / 100), price = E * M, chg = (price / 60000 - 1) * 100;
      var s = k.svg(w, 280), f = V.frame(s, { m: { t: 22, r: 12, b: 42, l: 40 } }), x = V.linear([0, 8200], [f.x0, f.x1]), y = V.linear([0, 17], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xTicks: [0, 2000, 4000, 6000, 8000], yTicks: [0, 4, 8, 12, 16], xLabel: 'EPS, đồng', fmtX: function (v) { return N(v); } });
      V.text(s, 0, 13, 'P/E, lần', { class: 'k-t-muted' });
      V.el('rect', { x: x(0), y: y(M), width: x(E) - x(0), height: y(0) - y(M), fill: V.tint('c2', 40), stroke: V.css('c2'), 'stroke-width': 2 }, s);
      V.el('rect', { x: x(0), y: y(12), width: x(5000) - x(0), height: y(0) - y(12), fill: 'none', stroke: V.css('viz-ink'), 'stroke-width': 1.75, 'stroke-dasharray': '5 4' }, s);
      V.text(s, x(E / 2), y(Math.min(M, 12) / 2) + 5, N(price) + ' đ', { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo' });
      k.out('now', N(E) + ' × ' + N(M, 1)); k.out('price', N(price) + ' đ'); k.out('chg', P(chg));
      k.say(!e && !m ? 'flat' : e >= 0 && m < 0 ? (chg < -.05 ? 'derate' : 'eps-win') : e <= 0 && m > 0 ? (chg > .05 ? 'rerate' : 'pe-win') : e >= 0 ? 'both-up' : 'both-down');
    }
  });
});
