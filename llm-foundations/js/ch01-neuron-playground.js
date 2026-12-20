/* ch01-neuron-playground.js — "Neuron playground" (chương 01, mục #one-neuron).
   3 input bật/tắt (0/1), 3 weight + bias kéo được, chọn activation → z = w·x + b, f(z).
   Trái: sơ đồ một neuron (độ dày mũi tên ∝ |w|, c1 = weight dương, c2 = weight âm). Phải: đồ thị f trên z ∈ [−6, 6] + chấm tại (z, f(z)).
   Kiểm (data/01-neural-network.json, viz neuron-playground): mặc định z = −0.10, σ = 0.475; tắt x3 → z = 0.80, σ = 0.690. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-neuron-playground');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["div.k-control", ["span.k-control__label", "Inputs (tap to switch 0 / 1)"], ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-x": "0", "aria-pressed": "true" }, "x₁ Sunny"], ["button.k-btn.k-btn--sm", { "type": "button", "data-x": "1", "aria-pressed": "true" }, "x₂ Friend"], ["button.k-btn.k-btn--sm", { "type": "button", "data-x": "2", "aria-pressed": "true" }, "x₃ Exam"] ] ], ["label.k-control", ["span.k-control__label", "Activation"], ["select.k-select", { "data-fn": "" }, ["option", { "value": "sigmoid", "selected": "" }, "sigmoid"], ["option", { "value": "relu" }, "ReLU"], ["option", { "value": "step" }, "step (z > 0 → 1)"], ["option", { "value": "none" }, "none (identity)"] ] ] ], ["div.k-viz__dock", ["div.k-controls", { "style": "grid-template-columns: repeat(2, minmax(0, 1fr))" }, ["label.k-control", ["span.k-control__label", "w₁ (sunny) ", ["output"] ], ["input.k-range", { "type": "range", "min": "-2", "max": "2", "step": "0.1", "value": "0.6", "data-w": "0" } ] ], ["label.k-control", ["span.k-control__label", "w₂ (friend) ", ["output"] ], ["input.k-range", { "type": "range", "min": "-2", "max": "2", "step": "0.1", "value": "0.4", "data-w": "1" } ] ], ["label.k-control", ["span.k-control__label", "w₃ (exam) ", ["output"] ], ["input.k-range", { "type": "range", "min": "-2", "max": "2", "step": "0.1", "value": "-0.9", "data-w": "2" } ] ], ["label.k-control", ["span.k-control__label", "Bias b ", ["output"] ], ["input.k-range", { "type": "range", "min": "-2", "max": "2", "step": "0.1", "value": "-0.2", "data-b": "" } ] ] ] ], ["dl.k-readouts", ["div", ["dt", "Weighted sum"], ["dd", { "data-k": "sum" }, "—"] ], ["div", ["dt", "z"], ["dd", { "data-k": "z" }, "—"] ], ["div", ["dt", "f(z)"], ["dd", { "data-k": "fz" }, "—"] ], ["div", ["dt", "Decision"], ["dd", { "data-k": "dec" }, "—"] ] ] ] });
  var V = Kit.viz;
  /* Chấm tròn. Không dùng V.dot: numeric.js (V.dot = tích vô hướng) nạp sau plot-line.js và ghi đè. */
  function pt(p, cx, cy, o) { return V.el('circle', { cx: cx, cy: cy, r: o.r || 5, fill: o.color, stroke: V.colors().surface, 'stroke-width': 2 }, p); }
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var W0 = [0.6, 0.4, -0.9], B0 = -0.2;
  var NAMES = ['Sunny', 'Friend', 'Exam'];
  var st = { x: [1, 1, 1], w: W0.slice(), b: B0, fn: 'sigmoid' };

  var FN = {
    sigmoid: { f: function (z) { return 1 / (1 + Math.exp(-z)); }, y: [-0.1, 1.1], thr: 0.5, name: 'σ(z)', fn: 'σ' },
    relu: { f: function (z) { return Math.max(0, z); }, y: [-1, 6], thr: 0, name: 'ReLU(z)', fn: 'ReLU' },
    step: { f: function (z) { return z > 0 ? 1 : 0; }, y: [-0.1, 1.1], thr: 0.5, name: 'step(z)', fn: 'step' },
    none: { f: function (z) { return z; }, y: [-6, 6], thr: 0, name: 'f(z) = z', fn: 'identity' }
  };

  var panels = Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
  var pN = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, 'One neuron'));
  var pF = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, 'Activation f(z)'));
  panels.appendChild(pN); panels.appendChild(pF);
  var eq = Kit.h('p', { class: 'k-mono', style: 'margin: var(--s3) 0 0; font-size: 13px; overflow-wrap: anywhere;' });
  stage.appendChild(panels); stage.appendChild(eq);
  var boxN = Kit.h('div'), boxF = Kit.h('div');
  pN.appendChild(boxN); pF.appendChild(boxF);

  function f1(v) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(1); }
  function f2(v) { var s = Math.abs(v) < 0.005 ? 0 : v; return (s < 0 ? '−' : '') + Math.abs(s).toFixed(2); }
  function f3(v) { var s = Math.abs(v) < 0.0005 ? 0 : v; return (s < 0 ? '−' : '') + Math.abs(s).toFixed(3); }
  function zOf() { return st.w[0] * st.x[0] + st.w[1] * st.x[1] + st.w[2] * st.x[2] + st.b; }

  function drawNeuron(z, a) {
    V.clear(boxN);
    var c = V.colors();
    var svg = V.svg(boxN, { w: 380, h: 250, minFont: true, label: 'Diagram of one neuron: three inputs with weighted arrows, a bias, and the output' });
    var cx = 250, cy = 112, r = 34;
    var ys = [40, 112, 184];
    ys.forEach(function (y, i) {
      var on = st.x[i] === 1, w = st.w[i];
      var col = w >= 0 ? c.c1 : c.c2;
      var x0 = 96, ang = Math.atan2(cy - y, cx - x0), ex = cx - r * Math.cos(ang), ey = cy - r * Math.sin(ang);
      V.el('line', { x1: x0, y1: y, x2: ex, y2: ey, stroke: col, 'stroke-width': 1 + 3.5 * Math.abs(w), 'stroke-linecap': 'round',
        'stroke-dasharray': on ? null : '5 5', opacity: on ? 1 : 0.35 }, svg);
      var mx = x0 + (ex - x0) * 0.42, my = y + (ey - y) * 0.42 - 10;
      V.text(svg, mx, my, 'w=' + f1(w), { 'text-anchor': 'middle', class: 'k-t-mono', style: { fill: col, paintOrder: 'stroke', stroke: c.bg, strokeWidth: '3px' } });
      var g = V.el('g', { class: 'k-hot', tabindex: 0, role: 'button', 'aria-label': 'Toggle input x' + (i + 1) + ' (' + NAMES[i] + ')' }, svg);
      V.el('rect', { x: 8, y: y - 19, width: 88, height: 38, rx: 7, fill: on ? c.surface2 : c.surface, stroke: on ? c.ink3 : c.line, 'stroke-width': 1.2 }, g);
      V.text(g, 52, y - 3, 'x' + (i + 1) + ' = ' + st.x[i], { 'text-anchor': 'middle', class: 'k-t-strong k-t-mono' });
      V.text(g, 52, y + 12, NAMES[i], { 'text-anchor': 'middle', class: 'k-t-muted' });
      function tog() { setX(i, st.x[i] ? 0 : 1); }
      g.addEventListener('click', tog);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
    });
    // bias
    var bc = st.b >= 0 ? c.c1 : c.c2;
    V.el('line', { x1: cx, y1: 222, x2: cx, y2: cy + r, stroke: bc, 'stroke-width': 1 + 3.5 * Math.abs(st.b), 'stroke-linecap': 'round' }, svg);
    V.el('rect', { x: cx - 44, y: 214, width: 88, height: 30, rx: 7, fill: c.surface, stroke: c.line }, svg);
    V.text(svg, cx, 234, 'b = ' + f1(st.b), { 'text-anchor': 'middle', class: 'k-t-mono', style: { fill: bc } });
    // neuron
    V.el('circle', { cx: cx, cy: cy, r: r, fill: c.surface, stroke: c.ink3, 'stroke-width': 1.8 }, svg);
    V.text(svg, cx, cy - 4, 'Σ → f', { 'text-anchor': 'middle', class: 'k-t-strong' });
    V.text(svg, cx, cy + 13, 'z=' + f2(z), { 'text-anchor': 'middle', class: 'k-t-mono' });
    // output
    V.el('line', { x1: cx + r, y1: cy, x2: 366, y2: cy, stroke: c.ink3, 'stroke-width': 2 }, svg);
    V.el('path', { d: 'M366,' + cy + ' l-8,-5 l0,10 z', fill: c.ink3 }, svg);
    V.text(svg, 326, cy - 10, 'a = ' + f3(a), { 'text-anchor': 'middle', class: 'k-t-strong k-t-mono' });
  }

  function drawFn(z, a) {
    V.clear(boxF);
    var c = V.colors(), F = FN[st.fn];
    var svg = V.svg(boxF, { w: 380, h: 250, minFont: true, label: 'Graph of the activation ' + F.name + ' with the current point' });
    var fr = V.frame(svg, { m: { l: 40, b: 34, t: 12, r: 12 } });
    var x = V.linear([-6, 6], [fr.x0, fr.x1]), y = V.linear(F.y, [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'z', yLabel: F.name, xTicks: [-6, -4, -2, 0, 2, 4, 6] });
    V.line(svg, [[-6, F.thr], [6, F.thr]], { x: x, y: y, color: c.ink4, width: 1.2, dash: '5 4' });
    var pts = st.fn === 'step' ? [[-6, 0], [0, 0], [0, NaN], [0, 1], [6, 1]] : V.fn(F.f, [-6, 6], 200);
    V.line(svg, pts.filter(function (p) { return !isFinite(p[1]) || (p[1] >= F.y[0] - 1e-9 && p[1] <= F.y[1] + 1e-9); }), { x: x, y: y, color: c.c1 });
    var zc = Kit.clamp(z, -6, 6), ac = Kit.clamp(a, F.y[0], F.y[1]);
    V.el('line', { x1: x(zc), x2: x(zc), y1: fr.y0, y2: y(ac), stroke: c.c2, 'stroke-dasharray': '3 3' }, svg);
    pt(svg, x(zc), y(ac), { r: 6, color: c.c2 });
    if (zc !== z || ac !== a) V.text(svg, x(zc), fr.y1 + 12, 'off chart', { 'text-anchor': 'middle', class: 'k-t-muted' });
  }

  function decide(z, a) {
    if (st.fn === 'sigmoid') return a >= 0.65 ? 'đi' : a >= 0.5 ? 'hơi đi' : a >= 0.4 ? 'hơi không' : 'không đi';
    if (st.fn === 'step') return a > 0.5 ? 'đi (step = 1)' : 'không đi (step = 0)';
    return z > 0 ? 'đi (z > 0)' : 'không đi (z ≤ 0)';
  }

  function paint() {
    var z = zOf(), a = FN[st.fn].f(z);
    drawNeuron(z, a); drawFn(z, a);
    var parts = [0, 1, 2].map(function (i) { return (st.w[i] < 0 ? '(' + f1(st.w[i]) + ')' : f1(st.w[i])) + '·' + st.x[i]; });
    var sum = parts.join(' + ') + ' + ' + (st.b < 0 ? '(' + f1(st.b) + ')' : f1(st.b));
    eq.textContent = 'z = ' + sum + ' = ' + f2(z) + '   →   ' + FN[st.fn].fn + '(' + f2(z) + ')' + ' = ' + f3(a);
    out('sum').textContent = sum;
    out('z').textContent = f2(z);
    out('fz').textContent = f3(a);
    out('dec').textContent = decide(z, a);
    Kit.$$('[data-x]', fig).forEach(function (btn) { btn.setAttribute('aria-pressed', String(st.x[+btn.getAttribute('data-x')] === 1)); });
  }

  function setX(i, v) { st.x[i] = v; paint(); }
  Kit.$$('[data-x]', fig).forEach(function (btn) {
    btn.addEventListener('click', function () { var i = +btn.getAttribute('data-x'); setX(i, st.x[i] ? 0 : 1); });
  });
  var fmt = function (v) { return f1(v); };
  var sw = Kit.$$('input[data-w]', fig).map(function (inp) {
    var i = +inp.getAttribute('data-w');
    return V.bind(inp, function (v) { st.w[i] = Math.round(v * 10) / 10; paint(); }, { fmt: fmt });
  });
  var sb = V.bind(q('input[data-b]'), function (v) { st.b = Math.round(v * 10) / 10; paint(); }, { fmt: fmt });
  var sel = q('select[data-fn]');
  sel.addEventListener('change', function () { st.fn = sel.value; paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    st.x = [1, 1, 1]; st.fn = 'sigmoid'; sel.value = 'sigmoid';
    sw.forEach(function (s, i) { s.set(W0[i]); });
    sb.set(B0);
  });
  V.onTheme(paint);
  paint();
});
