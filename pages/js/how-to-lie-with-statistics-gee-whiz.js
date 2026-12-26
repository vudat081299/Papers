/* Mô hình 5 — biểu đồ Gee-Whiz: cùng doanh thu 200 → 220, đổi đáy trục dọc và bề rộng khung.
   Hình gợi ra = (220 − đáy) / (200 − đáy) − 1; hệ số nói dối = mức ấy chia cho 10%; góc dốc đo trên đúng hình đang vẽ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var F = window.LIE_FMT, D = [200, 202, 201, 204, 206, 205, 209, 211, 212, 215, 217, 220], TOP = 225;
  function step(range) {
    var raw = range / 5, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    return [1, 2, 2.5, 5, 10].map(function (c) { return c * p; }).filter(function (c) { return c >= raw; })[0] || 10 * p;
  }
  window.LIE_LAB(Kit, 'lab-gee', {
    ranges: [['b', 'Trục dọc bắt đầu từ', 0, 195, 5, 180, function (v) { return F(v); }], ['w', 'Độ rộng khung', 30, 100, 5, 100, function (v) { return F(v) + '%'; }]],
    reads: [['fact', 'Tăng thật', '+10%'], ['see', 'Hình gợi ra', '', 1], ['lie', 'Hệ số nói dối'], ['ang', 'Góc dốc']],
    draw: function (k, w) {
      var V = k.V, b = k.v.b, s = k.svg(w, 280), f = V.frame(s, { m: { t: 14, r: 14, b: 42, l: 46 } }), ticks = [], st = step(TOP - b);
      f.w *= k.v.w / 100; f.x1 = f.x0 + f.w;
      var x = V.linear([0, 11], [f.x0, f.x1]), y = V.linear([b, TOP], [f.y0, f.y1]);
      for (var v = Math.ceil(b / st - 1e-9) * st; v <= TOP + 1e-9; v += st) if (Math.abs(v - b) > st * 0.4) ticks.push(v);
      V.axes(s, { x: x, y: y, frame: f, yTicks: ticks, fmtY: function (t) { return F(t); }, xTicks: f.w >= 300 ? [0, 2, 4, 6, 8, 11] : (f.w >= 150 ? [0, 5, 11] : [0, 11]), fmtX: function (i) { return 'T' + (i + 1); }, yLine: true });
      V.text(s, f.x0 - 7, f.y0 + 4, F(b), { class: 'k-t-strong', 'text-anchor': 'end' });
      V.text(s, f.x0, s.H - 5, 'doanh thu, triệu đồng/tháng', { class: 'k-t-muted' });
      V.line(s, D.map(function (d, i) { return [i, d]; }), { x: x, y: y, color: 'c1', width: 2.5, area: true });
      V.marker(s, 'dot', x(0), y(D[0]), { r: 5, color: 'c1' });
      V.marker(s, 'dot', x(11), y(D[11]), { r: 5.5, color: 'c2', halo: true });
      var see = (D[11] - b) / (D[0] - b) - 1, lie = see / 0.10;
      k.out('see', '+' + F(see * 100) + '%'); k.out('lie', F(lie, lie < 10 ? 1 : 0));
      k.out('ang', F(Math.atan2(y(D[0]) - y(D[11]), x(11) - x(0)) * 180 / Math.PI, 1) + '°');
    }
  });
});
