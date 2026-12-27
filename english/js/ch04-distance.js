/* ch04-distance.js — trục khoảng cách tới thực tế của câu điều kiện (chương 04, mục #conditionals).
   Mỗi tình huống: vạch của vế IF, vạch của vế RESULT (0 = Real, 1, 2 = lùi mấy bước) và dạng động từ. Lời: texts "if-n", "result-n", "n-n". */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-distance');
  if (!fig) return;
  var V = Kit.viz, START = 2, MARKS = ['Real', 'One step back', 'Two steps back'];
  var CASES = [
    ['Always true', 0, 0, 'rains', 'slow down'],
    ['Likely', 0, 0, 'rains', 'will slow down'],
    ['Not true now', 1, 1, 'had', 'would be'],
    ['Not true then', 2, 2, 'had recorded', 'would have found'],
    ['Mixed', 2, 1, 'had recorded', 'would know']
  ];
  V.ui(fig, {
    ui: [['div.k-viz__body', ['div.k-btn-group.k-btn-group--wrap', { role: 'group', 'aria-label': 'Situation' }].concat(CASES.map(function (c, i) {
      return ['button.k-btn.k-btn--sm', { type: 'button', 'data-case': i, 'aria-pressed': 'false' }, c[0]];
    }))]],
    ui2: [['div.k-viz__body', { 'data-out': '', 'aria-live': 'polite' }, ['p.k-mb-0', { 'data-ex': '' }], ['p.k-muted.k-mb-0', { 'data-note': '' }]]]
  });
  var q = function (s) { return fig.querySelector(s); }, stage = q('[data-stage]'), cur = START, dots = [], xs = [];
  var SIDES = [{ key: 'if', name: 'IF', color: 'c2', y: 62 }, { key: 'result', name: 'RESULT', color: 'c1', y: 128 }];
  function build() {
    V.clear(stage);
    var w = Math.max(300, V.innerW(stage)), H = 196, left = 58, right = w - 58;
    xs = [left, (left + right) / 2, right];
    var svg = V.svg(stage, { w: w, h: H, label: V.ui.text(fig, 'label').textContent, minFont: true });
    xs.forEach(function (x, i) {
      V.el('line', { x1: x, x2: x, y1: 26, y2: 158, stroke: 'var(--viz-axis)', 'stroke-dasharray': i ? '3 4' : null }, svg);
      V.text(svg, x, 180, MARKS[i], { 'text-anchor': 'middle', class: i ? 'k-t-muted' : 'k-t-strong' });
    });
    dots = SIDES.map(function (s) {
      V.el('line', { x1: left, x2: right, y1: s.y, y2: s.y, class: 'k-grid', stroke: 'var(--viz-grid)' }, svg);
      var trail = V.el('line', { x1: left, x2: right, y1: s.y, y2: s.y, stroke: V.css(s.color), 'stroke-width': 3, style: { transition: 'transform var(--dur-sheet) var(--ease)', transformOrigin: left + 'px ' + s.y + 'px' } }, svg);
      var g = V.el('g', { style: { transition: 'transform var(--dur-sheet) var(--ease)' } }, svg);
      V.marker(g, 'dot', 0, s.y, { r: 7, color: s.color, halo: true });
      V.text(g, 0, s.y + 24, s.name, { 'text-anchor': 'middle', class: 'k-t-muted k-t-halo' });
      return { g: g, trail: trail, verb: V.text(g, 0, s.y - 15, '', { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo' }) };
    });
    place();
  }
  function place() {
    var c = CASES[cur];
    dots.forEach(function (d, i) {
      d.g.style.transform = 'translateX(' + xs[c[1 + i]] + 'px)';
      d.trail.style.transform = 'scaleX(' + c[1 + i] / 2 + ')';
      d.verb.textContent = c[3 + i];
    });
  }
  function say(i) {
    q('[data-ex]').replaceChildren.apply(q('[data-ex]'), SIDES.reduce(function (l, s) {
      return l.concat(Kit.h('b', { class: 'k-t-c', style: '--c: ' + V.css(s.color) }, V.ui.text(fig, s.key + '-' + (i + 1))), ' ');
    }, []));
    q('[data-note]').replaceChildren(V.ui.text(fig, 'n-' + (i + 1)));
  }
  function pick(i) {
    cur = i; place(); say(i);
    Kit.$$('[data-case]', fig).forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
  }
  Kit.$$('[data-case]', fig).forEach(function (b, i) { b.addEventListener('click', function () { pick(i); }); });
  build(); pick(START);
  V.onResize(stage, build);
  V.hold(q('[data-out]'), function (snap) { CASES.forEach(function (c, i) { say(i); snap(); }); say(cur); });
});
