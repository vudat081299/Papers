/* viz-div — độ dao động của phần rủi ro khi trộn vàng (tỷ trọng w) vào cổ phiếu: σp² = (1−w)²σc² + w²σv² + 2w(1−w)ρσcσv. 17.6%, 15%, ρ = 0, w = 30%: 13.1%, trung bình có trọng số 16.8%. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM;
  window.FER_LAB(Kit, 'viz-div', {
    ranges: [['w', 'Phần vàng', 0, 100, 5, 30, function (v) { return v + '%'; }], ['r', 'Tương quan ρ', -1, 1, .1, 0, function (v) { return N(v, 1); }]],
    inputs: [['c', 'Dao động cổ phiếu (%)', 17.6, .1], ['g', 'Dao động vàng (%)', 15, .1]],
    reads: [['sp', 'Dao động của phần rủi ro', '17.6%'], ['avg', 'Trung bình có trọng số', '17.6%'], ['cut', 'Bớt được', '17.6 điểm']],
    legend: [{ label: 'tương quan đang chọn', kind: 'line', color: 'c1' }, { label: 'ρ = 1: không bớt được gì', kind: 'dash', color: 'viz-ink' }],
    draw: function (k, W) {
      var V = k.V, v = k.v, top = Math.ceil(Math.max(v.c, v.g) / 5) * 5 + 2;
      function sp(w, r) { return Math.sqrt(Math.max(0, Math.pow((1 - w) * v.c, 2) + Math.pow(w * v.g, 2) + 2 * w * (1 - w) * r * v.c * v.g)); }
      var w = v.w / 100, now = sp(w, v.r), avg = sp(w, 1), s = k.svg(W, 260), f = V.frame(s, { m: { t: 24, r: 14, b: 42, l: 40 } }), x = V.linear([0, 100], [f.x0, f.x1]), y = V.linear([0, top], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xTicks: [0, 25, 50, 75, 100], xLabel: 'phần vàng, %', fmtY: function (t) { return t + '%'; } });
      V.text(s, 0, 13, 'dao động một năm', { class: 'k-t-muted' });
      V.line(s, [[0, v.c], [100, v.g]], { x: x, y: y, color: 'viz-ink', width: 1.75, dash: '5 4' });
      V.line(s, V.fn(function (t) { return sp(t / 100, v.r); }, [0, 100]), { x: x, y: y, color: 'c1', width: 2.75 });
      V.el('line', { x1: x(v.w), x2: x(v.w), y1: y(avg), y2: y(now), stroke: V.css('c2'), 'stroke-width': 2 }, s);
      V.marker(s, 'dot', x(v.w), y(now), { r: 7, color: 'c2', halo: true });
      k.out('sp', N(now, 1) + '%'); k.out('avg', N(avg, 1) + '%'); k.out('cut', N(avg - now, 1) + ' điểm');
    }
  });
});
