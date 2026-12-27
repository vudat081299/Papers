/* Hình viz-equilibrium: N₂ + 3H₂ ⇌ 2NH₃, khí lý tưởng, bình 1 L. K(T) = 1.64e-4·exp(12626·(1/T − 1/673.15)) bar⁻², khớp số đo 300–600 °C. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-equilibrium');
  if (!C) return;
  var V = C.V, s = C.s;
  var R = .083145, T0 = 673.15, ACT = [['addn2', 'Add N₂'], ['remove', 'Remove NH₃'], ['press', 'Halve the volume'], ['heat', 'Heat to 500 °C'], ['cool', 'Cool to 300 °C'], ['cat', 'Add a catalyst'], ['argon', 'Add argon']];
  function K(T) { return 1.64e-4 * Math.exp(12626 * (1 / T - 1 / T0)); }
  function Q(n, T, vol) { var p = R * T / vol; return n[2] * n[2] / (n[0] * Math.pow(n[1], 3) * p * p); }
  function settle(n, T, vol) {   // chia đôi theo mức phản ứng x: N₂ − x, H₂ − 3x, NH₃ + 2x
    var lo = -n[2] / 2, hi = Math.min(n[0], n[1] / 3), at = function (x) { return [n[0] - x, n[1] - 3 * x, n[2] + 2 * x]; }, k = K(T);
    for (var i = 0; i < 80; i++) { var m = (lo + hi) / 2; if (Q(at(m), T, vol) < k) lo = m; else hi = m; }
    return at((lo + hi) / 2);
  }
  var START = settle([1, 3, 0], T0, 1);
  function sci(v) { var e = Math.floor(Math.log10(v)); return (v / Math.pow(10, e)).toFixed(2) + ' × ' + V.pow10(e); }
  C.mount({ lead: { key: 'act', label: 'Disturb it', value: 'addn2', options: ACT }, readouts: [['q', 'Q right after'], ['k', 'K'], ['dir', 'Shifts']], note: true });
  C.run(function () {
    var n = START.slice(), T = T0, vol = 1, a = s.act;
    if (a === 'addn2') n[0] += 1; else if (a === 'remove') n[2] *= .3; else if (a === 'press') vol = .5; else if (a === 'heat') T = 773.15; else if (a === 'cool') T = 573.15;
    var end = settle(n, T, vol), q = Q(n, T, vol), k = K(T), r = q / k, svg = C.svg(270), F = V.frame(svg, { m: { t: 26, r: 10, b: 30, l: 44 } }), y = V.linear([0, 2.5], [F.y0, F.y1]), gw = F.w / 3, bw = Math.min(40, gw / 4);
    V.axes(svg, { x: null, y: y, frame: F, yTicks: [0, .5, 1, 1.5, 2, 2.5], yLabel: 'Amount (mol)' });
    ['N₂', 'H₂', 'NH₃'].forEach(function (g, i) {
      var cx = F.x0 + gw * (i + .5);
      [[START[i], 'viz-axis'], [n[i], 'c1'], [end[i], 'c2']].forEach(function (b, j) {
        var x = cx + (j - 1) * (bw + 4) - bw / 2;
        V.el('rect', { x: x, y: y(b[0]), width: bw, height: F.y0 - y(b[0]), rx: 4, fill: V.css(b[1]) }, svg);
        V.text(svg, x + bw / 2, y(b[0]) - 5, V.fmt(b[0], bw < 34 ? 1 : 2), { 'text-anchor': 'middle', class: 'k-t-mono' });
      });
      V.text(svg, cx, F.y0 + 20, g, { 'text-anchor': 'middle', class: 'k-t-strong' });
    });
    V.legend(C.stage, [{ label: 'Before', color: 'viz-axis' }, { label: 'Right after', color: 'c1' }, { label: 'New equilibrium', color: 'c2' }]);
    C.put('q', sci(q)); C.put('k', sci(k)); C.put('dir', Math.abs(r - 1) < .001 ? 'No shift' : r < 1 ? 'To the right →' : '← To the left'); C.note(C.say(a));
  }, { q: '1.64 × 10⁻⁴', k: '1.64 × 10⁻⁴', dir: 'To the right →' }, ACT.map(function (a) { return C.say(a[0]); }));
});
