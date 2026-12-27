/* Hình viz-anatomy: sáu mảnh của một lập luận; tắt từng mảnh để thấy đối phương được lợi gì. Chữ: texts của khối viz. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-anatomy');
  if (!fig) return;
  var KEYS = ['reason', 'warrant', 'claim', 'impact', 'backing', 'rebuttal'], CORE = 4, on = {};
  var T = function (k) { return V.ui.text(fig, k); };
  KEYS.forEach(function (k) { on[k] = true; });
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [h('div', { class: 'k-btns', role: 'group', 'aria-label': 'Parts' }, KEYS.map(function (k) {
      return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-part': k, 'aria-pressed': 'true' }, k.charAt(0).toUpperCase() + k.slice(1));
    }))]
  });
  var stage = fig.querySelector('[data-stage]'), svgBox = h('div'), note = h('p', { 'aria-live': 'polite' }), said = h('p', { class: 'k-muted' });
  stage.append(window.DebateLab.stack(Kit, [svgBox, h('div', { class: 'k-viz__panels' }, [h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'What is said'), said]), h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'What happens'), note])])]));

  function off() { return KEYS.filter(function (k) { return !on[k]; }); }
  function verdict() {
    var o = off();
    note.replaceChildren(!o.length ? T('all') : o.length === 1 ? T('off-' + o[0]) : o.filter(function (k) { return KEYS.indexOf(k) < CORE; }).length > 1 ? T('many')
      : T('off-' + (o.filter(function (k) { return KEYS.indexOf(k) < CORE; })[0] || o[0])));
  }
  function words() { said.textContent = ['claim', 'reason', 'warrant', 'backing', 'impact', 'rebuttal'].filter(function (k) { return on[k]; }).map(function (k) { return T('say-' + k).textContent; }).join(' ') || '—'; }
  function draw() {
    V.clear(svgBox);
    var W = V.innerW(svgBox, 280, 680), bw = Math.min(150, (W - 64) / 3), bh = 44, H = 236, svg = V.svg(svgBox, { w: W, h: H, label: fig.querySelector('.k-details__body').textContent.trim() });
    var gap = (W - 4 - 3 * bw) / 2, x0 = 2, x1 = x0 + bw + gap, x2 = x1 + bw + gap, y = 66;
    var mid = (x0 + bw + x1) / 2, wx = Math.max(2, mid - bw / 2), head = V.arrow(svg, { color: 'viz-axis', size: 7 });
    var at = { reason: [x0, y], claim: [x1, y], impact: [x2, y], warrant: [wx, 128], backing: [wx, 190], rebuttal: [x1, 2] };
    function link(a, b, x, y1, xx, y2, arrow) {
      var l = V.el('line', { x1: x, y1: y1, x2: xx, y2: y2, stroke: 'var(--viz-axis)', 'stroke-width': 1.6 }, svg);
      if (arrow) l.setAttribute('marker-end', head); else l.setAttribute('stroke-dasharray', '4 4');
      if (!on[a] || !on[b]) l.setAttribute('class', 'is-dim');
    }
    link('reason', 'claim', x0 + bw + 2, y + bh / 2, x1 - 3, y + bh / 2, true);
    link('claim', 'impact', x1 + bw + 2, y + bh / 2, x2 - 3, y + bh / 2, true);
    link('warrant', 'reason', mid, 128, mid, y + bh / 2 + 3);
    link('backing', 'warrant', mid, 190, mid, 128 + bh);
    link('rebuttal', 'claim', x1 + bw / 2, 2 + bh, x1 + bw / 2, y);
    KEYS.forEach(function (k) {
      var g = V.el('g', null, svg), p = at[k], hot = k === 'warrant' && on[k];
      V.card(g, p[0], p[1], bw, bh, hot ? { r: 10, fill: V.tint('c2', 13), stroke: 'var(--c2)', width: 2 } : { r: 10 });
      var t = V.text(g, p[0] + bw / 2, p[1] + bh / 2 + 5, T(k).textContent, { 'text-anchor': 'middle', class: 'k-t-strong' });
      if (!on[k]) { g.setAttribute('class', 'is-dim'); t.setAttribute('text-decoration', 'line-through'); }
    });
  }
  function all() {
    fig.querySelectorAll('[data-part]').forEach(function (b) { b.setAttribute('aria-pressed', String(on[b.dataset.part])); });
    draw(); verdict(); words();
  }
  fig.addEventListener('click', function (e) {
    var b = e.target.closest('[data-part], [data-act=reset]');
    if (!b) return;
    if (b.dataset.part) on[b.dataset.part] = !on[b.dataset.part]; else KEYS.forEach(function (k) { on[k] = true; });
    all();
  });
  V.onResize(svgBox, draw);
  all();
  V.hold(note, ['all', 'many'].concat(KEYS.map(function (k) { return 'off-' + k; })).map(function (k) { return T(k).textContent; }));
  V.hold(said, said.textContent);
});
