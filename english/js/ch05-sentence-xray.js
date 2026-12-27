/* english/js/ch05-sentence-xray.js — gỡ từng lớp phần phụ của câu dài (viz-sentence-xray).
   Mỗi mảnh: [khoá lời, lớp, vai]. Lớp 0 là khung câu; lớp 3 gỡ trước. Lời: trường texts trong data/05-reading-papers.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-sentence-xray');
  if (!fig) return;
  var S = [
    [['s1-1', 0, 'Subject'], ['s1-2', 1], ['s1-3', 0, 'Main verb'], ['s1-4', 0], ['s1-5', 2], ['s1-6', 3]],
    [['s2-1', 3], ['s2-2', 0, 'Subject'], ['s2-3', 1], ['s2-4', 2], ['s2-5', 0, 'Main verb'], ['s2-6', 0]]
  ];
  var SIZE = 17, LINE = 48;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Sentence 1', pressed: true, attrs: { 'data-s': 0 } }, { label: 'Sentence 2', pressed: false, attrs: { 'data-s': 1 } }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Layers shown', output: '3', min: 0, max: 3, step: 1, value: 3, attrs: { 'data-layers': '' } }), V.ui.btns([{ label: 'Strip one layer', act: 'strip' }])]),
      V.ui.readouts([['words', 'Words left'], ['core', 'Main idea']])]
  });
  var stage = fig.querySelector('[data-stage]'), words = fig.querySelector('[data-k=words]'), core = fig.querySelector('[data-k=core]'), strip = fig.querySelector('[data-act=strip]');
  var ctx = document.createElement('canvas').getContext('2d'), now = 0, shown = 3, items = [];
  var text = function (k) { return V.ui.text(fig, k).textContent; };

  function build() {
    var W = V.innerW(stage), x = 2, line = 0, family = getComputedStyle(stage).fontFamily, runs = [];
    S[now].forEach(function (p) {
      var run = null, space;
      ctx.font = (p[1] ? 400 : 650) + ' ' + SIZE + 'px ' + family;   // khung câu (lớp 0) luôn đậm
      space = ctx.measureText(' ').width + 1;
      text(p[0]).split(' ').forEach(function (w) {
        var wide = ctx.measureText(w).width;
        if (x + wide > W - 2) { x = 2; line++; run = null; }
        if (!run) runs.push(run = { layer: p[1], role: p[2], line: line, words: [], x0: x });
        run.words.push([w, x]); run.x1 = x + wide;
        x += wide + space;
      });
    });
    V.clear(stage);
    var svg = V.svg(stage, { w: W, h: (line + 1) * LINE + 4, label: S[now].map(function (p) { return text(p[0]); }).join(' ') });
    items = runs.map(function (r) {
      var g = V.el('g', { style: { transition: 'opacity var(--dur) var(--ease)' } }, svg), y = r.line * LINE + 34;
      r.words.forEach(function (w) { V.text(g, w[1], y, w[0], { class: r.layer ? null : 'k-t-strong', style: 'font-size:' + SIZE + 'px' }); });
      if (r.role) {
        V.el('line', { x1: r.x0, x2: r.x1, y1: y + 6, y2: y + 6, 'stroke-width': 2.5, style: { stroke: V.css('c2') } }, g);
        V.text(g, r.x0, y - 19, r.role, { class: 'k-t-c k-t-muted', style: '--c: ' + V.css('c2') });
      }
      return { g: g, layer: r.layer, n: r.words.length, cut: V.el('line', { x1: r.x0, x2: r.x1, y1: y - 5, y2: y - 5, 'stroke-width': 1.5, style: { stroke: V.css('viz-ink') } }, g) };
    });
    paint();
  }
  function paint() {
    var left = 0, all = 0;
    items.forEach(function (t) {
      var off = t.layer > shown;
      all += t.n; if (!off) left += t.n;
      t.g.setAttribute('class', off ? 'is-dim' : '');
      t.cut.setAttribute('visibility', off ? 'visible' : 'hidden');
    });
    words.textContent = left + ' / ' + all;
    core.replaceChildren(V.ui.text(fig, shown ? 'wait' : 'core' + (now + 1)));
    strip.disabled = !shown;
  }
  var slider = V.bind(fig.querySelector('[data-layers]'), function (v) { shown = v; paint(); }, { fmt: String });
  function pick(i) {
    now = i;
    fig.querySelectorAll('[data-s]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.s === i)); });
    build(); slider.set(3);
  }
  fig.querySelectorAll('[data-s]').forEach(function (b) { b.addEventListener('click', function () { pick(+b.dataset.s); }); });
  strip.addEventListener('click', function () { slider.set(shown - 1); });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { pick(0); });
  build();
  V.onResize(stage, build);
  V.hold(stage, function (snap) { var s = now; [0, 1].forEach(function (i) { now = i; build(); snap(); }); now = s; build(); });
  V.hold(fig.querySelector('.k-readouts'), { words: '28 / 28', core: text('core1') });
});
