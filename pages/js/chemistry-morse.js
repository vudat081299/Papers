/* Hình viz-morse: thế năng của H₂ theo khoảng cách, hàm Morse D = 436 kJ/mol, re = 74 pm, a = 0.0194 /pm. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-morse');
  if (!C) return;
  var V = C.V, s = C.s;
  var D = 436, RE = 74, A = .0194;
  function E(r) { return D * (Math.pow(1 - Math.exp(-A * (r - RE)), 2) - 1); }
  C.mount({ head: V.ui.btns([{ label: 'Bond length', act: 'well', ghost: true }]),
    sliders: [{ key: 'r', label: 'Distance', min: 40, max: 300, step: 1, value: 140, fmt: function (v) { return v + ' pm'; } }],
    readouts: [['e', 'Energy'], ['up', 'Needed to separate']], note: true });
  C.fig.querySelector('[data-act=well]').addEventListener('click', function () { C.set('r', RE); });
  C.run(function () {
    var svg = C.svg(330), F = V.frame(svg, { m: { t: 84, r: 14, b: 44, l: 58 } }), x = V.linear([40, 300], [F.x0, F.x1]), y = V.linear([-480, 60], [F.y0, F.y1]), e = E(s.r), pts = V.fn(E, [40, 300], 160);
    var mid = svg.W / 2, d = s.r * .62, i;
    for (i = -1; i <= 1; i += 2) {
      V.el('circle', { cx: mid + i * d / 2, cy: 36, r: 30, fill: V.css('c1'), 'fill-opacity': .22, stroke: V.css('c1') }, svg);
      V.text(svg, mid + i * d / 2, 41, 'H', { 'text-anchor': 'middle', class: 'k-t-strong' });
    }
    V.axes(svg, { x: x, y: y, frame: F, xTicks: [50, 100, 150, 200, 250, 300], yTicks: [-400, -300, -200, -100, 0], xLabel: 'Distance between nuclei (pm)', yLabel: 'Energy (kJ/mol)' });
    V.refLine(svg, 0, { y: y, frame: F, color: 'viz-axis' });
    V.line(svg, pts, { x: x, y: y, color: 'c1', width: 2.4 });
    V.cursor(svg, { x: x, frame: F, onMove: function (v) { C.set('r', Math.round(v)); } }).set(s.r, [{ y: y(e), color: 'c2' }]);
    C.put('e', V.fmt(e, 0) + ' kJ/mol'); C.put('up', V.fmt(-e, 0) + ' kJ/mol');
    C.note(C.say(s.r < RE - 6 ? 'close' : s.r <= RE + 6 ? 'well' : s.r < 230 ? 'pull' : 'far'));
  }, { e: '−436 kJ/mol', up: '436 kJ/mol' }, ['close', 'well', 'pull', 'far'].map(C.say));
});
