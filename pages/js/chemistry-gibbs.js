/* Hình viz-gibbs: ΔG = ΔH − TΔS theo T, vùng ΔG < 0, và nhiệt độ đổi chiều ΔH/ΔS. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-gibbs');
  if (!C) return;
  var V = C.V, s = C.s;
  var PRE = { ice: ['Ice melting', 6.01, 22, 298], boil: ['Water boiling', 40.7, 109, 298], lime: ['Lime burning', 178.3, 160.6, 298], salt: ['NH₄NO₃ dissolving', 25.7, 108.7, 298], haber: ['Making NH₃', -92.2, -198.7, 298], h2o2: ['H₂O₂ breaking down', -98, 63, 298] }, TM = 1500;
  C.mount({ lead: { key: 'p', label: 'Example', value: 'lime', options: Object.keys(PRE).map(function (k) { return [k, PRE[k][0]]; }) }, sliders: [
    { key: 'h', label: 'ΔH', min: -300, max: 300, step: .01, value: 178.3, fmt: function (v) { return V.fmt(v, 1) + ' kJ/mol'; } },
    { key: 'e', label: 'ΔS', min: -300, max: 300, step: .1, value: 160.6, fmt: function (v) { return V.fmt(v, 1) + ' J/(mol·K)'; } },
    { key: 'T', label: 'T', min: 0, max: TM, step: 1, value: 298, fmt: function (v) { return v + ' K'; } }],
    readouts: [['g', 'ΔG at this T'], ['ok', 'Forward direction'], ['x', 'Switches at']], note: true });
  var seen = 'lime', busy = false;
  C.run(function () {
    if (busy) return;
    if (s.p !== seen && PRE[s.p]) { seen = s.p; busy = true; C.set('h', PRE[seen][1]); C.set('e', PRE[seen][2]); busy = false; }
    else if (seen && (Math.abs(PRE[seen][1] - s.h) > .02 || Math.abs(PRE[seen][2] - s.e) > .2)) { seen = ''; busy = true; C.set('p', ''); busy = false; }
    var G = function (T) { return s.h - T * s.e / 1000; }, g = G(s.T), xT = s.e ? s.h / s.e * 1000 : NaN, cross = xT > 0, lo = Math.min(G(0), G(TM), 0), hi = Math.max(G(0), G(TM), 0), pad = Math.max(5, (hi - lo) * .12);
    var svg = C.svg(290), F = V.frame(svg, { m: { t: 16, r: 14, b: 44, l: 62 } }), x = V.linear([0, TM], [F.x0, F.x1]), y = V.linear([lo - pad, hi + pad], [F.y0, F.y1]);
    var from = G(0) < 0 ? 0 : cross && xT < TM ? xT : null, to = G(TM) < 0 ? TM : cross ? Math.min(TM, xT) : 0;
    if (from != null && to > from) V.region(svg, [from, to], { x: x, frame: F, color: 'c3' });
    V.axes(svg, { x: x, y: y, frame: F, xTicks: [0, 300, 600, 900, 1200, 1500], xLabel: 'Temperature (K)', yLabel: 'ΔG (kJ/mol)' });
    V.refLine(svg, 0, { y: y, frame: F, color: 'viz-ink' });
    V.line(svg, [[0, G(0)], [TM, G(TM)]], { x: x, y: y, color: 'c1', width: 2.5 });
    var items = [];
    if (cross && xT < TM) { V.marker(svg, 'ring', x(xT), y(0), { r: 5, color: 'c1' }); items.push({ key: 'x', x: x(xT), y: y(0), r: 6, text: V.fmt(xT, 0) + ' K', prefer: ['ne', 'nw'], class: 'k-t-strong' }); }
    V.marker(svg, 'dot', x(s.T), y(g), { r: 6, color: 'c2', halo: true });
    V.labels(svg, items, { box: F, segs: V.segs([[0, G(0)], [TM, G(TM)]], x, y, 2.5).concat([[F.x0, y(0), F.x1, y(0), 1]]), boxes: [{ x: x(s.T), y: y(g), r: 8 }] });
    C.put('g', V.fmt(g, 1) + ' kJ/mol'); C.put('ok', Math.abs(g) < .05 ? 'At equilibrium' : g < 0 ? 'Allowed' : 'Not allowed'); C.put('x', cross ? V.fmt(xT, 0) + ' K' : 'Never');
    C.note(C.say(s.h < 0 ? (s.e >= 0 ? 'always' : 'cold') : s.e > 0 ? 'hot' : 'never'));
  }, { g: '−1,000.0 kJ/mol', ok: 'At equilibrium', x: '3,000,000 K' }, ['always', 'never', 'cold', 'hot'].map(C.say));
});
