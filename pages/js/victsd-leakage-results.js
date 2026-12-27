/* pages/js/victsd-leakage-results.js — hình viz-results: điểm của ba đầu vào ở hai cách chia, kèm khoảng 95%.
   Số: pages/data/victsd-leakage-results.json, sinh từ thí nghiệm. RANGE: khoảng trục của từng thước đo, đủ chỗ cho cả hai nhãn. */
(function () {
  'use strict';
  var DATA = new URL('../data/victsd-leakage-results.json', document.currentScript.src).href;
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var V = Kit.viz, fig = document.getElementById('viz-results');
    if (!fig) return;
    var st = { metric: 'f1', model: 'tfidf', label: 'toxic' }, D = null, now = null, run = 0, RANGE = { f1: [0.1, 0.9], macro: [0.35, 0.9], auc: [0.45, 1] };
    var ROWS = { tfidf: [['title', 'Title only'], ['comment', 'Comment only'], ['comment+title', 'Comment + title']], e5: [['title', 'Title only (TF-IDF)'], ['e5_comment', 'Comment only'], ['e5_comment+title', 'Comment + title']] };
    function choice(label, key, list) {
      return ['div.k-control', { role: 'group', 'aria-label': label }, ['span.k-control__label', label], ['div.k-btn-group'].concat(list.map(function (o) {
        return ['button.k-btn.k-btn--sm', { type: 'button', 'data-set': key, 'data-v': o[0], 'aria-pressed': String(st[key] === o[0]) }, o[1]];
      }))];
    }
    var bar = V.ui.controls([choice('Metric', 'metric', [['f1', 'Class F1'], ['macro', 'Macro F1'], ['auc', 'AUC']]), choice('Model', 'model', [['tfidf', 'TF-IDF'], ['e5', 'E5']]), choice('Label', 'label', [['toxic', 'Toxic'], ['constructive', 'Constructive']])]);
    bar.style.cssText = 'display: flex; flex-wrap: wrap';
    V.ui(fig, { ui: [bar, V.ui.readouts([['random', 'Tiêu đề thêm được, chia ngẫu nhiên'], ['group', 'Tiêu đề thêm được, chia theo bài']])] });
    var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(Kit.h('div'));
    V.legend(stage, [{ label: 'Random split', kind: 'dot', color: 'viz-3' }, { label: 'Split by article', kind: 'dot', color: 'c2' }, { label: 'Score without a model', kind: 'dash', color: 'viz-axis' }]);
    var note = stage.appendChild(Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm); line-height: 22px' }));
    function f(v) { return v.toFixed(3); }
    function sign(v) { return (v > 0 ? '+' : '') + V.minus(v.toFixed(3)); }
    function target() {
      var c = D.cv[st.label][st.metric];
      return ROWS[st.model].reduce(function (a, r) { return a.concat(c.models[r[0]].random, c.models[r[0]].group); }, []).concat(c.floor, RANGE[st.metric]);
    }
    function draw(v) {
      var w = V.innerW(stage, 260, 720), rowH = 66, top = 6, H = top + 3 * rowH + 26, right = 48;
      V.clear(box);
      var svg = V.svg(box, { w: w, h: H, minFont: true, label: V.ui.text(fig, 'label').textContent }), x = V.linear([v[19], v[20]], [8, w - right]), base = top + 3 * rowH;
      [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].forEach(function (t) {
        if (t < v[19] - 1e-9 || t > v[20] + 1e-9) return;
        V.el('line', { x1: x(t), x2: x(t), y1: top, y2: base, class: 'k-grid' }, svg);
        V.text(svg, x(t), base + 17, t.toFixed(1), { class: 'k-t-muted', 'text-anchor': 'middle' });
      });
      ROWS[st.model].forEach(function (r, i) {
        var y0 = top + i * rowH;
        if (i) V.el('line', { x1: 0, x2: w, y1: y0, y2: y0, class: 'k-axis', stroke: 'var(--viz-grid)' }, svg);
        V.el('line', { x1: x(v[18]), x2: x(v[18]), y1: y0 + 22, y2: y0 + 61, stroke: 'var(--viz-axis)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, svg);
        V.text(svg, 8, y0 + 16, r[1], { class: 'k-t-strong k-t-halo' });
        [['viz-3', 0, 32], ['c2', 3, 51]].forEach(function (s) {
          var a = v.slice(i * 6 + s[1], i * 6 + s[1] + 3), y = y0 + s[2];
          V.el('line', { x1: x(a[1]), x2: x(a[2]), y1: y, y2: y, stroke: V.css(s[0]), 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-opacity': 0.55 }, svg);
          V.marker(svg, 'dot', x(a[0]), y, { r: w < 420 ? 4.5 : 6, color: s[0] });
          V.text(svg, w - 2, y + 4, f(a[0]), { class: 'k-t-mono', 'text-anchor': 'end' });
        });
      });
    }
    function go(jump) {
      var to = target(), from = now, id = ++run, g = D.cv[st.label][st.metric].gain[st.model];
      ['random', 'group'].forEach(function (s) { fig.querySelector('[data-k=' + s + ']').textContent = sign(g[s][0]); });
      note.replaceChildren(V.ui.text(fig, (st.label === 'toxic' ? 'toxic-' : 'constructive-') + (st.label === 'toxic' ? st.metric : st.model)));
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
    box.style.minHeight = '232px';
    fetch(DATA).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      D = d;
      V.onResize(stage, function () { if (now) draw(now); });
      go(true);
      V.hold(note, ['toxic-f1', 'toxic-macro', 'toxic-auc', 'constructive-tfidf', 'constructive-e5'].map(function (q) { return V.ui.text(fig, q).textContent; }));
    }).catch(function (e) { console.error(e); note.replaceChildren(V.ui.text(fig, 'error')); });
  });
})();
