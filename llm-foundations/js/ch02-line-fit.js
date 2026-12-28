/* ch02-line-fit.js — "Gradient descent khớp một đường thẳng" (chương 02, mục #line-fit).
   Dữ liệu (1, 2.1), (2, 3.9), (3, 6.2), (4, 7.8); ŷ = w·x + b; L = mean((ŷ − y)²);
   ∂L/∂w = mean(2(ŷ − y)x), ∂L/∂b = mean(2(ŷ − y)); cập nhật đồng thời. Xuất phát w = b = 0; tối đa 300 bước. Mở ra ở bước 1; Reset về bước 0.
   Trái theo hình mini line-fit: 4 điểm ngọc, đường hiện tại c2 có dải nhạt ± √loss (sai số điển hình), đoạn xám = sai số từng điểm, nét đứt = đường tốt nhất.
   Phải theo mini function: loss theo bước, trục dọc log10, có vùng tô, điểm hiện tại có quầng, V.refLine = loss nhỏ nhất. Bấm Step thì đường quay dần 0,28 giây.
   Kiểm (data/02-learning.json): η = 0.05 → L 29.725 → 0.862 → 0.075; bước 10: 0.046; bước 200: 0.021. OLS: w = 1.94, b = 0.15. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-line-fit');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Step', act: 'step', attrs: { class: 'k-btn k-btn--sm k-btn--primary' } }, { label: '+10', act: 'step10' },
      { label: 'Play', act: 'play', pressed: false }, { label: 'Best fit', act: 'best', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [
      ['div.k-controls', ['div.k-control', ['span.k-control__label', 'Learning rate η'],
        ['div', ['div.k-btn-group', { role: 'group', 'aria-label': 'Learning rate' }].concat([0.01, 0.05, 0.1].map(function (v) {
          return ['button.k-btn.k-btn--sm', { type: 'button', 'data-lfeta': v, 'aria-pressed': String(v === 0.05) }, String(v)];
        }))]]],
      V.ui.readouts([['n', 'Step'], ['w', 'w'], ['b', 'b'], ['loss', 'Loss (MSE)'], ['gw', '∂L/∂w'], ['gb', '∂L/∂b']])
    ]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var X = [1, 2, 3, 4], Y = [2.1, 3.9, 6.2, 7.8], BEST = [1.94, 0.15], MAX = 300;
  var st = { eta: 0.05, w: 0, b: 0, n: 0, hist: [], best: false };

  function evalAt(w, b) {
    var L = 0, gw = 0, gb = 0;
    X.forEach(function (x, i) { var e = w * x + b - Y[i]; L += e * e; gw += 2 * e * x; gb += 2 * e; });
    return { L: L / 4, gw: gw / 4, gb: gb / 4 };
  }
  function fmt(v, d) {
    if (!isFinite(v)) return '∞';
    var s = Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v;
    return (s < 0 ? '−' : '') + Math.abs(s).toFixed(d);
  }

  var boxD = Kit.h('div'), boxL = Kit.h('div'), H = 270;
  var pD = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, 'Data and current line'), boxD]);
  var pL = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, 'Loss vs. step (log scale)'), boxL]);
  stage.appendChild(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [pD, pL]));
  V.legend(pD, [{ label: 'data', kind: 'dot', color: 'c1' }, { label: 'line ± √loss', kind: 'area', color: 'c2' }, { label: 'error', kind: 'line', color: 'viz-ink' }, { label: 'best fit', kind: 'dash', color: 'viz-ink' }]);
  V.legend(pL, [{ label: 'loss', kind: 'area', color: 'c1' }, { label: 'current step', kind: 'dot', color: 'c2' }, { label: 'best possible', kind: 'dash', color: 'viz-ink' }]);
  function width() { return V.innerW(boxD, 280, 420); }

  function drawData() {
    var w = pose[0], b = pose[1], svg = V.svg(V.clear(boxD), { w: width(), h: H, minFont: true, label: 'Four data points, the current fitted line and the error of each point' });
    var fr = V.frame(svg, { m: { l: 46, b: 36, t: 10, r: 10 } });
    var x = V.linear([0, 5], [fr.x0, fr.x1]), y = V.linear([-1, 10], [fr.y0, fr.y1]), at = { x: x, y: y, frame: fr };
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'Hours x', yLabel: 'Score y', xTicks: [0, 1, 2, 3, 4, 5], yTicks: [0, 2, 4, 6, 8, 10] });
    var g = V.clip(svg, fr), sd = Math.sqrt(evalAt(w, b).L), P = [[0, b + sd], [5, 5 * w + b + sd], [5, 5 * w + b - sd], [0, b - sd]];
    if (isFinite(sd)) V.el('path', { d: V.path(P, x, y) + 'Z', fill: 'var(--c2)', 'fill-opacity': 0.13 }, g);
    if (st.best) V.boundary(g, [BEST[0], -1, BEST[1]], Object.assign({ color: 'viz-ink', width: 1.5, dash: '6 4' }, at));
    X.forEach(function (xi, i) {
      V.el('line', { x1: x(xi), x2: x(xi), y1: y(Y[i]), y2: y(Kit.clamp(w * xi + b, -1, 10)), stroke: 'var(--viz-ink)', 'stroke-width': 1.25 }, g);
    });
    var now = V.boundary(g, [w, -1, b], Object.assign({ color: 'c2', width: 2.5 }, at));
    X.forEach(function (xi, i) { V.marker(svg, 'dot', x(xi), y(Y[i]), { r: 6, color: 'c1' }); });
    V.label(svg, fr.x1 - 4, fr.y0 - 9, 'ŷ = ' + fmt(st.w, 3) + '·x ' + (st.b < 0 ? '− ' : '+ ') + fmt(Math.abs(st.b), 3), {
      r: 0, prefer: 'w', class: 'k-t-strong k-t-mono', color: 'c2', box: fr,
      segs: now ? [['x1', 'y1', 'x2', 'y2'].map(function (a) { return +now.getAttribute(a); }).concat(2.5)] : []
    });
  }

  function drawLoss() {
    var svg = V.svg(V.clear(boxL), { w: width(), h: H, minFont: true, label: 'Loss after each gradient descent step, logarithmic vertical axis' });
    var fr = V.frame(svg, { m: { l: 52, b: 36, t: 10, r: 14 } });
    var nmax = Math.max(10, st.n);
    var x = V.linear([0, nmax], [fr.x0, fr.x1]), y = V.linear([-2, 2], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'step', yLabel: 'loss', yTicks: [-2, -1, 0, 1, 2], fmtY: function (v) { return ['0.01', '0.1', '1', '10', '100'][v + 2]; } });
    var floor = Math.log10(evalAt(BEST[0], BEST[1]).L), best = V.refLine(svg, floor, { y: y, frame: fr, width: 1.2 });
    var pts = st.hist.map(function (L, k) { return [k, Math.log10(Math.max(L, 1e-3))]; }), last = pts[pts.length - 1];
    if (pts.length > 1) V.line(svg, pts, { x: x, y: y, area: true });
    if (st.n <= 20) pts.slice(0, -1).forEach(function (p) { V.marker(svg, 'dot', x(p[0]), y(p[1]), { r: 3.75, color: 'viz-3' }); });
    var px = x(last[0]), py = y(Kit.clamp(last[1], -2, 2));
    V.marker(svg, 'dot', px, py, { r: 6, color: 'c2', halo: true });
    /* Loss không bao giờ xuống dưới mức tốt nhất, nên chỗ dưới vạch luôn trống cho nhãn. */
    V.label(svg, fr.x0 + fr.w / 2, y(floor), 'best ≈ 0.0205', { r: 0, prefer: 's', class: 'k-t-muted', box: fr, boxes: [{ x: px, y: py, r: 13 }], segs: V.segs(pts, x, y, 2).concat([best.seg]) });
  }

  var pose = [0, 0], run = 0;   // pose: đường đang vẽ (w, b), khác st khi đường còn đang quay tới chỗ mới
  function paint(glide) {
    var from = pose, id = ++run;
    if (glide === true && !V.reduced) V.tween(0, 1, 280, function (t) { if (id === run) { pose = t === 1 ? [st.w, st.b] : [from[0] + (st.w - from[0]) * t, from[1] + (st.b - from[1]) * t]; drawData(); } });
    else { pose = [st.w, st.b]; drawData(); }
    drawLoss();
    var e = evalAt(st.w, st.b);
    out('n').textContent = st.n + ' / ' + MAX;
    out('w').textContent = fmt(st.w, 3);
    out('b').textContent = fmt(st.b, 3);
    out('loss').textContent = fmt(e.L, 3);
    out('gw').textContent = fmt(e.gw, 3);
    out('gb').textContent = fmt(e.gb, 3);
    Kit.$$('[data-act=step], [data-act=step10]', fig).forEach(function (b) { b.disabled = st.n >= MAX; });
  }
  function step(k, quiet) {
    for (var i = 0; i < (k || 1) && st.n < MAX; i++) {
      var e = evalAt(st.w, st.b);
      st.w -= st.eta * e.gw; st.b -= st.eta * e.gb; st.n++;
      st.hist.push(evalAt(st.w, st.b).L);
    }
    if (!quiet) paint();
    return st.n < MAX;
  }
  function reset() { stop(); st.w = 0; st.b = 0; st.n = 0; st.hist = [evalAt(0, 0).L]; paint(); }

  var playBtn = q('[data-act=play]'), acc = 0;
  var loop = V.loop(function (dt) {
    acc += dt; if (acc < 0.12) return; acc = 0;
    if (!step(st.n < 20 ? 1 : 3)) { stop(); return false; }
  }, fig);
  function stop() { loop.stop(); playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Play'; }
  playBtn.addEventListener('click', function () {
    if (loop.running) { stop(); return; }
    if (st.n >= MAX) reset();
    loop.start(); playBtn.setAttribute('aria-pressed', 'true'); playBtn.textContent = 'Pause';
  });
  q('[data-act=step]').addEventListener('click', function () { stop(); step(1, true); paint(true); });
  q('[data-act=step10]').addEventListener('click', function () { stop(); step(10, true); paint(true); });
  q('[data-act=reset]').addEventListener('click', reset);
  var bestBtn = q('[data-act=best]');
  bestBtn.addEventListener('click', function () { st.best = !st.best; bestBtn.setAttribute('aria-pressed', String(st.best)); paint(); });
  Kit.$$('[data-lfeta]', fig).forEach(function (b) {
    b.addEventListener('click', function () {
      st.eta = +b.getAttribute('data-lfeta');
      Kit.$$('[data-lfeta]', fig).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      reset();
    });
  });
  reset();
  step(1);
  V.onResize(boxD, paint, { measure: width });
});
