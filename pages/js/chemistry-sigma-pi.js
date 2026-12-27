/* Hình viz-sigma-pi: nhìn dọc trục C=C, hai orbital p lệch nhau góc θ; phần xen phủ π tỉ lệ với cos θ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-sigma-pi');
  if (!C) return;
  var V = C.V, s = C.s;
  C.mount({ sliders: [{ key: 't', label: 'Twist', min: 0, max: 90, step: 1, value: 0, fmt: function (v) { return v + '°'; } }], readouts: [['pi', 'π overlap'], ['sig', 'σ bond']] });
  C.run(function () {
    var wide = V.innerW(C.stage, 280, 680) >= 520, svg = C.svg(wide ? 250 : 420), cw = wide ? svg.W * .42 : svg.W, cx = cw / 2, cy = 108, c = Math.cos(s.t * Math.PI / 180);
    function p(deg, col, dash) {
      var g = V.el('g', { transform: 'rotate(' + deg + ' ' + cx + ' ' + cy + ')' }, svg);
      [-1, 1].forEach(function (k) { V.el('ellipse', { cx: cx, cy: cy + k * 48, rx: 26, ry: 42, fill: V.css(col), 'fill-opacity': k < 0 ? .34 : .14, stroke: V.css(col), 'stroke-width': 1.6, 'stroke-dasharray': dash }, g); });
    }
    p(0, 'c1'); p(s.t, 'c2', '5 3');
    V.el('circle', { cx: cx, cy: cy, r: 9, fill: V.css('viz-ink') }, svg);
    V.text(svg, cx, 226, 'Looking along C=C', { 'text-anchor': 'middle', class: 'k-t-muted' });
    var F = wide ? { x0: cw + 58, x1: svg.W - 14, y0: 196, y1: 22 } : { x0: 58, x1: svg.W - 14, y0: 374, y1: 250 };
    F.w = F.x1 - F.x0; F.h = F.y0 - F.y1;
    var x = V.linear([0, 90], [F.x0, F.x1]), y = V.linear([0, 1], [F.y0, F.y1]);
    V.axes(svg, { x: x, y: y, frame: F, xTicks: [0, 30, 60, 90], yTicks: [0, .5, 1], fmtX: function (v) { return v + '°'; }, fmtY: function (v) { return v * 100 + '%'; }, xLabel: 'Twist angle' });
    V.text(svg, F.x0 + F.w, F.y1 + 4, 'π overlap', { 'text-anchor': 'end', class: 'k-t-muted' });
    V.line(svg, V.fn(function (d) { return Math.cos(d * Math.PI / 180); }, [0, 90], 60), { x: x, y: y, color: 'c1', width: 2.4 });
    V.marker(svg, 'dot', x(s.t), y(c), { r: 6, color: 'c2', halo: true });
    C.put('pi', V.fmt(Math.abs(c) * 100, 0) + '%'); C.put('sig', 'Unchanged');
  }, { pi: '100%' });
});
