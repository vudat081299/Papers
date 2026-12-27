/* viz-lag — nền kinh tế x lệch một lần (x = 1), mỗi quý người lái chỉnh ngược lại k lần độ lệch của L quý trước: x(t+1) = x(t) − k·x(t − L), kẹp ở ±6.
   Kết cục đọc ở biên độ lớn nhất của 12 quý cuối trong 48 quý. L = 0: về 0 rồi nằm im; L = 4, k = 0.25: dao động rồi lặng dần.
   Đường không xuống dưới 0 là đường không có chu kỳ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM;
  function run(L, k) {
    var x = [1];
    for (var t = 0; t < 48; t++) x.push(Math.max(-6, Math.min(6, x[t] - k * (t >= L ? x[t - L] : 0))));
    return x;
  }
  window.FER_LAB(Kit, 'viz-lag', {
    ranges: [['L', 'Độ trễ', 0, 7, 1, 4, function (v) { return v + ' quý'; }], ['k', 'Mạnh tay', .05, .6, .05, .25, function (v) { return N(v, 2); }]],
    reads: [['end', 'Sau 9–12 năm còn lệch', 'hơn 6.00 lần cú đầu']],
    notes: ['calm', 'slow', 'damped', 'lasting', 'wild'],
    draw: function (k, w) {
      var V = k.V, X = run(k.v.L, k.v.k), amp = Math.max.apply(null, X.slice(37).map(Math.abs)), top = Math.max.apply(null, X.map(Math.abs)), m = top > 3 ? 6 : top > 1.2 ? 3 : 1.5;
      var s = k.svg(w, 250), f = V.frame(s, { m: { t: 24, r: 12, b: 42, l: 34 } }), x = V.linear([0, 12], [f.x0, f.x1]), y = V.linear([-m, m], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xTicks: [0, 2, 4, 6, 8, 10, 12], yTicks: [-m, 0, m], xLabel: 'năm', fmtY: function (v) { return N(v, m === 1.5 && v ? 1 : 0); } });
      V.refLine(s, 0, { y: y, frame: f });
      V.line(s, X.map(function (v, i) { return [i / 4, v]; }), { x: x, y: y, color: 'c2', width: 2.75 });
      V.text(s, f.x0, 13, 'lệch khỏi mức vừa đủ (cú đầu = 1)', { class: 'k-t-muted' });
      k.out('end', amp >= 6 ? 'hơn 6 lần cú đầu' : N(amp, 2) + ' lần cú đầu');
      k.say(Math.min.apply(null, X) > -.02 ? (amp < .05 ? 'calm' : 'slow') : amp < .5 ? 'damped' : amp < 2 ? 'lasting' : 'wild');
    }
  });
});
