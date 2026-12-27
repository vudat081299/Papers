/* Hình viz-fast: tên lửa ngắn đi 1/γ, và động năng (γ − 1)mc² theo tốc độ. Lời: khối viz-fast trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var TOP = 10, R = window.REL;           // đáy trên của trục động năng, đơn vị mc²
  R.lab(Kit, 'viz-fast', {
    ranges: [['b', 'Tốc độ tên lửa', 0, 0.995, 0.005, 0.8, function (v) { return v.toFixed(3) + ' c'; }]],
    reads: [['len', 'Chiều dài bạn đo'], ['slow', 'Đồng hồ trên đó chậm'], ['e', 'Động năng cần có']],
    worst: { slow: '10.01 lần', e: '9.01 mc²' },
    paint: function (k, w) {
      var V = k.V, b = k.v.b, ga = R.gamma(b), H = 372, svg = k.svg(w, H), L = w * 0.72, x = 6, items = [];
      k.out('len', V.fmt(100 / ga, ga > 5 ? 1 : 0) + '%'); k.out('slow', V.fmt(ga, 2) + ' lần'); k.out('e', V.fmt(ga - 1, 2) + ' mc²');
      V.text(svg, x, 14, k.say('rest'), { class: 'k-t-muted' });
      V.el('path', { d: R.rocket(x, 41, L, 34), fill: 'none', stroke: 'var(--viz-axis)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, svg);
      V.text(svg, x, 82, k.say('moving'), { class: 'k-t-muted' });
      V.el('path', { d: R.rocket(x, 109, L / ga, 34), fill: V.tint('c2', 18), stroke: V.css('c2'), 'stroke-width': 2 }, svg);
      V.text(svg, x + L / ga + 10, 113, V.fmt(100 / ga, ga > 5 ? 1 : 0) + '%', { class: 'k-t-strong', style: { fill: V.textColor('c2') } });
      var F = V.frame(svg, { m: { t: 164, r: 14, b: 44, l: 36 } }), sx = V.linear([0, 1], [F.x0, F.x1]), sy = V.linear([0, TOP], [F.y0, F.y1]);
      V.text(svg, x, 148, k.say('y'), { class: 'k-t-muted' });
      V.axes(svg, { x: sx, y: sy, frame: F, xTicks: [0, 0.2, 0.4, 0.6, 0.8, 1], yTicks: [0, 2, 4, 6, 8, 10], fmtY: String, xLabel: k.say('x') });
      V.refLine(svg, 1, { x: sx, frame: F, color: 'viz-axis' });
      var end = Math.sqrt(1 - 1 / Math.pow(TOP + 1, 2)), pts = V.fn(function (u) { return R.gamma(u) - 1; }, [0, 0.9], 60).concat(V.fn(function (u) { return R.gamma(u) - 1; }, [0.9, end], 120));
      V.line(svg, pts, { x: sx, y: sy, color: 'c1' });
      V.marker(svg, 'dot', sx(b), sy(ga - 1), { r: 6, color: 'c2', halo: true });
      items.push({ key: 'wall', x: F.x1, y: F.y1 + 8, r: 5, text: k.say('wall'), class: 'k-t-muted', prefer: 'w' });
      items.push({ key: 'me', x: sx(b), y: sy(ga - 1), r: 8, text: V.fmt(ga - 1, 2) + ' mc²', color: 'c2', prefer: ['nw', 'w', 'n'] });
      V.labels(svg, items, { box: F, segs: V.segs(pts, sx, sy, 2.5) });
      return svg;
    }
  });
});
