/* demo/viz-demo.js — JS của các mẫu trong kit.html: hình tương tác, ô chọn, stepper nối với flow. Chỉ trang mẫu dùng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  var V = Kit.viz;

  /* 0. Dropdown: giá trị của hai <select>, mục menu vừa chọn */
  var ddOut = document.querySelector('[data-demo-out]');
  var selM = document.querySelector('select[name=model]'), selP = document.querySelector('select[name=precision]');
  function showDd(extra) { ddOut.textContent = selM.value + ' · ' + selP.value + (extra ? ' · menu: ' + extra : ''); }
  selM.addEventListener('change', function () { showDd(); });
  selP.addEventListener('change', function () { showDd(); });
  Kit.on('menu', function (d) { showDd(d.value); });

  /* 1. Gradient descent trên L(w) = w² */
  var fig = document.getElementById('viz-gd'), stage = fig.querySelector('[data-stage]');
  var lr = 0.1, w = 2.6, n = 0, trail = [w];
  var out = function (k) { return fig.querySelector('[data-k="' + k + '"]'); };
  function draw() {
    V.clear(stage);
    /* Vẽ theo bề rộng thật của sân khấu (trừ lề 2 × 12px): viewBox = px màn hình nên chữ 11px vẫn là 11px trên điện thoại. */
    var W = Math.round(Math.max(200, Math.min(600, stage.clientWidth - 24 || 600)));
    var svg = V.svg(stage, { w: W, h: W < 420 ? 220 : 260, label: 'Parabola L(w) = w squared with gradient descent steps' });
    var f = V.frame(svg, { m: { l: 40, b: 34 } });
    var x = V.linear([-3, 3], [f.x0, f.x1]), y = V.linear([0, 9], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xLabel: 'w', yLabel: 'Loss' });
    V.line(svg, V.fn(function (t) { return t * t; }, [-3, 3]), { x: x, y: y, area: true, y0: 0 });
    var pts = trail.filter(function (t) { return Math.abs(t) <= 3; }).map(function (t) { return [t, t * t]; });
    if (pts.length > 1) V.line(svg, pts, { x: x, y: y, color: V.colors().c2, width: 1.5, dash: '4 4' });
    pts.forEach(function (p, i) { V.circle(svg, x(p[0]), y(p[1]), { r: i === pts.length - 1 ? 6 : 3.5, color: V.colors().c2 }); });
    out('n').textContent = n; out('w').textContent = V.fmt(w, 3); out('loss').textContent = Math.abs(w) > 1e6 ? '∞' : V.fmt(w * w, 4);
  }
  function step() { w = w - lr * 2 * w; n++; trail.push(w); if (trail.length > 40) trail.shift(); draw(); return Math.abs(w) > 1e-3 && Math.abs(w) < 50 && n < 200; }
  function reset() { w = 2.6; n = 0; trail = [w]; loop.stop(); play.textContent = 'Play'; draw(); }
  var acc = 0, play = fig.querySelector('[data-act=play]');
  var loop = V.loop(function (dt) { acc += dt; if (acc < 0.35) return; acc = 0; if (!step()) { play.textContent = 'Play'; return false; } });
  V.bind(fig.querySelector('[data-lr]'), function (v) { lr = v; reset(); }, { fmt: function (v) { return v.toFixed(2); } });
  fig.querySelector('[data-act=step]').addEventListener('click', step);
  fig.querySelector('[data-act=reset]').addEventListener('click', reset);
  play.addEventListener('click', function () { loop.toggle(); play.textContent = loop.running ? 'Pause' : 'Play'; });
  V.onTheme(draw);
  V.onResize(stage, draw);

  /* 2. Attention heatmap + bars */
  var fa = document.getElementById('viz-attn'), st = fa.querySelector('[data-stage]');
  var toks = ['The', 'cat', 'sat', 'down'];
  var S = [[2.0, 0.2, 0.1, 0.0], [0.6, 2.2, 0.4, 0.1], [0.3, 1.8, 1.2, 0.2], [0.1, 0.9, 1.6, 1.0]];
  var masked = function (row, i) { return row.map(function (s, j) { return j <= i ? s : -Infinity; }); };
  function weights(t) { return S.map(function (row, i) { return V.softmax(masked(row, i), t); }); }
  var hmBox = Kit.h('div'), barBox = Kit.h('div'), temp = 1, hm, bars;
  st.appendChild(hmBox); st.appendChild(barBox);
  /* Dựng lại theo bề rộng thật (ô heatmap ≤ 52, thanh ≤ 560 đơn vị) để chữ không bị thu nhỏ dưới 11px trên điện thoại. */
  function buildAttn() {
    var Wd = Math.max(200, hmBox.clientWidth || 560), W = weights(temp);
    V.clear(hmBox); V.clear(barBox);
    hm = V.heatmap(hmBox, W, { rows: toks, cols: toks, min: 0, max: 1, values: true, cell: Math.min(52, Math.floor((Wd - 74) / 4)), maxW: 300, label: 'Causal attention weights' });
    bars = V.bars(barBox, W[3], { labels: toks, max: 1, w: Math.min(560, Wd), labelW: Wd < 400 ? 64 : 110, label: 'Attention of the last token' });
  }
  buildAttn();
  V.bind(fa.querySelector('[data-temp]'), function (t) { temp = t; var W = weights(t); hm.update(W); bars.update(W[3]); }, { fmt: function (v) { return v.toFixed(1); } });
  V.onResize(hmBox, buildAttn, { key: function (w) { return Math.round(Math.min(560, w) / 16); } });

  /* 2b. Matrix + arcs + masked heatmap */
  var fm = document.getElementById('viz-matrix'), sm = fm.querySelector('[data-stage]');
  var tk = ['A', 'B', 'C'], Qm = [[1, 0], [0, 1], [1, 1]], Km = [[1, 0], [0, 2], [1, 1]], sel = 2;
  var pan = Kit.h('div', { class: 'k-viz__panels' }); sm.appendChild(pan);
  var p1 = Kit.h('div', { class: 'k-viz__panel' }), p2 = Kit.h('div', { class: 'k-viz__panel' }), p3 = Kit.h('div', { class: 'k-viz__panel' });
  pan.appendChild(p1); pan.appendChild(p2); sm.appendChild(p3);
  function wts() { return Qm.map(function (q, i) { var w = V.softmax(Km.map(function (k, j) { return j <= i ? V.dot(q, k) / Math.SQRT2 : -Infinity; })); return w.map(function (x, j) { return j <= i ? x : null; }); }); }
  var hmm = V.heatmap(p2, wts(), { rows: tk, cols: tk, min: 0, max: 1, values: true, cell: 44, maxW: 220, label: 'Masked weights' });
  var ar = V.arcs(p3, tk, { gap: 90, h: 130, maxW: 360, label: 'Arcs' });
  function upd() { var W = wts(); hmm.update(W); hmm.focus(sel); ar.update(sel, W[sel], { values: true }); }
  V.matrix(p1, Qm, { name: 'Q', rows: tk, cols: ['d1', 'd2'], editable: true, step: 0.5, onChange: function (m) { Qm = m; upd(); } });
  ar.onPick(function (i) { sel = i; upd(); });
  upd();

  /* 2c. Log scale + minor ticks, compact numbers, clip, arrow, halo, grouped bars, onResize */
  var fl = document.getElementById('viz-helpers-demo'), sl = fl.querySelector('[data-stage]');
  var pl = Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }); sl.appendChild(pl);
  var pA = Kit.h('div', { class: 'k-viz__panel' }), pB = Kit.h('div', { class: 'k-viz__panel' }); pl.appendChild(pA); pl.appendChild(pB);
  var alpha = 0.076, logN = 9, Lp = function (n) { return Math.pow(8.8e13 / n, alpha); };
  function drawHelpers() {
    V.clear(pA); V.clear(pB);
    var c = V.colors(), n = Math.pow(10, logN);
    var svg = V.svg(pA, { w: 360, h: 240, label: 'Power law L(N) on log-log axes' });
    var f = V.frame(svg, { m: { l: 40, b: 36, t: 12, r: 12 } });
    var x = V.log([1e6, 1e12], [f.x0, f.x1]), y = V.log([1, 6], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: x.ticks().filter(function (v, i) { return i % 2 === 0; }), yTicks: [1, 2, 3, 4, 6], fmtX: V.compact, xMinor: true, grid: 'both', xLabel: 'N (log scale)', yLabel: 'L (log)' });
    V.line(V.clip(svg, f), V.fn(function (t) { return Lp(Math.pow(10, t)); }, [5, 13]).map(function (p) { return [Math.pow(10, p[0]), p[1]]; }), { x: x, y: y, color: c.c1, width: 2.5 });
    var px = x(n), py = y(Lp(n));
    V.circle(svg, px, py, { r: 5, color: c.c2 });
    V.el('line', { x1: px + 40, y1: py - 34, x2: px + 7, y2: py - 6, stroke: c.c2, 'stroke-width': 1.5, 'marker-end': V.arrow(svg, { color: c.c2 }) }, svg);
    V.text(svg, px + 42, py - 38, 'N = ' + V.compact(n), { class: 'k-t-strong k-t-halo' });
    var svgB = V.svg(pB, { w: 360, h: 240, label: 'Grouped bars: two series for four groups' });
    var fb = V.frame(svgB, { m: { l: 36, b: 28, t: 12, r: 8 } }), yb = V.linear([0, 0.6], [fb.y0, fb.y1]), band = V.band(4, [fb.x0, fb.x1], 0.25);
    V.axes(svgB, { x: V.linear([0, 1], [fb.x0, fb.x1]), y: yb, frame: fb, xTicks: [], yTicks: [0, 0.2, 0.4, 0.6] });
    V.groupedBars(svgB, [[0.4, 0.15], [0.3, 0.25], [0.2, 0.55], [0.1, 0.05]], { band: band, y: yb });
    ['A', 'B', 'C', 'D'].forEach(function (t, i) { V.text(svgB, band.center(i), fb.y0 + 16, t, { 'text-anchor': 'middle', class: 'k-t-strong' }); });
    fl.querySelector('[data-k=n]').textContent = V.compact(n);
    fl.querySelector('[data-k=l]').textContent = V.fmt(Lp(n), 3);
  }
  V.bind(fl.querySelector('[data-logn]'), function (v) { logN = v; drawHelpers(); }, { fmt: function (v) { return V.compact(Math.pow(10, v)); } });
  Kit.$$('[data-a]', fl).forEach(function (b) {
    b.addEventListener('click', function () {
      alpha = +b.getAttribute('data-a');
      Kit.$$('[data-a]', fl).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      drawHelpers();
    });
  });
  drawHelpers();
  V.onTheme(drawHelpers);
  V.onResize(pA, drawHelpers);

  /* 3. Stepper ↔ flow */
  var flow = Kit.$$('#demo-flow > li');
  function hl(i) { flow.forEach(function (li, k) { li.classList.toggle('is-on', k === i); }); }
  Kit.on('step', function (d) { if (d.el.id === 'demo-stepper') hl(d.index); });
  hl(0);
});
