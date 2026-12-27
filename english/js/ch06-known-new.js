/* english/js/ch06-known-new.js — cùng bốn câu, hai thứ tự: đầu câu móc được hay không móc được vào câu trước (viz-known-new).
   Mỗi câu: [khoá lời, kiểu]; old: đã gặp ở câu trước, new: lần đầu gặp. Lời: trường texts trong data/06-clear-paragraphs.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-known-new');
  if (!fig) return;
  var SET = {
    b: [[['b1'], ['b1-new', 'new']], [['b2-new', 'new'], ['b2']], [['b3-new', 'new'], ['b3']], [['b4-new', 'new'], ['b4']]],
    l: [[['l1'], ['l1-new', 'new']], [['l2-old', 'old'], ['l2'], ['l2-new', 'new']], [['l3-old', 'old'], ['l3'], ['l3-new', 'new']], [['l4-old', 'old'], ['l4']]]
  };
  var COLOR = { old: 'c1', 'new': 'c2' }, ROW = 72, BOX = 30;
  V.ui(fig, {
    head: [['div.k-btn-group', { role: 'group', 'aria-label': 'Version' },
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-set': 'b', 'aria-pressed': 'true' }, 'Broken chain'],
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-set': 'l', 'aria-pressed': 'false' }, 'Linked chain']]],
    ui: [V.ui.readouts([['links', 'Links']])]
  });
  var stage = fig.querySelector('[data-stage]'), links = fig.querySelector('[data-k=links]'), now = 'b';
  var ctx = document.createElement('canvas').getContext('2d');
  var text = function (k) { return V.ui.text(fig, k).textContent; };

  function draw() {
    var W = V.innerW(stage), narrow = W < 520, size = narrow ? 14 : 16, gap = narrow ? 5 : 8, pad = narrow ? 6 : 8, left = narrow ? 14 : 24, family = getComputedStyle(stage).fontFamily, linked = now === 'l', ends = [], starts = [];
    V.clear(stage);
    var svg = V.svg(stage, { w: W, h: SET[now].length * ROW - 24, label: text('svg-' + now) }), wires = V.el('g', null, svg);
    function wide(s, bold) { ctx.font = (bold ? 650 : 400) + ' ' + size + 'px ' + family; return ctx.measureText(s).width; }
    function measure(row) { return row.map(function (p) { var s = text(p[0]); return { s: s, kind: p[1], w: wide(s, p[1]) + (p[1] ? pad * 2 : 0) }; }); }
    function fits(row) { return measure(row).reduce(function (a, p) { return a + p.w + gap; }, left) <= W; }
    while (size > 11 && !SET.l.concat(SET.b).every(fits)) size -= 0.5;        // hai bản dùng chung một cỡ chữ
    SET[now].forEach(function (row, i) {
      var y = i * ROW + 24, parts = measure(row), x = left;
      V.text(svg, 0, y + 5, String(i + 1), { class: 'k-t-mono' });
      parts.forEach(function (p, j) {
        if (p.kind) {
          V.el('rect', { x: x, y: y - BOX / 2, width: p.w, height: BOX, rx: 6, 'stroke-width': 1.25, 'stroke-dasharray': p.kind === 'new' ? '4 3' : null, style: { fill: V.tint(COLOR[p.kind], 14), stroke: V.css(COLOR[p.kind]) } }, svg);
        }
        V.text(svg, x + (p.kind ? pad : 0), y + 5, p.s, { class: p.kind ? 'k-t-strong' : null, style: 'font-size:' + size + 'px' });
        if (p.kind && j === 0) starts[i] = x + Math.min(p.w / 2, 60);
        if (j === parts.length - 1) {
          ends[i] = p.kind ? x + p.w / 2 : x + p.w - 14;
          if (p.kind) V.text(svg, x + p.w + 2, y + 5, '.', { style: 'font-size:' + size + 'px' });
        }
        x += p.w + gap;
      });
    });
    for (var i = 0; i < SET[now].length - 1; i++) {
      var y0 = i * ROW + 24 + BOX / 2 + 3, y1 = (i + 1) * ROW + 24 - BOX / 2 - 3;
      V.bez(wires, ends[i], y0, starts[i + 1], y1, linked ? { vertical: true, head: true, color: 'c1', width: 2 } : { vertical: true, color: 'danger', dash: '4 4', width: 1.6 });
      if (!linked) {
        var mx = (ends[i] + starts[i + 1]) / 2, my = (y0 + y1) / 2;
        V.el('circle', { cx: mx, cy: my, r: 10, 'stroke-width': 1.5, style: { fill: V.css('viz-card'), stroke: V.css('danger') } }, wires);
        V.el('path', { d: 'M' + (mx - 3.5) + ',' + (my - 3.5) + 'l7,7m0,-7l-7,7', fill: 'none', 'stroke-width': 1.75, 'stroke-linecap': 'round', style: { stroke: V.css('danger') } }, wires);
      }
    }
    V.legend(stage, [{ label: 'New to the reader', kind: 'masked', color: 'c2' }, { label: 'Already known', kind: 'box', color: 'c1' }]);
    links.textContent = (linked ? 3 : 0) + ' / 3';
  }
  fig.querySelectorAll('[data-set]').forEach(function (b) {
    b.addEventListener('click', function () {
      now = b.dataset.set;
      fig.querySelectorAll('[data-set]').forEach(function (n) { n.setAttribute('aria-pressed', String(n === b)); });
      draw();
    });
  });
  draw();
  V.onResize(stage, draw);
});
