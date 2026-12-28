/* pages/js/phone-elo-ranking-width.js — hình viz-width: hệ số sai số thật / sai số báo ra, theo số máy và độ chênh giữa các máy.
   Số: mục width của pages/data/phone-elo-ranking-results.json, [Bradley–Terry, Glicko-2 của bảng]. Dải dưới: máy cách đều, SD bằng độ chênh × nhiễu. */
(function () {
  'use strict';
  var DATA = new URL('../data/phone-elo-ranking-results.json', document.currentScript.src).href;
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var V = Kit.viz, fig = document.getElementById('viz-width');
    if (!fig) return;
    var S = [0, 1, 3, 5, 10], NS = [10, 20, 40, 80], n = 40, at = 0, D = null, now = null, run = 0;
    V.ui(fig, {
      ui: [V.ui.controls([['div.k-control', { role: 'group', 'aria-label': 'Số máy' }, ['span.k-control__label', 'Số máy'],
        ['div.k-btn-group'].concat(NS.map(function (k) { return ['button.k-btn.k-btn--sm', { type: 'button', 'data-n': k, 'aria-pressed': String(k === n) }, String(k)]; }))],
      V.ui.range({ label: 'Độ chênh giữa các máy so với nhiễu', output: '0×', min: 0, max: 4, step: 1, value: 0, attrs: { 'data-s': '' } })]),
      V.ui.readouts([['bt', 'Bradley–Terry'], ['g', 'Glicko-2 của bảng'], ['k', 'Máy trong một độ nhiễu']])]
    });
    var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(Kit.h('div'));
    V.legend(stage, [{ label: 'Bradley–Terry', kind: 'line', color: 'c1' }, { label: 'Leaderboard’s Glicko-2', kind: 'dash', color: 'viz-3' }, { label: 'One unit of noise', kind: 'line', color: 'c2' }]);
    var note = stage.appendChild(Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm); line-height: 22px' }));
    function put(k, v) { fig.querySelector('[data-k=' + k + ']').textContent = v; }
    function say(f) { return f > 1.05 ? 'hẹp ' + f.toFixed(1) + ' lần' : f < 0.95 ? 'rộng ' + (1 / f).toFixed(1) + ' lần' : 'gần đúng'; }
    function target() { return S.reduce(function (a, s) { return a.concat(D[n][s]); }, []).map(Math.log2); }
    function draw(v) {
      var w = V.innerW(stage, 260, 680), top = 12, bot = 232, l = 40, H = 312, x = V.linear([0, 4], [l + 18, w - 22]), y = V.linear([-3.5, 3], [bot, top]), i, svg;
      V.clear(box);
      svg = V.svg(box, { w: w, h: H, minFont: true, label: V.ui.text(fig, 'label').textContent });
      V.el('rect', { x: l, y: top, width: w - l, height: y(0) - top, rx: 6, fill: V.css('c2'), 'fill-opacity': 0.08 }, svg);
      [[3, '8×'], [2, '4×'], [1, '2×'], [0, '1×'], [-1, '1/2'], [-2, '1/4'], [-3, '1/8']].forEach(function (t) {
        V.el('line', { x1: l, x2: w, y1: y(t[0]), y2: y(t[0]), class: t[0] ? 'k-grid' : 'k-axis', stroke: t[0] ? null : 'var(--ink-3)', 'stroke-width': t[0] ? 1 : 1.5 }, svg);
        V.text(svg, l - 7, y(t[0]) + 4, t[1], { class: t[0] ? 'k-t-muted' : 'k-t-strong', 'text-anchor': 'end' });
      });
      V.el('line', { x1: x(at), x2: x(at), y1: at === 4 ? top + 24 : top, y2: bot, stroke: 'var(--viz-axis)', 'stroke-dasharray': '4 4' }, svg);
      V.text(svg, w - 8, top + 16, 'Too narrow', { class: 'k-t-strong', 'text-anchor': 'end' });
      V.text(svg, x(0) + 10, bot - 9, 'Too wide', { class: 'k-t-strong' });
      [[1, 'viz-3', '6 4'], [0, 'c1', null]].forEach(function (q) {
        var pts = S.map(function (_, j) { return [x(j), y(v[j * 2 + q[0]])]; });
        V.el('path', { d: 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'), fill: 'none', stroke: V.css(q[1]), 'stroke-width': 2.25, 'stroke-linejoin': 'round', 'stroke-dasharray': q[2] }, svg);
        pts.forEach(function (p, j) { V.marker(svg, q[0] ? 'ring' : 'dot', p[0], p[1], { r: j === at ? 6 : 3.5, color: q[1] }); });
      });
      for (i = 0; i < 5; i++) V.text(svg, x(i), bot + 17, S[i] + '×', { class: i === at ? 'k-t-strong' : 'k-t-muted', 'text-anchor': 'middle' });
      /* máy trên trục tốc độ: thang cố định, một độ nhiễu = u điểm ảnh */
      var cy = 274, u = (w - 24) / 36, d = S[at] * Math.sqrt(12 / (n * n - 1)) * u, rr = n > 40 ? 2 : 3;
      V.el('line', { x1: 4, x2: w - 4, y1: cy, y2: cy, class: 'k-axis', stroke: 'var(--viz-axis)' }, svg);
      for (i = 0; i < n; i++) V.el('circle', { cx: w / 2 + (i - (n - 1) / 2) * d, cy: cy, r: rr, fill: V.css('c1'), 'fill-opacity': 0.7 }, svg);
      V.el('line', { x1: w / 2 - u / 2, x2: w / 2 + u / 2, y1: cy + 12, y2: cy + 12, stroke: V.css('c2'), 'stroke-width': 4 }, svg);
      V.text(svg, 4, H - 6, 'slower', { class: 'k-t-muted' });
      V.text(svg, w - 4, H - 6, 'faster', { class: 'k-t-muted', 'text-anchor': 'end' });
    }
    function go(jump) {
      if (!D) return;
      var c = D[n][S[at]], to = target(), from = now, id = ++run, k = S[at] ? Math.min(n, Math.sqrt((n * n - 1) / 12) / S[at]) : n;
      put('bt', say(c[0])); put('g', say(c[1])); put('k', S[at] ? k.toFixed(1) : 'cả ' + n);
      note.replaceChildren(V.ui.text(fig, c[1] >= 0.95 && c[1] <= 1.05 ? 'near' : c[1] > 1 ? 'bothNarrow' : c[0] > 1 ? 'mixed' : 'bothWide'));
      if (jump || !from || V.reduced) { now = to; draw(now); return; }
      V.tween(0, 1, 300, function (t) { if (id !== run) return; now = to.map(function (b, i) { return from[i] + (b - from[i]) * t; }); draw(now); });
    }
    V.bind(fig.querySelector('[data-s]'), function (v) { at = v; go(true); }, { fmt: function (v) { return S[v] + '×'; } });
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('[data-n]');
      if (!b) return;
      n = +b.getAttribute('data-n');
      fig.querySelectorAll('[data-n]').forEach(function (q) { q.setAttribute('aria-pressed', String(q === b)); });
      go();
    });
    box.style.minHeight = '312px';
    fetch(DATA).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      D = d.width;
      V.onResize(stage, function () { if (now) draw(now); });
      go(true);
      V.hold(note, ['bothNarrow', 'mixed', 'bothWide', 'near'].map(function (q) { return V.ui.text(fig, q).textContent; }));
    }).catch(function (e) { console.error(e); note.replaceChildren(V.ui.text(fig, 'error')); });
  });
})();
