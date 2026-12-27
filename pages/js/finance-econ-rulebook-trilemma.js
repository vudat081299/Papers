/* viz-trilemma — bộ ba bất khả thi: chọn hai đỉnh, đỉnh còn lại phải bỏ. Bấm đỉnh thứ ba thì bỏ đỉnh chọn trước nhất. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-trilemma');
  if (!fig) return;
  var KEYS = ['fx', 'flow', 'rate'], NAME = { fx: 'Tỷ giá ổn định', flow: 'Vốn tự do ra vào', rate: 'Tự quyết lãi suất' }, on = ['fx', 'rate'];
  V.ui(fig, { ui: [V.ui.btns(KEYS.map(function (k) { return { label: NAME[k], pressed: on.indexOf(k) >= 0, attrs: { 'data-goal': k } }; }))] });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), note = stage.appendChild(h('p', { class: 'k-mb-0', 'aria-live': 'polite' }));
  function key() { return KEYS.filter(function (k) { return on.indexOf(k) >= 0; }).join('-'); }
  function draw() {
    V.clear(box);
    var w = V.innerW(box, 256, 620), s = V.svg(box, { w: w, h: 230, minFont: true, label: V.ui.text(fig, 'label').textContent }), cx = w / 2, d = Math.min(200, w / 2 - 62);
    var at = { fx: [cx, 46], flow: [cx - d, 176], rate: [cx + d, 176] };
    [['fx', 'flow'], ['fx', 'rate'], ['flow', 'rate']].forEach(function (e) {
      var hot = on.indexOf(e[0]) >= 0 && on.indexOf(e[1]) >= 0, a = at[e[0]], b = at[e[1]];
      V.el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: V.css(hot ? 'c2' : 'viz-axis'), 'stroke-width': hot ? 5 : 1.5, 'stroke-dasharray': hot ? null : '5 5', 'stroke-linecap': 'round' }, s);
    });
    KEYS.forEach(function (k) {
      var p = at[k], sel = on.indexOf(k) >= 0;
      V.marker(s, sel ? 'dot' : 'ring', p[0], p[1], { r: 10, color: sel ? 'c2' : 'viz-axis' });
      V.text(s, p[0], k === 'fx' ? p[1] - 22 : p[1] + 30, NAME[k], { 'text-anchor': 'middle', class: sel ? 'k-t-strong' : 'k-t-muted' });
      if (!sel && on.length === 2) V.text(s, p[0], k === 'fx' ? p[1] + 30 : p[1] + 46, 'phải bỏ', { 'text-anchor': 'middle', class: 'k-t-muted' });
    });
  }
  function say() { V.clear(note).appendChild(V.ui.text(fig, on.length === 2 ? key() : 'one')); }
  Kit.$$('[data-goal]', fig).forEach(function (b, i, all) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-goal');
      if (on.indexOf(k) >= 0) on = on.filter(function (x) { return x !== k; }); else on = on.concat(k).slice(-2);
      all.forEach(function (x) { x.setAttribute('aria-pressed', String(on.indexOf(x.getAttribute('data-goal')) >= 0)); });
      draw(); say();
    });
  });
  V.onResize(box, draw); draw(); say();
  V.hold(note, function (snap) { ['fx-flow', 'fx-rate', 'flow-rate', 'one'].forEach(function (k) { V.clear(note).appendChild(V.ui.text(fig, k)); snap(); }); say(); });
});
