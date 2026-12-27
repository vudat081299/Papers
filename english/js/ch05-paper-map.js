/* english/js/ch05-paper-map.js — bản đồ tám phần của một bài báo, đánh số theo thứ tự đọc của từng lượt (viz-paper-map).
   Bề rộng khối = mức khái quát (phần trăm của khối rộng nhất); hai số là cạnh trên, cạnh dưới. Lời: trường texts trong data/05-reading-papers.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-paper-map');
  if (!fig) return;
  var PASS = [
    { label: 'Pass 1 · Skim', order: ['title', 'abstract', 'figures', 'conclusion'] },
    { label: 'Pass 2 · Read', order: ['intro', 'figures', 'results', 'discussion'] },
    { label: 'Pass 3 · Question', order: ['methods', 'results', 'discussion'] }
  ];
  var ROWS = [['title', 'Title', 60, 60], ['abstract', 'Abstract', 80, 80], ['intro', 'Introduction', 100, 70], ['methods', 'Methods', 45, 45], ['results', 'Results', 45, 45],
    ['discussion', 'Discussion', 70, 100], ['conclusion', 'Conclusion', 80, 80]];
  var H = 40, GAP = 16, TOP = 14, R = 10;
  V.ui(fig, {
    head: [['div.k-btn-group', { role: 'group', 'aria-label': 'Reading pass' }].concat(PASS.map(function (p, i) {
      return ['button.k-btn.k-btn--sm', { type: 'button', 'data-pass': i, 'aria-pressed': String(!i) }, p.label];
    }))],
    ui: [V.ui.readouts([['parts', 'Parts read'], ['q', 'Question']])]
  });
  var stage = fig.querySelector('[data-stage]'), parts = fig.querySelector('[data-k=parts]'), question = fig.querySelector('[data-k=q]');
  var label = V.ui.text(fig, 'svg').textContent, now = 0, svg, box, arrows;

  function layout(W) {
    var narrow = W < 460, max = Math.min(W - (narrow ? 64 : 120), 420), cx = (W - (narrow ? 22 : 0)) / 2, neck = narrow ? 64 : 48, b = {};
    ROWS.forEach(function (r, i) {
      var a = (r[2] === 45 ? neck : r[2]) / 100 * max, z = (r[3] === 45 ? neck : r[3]) / 100 * max, y = TOP + i * (H + GAP);
      b[r[0]] = { name: r[1], row: i, x0: cx - a / 2, x1: cx + a / 2, u0: cx - z / 2, u1: cx + z / 2, y: y };
    });
    var s = b.results, w = (s.x1 - s.x0 - 26) / 2;                   // Results và Figures chia đôi khối thứ năm, chừa khe cho mũi tên
    b.figures = { name: 'Figures', row: s.row, x0: s.x1 - w, x1: s.x1, u0: s.x1 - w, u1: s.x1, y: s.y };
    s.x1 = s.u1 = s.x0 + w;
    b.lane = cx + max / 2 + 24;                                      // làn dọc bên phải, ngoài khối rộng nhất
    return b;
  }
  function mid(b) { return b.y + H / 2; }
  function right(b) { return (b.x1 + b.u1) / 2; }
  function build() {
    var W = V.innerW(stage);
    V.clear(stage);
    svg = V.svg(stage, { w: W, h: TOP * 2 + ROWS.length * (H + GAP) - GAP, label: label });
    box = layout(W);
    arrows = V.el('g', null, svg);
    Object.keys(box).forEach(function (k) {
      var b = box[k];
      if (k === 'lane') return;
      b.g = V.el('g', null, svg);
      b.shape = V.el('path', { class: 'k-vcard', d: 'M' + b.x0 + ',' + b.y + 'H' + b.x1 + 'L' + b.u1 + ',' + (b.y + H) + 'H' + b.u0 + 'Z', 'stroke-linejoin': 'round' }, b.g);
      V.text(b.g, (b.x0 + b.x1) / 2, mid(b) + 4, b.name, { 'text-anchor': 'middle', class: 'k-t-strong' });
      b.badge = V.el('g', null, b.g);
    });
    paint();
  }
  function link(a, b, from, to) {                                    // mũi tên từ khối a tới khối b
    if (a.row === b.row) return V.vector(arrows, a.x0 - 3, mid(a), b.x1 + 3, mid(b), { color: 'c2', width: 1.75, head: 7 });
    if (b.row === a.row + 1 && to !== 'figures') {
      var x = from === 'results' ? (a.x0 + a.x1) / 2 : (Math.max(a.u0, b.x0) + Math.min(a.u1, b.x1)) / 2;
      return V.vector(arrows, x, a.y + H + 2, x, b.y - 2, { color: 'c2', width: 1.75, head: 7 });
    }
    var L = box.lane, y1 = mid(a) + (from === 'figures' ? 8 : 0), y2 = mid(b) - (to === 'figures' ? 8 : 0), r = 10;
    V.el('path', { class: 'k-dash-flow', d: 'M' + (right(a) + 3) + ',' + y1 + 'H' + (L - r) + 'Q' + L + ',' + y1 + ' ' + L + ',' + (y1 + r) + 'V' + (y2 - r) + 'Q' + L + ',' + y2 + ' ' + (L - r) + ',' + y2 + 'H' + (right(b) + 11),
      fill: 'none', 'stroke-width': 1.75, 'stroke-dasharray': '4 3', style: { stroke: V.css('c2') } }, arrows);
    V.vector(arrows, right(b) + 12, y2, right(b) + 3, y2, { color: 'c2', width: 1.75, head: 8 });
  }
  function paint() {
    var order = PASS[now].order;
    V.clear(arrows);
    Object.keys(box).forEach(function (k) {
      var b = box[k], i = order.indexOf(k);
      if (k === 'lane') return;
      b.g.setAttribute('class', i < 0 ? 'is-dim' : '');
      b.shape.style.fill = i < 0 ? '' : V.tint('c2', 14);
      b.shape.style.stroke = i < 0 ? '' : V.css('c2');
      V.clear(b.badge);
      if (i < 0) return;
      V.el('circle', { cx: (b.x0 + b.u0) / 2, cy: mid(b), r: R, 'stroke-width': 1.75, style: { fill: V.css('viz-card'), stroke: V.css('c2') } }, b.badge);
      V.text(b.badge, (b.x0 + b.u0) / 2, mid(b) + 4, String(i + 1), { 'text-anchor': 'middle', class: 'k-t-strong' });
    });
    order.forEach(function (k, i) { if (i) link(box[order[i - 1]], box[k], order[i - 1], k); });
    parts.textContent = order.length + ' / 8';
    question.replaceChildren(V.ui.text(fig, 'q' + (now + 1)));
    fig.querySelectorAll('[data-pass]').forEach(function (n) { n.setAttribute('aria-pressed', String(+n.dataset.pass === now)); });
  }
  fig.querySelectorAll('[data-pass]').forEach(function (n) { n.addEventListener('click', function () { now = +n.dataset.pass; paint(); }); });
  build();
  V.onResize(stage, build);
  V.hold(fig.querySelector('.k-readouts'), { q: V.ui.text(fig, 'q2').textContent });
});
