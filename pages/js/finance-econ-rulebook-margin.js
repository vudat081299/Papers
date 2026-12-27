/* viz-margin — 100 triệu vốn, vay D triệu, giá giảm d: phần của bạn = (V(1 − d) − D) / (V(1 − d)), V = 100 + D. Chạm 30% khi d = 1 − D / (0.7·V). Vay 100: 28.6%. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM;
  window.FER_LAB(Kit, 'viz-margin', {
    ranges: [['D', 'Vay thêm để mua', 0, 150, 10, 100, function (v) { return v + ' triệu'; }], ['d', 'Giá cổ phiếu đã giảm', 0, 50, 1, 20, function (v) { return v + '%'; }]],
    reads: [['own', 'Phần thật sự của bạn', '100.0%'], ['cash', 'Vốn còn lại', '−25.0 triệu'], ['brk', 'Bị bán khi giá giảm', 'không vay']],
    legend: [{ label: 'phần của bạn', kind: 'line', color: 'c1' }, { label: 'mức tối thiểu 30%', kind: 'dash', color: 'c2' }],
    notes: ['none', 'safe', 'near', 'sold', 'debt'],
    draw: function (k, w) {
      var V = k.V, D = k.v.D, d = k.v.d, T = 100 + D, own = function (q) { return Math.max(-20, (1 - D / (T * (1 - q / 100))) * 100); }, brk = D ? (1 - D / (.7 * T)) * 100 : null, r = own(d), left = T * (1 - d / 100) - D;
      var s = k.svg(w, 270), f = V.frame(s, { m: { t: 24, r: 12, b: 42, l: 46 } }), x = V.linear([0, 50], [f.x0, f.x1]), y = V.linear([-20, 100], [f.y0, f.y1]);
      if (D && brk < 50) V.region(s, [Math.max(0, brk), 50], { x: x, frame: f, color: 'c2', opacity: .22 });
      V.axes(s, { x: x, y: y, frame: f, xTicks: [0, 10, 20, 30, 40, 50], yTicks: [0, 30, 60, 100], fmtX: function (v) { return (v ? '−' : '') + v + '%'; }, fmtY: function (v) { return v + '%'; }, xLabel: 'giá cổ phiếu so với lúc mua' });
      V.text(s, 0, 13, 'phần của bạn trong danh mục', { class: 'k-t-muted' });
      V.refLine(s, 30, { y: y, frame: f, color: 'c2' });
      V.line(s, V.fn(own, [0, 50]), { x: x, y: y, color: 'c1', width: 2.75 });
      V.marker(s, 'dot', x(d), y(r), { r: 7, color: 'c2', halo: true });
      k.out('own', N(left / (T * (1 - d / 100)) * 100, 1) + '%'); k.out('cash', N(left, 1) + ' triệu'); k.out('brk', D ? N(brk, 1) + '%' : 'không vay');
      k.say(!D ? 'none' : left < 0 ? 'debt' : d >= brk ? 'sold' : brk - d < 10 ? 'near' : 'safe');
    }
  });
});
