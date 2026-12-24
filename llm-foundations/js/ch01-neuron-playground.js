/* ch01-neuron-playground.js — "Neuron playground" (chương 01, mục #one-neuron).
   3 input bật/tắt (0/1), 3 weight + bias kéo được, chọn activation → z = w·x + b, f(z).
   Trái: V.graph theo hình mini comp-graph: node tròn → Σ → thẻ f có đường cong nhỏ. Dây cong dày theo |w|, số trên viên chữ, c1 = weight dương, c2 = weight âm,
     input 0 = nét đứt xám, weight 0 = xám; bấm node input để đổi 0 / 1. Phải: hình mini function: vùng tô dưới f(z), điểm (z, f(z)) có quầng và hai đường dóng, nét đứt = ngưỡng.
   Bấm nút thì điểm trượt dọc đường cong 0,26 giây (số đọc đổi ngay). Hai svg rộng đúng bằng khung, vẽ lại khi khung đổi cỡ.
   Trên điện thoại chỉ 4 thanh trượt dính đáy màn (.k-viz__dock).
   Kiểm (data/01-neural-network.json, viz neuron-playground): mặc định z = −0.10, σ = 0.475; tắt x3 → z = 0.80, σ = 0.690. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-neuron-playground');
  if (!fig) return;
  var V = Kit.viz;
  var W0 = [0.6, 0.4, -0.9], B0 = -0.2, H = 250;
  var NAMES = ['Sunny', 'Friend', 'Exam'], SUB = ['₁', '₂', '₃'];
  function slider(label, v, attrs) { return V.ui.range({ label: label, min: -2, max: 2, step: 0.1, value: v, attrs: attrs }); }
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [
      ['div.k-controls',
        ['div.k-control', ['span.k-control__label', 'Inputs (tap to switch 0 / 1)'],
          V.ui.btns(NAMES.map(function (n, i) { return { label: 'x' + SUB[i] + ' ' + n, pressed: true, attrs: { 'data-x': i } }; }))],
        ['label.k-control', ['span.k-control__label', 'Activation'],
          ['select.k-select', { 'data-fn': '' }, ['option', { value: 'sigmoid', selected: '' }, 'sigmoid'], ['option', { value: 'relu' }, 'ReLU'],
            ['option', { value: 'step' }, 'step (z > 0 → 1)'], ['option', { value: 'none' }, 'none (identity)']]]],
      ['div.k-viz__dock', ['div.k-controls.k-controls--2',
        slider('w₁ (sunny)', 0.6, { 'data-w': 0 }), slider('w₂ (friend)', 0.4, { 'data-w': 1 }),
        slider('w₃ (exam)', -0.9, { 'data-w': 2 }), slider('Bias b', -0.2, { 'data-b': '' })]],
      V.ui.readouts([['sum', 'Weighted sum'], ['z', 'z'], ['fz', 'f(z)'], ['dec', 'Decision']])
    ]
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var st = { x: [1, 1, 1], w: W0.slice(), b: B0, fn: 'sigmoid' };

  var FN = {
    sigmoid: { f: function (z) { return 1 / (1 + Math.exp(-z)); }, y: [0, 1.08], thr: 0.5, name: 'σ(z)', fn: 'σ' },
    relu: { f: function (z) { return Math.max(0, z); }, y: [0, 6.4], thr: 0, name: 'ReLU(z)', fn: 'ReLU' },
    step: { f: function (z) { return z > 0 ? 1 : 0; }, y: [0, 1.08], thr: 0.5, name: 'step(z)', fn: 'step' },
    none: { f: function (z) { return z; }, y: [-6, 6], thr: 0, name: 'f(z) = z', fn: 'identity' }
  };

  var boxN = Kit.h('div'), boxF = Kit.h('div');
  var pN = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, 'One neuron'), boxN]);
  var pF = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, 'Activation'), boxF]);
  stage.appendChild(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [pN, pF]));
  V.legend(pN, [{ label: 'weight > 0', kind: 'line', color: 'c1' }, { label: 'weight < 0', kind: 'line', color: 'c2' }, { label: 'input = 0', kind: 'dash', color: 'viz-axis' }]);
  V.legend(pF, [{ label: 'f(z)', kind: 'area', color: 'c1' }, { label: 'current z', kind: 'dot', color: 'c2' }, { label: 'threshold', kind: 'dash', color: 'viz-ink' }]);

  function fix(v, d) { return V.minus((Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d)); }
  function par(v) { return v < 0 ? '(' + fix(v, 1) + ')' : fix(v, 1); }
  /** Ghi list[0] vào readout; các chuỗi sau là chuỗi dài nhất có thể, ẩn, để bề rộng không đổi khi kéo. */
  function put(key, list) {
    var dd = V.clear(q('[data-k="' + key + '"]'));
    dd.style.display = 'grid';
    list.forEach(function (t, i) { dd.appendChild(Kit.h('span', { style: 'grid-area: 1 / 1' + (i ? '; visibility: hidden' : ''), 'aria-hidden': i ? 'true' : null }, t)); });
  }

  var graph = null, geo = null, over = null;   // geo: chỗ đặt các mảnh; over: viên số, tên input, ruột thẻ f vẽ đè lên đồ thị
  function curveOf(F, n) { return st.fn === 'step' ? [[[-6, 0], [0, 0]], [[0, 1], [6, 1]]] : [V.fn(F.f, [-6, 6], n)]; }
  /** Màu của một weight: dương, âm, hoặc xám khi nó không góp gì vào z (weight 0, input 0). */
  function tone(w, x) { return !x || !w ? 'viz-axis' : w < 0 ? 'c2' : 'c1'; }
  /** Trạng thái hiện tại dưới dạng bản vá của V.graph. */
  function state() {
    var N = { b: { text: fix(st.b, 1) } }, E = { 'b-n': { weight: st.b, text: '', color: tone(st.b, 1) } };
    st.x.forEach(function (x, i) {
      N['x' + i] = { text: String(x), dim: !x, pressed: !!x };
      E['x' + i + '-n'] = { weight: st.w[i], text: '', color: tone(st.w[i], x), dash: x ? null : '5 5' };
    });
    return { nodes: N, edges: E };
  }
  function buildNeuron() {
    V.clear(boxN);
    var W = V.innerW(boxN, 280, 420), svg = V.svg(boxN, { w: W, h: H, minFont: true, label: 'Diagram of one neuron: three inputs with weighted arrows, a bias, the sum and the activation' });
    var tight = W < 380, cw = tight ? 92 : 108;
    geo = { W: W, tight: tight, x: 28, y: [28, 104, 180], n: Math.round(tight ? 28 + (W - cw - 28) * 0.66 : W * 0.53), cy: 104, cx: W - cw / 2 - 2, cw: cw, ch: 100 };
    var nodes = NAMES.map(function (n, i) {
      return { id: 'x' + i, x: geo.x, y: geo.y[i], r: 22, sub: 'x' + SUB[i], onClick: function () { flip(i); }, aria: 'Toggle input x' + (i + 1) + ' (' + n + ')' };
    }).concat({ id: 'n', x: geo.n, y: geo.cy, r: 22, text: 'Σ', op: true }, { id: 'b', x: geo.n, y: 216, r: 22, io: true, sub: 'b' },
      { id: 'a', x: geo.cx, y: geo.cy, w: cw, h: geo.ch, shape: 'box' });
    var edges = NAMES.map(function (n, i) { return { from: 'x' + i, to: 'n', weight: 1, text: '', curve: true }; })
      .concat({ from: 'b', to: 'n', weight: 1, text: '' }, { from: 'n', to: 'a' });
    graph = V.graph(svg, nodes, edges);
    over = V.el('g', { 'pointer-events': 'none' }, svg);
    V.onFontK(svg, over, function () { drawOver(shown); });
  }
  /** Viên số trên dây, z trên Σ, tên input, ruột của thẻ f. */
  function drawOver(z) {
    var F = FN[st.fn], a = F.f(z), g = V.clear(over), k = V.fontK(over.ownerSVGElement);
    st.x.forEach(function (x, i) {
      var p = graph.edges['x' + i + '-n'].querySelector('path'), q = p.getPointAtLength(p.getTotalLength() * (geo.tight ? 0.42 : 0.4));
      V.chip(g, q.x, q.y, (geo.tight ? '' : 'w' + SUB[i] + ' = ') + fix(st.w[i], 1), { color: tone(st.w[i], x) });
      var shape = graph.nodes['x' + i].querySelector('.k-gnode__shape');
      shape.style.fill = x ? 'var(--viz-1)' : ''; shape.style.stroke = x ? '' : 'var(--viz-axis)';
      V.text(g, geo.x, geo.y[i] + 22 + 12 * k, NAMES[i], { 'text-anchor': 'middle', class: 'k-t-muted' });
    });
    V.chip(g, geo.n, geo.cy - 40, 'z = ' + fix(z, 2), { color: z < 0 ? 'c2' : 'c1' });
    var L = geo.cx - geo.cw / 2, T = geo.cy - geo.ch / 2, x = V.linear([-6, 6], [L + 12, L + geo.cw - 12]), y = V.linear(F.y, [T + 66, T + 30]);
    V.text(g, geo.cx, T + 18, F.name, { 'text-anchor': 'middle', class: 'k-t-strong' });
    curveOf(F, 60).forEach(function (pts) { V.line(g, pts, { x: x, y: y, y0: 0, color: 'viz-3', width: 2, area: true }); });
    V.marker(g, 'dot', x(Kit.clamp(z, -6, 6)), y(Kit.clamp(a, F.y[0], F.y[1])), { r: 4, color: 'c2', halo: true });
    V.text(g, geo.cx, T + geo.ch - 14, fix(a, 3), { 'text-anchor': 'middle', class: 'k-t-mono k-t-strong' });
    var c = V.chip(g, geo.cx, T + geo.ch + 24, decide(z, a).split(' (')[0], { color: /go|step = 1/.test(decide(z, a)) ? 'c1' : 'c2' });
    var bb = c.getBBox(), out = bb.x + bb.width + 1.5 - geo.W;   // khung rất hẹp: viên dài hơn thẻ thì dời vào trong
    if (out > 0) c.setAttribute('transform', 'translate(' + -out.toFixed(1) + ',0)');
  }

  function drawFn(z) {
    V.clear(boxF);
    var F = FN[st.fn], a = F.f(z), W = V.innerW(boxF, 280, 420);
    var svg = V.svg(boxF, { w: W, h: H, minFont: true, label: 'Graph of the activation ' + F.name + ' with the current point' });
    var fr = V.frame(svg, { m: { l: 46, b: 36, t: 12, r: 12 } });
    var x = V.linear([-6, 6], [fr.x0, fr.x1]), y = V.linear(F.y, [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'z', yLabel: F.name, xTicks: [-6, -4, -2, 0, 2, 4, 6] });
    var thr = V.refLine(svg, F.thr, { y: y, frame: fr, width: 1.2 }), segs = thr.seg ? [thr.seg] : [];
    curveOf(F, 200).forEach(function (pts) { V.line(svg, pts, { x: x, y: y, y0: 0, area: true }); segs = segs.concat(V.segs(pts, x, y, 2.25)); });
    if (st.fn === 'step') V.el('line', { x1: x(0), x2: x(0), y1: y(0), y2: y(1), stroke: 'var(--c1)', 'stroke-width': 1.25, 'stroke-dasharray': '3 3' }, svg);
    var zc = Kit.clamp(z, -6, 6), ac = Kit.clamp(a, F.y[0], F.y[1]), px = x(zc), py = y(ac), off = zc !== z || ac !== a;
    [[px, fr.y0, px, py], [fr.x0, py, px, py]].forEach(function (d) {
      V.el('path', { class: 'k-hop k-dash-flow', d: 'M' + d[0] + ',' + d[1] + 'L' + d[2] + ',' + d[3], style: '--c: var(--c2)' }, svg);
      segs.push(d.concat(1.5));
    });
    V.marker(svg, 'dot', px, py, { r: 6.5, color: 'c2', halo: true });
    V.label(svg, px, py, off ? 'off chart' : fix(a, 3), { r: 12, color: off ? null : 'c2', class: off ? 'k-t-muted' : 'k-t-strong', prefer: ['se', 'nw', 'e', 'w'], box: fr, segs: segs });
  }

  function decide(z, a) {
    if (st.fn === 'sigmoid') return a >= 0.65 ? 'go' : a >= 0.5 ? 'leaning go' : a >= 0.4 ? 'leaning stay' : 'stay';
    if (st.fn === 'step') return a > 0.5 ? 'go (step = 1)' : 'stay (step = 0)';
    return z > 0 ? 'go (z > 0)' : 'stay (z ≤ 0)';
  }

  var shown = 0, run = 0;   // shown: z đang vẽ (khác z thật trong lúc trượt)
  function plot(z) { shown = z; drawOver(z); drawFn(z); }
  function paint(glide) {
    var z = st.w[0] * st.x[0] + st.w[1] * st.x[1] + st.w[2] * st.x[2] + st.b, a = FN[st.fn].f(z), from = shown, id = ++run;
    graph.update(state());
    if (glide === true) V.tween(0, 1, 260, function (t) { if (id === run) plot(t === 1 ? z : from + (z - from) * t); }); else plot(z);
    put('sum', [st.w.map(function (w, i) { return par(w) + '·' + st.x[i]; }).join(' + ') + ' + ' + par(st.b), '(−0.9)·1 + (−0.9)·1 + (−0.9)·1 + (−0.2)']);
    put('z', [fix(z, 2), '−0.00']);
    put('fz', [FN[st.fn].fn + '(' + fix(z, 2) + ') = ' + fix(a, 3), FN[st.fn].fn + '(−0.00) = ' + (st.fn === 'none' ? '−0.000' : '0.000')]);
    put('dec', [decide(z, a), 'stay (step = 0)']);
    Kit.$$('[data-x]', fig).forEach(function (btn) { btn.setAttribute('aria-pressed', String(st.x[+btn.getAttribute('data-x')] === 1)); });
  }

  function flip(i) { st.x[i] = st.x[i] ? 0 : 1; paint(true); }
  function redraw() { buildNeuron(); paint(); }
  Kit.$$('[data-x]', fig).forEach(function (btn) { btn.addEventListener('click', function () { flip(+btn.getAttribute('data-x')); }); });
  buildNeuron();
  var fmt = { fmt: function (v) { return fix(v, 1); } };
  var sw = Kit.$$('input[data-w]', fig).map(function (inp, i) { return V.bind(inp, function (v) { st.w[i] = Math.round(v * 10) / 10; paint(); }, fmt); });
  var sb = V.bind(q('input[data-b]'), function (v) { st.b = Math.round(v * 10) / 10; paint(); }, fmt);
  var sel = q('select[data-fn]');
  sel.addEventListener('change', function () { st.fn = sel.value; paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    st.x = [1, 1, 1]; st.fn = 'sigmoid'; sel.value = 'sigmoid';
    sw.forEach(function (s, i) { s.set(W0[i]); });
    sb.set(B0);
    paint();
  });
  paint();
  V.onResize(boxN, redraw, { measure: function () { return V.innerW(boxN, 280, 420); } });
});
