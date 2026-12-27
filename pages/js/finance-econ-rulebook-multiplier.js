/* viz-mult — số nhân chi tiêu: vòng k thêm 100·c^k triệu, tổng 100 / (1 − c). Mặc định c = 70% → 333 triệu. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM;
  window.FER_LAB(Kit, 'viz-mult', {
    ranges: [['c', 'Tiêu lại trên mỗi đồng nhận thêm', 40, 90, 5, 70, function (v) { return v + '%'; }]],
    reads: [['total', 'Cộng vào GDP', '1,000 triệu'], ['times', 'So với 100 triệu đầu', '10.0 lần']],
    draw: function (k, w) {
      var V = k.V, c = k.v.c / 100, n = 10, total = 100 / (1 - c), s = k.svg(w, 250), f = V.frame(s, { m: { t: 26, r: 6, b: 40, l: 34 } });
      var x = V.band(n, [f.x0, f.x1], .2), y = V.linear([0, 100], [f.y0, f.y1]), sum = 0;
      V.axes(s, { x: x, y: y, frame: f, yTicks: [0, 50, 100], xLabel: 'vòng thứ', fmtY: function (v) { return N(v); } });
      for (var i = 0; i < n; i++) {
        var v = 100 * Math.pow(c, i);
        sum += v;
        V.el('rect', { x: x.x(i), y: y(v), width: x.bw, height: f.y0 - y(v), rx: 3, fill: V.tone(s, i ? 'c1' : 'c2', 'y') }, s);
        if (w > 420 || i < 5) V.text(s, x.center(i), y(v) - 6, N(v, v < 10 ? 1 : 0), { 'text-anchor': 'middle', class: i ? 'k-t-muted' : 'k-t-strong' });
      }
      V.text(s, f.x1, 14, '10 vòng đầu: ' + N(sum) + ' triệu', { 'text-anchor': 'end', class: 'k-t-muted' });
      k.out('total', N(total) + ' triệu'); k.out('times', N(total / 100, 1) + ' lần');
    }
  });
});
