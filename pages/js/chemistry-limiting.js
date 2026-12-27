/* Hình viz-limiting: N₂ + 3H₂ → 2NH₃, chất hết trước, phần dư và sản phẩm (NH₃ 17.03 g/mol). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-limiting');
  if (!C) return;
  var V = C.V, s = C.s;
  var MNH3 = 17.031;
  function mol(v) { return V.fmt(v, 1) + ' mol'; }
  C.mount({ sliders: [{ key: 'a', label: 'N₂', min: 0, max: 10, step: .1, value: 4, fmt: mol }, { key: 'b', label: 'H₂', min: 0, max: 30, step: .1, value: 9, fmt: mol }, { key: 'y', label: 'Yield', min: 5, max: 100, step: 1, value: 100, fmt: function (v) { return v + '%'; } }],
    readouts: [['lim', 'Runs out first'], ['left', 'Left over'], ['p', 'NH₃ obtained']] });
  C.run(function () {
    var x = Math.min(s.a, s.b / 3), theory = 2 * x, got = theory * s.y / 100, svg = C.svg(212), x0 = 52, w = svg.W - x0 - 92, X = V.linear([0, 30], [0, w]);
    var even = Math.abs(s.a - s.b / 3) < 1e-9;
    [['N₂', s.a, x, 'c1'], ['H₂', s.b, 3 * x, 'c2'], ['NH₃', theory, got, 'c3']].forEach(function (r, i) {
      var y = 14 + i * 66, bar = 28;
      V.text(svg, x0 - 10, y + bar / 2 + 5, r[0], { 'text-anchor': 'end', class: 'k-t-strong' });
      V.el('rect', { x: x0, y: y, width: w, height: bar, rx: 5, class: 'k-track' }, svg);
      V.el('rect', { x: x0, y: y, width: X(r[1]), height: bar, rx: 5, fill: V.css(r[3]), 'fill-opacity': .28 }, svg);
      V.el('rect', { x: x0, y: y, width: X(r[2]), height: bar, rx: 5, fill: V.css(r[3]) }, svg);
      V.text(svg, x0 + w + 8, y + bar / 2 + 5, mol(r[2]), { class: 'k-t-mono' });
      V.text(svg, x0, y + bar + 16, i < 2 ? 'Used ' + V.fmt(r[2], 1) + ' of ' + V.fmt(r[1], 1) + ', divided by ' + (i ? 3 : 1) + ' = ' + V.fmt(r[1] / (i ? 3 : 1), 2) : 'Theory ' + V.fmt(theory, 1) + ' mol', { class: 'k-t-muted' });
    });
    C.put('lim', x === 0 ? '—' : even ? 'Both together' : s.a < s.b / 3 ? 'N₂' : 'H₂');
    C.put('left', even ? '0' : s.a < s.b / 3 ? V.fmt(s.b - 3 * x, 1) + ' mol H₂' : V.fmt(s.a - x, 1) + ' mol N₂');
    C.put('p', V.fmt(got, 1) + ' mol, ' + V.fmt(got * MNH3, 0) + ' g');
  }, { lim: 'Both together', left: '30.0 mol H₂', p: '20.0 mol, 341 g' });
});
