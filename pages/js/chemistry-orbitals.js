/* Hình viz-orbitals: lát cắt của orbital s, p, d, f, bán kính theo độ lớn hàm góc: 1, cos θ, sin 2θ, sin 3θ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-orbitals');
  if (!C) return;
  var V = C.V, s = C.s;
  var SET = [['s', 1, function () { return 1; }], ['p', 3, function (t) { return Math.sin(t); }], ['d', 5, function (t) { return Math.sin(2 * t); }], ['f', 7, function (t) { return Math.sin(3 * t); }]];
  C.run(function () {
    var cols = V.innerW(C.stage, 280, 680) < 520 ? 2 : 4, svg = C.svg(cols === 4 ? 210 : 410), cw = svg.W / cols, R = Math.min(62, cw / 2 - 12);
    SET.forEach(function (o, i) {
      var cx = cw * (i % cols + .5), cy = 76 + 200 * Math.floor(i / cols), run = [], sign = 0, l = i;
      function flush() {
        if (run.length > 2) V.el('path', { d: 'M' + run.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') + 'Z', fill: V.css(sign > 0 ? 'c1' : 'c2'), 'fill-opacity': .32, stroke: V.css(sign > 0 ? 'c1' : 'c2'), 'stroke-width': 1.5 }, svg);
        run = [];
      }
      for (var k = 0; k <= 720; k++) {
        var t = k / 720 * 2 * Math.PI, v = o[2](t), g = Math.abs(v) < 1e-9 ? 0 : v > 0 ? 1 : -1, r = R * Math.abs(v) * (l ? 1 : .72);
        if (g !== sign && g) { flush(); sign = g; if (l) run.push([cx, cy]); }
        run.push([cx + r * Math.cos(t), cy - r * Math.sin(t)]);
      }
      flush();
      V.marker(svg, 'dot', cx, cy, { r: 3, color: 'viz-ink' });
      V.text(svg, cx, cy + 86, o[0], { 'text-anchor': 'middle', class: 'k-t-strong' });
      V.text(svg, cx, cy + 105, o[1] + ' × 2 = ' + o[1] * 2 + ' e⁻', { 'text-anchor': 'middle', class: 'k-t-mono' });
    });
  });
});
