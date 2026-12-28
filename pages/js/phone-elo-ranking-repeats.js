/* pages/js/phone-elo-ranking-repeats.js — hình viz-repeats: số lần đo mỗi máy để tách hai máy, theo kiểu nhiễu và mức chênh.
   Số: mục repeats của pages/data/phone-elo-ranking-results.json, làm tròn hai chữ số có nghĩa; null: dưới mức nhỏ nhất đã thử. */
(function () {
  'use strict';
  var DATA = new URL('../data/phone-elo-ranking-results.json', document.currentScript.src).href;
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var V = Kit.viz, fig = document.getElementById('viz-repeats');
    if (!fig) return;
    var st = { noise: 'wk_iphone', gap: '0.1' }, D = null, now = null, run = 0, ROWS = ['Mean of log ratio', 'Log + Wilcoxon', 'Elo, corrected'];
    function choice(label, key, list) {
      return ['div.k-control', { role: 'group', 'aria-label': label }, ['span.k-control__label', label], ['div.k-btn-group'].concat(list.map(function (o) {
        return ['button.k-btn.k-btn--sm', { type: 'button', 'data-set': key, 'data-v': o[0], 'aria-pressed': String(st[key] === o[0]) }, o[1]];
      }))];
    }
    var bar = V.ui.controls([choice('Kiểu nhiễu', 'noise', [['normal', 'Steady'], ['wk_iphone', 'Real iPhone'], ['slow5pct', 'Slow runs']]), choice('Mức chênh thật', 'gap', [['0.02', '2%'], ['0.05', '5%'], ['0.1', '10%'], ['0.2', '20%']])]);
    bar.style.cssText = 'display: flex; flex-wrap: wrap';
    V.ui(fig, { ui: [bar] });
    var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(Kit.h('div'));
    var note = stage.appendChild(Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm); line-height: 22px' }));
    function two(v) { var p = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.round(v / p) * p; }
    function top() { return Math.max.apply(null, Object.keys(D).reduce(function (a, k) { return a.concat(D[k][st.gap].map(function (v) { return v || 0; })); }, [])); }
    function draw(v) {
      var w = V.innerW(stage, 260, 640), rowH = 52, svg, val = D[st.noise][st.gap], best = Math.min.apply(null, val.map(function (q) { return q || 0; }));
      V.clear(box);
      svg = V.svg(box, { w: w, h: rowH * 3 + 4, minFont: true, label: V.ui.text(fig, 'label').textContent });
      ROWS.forEach(function (name, i) {
        var y = i * rowH, on = val[i] && val[i] === best;
        V.text(svg, 0, y + 15, name, { class: 'k-t-strong' });
        V.el('rect', { x: 0, y: y + 23, width: w - 78, height: 16, rx: 4, fill: 'var(--viz-grid)', 'fill-opacity': 0.55 }, svg);
        V.el('rect', { x: 0, y: y + 23, width: Math.max(5, (w - 78) * v[i]), height: 16, rx: 4, fill: V.css(on ? 'c1' : 'viz-3') }, svg);
        V.text(svg, w - 2, y + 36, val[i] ? two(val[i]) + ' lần' : 'dưới 7 lần', { class: 'k-t-mono', 'text-anchor': 'end' });
      });
    }
    function go(jump) {
      var m = top(), to = D[st.noise][st.gap].map(function (q) { return (q || 6) / m; }), from = now, id = ++run;
      note.replaceChildren(V.ui.text(fig, st.gap === '0.2' ? 'tiny' : st.noise));
      if (jump || !from || V.reduced) { now = to; draw(now); return; }
      V.tween(0, 1, 320, function (t) { if (id !== run) return; now = to.map(function (b, i) { return from[i] + (b - from[i]) * t; }); draw(now); });
    }
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('[data-set]');
      if (!b || !D) return;
      st[b.getAttribute('data-set')] = b.getAttribute('data-v');
      fig.querySelectorAll('[data-set="' + b.getAttribute('data-set') + '"]').forEach(function (n) { n.setAttribute('aria-pressed', String(n === b)); });
      go();
    });
    box.style.minHeight = '160px';
    fetch(DATA).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      D = { normal: d.repeats.normal, wk_iphone: d.repeats.wk_iphone, slow5pct: d.repeats.slow5pct };
      V.onResize(stage, function () { if (now) draw(now); });
      go(true);
      V.hold(note, ['normal', 'wk_iphone', 'slow5pct', 'tiny'].map(function (q) { return V.ui.text(fig, q).textContent; }));
    }).catch(function (e) { console.error(e); note.replaceChildren(V.ui.text(fig, 'error')); });
  });
})();
