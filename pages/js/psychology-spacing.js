/* Hình lab-space — quên theo R(t) = 0.1 + 0.9·exp(−t / S). Mỗi buổi ôn đưa R về 1 và tăng độ bền: S ← S·(1 + 3.2·(1 − R lúc ôn)) + 1.5, S đầu = 2.2 ngày.
   Mô hình dạy học: hằng số đặt tay để thấy cơ chế. pages/tools/verify-psychology.py tính lại các số trong lời. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var EXAM = 60, FLOOR = 0.1;
  function keep(t, S) { return FLOOR + (1 - FLOOR) * Math.exp(-t / S); }
  function curve(days) {
    var S = 2.2, pts = [];
    days.forEach(function (d, i) {
      var end = i + 1 < days.length ? days[i + 1] : EXAM, n = Math.max(2, Math.ceil((end - d) * 3));
      for (var j = 0; j <= n; j++) { var t = (end - d) * j / n; pts.push([d + t, keep(t, S)]); }
      S = S * (1 + 3.2 * (1 - keep(end - d, S))) + 1.5;
    });
    return pts;
  }
  window.PSY_LAB(Kit, 'lab-space', {
    ranges: [['n', 'Số buổi', 3, 5, 1, 4], ['gap', 'Cách nhau (ngày)', 1, 10, 1, 7]],
    reads: [['m', 'Dồn một ngày: ngày 60 còn', '100%'], ['s', 'Giãn cách: ngày 60 còn', '100%'], ['x', 'Chênh lệch', '00 điểm %']],
    legend: [{ label: 'giãn cách', kind: 'line', color: 'c1' }, { label: 'dồn một ngày', kind: 'dash', color: 'c2' }],
    draw: function (k, w) {
      var V = k.V, n = V.range(k.v.n), M = curve(n.map(function (i) { return i * 0.15; })), S = curve(n.map(function (i) { return i * k.v.gap; }));
      var s = k.svg(w, 290), f = V.frame(s, { m: { l: 50, r: 34, t: 16, b: 42 } }), x = V.linear([0, EXAM], [f.x0, f.x1]), y = V.linear([0, 1], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xLabel: k.T('x'), yLabel: k.T('y'), yTicks: [0, 0.5, 1], fmtY: function (v) { return v * 100 + '%'; } });
      V.line(s, M, { x: x, y: y, color: 'c2', dash: '6 4' });
      V.line(s, S, { x: x, y: y, color: 'c1', width: 2.5 });
      n.forEach(function (i) { V.marker(s, 'dot', x(i * k.v.gap), y(1), { r: 4.5, color: 'c1' }); });
      var a = M[M.length - 1][1], b = S[S.length - 1][1];
      V.marker(s, 'dot', x(EXAM), y(a), { r: 5, color: 'c2' }); V.marker(s, 'dot', x(EXAM), y(b), { r: 5, color: 'c1' });
      k.out('m', Math.round(a * 100) + '%'); k.out('s', Math.round(b * 100) + '%'); k.out('x', Math.round((b - a) * 100) + ' điểm %');
    }
  });
});
