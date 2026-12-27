/* Người say (p = 0.5) và người có hướng (p = 0.6): mỗi người đi 400 bước, mỗi bước tiến hoặc lùi một ô. Vẽ 12 người mỗi nhóm; quãng đường trung bình tính trên 2,000 người mỗi nhóm. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-walk'), WALK = { n: 400, pDir: 0.6, shown: 12, stat: 2000 }, paths = [];
  if (!fig) return;
  V.ui(fig, { head: [V.ui.btns([{ label: 'Chạy lại', act: 'run' }])] });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(Kit.h('div')), out = Kit.h('p', { class: 'k-control__hint k-mb-0', 'aria-live': 'polite' });
  out.appendChild(V.ui.text(fig, 'run'));
  V.legend(stage, [{ label: 'không hướng, 50/50', kind: 'line', color: 'viz-mute' }, { label: 'có hướng, 60/40', kind: 'line', color: 'c1' }]);
  stage.appendChild(out);
  function walk(p, keep) {
    var x = 0, pts = [[0, 0]];
    for (var i = 1; i <= WALK.n; i++) { x += Math.random() < p ? 1 : -1; if (keep && i % 4 === 0) pts.push([i, Kit.clamp(x, -50, 120)]); }
    return keep ? pts : Math.abs(x);
  }
  function mean(p) { for (var i = 0, a = 0; i < WALK.stat; i++) a += walk(p); return a / WALK.stat; }
  function draw() {
    V.clear(box);
    var s = V.svg(box, { w: V.innerW(box, 256, 900), h: 290, minFont: true, label: V.ui.text(fig, 'label').textContent });
    var f = V.frame(s, { m: { t: 12, r: 14, b: 40, l: 54 } }), x = V.linear([0, WALK.n], [f.x0, f.x1]), y = V.linear([-50, 120], [f.y0, f.y1]);
    V.axes(s, { x: x, y: y, frame: f, xTicks: [0, 100, 200, 300, 400], yTicks: [-50, 0, 50, 100], xLabel: 'bước', yLabel: 'cách vạch xuất phát' });
    V.el('line', { x1: f.x0, x2: f.x1, y1: y(0), y2: y(0), stroke: V.css('viz-ink'), 'stroke-width': 1.25 }, s);
    paths.forEach(function (k) { V.el('path', { d: V.path(k.pts, x, y), fill: 'none', stroke: V.css(k.dir ? 'c1' : 'viz-mute'), 'stroke-width': 1.4, 'stroke-opacity': .75, 'stroke-linejoin': 'round' }, s); });
  }
  function run() {
    paths = [];
    [0.5, WALK.pDir].forEach(function (p, dir) { for (var j = 0; j < WALK.shown; j++) paths.push({ dir: dir, pts: walk(p, true) }); });
    [0.5, WALK.pDir].forEach(function (p, i) { out.querySelectorAll('b')[i].textContent = V.fmt(mean(p), 1); });
    draw();
  }
  fig.querySelector('[data-act=run]').addEventListener('click', run);
  run();
  V.onResize(box, draw);
});
