/* pages/js/tennis-dashboard-court.js — mặt nửa sân nhìn từ trên: lưới ở trên, vạch cuối ở dưới; dùng cho thẻ Replay.
   TD.ui.half: {place(u, x, y), floor(ctx, u, màu), lines(ctx, u, màu)}, u: điểm ảnh mỗi mét. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats;
  var L = S.LENGTH / 2, W = S.WIDTH,
    LINES = [[0, 0, 0, W], [0, 0, L, 0], [0, W, L, W], [0, 1.372, L, 1.372], [0, 9.598, L, 9.598], [5.485, 1.372, 5.485, 9.598], [5.485, 5.485, L, 5.485]];

  function place(u, x, y) { return [(y - S.Y[0]) * u, (S.X[1] - x) * u]; }
  function floor(c, u, col) {
    var a = place(u, L, 0), b = place(u, 0, W); c.fillStyle = col.grid; c.globalAlpha = .45; c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.globalAlpha = 1;
  }
  function lines(c, u, col) {
    c.strokeStyle = col.axis; c.lineWidth = 1; c.beginPath();
    LINES.forEach(function (l) { var p = place(u, l[0], l[1]), q = place(u, l[2], l[3]); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); });
    c.stroke();
    var n = place(u, L, -.9), m = place(u, L, W + .9);
    c.strokeStyle = col.ink3; c.lineWidth = 1.5; c.beginPath(); c.moveTo(n[0], n[1]); c.lineTo(m[0], m[1]); c.stroke();
  }
  U.half = { place: place, floor: floor, lines: lines };
})();
