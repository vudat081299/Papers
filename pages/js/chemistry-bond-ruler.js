/* Hình viz-bond-ruler: ΔEN giữa hai nguyên tử và mức lệch của cặp electron. Phần trăm ion theo Pauling: 1 − exp(−ΔEN²/4). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-bond-ruler');
  if (!C) return;
  var V = C.V, s = C.s;
  Kit.use('chem-core').then(function () {
    var PAIRS = ['H–H', 'H–C', 'H–Cl', 'H–O', 'H–F', 'Na–Cl', 'Mg–O', 'Cs–F'], MAX = 3.3, pair = 'H–O';
    function en(x) { return Kit.chemElements.get(x).en; }
    function diff(p) { var a = p.split('–'); return Math.round((en(a[1]) - en(a[0])) * 100) / 100; }
    C.mount({ lead: { key: 'pair', label: 'Pair', value: pair, options: PAIRS.map(function (p) { return [p, p]; }) },
      sliders: [{ key: 'd', label: 'ΔEN', min: 0, max: MAX, step: .01, value: diff(pair), fmt: function (v) { return V.fmt(v, 2); } }],
      readouts: [['type', 'Leans towards'], ['ion', 'Ionic character (Pauling)']], note: true });
    var seen = pair;
    C.run(function draw() {
      if (s.pair !== seen) { seen = s.pair; if (seen) { C.set('d', diff(seen)); return; } }
      if (seen && Math.abs(diff(seen) - s.d) > .005) { seen = ''; C.set('pair', ''); return; }
      var ab = seen ? seen.split('–') : ['A', 'B'], f = 1 - Math.exp(-s.d * s.d / 4), svg = C.svg(236), m = svg.W / 2, half = 58, cy = 74, F = { x0: 22, x1: svg.W - 22, y0: 180, y1: 160, w: svg.W - 44, h: 20 }, x = V.linear([0, MAX], [F.x0, F.x1]);
      [[-1, 46 - 18 * f, 'c2'], [1, 46 + 18 * f, 'c1']].forEach(function (q, i) {
        V.el('circle', { cx: m + q[0] * half, cy: cy, r: q[1], fill: V.css(q[2]), 'fill-opacity': .2, stroke: V.css(q[2]), 'stroke-opacity': .7 }, svg);
        V.text(svg, m + q[0] * half, cy + 5, ab[i], { 'text-anchor': 'middle', class: 'k-t-strong' });
        if (s.d >= .4) V.text(svg, m + q[0] * (half + q[1] + 16), cy + 5, s.d >= 1.7 ? (i ? '−' : '+') : (i ? 'δ−' : 'δ+'), { 'text-anchor': 'middle', class: 'k-t-mono' });
      });
      var ex = m + f * 34;
      [-6, 6].forEach(function (dy) { V.marker(svg, 'dot', ex, cy + dy, { r: 4.5, color: 'viz-ink' }); });
      [[0, .4, 14], [.4, 1.7, 26], [1.7, MAX, 42]].forEach(function (b) { V.el('rect', { x: x(b[0]) + 1, y: 166, width: x(b[1]) - x(b[0]) - 2, height: 12, rx: 3, fill: V.tint('c1', b[2]) }, svg); });
      [0, .4, 1.7, 3.3].forEach(function (t) { V.text(svg, x(t), 200, V.fmt(t, 1), { 'text-anchor': 'middle', class: 'k-t-mono' }); });
      V.text(svg, x(1.05), 222, 'Polar covalent', { 'text-anchor': 'middle', class: 'k-t-muted' });
      V.text(svg, x(2.5), 222, 'Ionic', { 'text-anchor': 'middle', class: 'k-t-muted' });
      V.marker(svg, 'dot', x(s.d), 172, { r: 7, color: 'c2', halo: true });
      var k = s.d < .4 ? 'nonpolar' : s.d < 1.7 ? 'polar' : 'ionic';
      C.put('type', { nonpolar: 'Nonpolar covalent', polar: 'Polar covalent', ionic: 'Ionic' }[k]); C.put('ion', V.fmt(f * 100, 0) + '%'); C.note(C.say(k));
    }, { type: 'Nonpolar covalent', ion: '100%' }, ['nonpolar', 'polar', 'ionic'].map(C.say));
  });
});
