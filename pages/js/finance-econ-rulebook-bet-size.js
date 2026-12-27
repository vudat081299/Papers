/* viz-kelly — đồng xu: ngửa +50%, sấp −40% số tiền đặt; 100 lần, vốn 100 triệu, mỗi lần đặt phần f của tài sản. Điển hình (50 ngửa, 50 sấp): 100·((1 + 0.5f)(1 − 0.4f))^50; trung bình cộng: 100·(1 + 0.05f)^100.
   f = 100%: 0.52 triệu và 13.2 tỷ. Kelly f* = 0.5/0.4 − 0.5/0.5 = 25%: 186 triệu. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, seed = 0, path = null;
  function money(x) { return x >= 1000 ? N(x / 1000, 1) + ' tỷ' : N(x, x < 10 ? 2 : 0) + ' triệu'; }
  function flips(V) { var r = V.rng(11 + seed * 31), a = []; for (var i = 0; i < 100; i++) a.push(r() < .5); return a; }
  var k = window.FER_LAB(Kit, 'viz-kelly', {
    head: [{ label: 'Chơi thử 100 lần', act: 'play' }],
    ranges: [['f', 'Mỗi lần đặt', 0, 100, 5, 100, function (v) { return v + '% tài sản'; }]],
    reads: [['typ', 'Đường đời điển hình', '186 triệu'], ['mean', 'Trung bình cộng', '13.2 tỷ'], ['run', 'Lượt chơi thử', 'chưa chơi']],
    legend: [{ label: 'điển hình: nửa ngửa, nửa sấp', kind: 'line', color: 'c1' }, { label: 'một lượt chơi thử', kind: 'line', color: 'c2' }],
    notes: ['zero', 'grow', 'shrink', 'burn'],
    draw: function (k, w) {
      var V = k.V, f = k.v.f / 100, g = Math.sqrt((1 + .5 * f) * (1 - .4 * f)), typ = 100 * Math.pow(g, 100), mean = 100 * Math.pow(1 + .05 * f, 100);
      if (path) { var m = 100; path.p = [[0, 100]]; path.toss.forEach(function (h, i) { m *= h ? 1 + .5 * f : 1 - .4 * f; path.p.push([i + 1, m]); }); }
      var s = k.svg(w, 270), fr = V.frame(s, { m: { t: 24, r: 14, b: 42, l: 58 } }), x = V.linear([0, 100], [fr.x0, fr.x1]), y = V.log([.001, 1e5], [fr.y0, fr.y1]);
      V.axes(s, { x: x, y: y, frame: fr, xTicks: [0, 25, 50, 75, 100], yTicks: [.01, 1, 100, 1e4], fmtY: function (v) { return v >= 1000 ? N(v / 1000) + ' tỷ' : v < 1 ? N(v, 2) : N(v); }, xLabel: 'lần chơi' });
      V.text(s, 0, 13, 'tài sản, triệu đồng (mỗi vạch gấp 100 lần)', { class: 'k-t-muted' });
      V.refLine(s, 100, { y: y, frame: fr });
      if (path) { var c = V.clip(s, fr); V.line(c, path.p.map(function (p) { return [p[0], Math.max(.0011, p[1])]; }), { x: x, y: y, color: 'c2', width: 1.75 }); }
      V.line(s, [[0, 100], [100, typ]], { x: x, y: y, color: 'c1', width: 3 });
      V.marker(s, 'dot', x(100), y(typ), { r: 5.5, color: 'c1' });
      k.out('typ', money(typ)); k.out('mean', money(mean)); k.out('run', path ? money(path.p[100][1]) : 'chưa chơi');
      k.say(!f ? 'zero' : typ > 100.5 ? 'grow' : typ > 10 ? 'shrink' : 'burn');
    }
  });
  if (!k) return;
  k.fig.querySelector('[data-act=play]').addEventListener('click', function () { seed++; path = { toss: flips(k.V) }; k.redraw(); });
});
