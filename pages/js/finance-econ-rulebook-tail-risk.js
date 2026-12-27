/* viz-tail — bao lâu gặp một phiên rơi từ −x% trở lên, dao động 1.2%/phiên, 250 phiên/năm. Phân phối chuẩn so với Student-t 4 bậc tự do cùng phương sai (hệ số tỉ lệ σ/√2).
   Student-t ν = 4: P(T > t) = 1/2 − 3/4·(u − u³/3), u = t/√(4 + t²). −5%: 259 năm so với 1.9 năm, gấp 134 lần. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, SD = 1.2, DAYS = 250;
  function normal(z) {      // P(Z > z), tích phân Simpson trên [z, z + 9]
    var n = 400, a = 9 / n, sum = 0;
    for (var i = 0; i <= n; i++) sum += Math.exp(-Math.pow(z + i * a, 2) / 2) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
    return sum * a / 3 / Math.sqrt(2 * Math.PI);
  }
  function fat(z) { var t = z * Math.SQRT2, u = t / Math.sqrt(4 + t * t); return .5 - .75 * (u - u * u * u / 3); }
  function years(p) { return 1 / (p * DAYS); }
  function say(y) { return y < 1 ? N(1 / y, 1) + ' lần mỗi năm' : y < 10 ? N(y, 1) + ' năm một lần' : y < 1e6 ? N(y) + ' năm một lần' : N(y / 1e6) + ' triệu năm một lần'; }
  window.FER_LAB(Kit, 'viz-tail', {
    ranges: [['x', 'Một phiên rơi', 2, 8, .25, 5, function (v) { return '−' + N(v, 2) + '%'; }]],
    reads: [['n', 'Theo đường hình chuông', '1,259 triệu năm một lần'], ['t', 'Theo phân phối đuôi dày', '11.9 năm một lần'], ['x', 'Chênh nhau', '100,000 lần']],
    legend: [{ label: 'hình chuông', kind: 'line', color: 'viz-ink' }, { label: 'đuôi dày', kind: 'line', color: 'c2' }],
    draw: function (k, w) {
      var V = k.V, q = k.v.x, a = years(normal(q / SD)), b = years(fat(q / SD)), s = k.svg(w, 270), f = V.frame(s, { m: { t: 24, r: 14, b: 42, l: 56 } }), x = V.linear([2, 8], [f.x0, f.x1]), y = V.log([.01, 1e9], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xTicks: [2, 3, 4, 5, 6, 7, 8], yTicks: [.01, 1, 100, 1e4, 1e6, 1e8], fmtX: function (t) { return '−' + t + '%'; }, fmtY: function (t) { return t >= 1e6 ? N(t / 1e6) + ' tr' : t < 1 ? N(t, 2) : N(t); }, xLabel: 'mức rơi trong một phiên' });
      V.text(s, 0, 13, 'số năm mới gặp một lần', { class: 'k-t-muted' });
      V.line(s, V.fn(function (z) { return years(normal(z / SD)); }, [2, 8], 60), { x: x, y: y, color: 'viz-ink', width: 2.25 });
      V.line(s, V.fn(function (z) { return years(fat(z / SD)); }, [2, 8], 60), { x: x, y: y, color: 'c2', width: 2.75 });
      V.el('line', { x1: x(q), x2: x(q), y1: y(a), y2: y(b), stroke: V.css('viz-axis'), 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, s);
      V.marker(s, 'dot', x(q), y(a), { r: 5.5, color: 'viz-ink' }); V.marker(s, 'dot', x(q), y(b), { r: 6.5, color: 'c2', halo: true });
      k.out('n', say(a)); k.out('t', say(b)); k.out('x', (a / b >= 1e6 ? N(a / b / 1e6) + ' triệu' : N(a / b, a / b < 10 ? 1 : 0)) + ' lần');
    }
  });
});
