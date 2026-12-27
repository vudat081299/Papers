/* viz-band — tin xấu đáng giá x%, mỗi phiên giảm tối đa b%: số phiên n nhỏ nhất với (1 − b)^n ≤ 1 − x. 25% ở HoSE ±7%: 4 phiên; UPCoM ±15%: 2 phiên. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM;
  window.FER_LAB(Kit, 'viz-band', {
    picks: { key: 'b', value: 7, list: [[7, 'HoSE ±7%'], [15, 'UPCoM ±15%']] },
    ranges: [['x', 'Tin xấu đáng giá', 5, 50, 1, 25, function (v) { return '−' + v + '%'; }]],
    reads: [['n', 'Số phiên giảm sàn liên tiếp', '10 phiên'], ['free', 'Nếu không có biên độ', '1 phiên']],
    legend: [{ label: 'có biên độ', kind: 'line', color: 'c2' }, { label: 'không biên độ', kind: 'dash', color: 'viz-ink' }],
    draw: function (k, w) {
      var V = k.V, end = 100 - k.v.x, b = k.v.b / 100, n = Math.ceil(Math.log(end / 100) / Math.log(1 - b) - 1e-9), last = Math.max(n + 1, 5), pts = [[0, 100]];
      for (var i = 1; i <= last; i++) pts.push([i, Math.max(end, 100 * Math.pow(1 - b, i))]);
      var s = k.svg(w, 250), f = V.frame(s, { m: { t: 18, r: 14, b: 42, l: 40 } }), x = V.linear([0, last], [f.x0, f.x1]), y = V.linear([40, 104], [f.y0, f.y1]), t = pts.map(function (p) { return p[0]; });
      V.axes(s, { x: x, y: y, frame: f, xTicks: t, yTicks: [40, 60, 80, 100], xLabel: 'phiên' });
      V.line(s, [[0, 100], [1, end], [last, end]], { x: x, y: y, color: 'viz-ink', width: 1.75, dash: '5 4' });
      V.line(s, pts, { x: x, y: y, color: 'c2', width: 2.75 });
      pts.forEach(function (p) { if (p[0] && p[0] <= n) V.marker(s, 'dot', x(p[0]), y(p[1]), { r: 4.5, color: 'c2' }); });
      V.text(s, f.x1, y(end) + (end > 55 ? 18 : -10), 'giá mới ' + N(end), { 'text-anchor': 'end', class: 'k-t-strong k-t-halo' });
      k.out('n', n + ' phiên'); k.out('free', '1 phiên');
    }
  });
});
