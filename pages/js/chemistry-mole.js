/* Hình viz-mole: công thức → khối lượng mol, đổi gam ↔ mol ↔ số hạt, phần trăm khối lượng từng nguyên tố. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-mole');
  if (!C) return;
  var V = C.V, s = C.s;
  Kit.use('chem-core').then(function () {
    var core = Kit.chemCore;
    var h = C.h, NA = 6.02214076e23, mol = 1, M = 0, chart = null, box = h('div'), err = h('p', { 'aria-live': 'polite', hidden: '' });
    function field(label, key, val, num) { return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, label), h('input', { class: 'k-input', 'data-in': key, value: val, type: num ? 'number' : 'text', min: num ? '0' : null, step: num ? 'any' : null, inputmode: num ? 'decimal' : null, spellcheck: 'false', autocomplete: 'off' })]); }
    C.mount({ extra: [field('Formula', 'f', 'H2SO4'), field('Mass (g)', 'g', '', 1), field('Moles', 'n', '1', 1)], readouts: [['m', 'Molar mass'], ['N', 'Particles'], ['at', 'Atoms per particle']] });
    var IN = {};
    C.fig.querySelectorAll('[data-in]').forEach(function (i) { IN[i.dataset.in] = i; });
    C.stage.append(box, err);
    err.textContent = C.say('error');
    function sci(x) { var e = Math.floor(Math.log10(x)), a = (x / Math.pow(10, e)).toFixed(3); return x > 0 ? a + ' × ' + V.pow10(e) : '0'; }
    function trim(x) { return String(+x.toPrecision(5)); }
    function numbers(skip) {
      if (skip !== 'g') IN.g.value = trim(mol * M);
      if (skip !== 'n') IN.n.value = trim(mol);
      C.put('N', sci(mol * NA));
    }
    function formula() {
      var p = null, parts;
      try { p = core.parse(IN.f.value.trim()); M = core.mass(p.counts); } catch (e) { p = null; }
      var ok = !!p && M > 0 && isFinite(M);
      box.hidden = !ok; err.hidden = ok;
      if (!ok) { ['m', 'N', 'at'].forEach(function (k) { C.put(k, '—'); }); return; }
      parts = Object.keys(p.counts).map(function (k) { return [k, p.counts[k], p.counts[k] * Kit.chemElements.get(k).mass / M * 100]; });
      V.clear(box);
      chart = V.bars(box, parts.map(function (a) { return a[2]; }), { labels: parts.map(function (a) { return a[0] + ' × ' + a[1]; }), max: 100, fmt: function (v) { return v.toFixed(1) + '%'; }, labelW: 72, label: C.alt, card: 'Share of the mass' });
      C.put('m', V.fmt(M, 2) + ' g/mol'); C.put('at', String(parts.reduce(function (a, b) { return a + b[1]; }, 0)));
      numbers();
    }
    IN.f.addEventListener('input', formula);
    IN.g.addEventListener('input', function () { mol = Math.max(0, +IN.g.value || 0) / M; if (M) numbers('g'); });
    IN.n.addEventListener('input', function () { mol = Math.max(0, +IN.n.value || 0); if (M) numbers('n'); });
    formula();
    V.hold(C.fig.querySelector('.k-readouts'), { m: '1,000.00 g/mol', N: '6.022 × 10²³' });
  });
});
