/* english/js/ch06-claim-strength.js — bằng chứng mạnh tới đâu thì viết được động từ nào (viz-claim-strength).
   Lời năm mức: trường texts (e: bằng chứng, w: câu viết được, x: câu quá lời) trong data/06-clear-paragraphs.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-claim-strength');
  if (!fig) return;
  V.ui(fig, { ui: [V.ui.controls([V.ui.range({ label: 'Evidence', output: '3 / 5', min: 1, max: 5, step: 1, value: 3, attrs: { 'data-level': '' } })])] });
  var stage = fig.querySelector('[data-stage]'), level = 3, slot = {};
  var scale = Kit.h('div'), cards = V.ui.lit(['div.k-viz__panels', { style: '--k-panel-min: 200px; margin-top: var(--s4)' }].concat([['e', 'Evidence'], ['w', 'You can write ✓'], ['x', 'Too strong ✗']].map(function (c) {
    return ['div.k-viz__panel.k-viz__card', ['p.k-label', c[1]], slot[c[0]] = Kit.h('div', { 'data-slot': c[0] })];
  })));
  stage.append(scale, cards);
  function fill(n) { Object.keys(slot).forEach(function (k) { slot[k].replaceChildren(V.ui.text(fig, k + n)); }); }
  function draw() {
    var W = V.innerW(stage), pad = 30;
    V.clear(scale);
    var svg = V.svg(scale, { w: W, h: 62, label: V.ui.text(fig, 'svg').textContent + ': ' + level + ' / 5' }), x = V.linear([1, 5], [pad, W - pad]);
    V.numberLine(svg, { x: x, y: 24, ticks: [1, 2, 3, 4, 5] });
    V.el('line', { x1: x(1), x2: x(level), y1: 24, y2: 24, 'stroke-width': 4, 'stroke-linecap': 'round', style: { stroke: V.css('c2') } }, svg);
    V.marker(svg, 'dot', x(level), 24, { r: 7, color: 'c2' });
    V.text(svg, x(1), 59, 'Weak', { 'text-anchor': 'middle', class: 'k-t-strong' });
    V.text(svg, x(5), 59, 'Strong', { 'text-anchor': 'middle', class: 'k-t-strong' });
  }
  V.bind(fig.querySelector('[data-level]'), function (v) { level = v; draw(); fill(v); }, { fmt: function (v) { return v + ' / 5'; } });
  V.onResize(stage, draw);
  V.hold(cards, function (snap) { for (var i = 1; i <= 5; i++) { fill(i); snap(); } fill(level); });
});
