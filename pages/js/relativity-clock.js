/* Hình viz-clock: hai đồng hồ ánh sáng, một đứng yên, một bay ngang. Một nhịp: tia sáng đi từ gương này sang gương kia. Lời: khối viz-clock trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var TICK = 0.9, GAP = 150, TOP = 62;     // giây trên màn hình cho một nhịp đứng yên; khoảng cách hai gương; y của gương trên
  window.REL.lab(Kit, 'viz-clock', {
    ranges: [['b', 'Tốc độ bay', 0, 0.99, 0.01, 0.8, function (v) { return v.toFixed(2) + ' c'; }]],
    reads: [['a', 'Đồng hồ đứng yên đếm'], ['b', 'Đồng hồ bay đếm'], ['g', 'Một nhịp của nó dài bằng']],
    worst: { a: '99 nhịp', b: '99 nhịp', g: '7.09 nhịp của bạn' },
    still: 3.7 * TICK, end: function () { return 40 * TICK; },
    paint: function (k, w) {
      var V = k.V, H = TOP + GAP + 26, svg = k.svg(w, H), split = Math.round(w * (w < 520 ? 0.3 : 0.24)), ga = window.REL.gamma(k.v.b);
      k.out('g', V.fmt(ga, 2) + ' nhịp của bạn');
      k.g = { split: split, xa: split / 2, ga: ga, half: Math.min(26, split / 2 - 14), lo: split + 34, hi: w - 34 };
      V.el('line', { x1: split, x2: split, y1: 8, y2: H - 8, stroke: 'var(--viz-grid)' }, svg);
      V.text(svg, k.g.xa, 18, k.say('a'), { class: 'k-t-strong', 'text-anchor': 'middle' });
      V.text(svg, (split + w) / 2, 18, k.say('b'), { class: 'k-t-strong', 'text-anchor': 'middle' });
      V.el('line', { x1: k.g.xa, x2: k.g.xa, y1: TOP, y2: TOP + GAP, stroke: V.css('c1'), 'stroke-width': 1.75, 'stroke-dasharray': '4 4' }, svg);
      return V.el('g', null, svg);
    },
    move: function (k, g, time) {
      var V = k.V, c = k.g, p = time / TICK, q = p / c.ga, span = c.hi - c.lo, go = GAP * k.v.b;      // go: đồng hồ bay đi ngang bao xa trong một nhịp đứng yên
      function y(n) { var i = Math.floor(n), f = n - i; return TOP + GAP * (i % 2 ? f : 1 - f); }
      k.out('a', Math.floor(p + 1e-9) + ' nhịp'); k.out('b', Math.floor(q + 1e-9) + ' nhịp');
      mirrors(c.xa, 'viz-4');
      V.marker(g, 'dot', c.xa, y(p), { r: 6, color: 'c1', halo: true });
      var far = go * p, x = c.lo + far % span, p0 = go ? p - (far % span) / go : p, pts = [[c.lo, y(p0 / c.ga)]];   // p0: lúc đồng hồ vào khung lượt này
      for (var n = Math.floor(p0 / c.ga) + 1; n < q; n++) pts.push([c.lo + go * (n * c.ga - p0), n % 2 ? TOP : TOP + GAP]);
      pts.push([x, y(q)]);
      if (go) V.el('path', { d: 'M' + pts.map(function (a) { return a.join(' '); }).join('L'), fill: 'none', stroke: V.css('c2'), 'stroke-width': 2 }, g);
      mirrors(x, 'viz-4');
      V.marker(g, 'dot', x, y(q), { r: 6, color: 'c2', halo: true });
      function mirrors(cx, color) {
        [TOP - 7, TOP + GAP + 7].forEach(function (yy) { V.el('line', { x1: cx - c.half, x2: cx + c.half, y1: yy, y2: yy, stroke: V.css(color), 'stroke-width': 4, 'stroke-linecap': 'round' }, g); });
      }
    }
  });
});
