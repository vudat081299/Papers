/* ch01-neuron-playground.js — "Neuron playground" (chương 01, mục #one-neuron).
   3 input bật/tắt (0/1), 3 weight + bias kéo được, chọn activation → z = w·x + b, f(z).
   Trái: V.graph, một neuron (cạnh dày theo |w|, c1 = weight dương, c2 = weight âm, input 0 = nét đứt mờ; bấm ô input để đổi 0 / 1).
   Phải: đồ thị f trên z ∈ [−6, 6] + chấm tại (z, f(z)), nét đứt = ngưỡng quyết định. Hai svg rộng đúng bằng khung, vẽ lại khi khung đổi cỡ.
   Trên điện thoại chỉ 4 thanh trượt dính đáy màn (.k-viz__dock).
   Kiểm (data/01-neural-network.json, viz neuron-playground): mặc định z = −0.10, σ = 0.475; tắt x3 → z = 0.80, σ = 0.690. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-neuron-playground');
  if (!fig) return;
  var V = Kit.viz, TWO = { style: 'grid-template-columns: repeat(2, minmax(0, 1fr))' };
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
      ['div.k-viz__dock', ['div.k-controls', TWO,
        slider('w₁ (sunny)', 0.6, { 'data-w': 0 }), slider('w₂ (friend)', 0.4, { 'data-w': 1 }),
        slider('w₃ (exam)', -0.9, { 'data-w': 2 }), slider('Bias b', -0.2, { 'data-b': '' })]],
      V.ui.readouts([['sum', 'Weighted sum'], ['z', 'z'], ['fz', 'f(z)'], ['dec', 'Decision']])
    ]
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var st = { x: [1, 1, 1], w: W0.slice(), b: B0, fn: 'sigmoid' };

  var FN = {
    sigmoid: { f: function (z) { return 1 / (1 + Math.exp(-z)); }, y: [-0.1, 1.1], thr: 0.5, name: 'σ(z)', fn: 'σ' },
    relu: { f: function (z) { return Math.max(0, z); }, y: [-1, 6], thr: 0, name: 'ReLU(z)', fn: 'ReLU' },
    step: { f: function (z) { return z > 0 ? 1 : 0; }, y: [-0.1, 1.1], thr: 0.5, name: 'step(z)', fn: 'step' },
    none: { f: function (z) { return z; }, y: [-6, 6], thr: 0, name: 'f(z) = z', fn: 'identity' }
  };

  var boxN = Kit.h('div'), boxF = Kit.h('div');
  var pN = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, 'One neuron'), boxN]);
  var pF = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, 'Activation'), boxF]);
  stage.appendChild(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [pN, pF]));
  V.legend(pN, [{ label: 'weight > 0', kind: 'line', color: 'c1' }, { label: 'weight < 0', kind: 'line', color: 'c2' }, { label: 'input = 0', kind: 'dash', color: 'ink-4' }]);
  V.legend(pF, [{ label: 'f(z)', kind: 'line', color: 'c1' }, { label: 'current z', kind: 'dot', color: 'c2' }, { label: 'threshold', kind: 'dash', color: 'ink-3' }]);

  function fix(v, d) { return V.minus((Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d)); }
  function par(v) { return v < 0 ? '(' + fix(v, 1) + ')' : fix(v, 1); }
  /** Ghi list[0] vào readout; các chuỗi sau là chuỗi dài nhất có thể, ẩn, để bề rộng không đổi khi kéo. */
  function put(key, list) {
    var dd = V.clear(q('[data-k="' + key + '"]'));
    dd.style.display = 'grid';
    list.forEach(function (t, i) { dd.appendChild(Kit.h('span', { style: 'grid-area: 1 / 1' + (i ? '; visibility: hidden' : ''), 'aria-hidden': i ? 'true' : null }, t)); });
  }

  var graph = null, tight = false;   // tight: khung < 320 đơn vị (điện thoại nhỏ) → ô hẹp hơn, nhãn cạnh chỉ còn con số
  /** Trạng thái hiện tại dưới dạng bản vá của V.graph. */
  function state(z, a) {
    var N = { b: { text: 'b = ' + fix(st.b, 1) }, n: { sub: 'z = ' + fix(z, 2) }, a: { sub: fix(a, 3) } }, E = { 'b-n': { weight: st.b } };
    st.x.forEach(function (x, i) {
      N['x' + i] = { text: 'x' + SUB[i] + ' = ' + x, dim: !x, pressed: !!x };
      var col = st.w[i] < 0 ? 'var(--c2)' : 'var(--c1)', name = (tight ? '' : 'w' + SUB[i] + ' = ') + fix(st.w[i], 1), low = i === 2;   // cạnh dưới cùng: nhãn nằm dưới cạnh
      E['x' + i + '-n'] = { weight: st.w[i], text: low ? '' : name, text2: low ? name : '', color2: col, dash: x ? null : '5 5', dim: !x };
    });
    return { nodes: N, edges: E };
  }
  function buildNeuron() {
    V.clear(boxN);
    var W = V.innerW(boxN, 280, 420), svg = V.svg(boxN, { w: W, h: H, minFont: true, label: 'Diagram of one neuron: three inputs with weighted arrows, a bias, and the output' });
    tight = W < 320;
    var cx = Math.round(W * (tight ? 0.585 : 0.62)), cy = 98, wx = tight ? 62 : 80, wa = tight ? 56 : 62;
    var s = state(0, 0), nodes = NAMES.map(function (n, i) {
      return { id: 'x' + i, x: wx / 2 + 2, y: 26 + 72 * i, w: wx, h: 42, shape: 'box', io: true, sub: n, onClick: function () { flip(i); }, aria: 'Toggle input x' + (i + 1) + ' (' + n + ')' };
    }).concat({ id: 'n', x: cx, y: cy, r: 36, text: 'Σ → f' }, { id: 'b', x: cx, y: 224, w: 84, h: 32, shape: 'box', io: true },
      { id: 'a', x: W - wa / 2 - 2, y: cy, w: wa, h: 42, shape: 'box', io: true, text: 'f(z)' });
    var edges = NAMES.map(function (n, i) { return Object.assign({ from: 'x' + i, to: 'n' }, s.edges['x' + i + '-n']); })
      .concat({ from: 'b', to: 'n', weight: st.b, text: '' }, { from: 'n', to: 'a', color: 'var(--ink-3)' });
    graph = V.graph(svg, nodes, edges);
  }

  function drawFn(z, a) {
    V.clear(boxF);
    var F = FN[st.fn], W = V.innerW(boxF, 280, 420);
    var svg = V.svg(boxF, { w: W, h: H, minFont: true, label: 'Graph of the activation ' + F.name + ' with the current point' });
    var fr = V.frame(svg, { m: { l: 46, b: 36, t: 12, r: 12 } });
    var x = V.linear([-6, 6], [fr.x0, fr.x1]), y = V.linear(F.y, [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'z', yLabel: F.name, xTicks: [-6, -4, -2, 0, 2, 4, 6] });
    var thr = V.refLine(svg, F.thr, { y: y, frame: fr, width: 1.2 });
    var pts = st.fn === 'step' ? [[-6, 0], [0, 0], [0, NaN], [0, 1], [6, 1]] : V.fn(F.f, [-6, 6], 200);
    V.line(V.clip(svg, fr), pts, { x: x, y: y, color: V.colors().c1 });
    var zc = Kit.clamp(z, -6, 6), ac = Kit.clamp(a, F.y[0], F.y[1]), px = x(zc), py = y(ac);
    V.el('line', { x1: px, x2: px, y1: fr.y0, y2: py, stroke: 'var(--c2)', 'stroke-dasharray': '3 3' }, svg);
    V.marker(svg, 'dot', px, py, { r: 6, color: 'var(--c2)' });
    if (zc !== z || ac !== a) V.label(svg, px, py, 'off chart', { r: 7, class: 'k-t-muted', prefer: ['sw', 'se', 'w'], box: fr, segs: V.segs(pts, x, y, 2).concat([thr.seg, [px, fr.y0, px, py, 1]]) });
  }

  function decide(z, a) {
    if (st.fn === 'sigmoid') return a >= 0.65 ? 'go' : a >= 0.5 ? 'leaning go' : a >= 0.4 ? 'leaning stay' : 'stay';
    if (st.fn === 'step') return a > 0.5 ? 'go (step = 1)' : 'stay (step = 0)';
    return z > 0 ? 'go (z > 0)' : 'stay (z ≤ 0)';
  }

  function paint() {
    var z = st.w[0] * st.x[0] + st.w[1] * st.x[1] + st.w[2] * st.x[2] + st.b, a = FN[st.fn].f(z);
    graph.update(state(z, a)); drawFn(z, a);
    put('sum', [st.w.map(function (w, i) { return par(w) + '·' + st.x[i]; }).join(' + ') + ' + ' + par(st.b), '(−0.9)·1 + (−0.9)·1 + (−0.9)·1 + (−0.2)']);
    put('z', [fix(z, 2), '−0.00']);
    put('fz', [FN[st.fn].fn + '(' + fix(z, 2) + ') = ' + fix(a, 3), FN[st.fn].fn + '(−0.00) = ' + (st.fn === 'none' ? '−0.000' : '0.000')]);
    put('dec', [decide(z, a), 'stay (step = 0)']);
    Kit.$$('[data-x]', fig).forEach(function (btn) { btn.setAttribute('aria-pressed', String(st.x[+btn.getAttribute('data-x')] === 1)); });
  }

  function flip(i) { st.x[i] = st.x[i] ? 0 : 1; paint(); }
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
  V.onTheme(paint);
  paint();
  V.onResize(boxN, redraw, { measure: function () { return V.innerW(boxN, 280, 420); } });
});
