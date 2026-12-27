/* Hình viz-mechanism: SN1, SN2, E1, E2 theo bảng quy tắc ở chemistry-data.json (mechanisms), dòng khớp đầu tiên thắng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-mechanism');
  if (!C) return;
  var V = C.V, s = C.s;
  var h = C.h, NAME = ['SN2', 'SN1', 'E2', 'E1'], WORD = /^(SN|E)\d$/;
  C.data().then(function (data) {
    C.mount({ choices: [
      { key: 'degree', label: 'Carbon', value: '2', options: [['1', 'Primary'], ['2', 'Secondary'], ['3', 'Tertiary']] },
      { key: 'agent', label: 'Reagent', value: 'nucleophile', options: [['nucleophile', 'I⁻, CN⁻, N₃⁻'], ['base', 'OH⁻, EtO⁻'], ['bulky', 't-BuO⁻'], ['weak', 'Water, alcohol']] },
      { key: 'solvent', label: 'Solvent', value: 'aprotic', options: [['protic', 'Protic'], ['aprotic', 'Aprotic']] },
      { key: 'heat', label: 'Temperature', value: 'cool', options: [['cool', 'Mild'], ['hot', 'Hot']] }], cols: 2, note: true });
    var note = C.fig.querySelector('p[aria-live]');
    function rule() { return data.mechanisms.filter(function (r) { return Object.keys(r.when).every(function (k) { return r.when[k] === s[k]; }); })[0]; }
    C.run(function () {
      var r = rule(), narrow = V.innerW(C.stage, 280, 680) < 520, cols = narrow ? 2 : 4, svg = C.svg(narrow ? 226 : 116), gap = 10, w = (svg.W - 4 - gap * (cols - 1)) / cols;
      NAME.forEach(function (n, i) {
        var x = 2 + (i % cols) * (w + gap), y = 3 + Math.floor(i / cols) * 112, main = r.main === n, minor = r.minor === n, g = V.el('g', main || minor ? null : { class: 'is-dim' }, svg);
        V.card(g, x, y, w, 100, main ? { r: 10, fill: V.tint('c2', 18), stroke: 'var(--c2)', width: 2 } : minor ? { r: 10, fill: V.tint('c1', 10), stroke: 'var(--c1)', dash: '5 4' } : { r: 10 });
        V.text(g, x + 14, y + 30, n, { class: 'k-t-strong' });
        V.text(g, x + 14, y + 52, n[0] === 'S' ? 'Substitution' : 'Elimination', { class: 'k-t-muted' });
        V.text(g, x + 14, y + 80, main ? 'Main product' : minor ? 'Side product' : '—', { class: main || minor ? 'k-t-strong' : 'k-t-muted' });
      });
      note.replaceChildren();
      [r.main].concat(r.minor || [], r.notes || []).forEach(function (k) {
        if (note.childNodes.length) note.append(' ');
        if (WORD.test(k)) note.append(h('b', null, k + ': '));
        note.append(V.ui.text(C.fig, k));
      });
    }, null, [C.say('SN1') + ' ' + C.say('E1') + ' SN1: E1: ' + C.say('slow')]);
  });
});
