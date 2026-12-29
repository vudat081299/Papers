/* pages/js/tennis-tracking-ai.js — viz-ai: chín việc từ cổ tay tới câu trả lời, việc nào do AI làm, và mất AI thì mất gì.
   Việc nào chạy bằng model: tennis-tracking/docs/SPEC.md, mục 4 và 5. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-ai');
  if (!fig) return;
  // mỗi việc: tên, ai làm, và model nào nuôi nó (part: thiếu model nào cũng chỉ bớt đi)
  var LANES = [
    ['On the wrist', [['Measure motion', 'sensor'], ['Find each stroke', 'calc'], ['Name the stroke', 'ai', 'stroke'], ['Draw the wrist path', 'calc']]],
    ['In the video', [['Match the clocks', 'calc'], ['Find the player', 'ai', 'person'], ['Pixels to metres', 'calc', 'person']]],
    ['After playing', [['Mark the misses', 'you'], ['Count and compare', 'calc', 'part']]]
  ];
  var WHO = { sensor: 'Sensor', calc: 'Calculation', ai: 'AI', you: 'You' }, mode = 'all';
  var MODES = [['all', 'With AI'], ['stroke', 'No stroke AI'], ['person', 'No player AI']];
  V.ui(fig, { head: V.ui.btns(MODES.map(function (m) { return { label: m[1], pressed: m[0] === mode, attrs: { 'data-mode': m[0] } }; })) });
  var stage = fig.querySelector('[data-stage]'), box = h('div'), note = h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' });
  stage.append(box, note);

  /** Việc này còn chạy đủ, chạy thiếu, hay mất hẳn. */
  function left(job) {
    if (mode === 'all' || !job[2]) return 'full';
    return job[2] === 'part' ? 'part' : job[2] === mode ? 'gone' : 'full';
  }
  function card(svg, x, y, w, tall, job) {
    var state = left(job), ai = job[1] === 'ai', gone = state === 'gone', small = gone ? 'Gone' : state === 'part' ? 'Fewer answers' : WHO[job[1]];
    if (gone) V.el('rect', { x: x, y: y, width: w, height: tall, rx: 10, fill: 'none', stroke: 'var(--viz-axis)', 'stroke-dasharray': '5 5' }, svg);
    else V.card(svg, x, y, w, tall, { r: 10, fill: ai ? V.tint('c2', 16) : null, stroke: ai ? 'c2' : null, width: ai ? 2 : null, dash: state === 'part' ? '5 5' : null });
    V.text(svg, x + 12, y + 22, job[0], { class: gone ? 'k-t-muted' : 'k-t-strong' });
    V.text(svg, x + 12, y + 41, small, ai && !gone ? { class: 'k-t-c', style: '--c: var(--c2); font-weight: 650' } : { class: 'k-t-muted' });
  }
  function arrow(svg, x1, y1, x2, y2) {
    var across = y1 === y2;
    V.el('path', { d: 'M' + x1 + ',' + y1 + (across ? 'H' + (x2 - 5) : 'V' + (y2 - 5)), stroke: 'var(--viz-axis)', 'stroke-width': 1.5, fill: 'none' }, svg);
    V.el('path', { d: 'M' + x2 + ',' + y2 + (across ? 'l-7,-4v8Z' : 'l-4,-7h8Z'), fill: 'var(--viz-axis)' }, svg);
  }
  function draw() {
    V.clear(box);
    var w = V.innerW(stage), wide = w >= 640, tall = 52, gap = 20, cw = wide ? (w - 2 - 3 * gap) / 4 : w - 2, y = 0;
    var rows = LANES.reduce(function (n, l) { return n + l[1].length; }, 0);
    var svg = V.svg(box, { w: w, h: wide ? LANES.length * 96 - 14 : LANES.length * 24 + rows * 68, label: V.ui.text(fig, 'label').textContent, minFont: true });
    LANES.forEach(function (lane) {
      V.text(svg, 1, y + 16, lane[0], { class: 'k-t-muted' });
      y += 26;
      lane[1].forEach(function (job, i) {
        var x = wide ? 1 + i * (cw + gap) : 1, last = i === lane[1].length - 1;
        card(svg, x, y, cw, tall, job);
        if (!last && wide) arrow(svg, x + cw + 3, y + 26, x + cw + gap - 3, y + 26);
        if (!last && !wide) arrow(svg, 24, y + tall + 2, 24, y + 66);
        if (!wide) y += last ? tall : 68;
      });
      y += wide ? 70 : 14;
    });
    note.replaceChildren(V.ui.text(fig, mode));
  }
  Kit.$$('[data-mode]', fig).forEach(function (b, i, all) {
    b.addEventListener('click', function () {
      mode = b.getAttribute('data-mode');
      all.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      draw();
    });
  });
  V.hold(note, MODES.map(function (m) { return V.ui.text(fig, m[0]).textContent; }));
  V.onResize(stage, draw);
});
