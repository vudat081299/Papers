/* viz-disc — giá = 100 / (r − g), so với giá lúc r = 10%. A: g = 4%, B: g = 8%. r = 11%: A −14%, B −33%. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, P = window.FER_PCT;
  window.FER_LAB(Kit, 'viz-disc', {
    ranges: [['r', 'Mức lời mỗi năm người mua đòi', 9, 15, .25, 11, function (v) { return N(v, 2) + '%'; }]],
    reads: [['a', 'Giá A', '2,000 triệu (+20%)'], ['b', 'Giá B', '10,000 triệu (+100%)'], ['x', 'B đổi mạnh gấp', '5.0 lần']],
    legend: [{ label: 'A: lời tăng 4%/năm', kind: 'line', color: 'c1' }, { label: 'B: lời tăng 8%/năm', kind: 'line', color: 'c2' }],
    notes: ['base', 'normal', 'edge'],
    draw: function (k, w) {
      var V = k.V, r = k.v.r, price = function (g, q) { return 100 / ((q - g) / 100); }, chg = function (g, q) { return (price(g, q) / price(g, 10) - 1) * 100; };
      var s = k.svg(w, 280), f = V.frame(s, { m: { t: 16, r: 14, b: 42, l: 52 } }), x = V.linear([9, 15], [f.x0, f.x1]), y = V.linear([-80, 100], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xTicks: [9, 10, 11, 12, 13, 14, 15], yTicks: [-80, -40, 0, 40, 80], fmtX: function (v) { return v + '%'; }, fmtY: function (v) { return P(v); }, xLabel: 'mức lời người mua đòi mỗi năm' });
      V.refLine(s, 0, { y: y, frame: f }); V.refLine(s, r, { x: x, frame: f, color: 'viz-axis' });
      [[4, 'c1'], [8, 'c2']].forEach(function (c) { V.line(s, V.fn(function (q) { return chg(c[0], q); }, [9, 15]), { x: x, y: y, color: c[1], width: 2.75 }); });
      var a = chg(4, r), b = chg(8, r);
      V.marker(s, 'dot', x(r), y(a), { r: 6, color: 'c1' }); V.marker(s, 'dot', x(r), y(b), { r: 6, color: 'c2', halo: true });
      var segs = [[4], [8]].reduce(function (m, g) { return m.concat(V.segs(V.fn(function (q) { return chg(g[0], q); }, [9, 15], 40), x, y, 3)); }, [[x(r), f.y1, x(r), f.y0, 2]]);
      if (r !== 10) V.labels(s, [{ x: x(r), y: y(a), r: 6, text: 'A ' + P(a), color: 'c1' }, { x: x(r), y: y(b), r: 6, text: 'B ' + P(b), color: 'c2' }], { box: f, segs: segs });
      k.out('a', N(price(4, r)) + ' triệu (' + P(a) + ')'); k.out('b', N(price(8, r)) + ' triệu (' + P(b) + ')');
      k.out('x', r === 10 ? '—' : N(b / a, 1) + ' lần');
      k.say(r === 10 ? 'base' : r < 9.6 ? 'edge' : 'normal');
    }
  });
});
