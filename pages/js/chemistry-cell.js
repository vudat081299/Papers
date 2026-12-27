/* Hình viz-cell: ghép hai nửa phản ứng (chemistry-data.json, halfCells) thành pin; E° cao hơn là cathode. ΔG° = −nFE°, lg K = nE°/0.05916. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-cell');
  if (!C) return;
  var V = C.V, s = C.s;
  var h = C.h, METAL = /^(Li|K|Ca|Na|Mg|Al|Zn|Fe|Ni|Sn|Pb|Cu|Ag)$/, FAR = 96485;
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  C.data().then(function (data) {
    var L = data.halfCells, pick = { a: 'Zn', b: 'Cu' };
    function sel(k, label) {
      return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, label), h('select', { class: 'k-select', 'data-cell': k }, L.map(function (c) {
        return h('option', c.id === pick[k] ? { value: c.id, selected: '' } : { value: c.id }, c.id + '  ' + (c.E < 0 ? '−' : '+') + Math.abs(c.E).toFixed(2) + ' V');
      }))]);
    }
    C.mount({ extra: [sel('a', 'First electrode'), sel('b', 'Second electrode')], readouts: [['e', 'E° of the cell'], ['n', 'Electrons moved'], ['g', 'ΔG°'], ['k', 'K at 25 °C']], note: true });
    function get(id) { return L.filter(function (c) { return c.id === id; })[0]; }
    function half(c, back) { var e = (c.n > 1 ? c.n : '') + 'e⁻'; return back ? c.red + ' → ' + c.ox + ' + ' + e : c.ox + ' + ' + e + ' → ' + c.red; }
    C.fig.querySelectorAll('[data-cell]').forEach(function (n) { n.addEventListener('change', function () { pick[n.dataset.cell] = n.value; draw(); }); });
    function draw() {
      var a = get(pick.a), b = get(pick.b), same = a === b, an = a.E <= b.E ? a : b, ca = an === a ? b : a, E = ca.E - an.E, n = an.n * ca.n / gcd(an.n, ca.n);
      var svg = C.svg(296), W = svg.W, bw = Math.min(170, W * .4), xa = W * .25, xb = W * .75;
      V.el('path', { d: 'M' + xa + ' 92V34H' + xb + 'V92', fill: 'none', stroke: V.css('viz-ink'), 'stroke-width': 2.5, class: same ? null : 'k-dash-flow', 'stroke-dasharray': same ? null : '7 5' }, svg);
      if (!same) V.vector(svg, W / 2 + 44, 16, W / 2 + 74, 16, { color: 'c2', width: 2 });
      V.text(svg, W / 2 + (same ? 0 : -14), 21, same ? 'No current' : 'Electrons', { 'text-anchor': 'middle', class: 'k-t-strong' });
      V.el('path', { d: 'M' + (xa + 36) + ' 176V112Q' + (xa + 36) + ' 98 ' + (xa + 50) + ' 98H' + (xb - 50) + 'Q' + (xb - 36) + ' 98 ' + (xb - 36) + ' 112V176', fill: 'none', stroke: V.css('viz-axis'), 'stroke-width': 13, 'stroke-opacity': .4, 'stroke-linecap': 'round' }, svg);
      V.text(svg, W / 2, 84, 'Salt bridge', { 'text-anchor': 'middle', class: 'k-t-muted' });
      [[an, xa, 'c1', 'Anode'], [ca, xb, 'c2', 'Cathode']].forEach(function (o, i) {
        V.el('rect', { x: o[1] - bw / 2 + 2, y: 152, width: bw - 4, height: 72, rx: 8, fill: V.tint(o[2], 14) }, svg);
        V.el('path', { d: 'M' + (o[1] - bw / 2) + ' 128V214Q' + (o[1] - bw / 2) + ' 226 ' + (o[1] - bw / 2 + 12) + ' 226H' + (o[1] + bw / 2 - 12) + 'Q' + (o[1] + bw / 2) + ' 226 ' + (o[1] + bw / 2) + ' 214V128', fill: 'none', stroke: V.css('viz-axis'), 'stroke-width': 2 }, svg);
        V.el('rect', { x: o[1] - 17, y: 90, width: 34, height: 118, rx: 4, fill: V.tint(o[2], 55), stroke: V.css(o[2]) }, svg);
        V.text(svg, o[1], 154, METAL.test(o[0].id) ? o[0].id : 'Pt', { 'text-anchor': 'middle', class: 'k-t-strong' });
        V.text(svg, o[1], 248, same ? 'Electrode' : o[3], { 'text-anchor': 'middle', class: 'k-t-strong' });
        var f = same ? [] : half(o[0], !i).split(' → ');
        if (f.length && W < 520 && f.join(' → ').length > 20) { V.text(svg, o[1], 267, f[0] + ' →', { 'text-anchor': 'middle', class: 'k-t-muted' }); V.text(svg, o[1], 285, f[1], { 'text-anchor': 'middle', class: 'k-t-muted' }); }
        else V.text(svg, o[1], 269, f.join(' → '), { 'text-anchor': 'middle', class: 'k-t-muted' });
      });
      var lg = n * E / .05916;
      C.put('e', V.fmt(E, 2) + ' V'); C.put('n', same ? '—' : String(n)); C.put('g', V.fmt(-n * FAR * E / 1000, 0) + ' kJ/mol'); C.put('k', lg < 4 ? V.fmt(Math.pow(10, lg), 1) : '≈ ' + V.pow10(Math.round(lg)));
      C.note(same ? C.say('same') : C.say('flow').replace('{a}', an.id).replace('{c}', ca.id));
    }
    C.run(draw, { e: '5.91 V', n: '30', g: '−2,195 kJ/mol', k: '≈ 10⁻³⁸⁵' }, [C.say('same'), C.say('flow').replace('{a}', 'Cr₂O₇²⁻').replace('{c}', 'Fe³⁺/Fe²⁺')]);
  });
});
