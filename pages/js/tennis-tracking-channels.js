/* pages/js/tennis-tracking-channels.js — viz-channels: cùng một định dạng cho hai cảm biến; kênh không đo được khác với đoạn bị mất.
   Tín hiệu vẽ minh hoạ. Việc nào cần kênh nào: mục Khối thiết bị ở tennis-tracking/docs/SPEC.md. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-channels');
  if (!fig) return;
  var LANES = ['Rotation', 'Acceleration', 'Gravity', 'Heart rate'], LOST = [7, 9.5], END = 14, HITS = [2.2, 4.6, 8.2, 11.6];
  var HAS = { watch: [0, 1, 2, 3], racket: [0, 1] }, WORK = [['Find strokes', [0]], ['Swing speed', [0]], ['Stroke type', [0, 1, 2]], ['Heart rate at each stroke', [3]]];
  var st = { who: 'watch', zero: false };
  V.ui(fig, { head: V.ui.btns([{ label: 'Apple Watch', pressed: true, attrs: { 'data-who': 'watch' } }, { label: 'Racket sensor', pressed: false, attrs: { 'data-who': 'racket' } }, { label: 'Write 0 instead', act: 'zero', pressed: false }]) });
  var stage = fig.querySelector('[data-stage]'), box = h('div'), list = h('ul', { class: 'k-legend', style: 'margin-top: var(--s2)' }), note = h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' });
  stage.append(box, list, note);
  function bump(t, wide) { return HITS.reduce(function (s, x) { return s + Math.exp(-Math.pow((t - x) / wide, 2)); }, 0); }
  function value(lane, t) {
    return [0.06 + 0.86 * bump(t, 0.22), 0.1 + 0.05 * Math.sin(t * 9) + 0.7 * bump(t, 0.14), 0.62 + 0.16 * Math.sin(t * 1.4) - 0.3 * bump(t, 0.3), 0.35 + 0.025 * t + 0.03 * Math.sin(t)][lane];
  }
  function draw() {
    V.clear(box);
    var w = V.innerW(stage), svg = V.svg(box, { w: w, h: 268, label: V.ui.text(fig, 'label').textContent, minFont: true }), x = V.linear([0, END], [4, w - 4]);
    LANES.forEach(function (name, i) {
      var top = 20 + i * 68, y = V.linear([0, 1], [top + 40, top + 2]), measured = HAS[st.who].indexOf(i) >= 0;
      function words(px, s, o) { V.text(svg, px, top + 25, s, Object.assign({ 'text-anchor': 'middle', class: 'k-t-c k-t-halo', style: '--c: var(--c2)' }, o)); }
      V.text(svg, 4, top - 6, name, { class: 'k-t-strong' });
      V.el('line', { x1: 4, x2: w - 4, y1: y(0), y2: y(0), stroke: 'var(--viz-grid)' }, svg);
      function curve(a, b) { V.line(svg, V.range(Math.round((b - a) / 0.04) + 1).map(function (n) { var t = a + n * 0.04; return [t, value(i, t)]; }), { x: x, y: y, color: 'c1', width: 2 }); }
      function zero(a, b) { V.line(svg, [[a, 0], [b, 0]], { x: x, y: y, color: 'c2', width: 3 }); }
      if (!measured) {
        if (st.zero) return zero(0, END);
        V.el('rect', { x: 4, y: top, width: w - 8, height: 42, rx: 6, fill: 'none', stroke: 'var(--viz-axis)', 'stroke-dasharray': '5 5' }, svg);
        return words(w / 2, 'Not measured', { class: 'k-t-muted', style: null });
      }
      if (i === 3) return curve(0, END);      // nhịp tim đi đường khác, vài giây một số
      curve(0, LOST[0]); curve(LOST[1], END);
      if (st.zero) return zero(LOST[0], LOST[1]);
      V.el('rect', { x: x(LOST[0]), y: top, width: x(LOST[1]) - x(LOST[0]), height: 42, fill: 'var(--viz-hot-soft)' }, svg);
      words(x((LOST[0] + LOST[1]) / 2), 'Lost');
    });
    list.replaceChildren.apply(list, WORK.map(function (r) {
      var ok = r[1].every(function (c) { return HAS[st.who].indexOf(c) >= 0; });
      return h('li', { class: ok ? '' : 'k-muted' }, (ok ? '✓ ' : '– ') + r[0]);
    }));
    note.replaceChildren(V.ui.text(fig, st.zero ? 'zero' : st.who));
  }
  Kit.$$('[data-who]', fig).forEach(function (b, i, all) { b.addEventListener('click', function () { st.who = b.getAttribute('data-who'); all.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); draw(); }); });
  fig.querySelector('[data-act=zero]').addEventListener('click', function (e) { st.zero = !st.zero; e.currentTarget.setAttribute('aria-pressed', String(st.zero)); draw(); });
  V.hold(note, ['watch', 'racket', 'zero'].map(function (key) { return V.ui.text(fig, key).textContent; }));
  V.onResize(stage, draw);
});
