/* Hình lab-conf — tương quan do biến thứ ba. X = c·Z + √(1−c²)·e₁, Y = b·X + c·Z + 0.6·e₂; Z, e₁, e₂ chuẩn độc lập. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var seed = 3, D = null, at = '';
  function draws(n) {
    if (at !== n + ':' + seed) { var r = Kit.viz.rng(seed), N = window.PSY_NORMALS; D = { z: N(n, r), a: N(n, r), b: N(n, r) }; at = n + ':' + seed; }
    return D;
  }
  function f2(v) { return v.toFixed(2); }
  var lab = window.PSY_LAB(Kit, 'lab-conf', {
    head: [{ label: 'New sample', act: 'again' }],
    ranges: [['b', 'Tác động thật X → Y', 0, 1, 0.01, 0, f2], ['c', 'Sức mạnh biến thứ ba Z', 0, 1, 0.01, 0.8, f2], ['n', 'Cỡ mẫu', 20, 400, 10, 160]],
    reads: [['r', 'Tương quan quan sát r', '−0.00'], ['r2', 'Biến thiên chung r²', '100%'], ['t', 'Tác động thật', '0.00']],
    notes: ['fake', 'none', 'mixed', 'real'],
    draw: function (k, w) {
      var V = k.V, b = k.v.b, c = k.v.c, n = k.v.n, d = draws(n);
      var X = d.z.map(function (z, i) { return c * z + Math.sqrt(1 - c * c) * d.a[i]; });
      var Y = X.map(function (x, i) { return b * x + c * d.z[i] + 0.6 * d.b[i]; });
      var mx = V.sum(X) / n, my = V.sum(Y) / n, xx = 0, yy = 0, xy = 0;
      X.forEach(function (x, i) { xx += (x - mx) * (x - mx); yy += (Y[i] - my) * (Y[i] - my); xy += (x - mx) * (Y[i] - my); });
      var r = xy / Math.sqrt(xx * yy), slope = xy / xx;
      var s = k.svg(w, 320), f = V.frame(s, { m: { l: 46, r: 14, t: 14, b: 42 } });
      var lx = Math.max.apply(null, X.map(Math.abs)) + 0.2, ly = Math.max.apply(null, Y.map(Math.abs)) + 0.2;
      var x = V.linear([-lx, lx], [f.x0, f.x1]), y = V.linear([-ly, ly], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xLabel: k.T('x'), yLabel: k.T('y') });
      X.forEach(function (v, i) { V.el('circle', { cx: x(v), cy: y(Y[i]), r: 3.2, fill: V.css('viz-4'), opacity: 0.6 }, s); });
      var end = Math.min(lx, slope ? Math.abs((ly - Math.abs(my)) / slope) : lx);
      V.line(s, [[-end, my + slope * (-end - mx)], [end, my + slope * (end - mx)]], { x: x, y: y, color: 'c2', width: 2.5 });
      k.out('r', V.minus(r.toFixed(2))); k.out('r2', Math.round(r * r * 100) + '%'); k.out('t', b.toFixed(2));
      k.say(b === 0 ? (Math.abs(r) > 0.25 ? 'fake' : 'none') : c > 0.4 ? 'mixed' : 'real');
    }
  });
  if (lab) lab.fig.querySelector('[data-act="again"]').addEventListener('click', function () { seed += 7919; lab.redraw(); });
});
