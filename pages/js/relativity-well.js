/* Hình viz-well: tấm lưới lõm quanh ngôi sao và đường đi của quả bóng. Đường đi: tích phân lực hấp dẫn Newton (leapfrog) từ cùng một cú phóng;
   độ lõm chỉ để minh hoạ. Lời: khối viz-well trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var U = 1.9, W2 = 1.4, START = [-0.88, 0.9], STAR = 0.12, DT = 0.004;       // nửa bề rộng, nửa chiều sâu tấm lưới; chỗ phóng; bán kính ngôi sao
  function pull(m) { return m * 0.045; }                                       // GM của ngôi sao; vận tốc phóng lấy bằng 1
  function fly(gm) {
    var x = START[0], y = START[1], vx = 1, vy = 0, pts = [[x, y]], near = Math.hypot(x, y), end = 'orbit', turn = 0, was = Math.atan2(y, x);
    function a() { var r = Math.hypot(x, y), q = -gm / (r * r * r); return [q * x, q * y]; }
    var g = a();
    for (var i = 1; i < 20000; i++) {
      vx += g[0] * DT / 2; vy += g[1] * DT / 2; x += vx * DT; y += vy * DT; g = a(); vx += g[0] * DT / 2; vy += g[1] * DT / 2;
      var r = Math.hypot(x, y), th = Math.atan2(y, x), d = th - was;
      turn += Math.abs(d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d); was = th;
      near = Math.min(near, r);
      if (i % 4 === 0) pts.push([x, y]);
      if (gm && r < STAR) { end = 'fall'; pts.push([x, y]); break; }
      if (Math.abs(x) > U || Math.abs(y) > W2) { end = gm ? 'bend' : 'straight'; break; }
      if (turn >= 2 * Math.PI) break;                                          // elip khép kín: đi hết một vòng là đủ
    }
    return { pts: pts, end: end, near: near, bend: Math.abs(Math.atan2(vy, vx)) * 180 / Math.PI };
  }
  window.REL.lab(Kit, 'viz-well', {
    ranges: [['m', 'Khối lượng ngôi sao', 0, 100, 1, 46, String]],
    reads: [['end', 'Đường đi của bóng'], ['bend', 'Hướng bay đổi'], ['near', 'Tới gần tâm nhất']],
    worst: { end: 'Bị bẻ cong, ra khỏi lưới', bend: '180°', near: '1.26 đơn vị lưới' },
    still: 0.9, end: function (k) { return k.g.path.pts.length * DT * 4 / 0.9 + (k.g.path.end === 'orbit' ? 0 : 0.8); },
    paint: function (k, w) {
      var V = k.V, m = k.v.m, S = w / (2 * U * 1.17), H = Math.round(S * 1.95 + 36), svg = k.svg(w, H), cx = w / 2, cy = S * W2 * 0.62 + 16, deep = S * 0.009 * m;
      function P(u, v) { var r = Math.hypot(u, v), lean = 1 + 0.09 * v; return [cx + u * S / lean * 1.02, cy - v * S * 0.62 + deep * Math.max(0, 0.34 / (r + 0.26) - 0.34 / 2.3)]; }
      function path(list) { return 'M' + list.map(function (p) { var q = P(p[0], p[1]); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'); }
      var i, n = 48, NU = 19, NV = 13;
      for (i = 0; i < NV; i++) grid(V.range(n + 1).map(function (j) { return [-U + 2 * U * j / n, -W2 + 2 * W2 * i / (NV - 1)]; }));
      for (i = 0; i < NU; i++) grid(V.range(n + 1).map(function (j) { return [-U + 2 * U * i / (NU - 1), -W2 + 2 * W2 * j / n]; }));
      function grid(list) { V.el('path', { d: path(list), fill: 'none', stroke: 'var(--viz-3)', 'stroke-width': 1, opacity: 0.75 }, svg); }
      var F = fly(pull(m));
      k.g = { path: F, P: P };
      k.out('end', k.say(F.end)); k.out('bend', F.end === 'orbit' ? k.say('na') : F.end === 'fall' ? k.say('na') : V.fmt(F.bend, 0) + '°'); k.out('near', V.fmt(F.near, 2) + ' đơn vị lưới');
      if (m) { var c = P(0, 0); V.el('circle', { cx: c[0], cy: c[1], r: S * STAR * (0.75 + m / 400), fill: V.css('viz-5') }, svg); }
      V.el('path', { d: path(F.pts), fill: 'none', stroke: V.css('c2'), 'stroke-width': 2, 'stroke-dasharray': '5 4' }, svg);
      return V.el('g', null, svg);
    },
    move: function (k, g, t) {
      var V = k.V, L = k.g.path.pts, i = Math.min(L.length - 1, Math.round(t * 0.9 / (DT * 4))), p = k.g.P(L[i][0], L[i][1]);
      V.marker(g, 'dot', p[0], p[1], { r: 7, color: 'c2', halo: true });
    }
  });
});
