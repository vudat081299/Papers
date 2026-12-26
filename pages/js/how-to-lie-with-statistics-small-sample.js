/* Mô hình 2 — kem đánh răng vô dụng, 20 thử nghiệm. Mỗi người ở cả hai nhóm có 50% khả năng bị sâu răng mới; mức giảm = (cũ − mới) / cũ.
   Bộ số ngẫu nhiên cố định theo cỡ nhóm và số lần chạy lại, nên kéo tới kéo lui vẫn ra cùng hình. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var F = window.LIE_FMT, SIZE = [4, 6, 8, 10, 12, 16, 20, 30, 40, 60, 80, 100, 150, 200, 300, 400], TRIALS = 20, AD = 0.23, run = 0;
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function trials(n) {
    var r = rng(20260927 + run * 7919 + n * 131), out = [];
    for (var t = 0; t < TRIALS; t++) {
      var old = 0, fresh = 0;
      for (var i = 0; i < n; i++) { if (r() < 0.5) old++; if (r() < 0.5) fresh++; }
      out.push(Kit.clamp(old > 0 ? (old - fresh) / old : (fresh > 0 ? -1 : 0), -1, 1));
    }
    return out;
  }
  var lab = window.LIE_LAB(Kit, 'lab-small', {
    buttons: [{ label: 'Chạy lại 20 thử nghiệm', act: 'rerun' }],
    ranges: [['n', 'Số người mỗi nhóm', 0, 15, 1, 4, function (v) { return SIZE[v] + ' người'; }]],
    reads: [['hit', 'Thử nghiệm “ấn tượng”', '', 1], ['best', 'Lượt đẹp nhất để quảng cáo'], ['fact', 'Sự thật', '0%']],
    draw: function (k, w) {
      var V = k.V, res = trials(SIZE[k.v.n]), hits = res.filter(function (v) { return v >= AD; }).length, best = Math.max.apply(null, res), bi = res.indexOf(best);
      k.out('hit', hits + ' / ' + TRIALS); k.out('best', (best >= 0 ? 'giảm ' : 'tăng ') + F(Math.abs(best) * 100) + '%');
      var s = k.svg(w, 330), f = V.frame(s, { m: { t: 30, r: 22, b: 44, l: 22 } }), x = V.linear([-1, 1], [f.x0, f.x1]), row = f.h / TRIALS;
      V.region(s, [AD, 1], { x: x, frame: f, color: 'c2', opacity: .07 });
      V.axes(s, { x: x, y: null, frame: f, xTicks: [-1, -0.5, 0, 0.5, 1], fmtX: function (v) { return (v > 0 ? '+' : '') + F(v * 100) + '%'; } });
      V.el('line', { x1: x(0), x2: x(0), y1: f.y1, y2: f.y0, stroke: V.css('viz-axis'), 'stroke-width': 1.25 }, s);
      V.el('line', { x1: x(AD), x2: x(AD), y1: 8, y2: f.y0, stroke: V.css('c2'), 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, s);
      var tight = f.x1 - x(AD) < 140; V.text(s, x(AD) + (tight ? -6 : 6), 17, 'ngưỡng quảng cáo 23%', { class: 'k-t-muted', 'text-anchor': tight ? 'end' : 'start' });
      V.text(s, f.x0, s.H - 6, '← nhiều sâu răng', { class: 'k-t-muted' });
      V.text(s, f.x1, s.H - 6, 'ít sâu răng →', { class: 'k-t-muted', 'text-anchor': 'end' });
      res.forEach(function (v, t) {
        var y = f.y1 + (t + .5) * row, hit = v >= AD;
        V.el('line', { x1: x(0), x2: x(v), y1: y, y2: y, stroke: V.css(hit ? 'c2' : 'viz-mute'), 'stroke-width': 1.5, 'stroke-opacity': .55 }, s);
        V.marker(s, hit ? 'dot' : 'ring', x(v), y, { r: 4.4, color: hit ? 'c2' : 'viz-mute', halo: t === bi });
      });
    }
  });
  if (lab) lab.fig.querySelector('[data-act=rerun]').addEventListener('click', function () { run++; lab.redraw(); });
});
