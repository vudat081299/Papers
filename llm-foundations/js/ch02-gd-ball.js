/* ch02-gd-ball.js — "Gradient descent trên đường cong loss" (chương 02, mục #learning-rate).
   L(w) = (w − 3)², w_{k+1} = w_k − η·2(w_k − 3) ⇔ w_{k+1} − 3 = (1 − 2η)(w_k − 3). Tối đa 30 bước; |w| > 1e4 → "Diverged".
   Khung nhìn tự co giãn quanh 3: nửa bề rộng r ∈ [4, 15] (tối đa w ∈ [−12, 18]), trục L ∈ [0, min(250, r²)], phần vượt bị cắt.
   Kiểm (data/02-learning.json, bảng η): w0 = 0, sau 8 bước: η 0.05 → 1.709; 0.4 → 3.000; 0.9 → 2.497; 1.1 → −9.900. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-gd-ball');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm.k-btn--primary", { "type": "button", "data-act": "step" }, "Step"], ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "play", "aria-pressed": "false" }, "Play"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "Learning rate η ", ["output"] ], ["input.k-range", { "type": "range", "min": "0.01", "max": "1.2", "step": "0.01", "value": "0.05", "data-eta": "" } ] ], ["div.k-control", ["span.k-control__label", "Presets"], ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "0.05", "aria-pressed": "true" }, "0.05"], ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "0.4", "aria-pressed": "false" }, "0.4"], ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "0.9", "aria-pressed": "false" }, "0.9"], ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "1.1", "aria-pressed": "false" }, "1.1"] ] ], ["label.k-control", ["span.k-control__label", "Start w₀ ", ["output"] ], ["input.k-range", { "type": "range", "min": "-5", "max": "10", "step": "0.5", "value": "0", "data-w0": "" } ] ] ], ["dl.k-readouts", ["div", ["dt", "Step k"], ["dd", { "data-k": "k" }, "—"] ], ["div", ["dt", "w_k"], ["dd", { "data-k": "w" }, "—"] ], ["div", ["dt", "L(w_k)"], ["dd", { "data-k": "loss" }, "—"] ], ["div", ["dt", "Gradient 2(w−3)"], ["dd", { "data-k": "grad" }, "—"] ], ["div", ["dt", "Factor 1−2η"], ["dd", { "data-k": "factor" }, "—"] ], ["div", ["dt", "Behaviour"], ["dd", { "data-k": "status" }, "—"] ] ] ] });
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var MAX = 30;
  var L = function (w) { return (w - 3) * (w - 3); };
  var st = { eta: 0.05, w0: 0, trail: [0], diverged: false };

  var plotBox = Kit.h('div');
  var sheet = Kit.h('div', { class: 'k-sheet', style: '--k-sheet-max: 220px; margin-top: var(--s3)' });
  var scroll = Kit.h('div', { class: 'k-sheet__scroll' });
  sheet.appendChild(scroll);
  stage.appendChild(plotBox); stage.appendChild(sheet);

  function fmt(v, d) {
    if (!isFinite(v)) return '∞';
    if (Math.abs(v) >= 1e5) return v.toExponential(2).replace('e+', 'e').replace('-', '−');
    var s = Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v;
    return (s < 0 ? '−' : '') + Math.abs(s).toFixed(d);
  }
  function pt(p, cx, cy, r, color) { return V.el('circle', { cx: cx, cy: cy, r: r, fill: color, stroke: V.colors().surface, 'stroke-width': 2 }, p); }

  function draw() {
    var c = V.colors(), tr = st.trail, wk = tr[tr.length - 1];
    var far = tr.reduce(function (m, w) { return isFinite(w) ? Math.max(m, Math.abs(w - 3)) : m; }, 0);
    var r = Kit.clamp(far * 1.25, 4, 15), ymax = Math.min(250, r * r);
    V.clear(plotBox);
    /* viewBox theo bề rộng thật (320–640) để chữ không bé trên điện thoại. */
    var W = Math.round(Kit.clamp(plotBox.clientWidth || 640, 320, 640)), H = W < 480 ? 260 : 300;
    var svg = V.svg(plotBox, { w: W, h: H, minFont: true, label: 'Parabola L(w) = (w − 3) squared with gradient descent steps' });
    var arrow = V.arrow(svg, { color: c.c2, size: 7, orient: 'auto-start-reverse' });
    var fr = V.frame(svg, { m: { l: 48, b: 36, t: 14, r: 14 } });
    var x = V.linear([3 - r, 3 + r], [fr.x0, fr.x1]), y = V.linear([0, ymax], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'w', yLabel: 'L(w)' });
    var g = V.clip(svg, fr);
    V.line(g, V.fn(L, [3 - r, 3 + r], 200), { x: x, y: y, area: true, y0: 0 });
    V.el('line', { x1: x(3), x2: x(3), y1: fr.y0, y2: fr.y1, stroke: c.ink4, 'stroke-dasharray': '3 4' }, g);
    V.text(g, x(3) + 4, fr.y1 + 12, 'min at w = 3', { class: 'k-t-muted' });
    // mũi tên cong giữa các bước
    var vis = function (w) { return isFinite(w) && w >= 3 - r && w <= 3 + r && L(w) <= ymax; };
    for (var i = 1; i < tr.length; i++) {
      var a = tr[i - 1], b = tr[i];
      if (!vis(a) || !vis(b)) continue;
      var x1 = x(a), y1 = y(L(a)), x2 = x(b), y2 = y(L(b));
      var mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 18 - Math.abs(x2 - x1) * 0.12;
      V.el('path', { d: 'M' + x1 + ',' + y1 + ' Q' + mx + ',' + my + ' ' + x2 + ',' + y2, fill: 'none', stroke: c.c2, 'stroke-width': 1.4,
        opacity: 0.35 + 0.65 * i / tr.length, 'marker-end': arrow }, g);
    }
    tr.forEach(function (w, i) { if (vis(w) && i < tr.length - 1) pt(g, x(w), y(L(w)), 3.5, c.c2); });
    if (vis(wk)) {
      var s = 2 * (wk - 3), d = r * 0.28;
      V.line(g, [[wk - d, L(wk) - s * d], [wk + d, L(wk) + s * d]], { x: x, y: y, color: c.c1, width: 1.6 });
      pt(g, x(wk), y(L(wk)), 7, c.c2);
    } else {
      V.text(svg, (fr.x0 + fr.x1) / 2, fr.y1 + 28, st.diverged ? 'Diverged — w ran off to ' + fmt(wk, 0) : 'Current point is off the chart (w = ' + fmt(wk, 2) + ')', { 'text-anchor': 'middle', class: 'k-t-strong' });
    }
    // bảng
    var rows = tr.map(function (w, k) {
      return Kit.h('tr', { class: k === tr.length - 1 ? 'is-hl' : null }, [k, fmt(w, 3), fmt(L(w), 3), fmt(2 * (w - 3), 3)].map(function (t) { return Kit.h('td', { class: 'num' }, String(t)); }));
    });
    V.clear(scroll);
    scroll.appendChild(Kit.h('table', { class: 'k-table k-table--compact' }, [
      Kit.h('thead', null, Kit.h('tr', null, ['k', 'w_k', 'L(w_k)', 'gradient 2(w_k − 3)'].map(function (t) { return Kit.h('th', { class: 'num' }, t); }))),
      Kit.h('tbody', null, rows)
    ]));
    scroll.scrollTop = scroll.scrollHeight;
    // readouts
    var f = 1 - 2 * st.eta;
    out('k').textContent = (tr.length - 1) + ' / ' + MAX;
    out('w').textContent = fmt(wk, 3);
    out('loss').textContent = fmt(L(wk), 3);
    out('grad').textContent = fmt(2 * (wk - 3), 3);
    out('factor').textContent = fmt(f, 2);
    out('status').textContent = tr[0] === 3 ? 'Already at the minimum' : st.diverged ? 'Diverged' : Math.abs(f) < 1e-9 ? 'Lands on 3 in one step' : Math.abs(f) > 1 + 1e-9 ? 'Diverging (|factor| > 1)'
      : Math.abs(Math.abs(f) - 1) < 1e-9 ? (f < 0 ? 'Bouncing forever (factor −1)' : 'Not moving') : f < 0 ? 'Oscillating, converging' : 'Converging one-sided';
    stepBtn.disabled = tr.length - 1 >= MAX || st.diverged;
  }

  function step() {
    var tr = st.trail;
    if (tr.length - 1 >= MAX || st.diverged) return false;
    var w = tr[tr.length - 1], nw = w - st.eta * 2 * (w - 3);
    tr.push(nw);
    if (Math.abs(nw) > 1e4) st.diverged = true;
    draw();
    return tr.length - 1 < MAX && !st.diverged;
  }
  function reset() { stop(); st.trail = [st.w0]; st.diverged = false; draw(); }

  var stepBtn = q('[data-act=step]'), playBtn = q('[data-act=play]');
  var acc = 0;
  var loop = V.loop(function (dt) { acc += dt; if (acc < 0.5) return; acc = 0; if (!step()) { stop(); return false; } });
  function stop() { loop.stop(); playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Play'; }
  playBtn.addEventListener('click', function () {
    if (loop.running) { stop(); return; }
    if (st.trail.length - 1 >= MAX || st.diverged) reset();
    acc = 0.5; loop.start(); playBtn.setAttribute('aria-pressed', 'true'); playBtn.textContent = 'Pause';
  });
  stepBtn.addEventListener('click', function () { stop(); step(); });
  q('[data-act=reset]').addEventListener('click', reset);

  var presets = Kit.$$('[data-preset]', fig);
  var ready = false;
  var etaCtl = V.bind(q('input[data-eta]'), function (v) {
    st.eta = Math.round(v * 100) / 100;
    presets.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-preset') === st.eta)); });
    if (ready) reset();
  }, { fmt: function (v) { return v.toFixed(2); } });
  presets.forEach(function (b) { b.addEventListener('click', function () { etaCtl.set(+b.getAttribute('data-preset')); }); });
  V.bind(q('input[data-w0]'), function (v) { st.w0 = v; if (ready) reset(); }, { fmt: function (v) { return v.toFixed(1); } });
  ready = true;
  V.onTheme(draw);
  reset();
  V.onResize(plotBox, draw, { key: function (w) { return Math.round(Kit.clamp(w, 320, 640) / 16); } });
});
