/* pages/js/victsd-leakage-split.js — hình viz-split: tám bài báo tự đặt, chia theo bình luận hoặc theo bài báo.
   Test khoảng 20% số bình luận. Chia theo bình luận giữ tỉ lệ toxic: 3 toxic, 8 không. Chia theo bài: gom đủ 10–12 bình luận, có ít nhất một toxic.
   Đoán theo tên bài: quá nửa bình luận train của bài ấy toxic thì đoán toxic; bài lạ thì đoán không. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-split');
  if (!fig) return;
  var ARTICLES = [['A', 12, 0], ['B', 10, 8], ['C', 9, 0], ['D', 8, 1], ['E', 6, 0], ['F', 5, 4], ['G', 4, 0], ['H', 2, 0]];
  var all = [], by = 'comment', test = [], seed = 1;
  ARTICLES.forEach(function (a, i) { for (var j = 0; j < a[1]; j++) all.push({ art: i, toxic: j < a[2] }); });
  function mode(v, label) { return ['button.k-btn.k-btn--sm', { type: 'button', 'data-by': v, 'aria-pressed': String(v === by) }, label]; }
  V.ui(fig, {
    head: V.ui.btns([{ label: 'New split', act: 'new' }]),
    ui: [V.ui.controls([['div.k-control', { role: 'group', 'aria-label': 'Split by' }, ['span.k-control__label', 'Split by'],
      ['div.k-btn-group', mode('comment', 'Comment'), mode('article', 'Article')]]]),
      V.ui.readouts([['seen', 'Bình luận test có bài đã gặp'], ['hit', 'Toxic đoán trúng chỉ nhờ tên bài']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(Kit.h('div'));
  V.legend(stage, [{ label: 'Train', kind: 'dot', color: 'viz-3' }, { label: 'Test', kind: 'dot', color: 'c2' }, { label: 'Toxic', kind: 'diamond', color: 'ink-3' }, { label: 'Non-toxic', kind: 'dot', color: 'ink-3' }]);
  var note = stage.appendChild(Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm); line-height: 22px' }));
  function mix(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), q = a[i]; a[i] = a[j]; a[j] = q; } return a; }
  function pick() {
    var r = V.rng(seed * 7919 + 3), ids = all.map(function (_, i) { return i; }), arts, n, tox, on;
    if (by === 'comment') {
      on = mix(ids.filter(function (i) { return all[i].toxic; }), r).slice(0, 3).concat(mix(ids.filter(function (i) { return !all[i].toxic; }), r).slice(0, 8));
      test = ids.map(function (i) { return on.indexOf(i) >= 0; });
      return;
    }
    do {
      arts = []; n = tox = 0;
      mix(ARTICLES.map(function (_, i) { return i; }), r).forEach(function (i) { if (n + ARTICLES[i][1] <= 12) { arts.push(i); n += ARTICLES[i][1]; tox += ARTICLES[i][2]; } });
    } while (n < 10 || !tox);
    test = ids.map(function (i) { return arts.indexOf(all[i].art) >= 0; });
  }
  function draw() {
    var w = V.innerW(stage, 260, 620), row = 27, top = 24, x0 = 34, wide = w >= 420, step = Math.min(26, (w - x0 - (wide ? 130 : 6)) / 12);
    V.clear(box);
    var svg = V.svg(box, { w: w, h: top + ARTICLES.length * row + 4, minFont: true, label: V.ui.text(fig, 'label').textContent });
    var st = ARTICLES.map(function () { return { train: 0, bad: 0, test: 0 }; }), seen = 0, hit = 0, tox = 0, total = 0;
    all.forEach(function (c, i) { var s = st[c.art]; if (test[i]) s.test++; else { s.train++; s.bad += c.toxic; } });
    all.forEach(function (c, i) {
      if (!test[i]) return;
      var s = st[c.art];
      total++; seen += s.train > 0;
      if (c.toxic) { tox++; hit += s.train > 0 && s.bad * 2 > s.train; }
    });
    V.text(svg, 2, 13, 'Article', { class: 'k-t-muted' });
    if (wide) V.text(svg, w - 2, 13, 'Where it went', { class: 'k-t-muted', 'text-anchor': 'end' });
    var k = 0;
    ARTICLES.forEach(function (a, i) {
      var y = top + (i + 0.5) * row, both = st[i].train && st[i].test;
      if (i) V.el('line', { x1: 0, x2: w, y1: top + i * row, y2: top + i * row, class: 'k-grid' }, svg);
      V.text(svg, 8, y + 4, a[0], { class: 'k-t-strong' });
      for (var j = 0; j < a[1]; j++, k++) V.marker(svg, all[k].toxic ? 'diamond' : 'dot', x0 + (j + 0.5) * step, y, { r: 6.5, color: test[k] ? 'c2' : 'viz-3' });
      if (wide) V.text(svg, w - 2, y + 4, both ? 'train and test' : st[i].test ? 'test only' : 'train only', { class: both ? 'k-t-strong' : 'k-t-muted', 'text-anchor': 'end' });
    });
    fig.querySelector('[data-k=seen]').textContent = seen + ' / ' + total;
    fig.querySelector('[data-k=hit]').textContent = hit + ' / ' + tox;
    note.replaceChildren(V.ui.text(fig, by));
  }
  function go() { pick(); draw(); }
  fig.addEventListener('click', function (e) {
    var b = e.target.closest('[data-by]');
    if (b) { by = b.getAttribute('data-by'); fig.querySelectorAll('[data-by]').forEach(function (n) { n.setAttribute('aria-pressed', String(n === b)); }); go(); }
    if (e.target.closest('[data-act=new]')) { seed++; go(); }
  });
  pick();
  V.onResize(stage, draw);
  draw();
  V.hold(note, ['comment', 'article'].map(function (q) { return V.ui.text(fig, q).textContent; }));
});
