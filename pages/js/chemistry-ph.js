/* Hình viz-ph: pH từ cân bằng điện tích, có cả H⁺ của nước (Kw = 1e-14, 25 °C, bỏ qua hoạt độ). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-ph');
  if (!C) return;
  var V = C.V, s = C.s;
  var SUB = { hcl: ['HCl', 'a', 1e7], hf: ['HF', 'a', 6.8e-4], ac: ['CH₃COOH', 'a', 1.8e-5], co2: ['H₂CO₃', 'a', 4.5e-7], nh3: ['NH₃', 'b', 1.8e-5], naoh: ['NaOH', 'b', 1e7] }, KW = 1e-14;
  var REF = [[1, 'Stomach'], [2.4, 'Lemon'], [5, 'Coffee'], [7.4, 'Blood'], [8.1, 'Sea'], [10, 'Soap'], [12.5, 'Bleach']];
  function solve(kind, k, c) {   // [H⁺] − [OH⁻] − [A⁻] = 0; base giải đối xứng rồi đảo
    var lo = -15, hi = 1, m, i, h;
    for (i = 0; i < 80; i++) { m = (lo + hi) / 2; h = Math.pow(10, m); if (h - KW / h - c * k / (k + h) > 0) hi = m; else lo = m; }
    return { p: kind === 'a' ? -m : 14 + m, part: k / (k + Math.pow(10, m)) };
  }
  function conc(v) { var c = Math.pow(10, v); return c >= 1e-3 ? +c.toPrecision(2) + ' M' : (c / Math.pow(10, Math.floor(v))).toFixed(1) + ' × ' + V.pow10(Math.floor(v)) + ' M'; }
  function sci(x) { var e = Math.floor(Math.log10(x) + 1e-9); return (x / Math.pow(10, e)).toFixed(1) + ' × ' + V.pow10(e) + ' M'; }
  C.mount({ lead: { key: 'sub', label: 'Substance', value: 'ac', options: Object.keys(SUB).map(function (k) { return [k, SUB[k][0]]; }) },
    sliders: [{ key: 'c', label: 'Concentration', min: -8, max: 0, step: .1, value: -1, fmt: conc }], readouts: [['ph', 'pH'], ['h', '[H⁺]'], ['part', 'Ionised']] });
  C.run(function () {
    var u = SUB[s.sub], r = solve(u[1], u[2], Math.pow(10, s.c)), svg = C.svg(176), x = V.linear([0, 14], [16, svg.W - 16]), i, narrow = svg.W < 520;
    for (i = 0; i < 14; i++) V.el('rect', { x: x(i) + 1, y: 74, width: x(1) - x(0) - 2, height: 26, rx: 3, fill: V.tint(i < 7 ? 'c2' : 'c1', 12 + Math.abs(i - 6.5) * 9) }, svg);
    for (i = 0; i <= 14; i += narrow ? 2 : 1) V.text(svg, x(i), 120, String(i), { 'text-anchor': 'middle', class: 'k-t-mono' });
    REF.forEach(function (q, j) {
      if (narrow && j % 2) return;
      V.el('line', { x1: x(q[0]), x2: x(q[0]), y1: 126, y2: 138, stroke: V.css('viz-axis') }, svg);
      V.text(svg, Math.max(30, Math.min(svg.W - 28, x(q[0]))), j === 4 && !narrow ? 170 : 153, q[1], { 'text-anchor': 'middle', class: 'k-t-muted' });
    });
    var px = Kit.clamp(x(r.p), 16, svg.W - 16);
    V.el('path', { d: 'M' + px + ' 70l-8 -14h16z', fill: V.css('viz-ink') }, svg);
    V.text(svg, Kit.clamp(px, 46, svg.W - 46), 44, 'pH ' + V.fmt(r.p, 2), { 'text-anchor': 'middle', class: 'k-t-strong' });
    C.put('ph', V.fmt(r.p, 2)); C.put('h', sci(Math.pow(10, -r.p))); C.put('part', V.fmt(r.part * 100, r.part > .0995 ? 0 : 1) + '%');
  }, { ph: '14.00', h: '1.0 × 10⁻¹⁴ M', part: '100%' });
});
