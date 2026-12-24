/* ch02-backprop-graph.js — "Đồ thị tính toán: forward rồi backward" (chương 02, mục #backprop-intuition).
   Đồ thị: [x], [w] → (×) → wx; wx, [b] → (+) → z → (σ) → a; a, [y] → (½(a−y)²) → [L]. Stepper #bp-steps 10 bước; st.step đếm từ 0:
   1–4 forward (×, +, σ, loss), 5–8 backward (loss, σ, +, ×), 9 cập nhật w, b. Tiêu đề bước trên trang đánh số từ 1 cho khớp bộ đếm.
   Vẽ bằng V.graph: text = giá trị forward (c1), text2 = ∂L/∂(cạnh) (c2), nhãn tự tránh node và cạnh. Cạnh nối từ / tới một ô (x, w, b, y, L) không ghi
   giá trị vì ô đã ghi. Sân khấu < 600px: xếp dọc. Mỗi bước chỉ vá đồ thị; khung đổi cỡ mới dựng lại.
   Kiểm (data/02-learning.json, viz backprop-graph): z = 0.6, a = 0.6457, L = 0.0628; ∂L/∂a = −0.3543; ∂L/∂z = −0.0811;
   ∂L/∂w = ∂L/∂b = −0.0811; sau cập nhật (η = 1) L = 0.0506. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-backprop-graph');
  if (!fig) return;
  var V = Kit.viz, D0 = { x: 1, w: 0.8, b: -0.2, y: 1, eta: 1 };
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [
      ['div.k-controls', { style: '--k-control-min: 90px' }].concat([['x', 'x'], ['w', 'w'], ['b', 'b'], ['y', 'Target y'], ['eta', 'Rate η']].map(function (p) {
        return ['label.k-control', ['span.k-control__label', p[1]], ['input.k-input', { type: 'number', step: 0.1, value: D0[p[0]], 'data-in': p[0] }]];
      })),
      V.ui.readouts([['calc', 'This step'], ['loss', 'Loss'], ['check', 'Gradient check']])
    ]
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]'), stepper = q('#bp-steps');
  var st = { p: Object.assign({}, D0), step: 0 };
  var sig = function (z) { return 1 / (1 + Math.exp(-z)); };

  function compute(p) {
    var wx = p.w * p.x, z = wx + p.b, a = sig(z), L = 0.5 * (a - p.y) * (a - p.y);
    var dA = a - p.y, local = a * (1 - a), dZ = dA * local;
    var r = { wx: wx, z: z, a: a, L: L, dA: dA, local: local, dZ: dZ, dWX: dZ, dB: dZ, dW: dZ * p.x, dX: dZ * p.w };
    r.w2 = p.w - p.eta * r.dW; r.b2 = p.b - p.eta * r.dB;
    var a2 = sig(r.w2 * p.x + r.b2); r.a2 = a2; r.L2 = 0.5 * (a2 - p.y) * (a2 - p.y);
    var e = 1e-5, Lw = function (w) { var aa = sig(w * p.x + p.b); return 0.5 * (aa - p.y) * (aa - p.y); };
    r.fd = (Lw(p.w + e) - Lw(p.w - e)) / (2 * e);
    return r;
  }
  function f4(v) { if (!isFinite(v)) return '∞'; var s = Math.abs(v) < 0.00005 ? 0 : v; return (s < 0 ? '−' : '') + Math.abs(s).toFixed(4); }
  function raw(v) { return (v < 0 ? '−' : '') + Math.abs(+v.toFixed(4)); }
  function par(v) { return v < 0 ? '(' + raw(v) + ')' : raw(v); }

  var LEAF = { shape: 'box', io: true, w: 80, h: 42 }, OP = { shape: 'circle', r: 22 };
  var NODES = { x: LEAF, w: LEAF, b: LEAF, y: LEAF, L: LEAF, mul: Object.assign({ text: '×' }, OP), add: Object.assign({ text: '+' }, OP),
    sig: Object.assign({ text: 'σ' }, OP), loss: { shape: 'pill', w: 88, h: 40, text: '½(a − y)²' } };
  /** Tâm các node. Rộng: một hàng ngang, L sát mép phải; hẹp: một cột dọc, b và y ở bên phải. */
  function layout(W) {
    if (W >= 600) {
      var k = (W - 84) / 634, X = function (v) { return Math.round(42 + v * k); };
      return { h: 280, x: [42, 40], w: [42, 220], mul: [X(118), 130], add: [X(252), 130], b: [X(252), 252], sig: [X(376), 130], loss: [X(522), 130], y: [X(522), 252], L: [W - 42, 130] };
    }
    var cx = Math.min(W / 2, W - 156);
    return { h: 568, x: [42, 26], w: [W - 42, 26], mul: [cx, 118], add: [cx, 220], b: [W - 42, 220], sig: [cx, 338], loss: [cx, 442], y: [W - 42, 442], L: [cx, 542] };
  }
  /* Cạnh: [từ, tới, tên giá trị (null: ô đã ghi), khoá giá trị, từ bước, tên gradient, khoá gradient, từ bước]. */
  var E = [
    ['x', 'mul', null, null, 0, '∂L/∂x', 'dX', 8], ['w', 'mul', null, null, 0, '∂L/∂w', 'dW', 8],
    ['mul', 'add', 'wx', 'wx', 1, '∂L/∂(wx)', 'dWX', 7], ['b', 'add', null, null, 0, '∂L/∂b', 'dB', 7],
    ['add', 'sig', 'z', 'z', 2, '∂L/∂z', 'dZ', 6], ['sig', 'loss', 'a', 'a', 3, '∂L/∂a', 'dA', 5],
    ['y', 'loss', null, null, 0, null, null, 0], ['loss', 'L', null, null, 0, '∂L/∂L', null, 5]
  ];
  var ACTIVE = { 1: ['mul'], 2: ['add'], 3: ['sig'], 4: ['loss'], 5: ['loss', 'L'], 6: ['sig'], 7: ['add'], 8: ['mul'], 9: ['w', 'b'] };

  var box = Kit.h('div'), graph = null;
  stage.appendChild(box);
  V.legend(stage, [{ label: 'value (forward)', color: 'c1' }, { label: '∂L/∂(·) (backward)', color: 'c2' }]);

  function build() {
    V.clear(box);
    var W = V.innerW(box, 280, 760), at = layout(W);
    var svg = V.svg(box, { w: W, h: at.h, label: 'Computational graph of one sigmoid neuron with forward values and backward gradients', minFont: true });
    graph = V.graph(svg, Object.keys(NODES).map(function (id) { return Object.assign({ id: id, x: at[id][0], y: at[id][1] }, NODES[id]); }),
      E.map(function (e) { return { from: e[0], to: e[1] }; }));
  }

  /** Mọi chuỗi nằm chồng một ô lưới, chỉ hiện chuỗi thứ i: hàng số đọc luôn cao bằng chuỗi dài nhất nên hình không nhảy khi bấm Next. */
  function put(key, list, i) {
    var dd = V.clear(q('[data-k="' + key + '"]'));
    dd.style.display = 'grid';
    list.forEach(function (t, j) { dd.appendChild(Kit.h('span', { style: 'grid-area: 1 / 1' + (j === i ? '' : '; visibility: hidden'), 'aria-hidden': j === i ? null : 'true' }, t)); });
  }

  function draw() {
    var p = st.p, r = compute(p), s = st.step, act = ACTIVE[s] || [], nodes = {}, edges = {};
    Object.keys(NODES).forEach(function (id) { nodes[id] = { on: act.indexOf(id) >= 0, color: s <= 4 ? 'var(--c1)' : 'var(--c2)' }; });
    ['x', 'w', 'b', 'y'].forEach(function (k) { nodes[k].text = k + ' = ' + raw(p[k]); });
    nodes.w.sub = s >= 9 ? '→ ' + f4(r.w2) : '';
    nodes.b.sub = s >= 9 ? '→ ' + f4(r.b2) : '';
    nodes.L.text = s >= 4 ? 'L = ' + f4(r.L) : 'L = ?';
    E.forEach(function (e) {
      edges[e[0] + '-' + e[1]] = { text: e[2] && s >= e[4] ? e[2] + ' = ' + f4(r[e[3]]) : '', text2: e[5] && s >= e[7] ? e[5] + ' = ' + (e[6] ? f4(r[e[6]]) : '1') : '' };
    });
    graph.update({ nodes: nodes, edges: edges });
    // readouts
    put('calc', [
      'Inputs: x = ' + raw(p.x) + ', w = ' + raw(p.w) + ', b = ' + raw(p.b) + ', y = ' + raw(p.y),
      'wx = ' + raw(p.w) + ' × ' + par(p.x) + ' = ' + f4(r.wx),
      'z = wx + b = ' + f4(r.wx) + ' + ' + par(p.b) + ' = ' + f4(r.z),
      'a = σ(z) = 1 / (1 + e^(−z)) = ' + f4(r.a),
      'L = ½(a − y)² = ½(' + f4(r.a) + ' − ' + raw(p.y) + ')² = ' + f4(r.L),
      '∂L/∂a = a − y = ' + f4(r.a) + ' − ' + raw(p.y) + ' = ' + f4(r.dA),
      '∂L/∂z = ∂L/∂a × a(1 − a) = ' + f4(r.dA) + ' × ' + f4(r.local) + ' = ' + f4(r.dZ),
      '∂L/∂(wx) = ∂L/∂b = ∂L/∂z × 1 = ' + f4(r.dZ),
      '∂L/∂w = ∂L/∂z × x = ' + f4(r.dZ) + ' × ' + par(p.x) + ' = ' + f4(r.dW) + ';  ∂L/∂x = ∂L/∂z × w = ' + f4(r.dX),
      'w′ = ' + raw(p.w) + ' − ' + raw(p.eta) + ' × ' + par(+r.dW.toFixed(4)) + ' = ' + f4(r.w2) + ';  b′ = ' + f4(r.b2) + ';  new a = ' + f4(r.a2)
    ], s);
    put('loss', ['— (not computed yet)', f4(r.L), f4(r.L) + ' → ' + f4(r.L2)], s < 4 ? 0 : s < 9 ? 1 : 2);
    put('check', ['— (after step 9)', '(L(w+ε) − L(w−ε)) / 2ε = ' + f4(r.fd) + (Math.abs(r.fd - r.dW) < 1e-6 ? ' ✓ matches' : '')], s < 8 ? 0 : 1);
  }

  Kit.on('step', function (d) { if (d.el === stepper) { st.step = d.index; draw(); } });
  var inputs = Kit.$$('input[data-in]', fig);
  inputs.forEach(function (inp) {
    inp.addEventListener('input', function () {
      var v = parseFloat(inp.value);
      if (!isFinite(v)) return;
      st.p[inp.getAttribute('data-in')] = v;
      draw();
    });
  });
  q('[data-act=reset]').addEventListener('click', function () {
    st.p = Object.assign({}, D0);
    inputs.forEach(function (inp) { inp.value = D0[inp.getAttribute('data-in')]; });
    st.step = 0;
    if (Kit.stepper) Kit.stepper.go(stepper, 0);
    draw();
  });
  build(); draw();
  V.onResize(box, function () { build(); draw(); }, { measure: function () { return V.innerW(box, 280, 760); } });
});
