/* ch02-backprop-graph.js — "Đồ thị tính toán: forward rồi backward" (chương 02, mục #backprop-intuition).
   Đồ thị: (x), (w) → (×) → wx; wx, (b) → (+) → z → (σ) → a; a, (y) → thẻ loss [½(a−y)² · parabol · L]. Stepper #bp-steps 10 bước; st.step đếm từ 0:
   1–4 forward (×, +, σ, loss), 5–8 backward (loss, σ, +, ×), 9 cập nhật w, b. Tiêu đề bước trên trang đánh số từ 1 cho khớp bộ đếm.
   Theo hình mini comp-graph. V.graph vẽ node, cạnh xuôi (text = giá trị; cạnh đã tính thì c1); cung gradient ngược vẽ riêng ở BACK: c2, nét đứt, viên số ở đỉnh cung.
   Chưa tới bước thì cung mờ, viên chỉ có tên. Sân khấu < 680px: xếp dọc. Mỗi bước chỉ vá đồ thị; khung đổi cỡ mới dựng lại.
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
  function comma(t) { var p = t.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+$)/g, ','); return p.join('.'); }
  /** Số trên hình: nhỏ hơn 10 thì 4 chữ số thập phân, lớn hơn thì bớt dần, để viên số không dài thêm và không chạm nhau. */
  function f5(v) {
    var a = Math.abs(v);
    if (!isFinite(v) || a < 9.99995) return f4(v);
    return (v < 0 ? '−' : '') + (a >= 99999.5 ? a.toExponential(2).replace('e+', 'e') : comma(a.toFixed(a >= 999.995 ? 0 : a >= 99.9995 ? 2 : 3)));
  }
  function f4(v) { if (!isFinite(v)) return '∞'; var s = Math.abs(v) < 0.00005 ? 0 : v; return (s < 0 ? '−' : '') + comma(Math.abs(s).toFixed(4)); }
  function raw(v) { return (v < 0 ? '−' : '') + Math.abs(+v.toFixed(4)); }
  function par(v) { return v < 0 ? '(' + raw(v) + ')' : raw(v); }

  var LEAF = { r: 23, io: true }, OP = { r: 23, op: true };
  var NODES = { x: LEAF, w: LEAF, b: LEAF, y: LEAF, mul: Object.assign({ text: '×' }, OP), add: Object.assign({ text: '+' }, OP), sig: Object.assign({ text: 'σ' }, OP), loss: { shape: 'box', w: 132, h: 96 } };
  /* Cạnh xuôi: [từ, tới, tên giá trị, khoá giá trị, từ bước]; tên null: node đầu cạnh đã ghi số. */
  var E = [['x', 'mul', null, null, 1], ['w', 'mul', null, null, 1], ['mul', 'add', 'wx', 'wx', 1], ['b', 'add', null, null, 2], ['add', 'sig', 'z', 'z', 2], ['sig', 'loss', 'a', 'a', 3], ['y', 'loss', null, null, 4]];
  /* Cung ngược: tên trong layout().arc → [tên gradient, khoá, từ bước]. */
  var BACK = { L: ['∂L/∂L', null, 5], a: ['∂L/∂a', 'dA', 5], z: ['∂L/∂z', 'dZ', 6], wx: ['∂L/∂(wx)', 'dWX', 7], b: ['∂L/∂b', 'dB', 7], w: ['∂L/∂w', 'dW', 8], x: ['∂L/∂x', 'dX', 8] };
  /** Tâm các node; arc: cung [x1, y1, cx1, cy1, cx2, cy2, x2, y2, x viên số, y viên số]; next: chỗ ghi w′, b′;
      val: chỗ ghi giá trị xuôi khi xếp dọc (nằm ngang thì V.graph tự đặt trên cạnh). Rộng: một hàng ngang; hẹp: một cột dọc, b và y ở bên phải. */
  function layout(W) {
    if (W >= 680) {
      var k = Math.min(1, (W - 70) / 690), X = function (v) { return Math.round(W / 2 + (v - 380) * k); }, y = 150;
      var m = X(186), p = X(330), s = X(472), l = X(674), x0 = X(44), hop = function (a, ya, b) { return [a, ya, a - 2, y - 88, b + 4, y - 88, b, y - 27, (a + b) / 2, y - 73]; };
      return { h: 326, tight: W < 720, x: [x0, 86], w: [x0, 214], mul: [m, y], add: [p, y], b: [p, 268], sig: [s, y], loss: [l, y], y: [l, 268],
        arc: { L: [l, y - 72, l, y - 68, l, y - 62, l, y - 52, l, y - 84], a: [l - 40, y - 52, l - 44, y - 90, s + 6, y - 92, s + 1, y - 27, (s + l - 40) / 2, y - 80], z: hop(s - 5, y - 26, p + 3), wx: hop(p - 5, y - 26, m + 3),
          x: [m - 9, y - 26, m - 22, 26, x0 + 48, 14, x0 + 20, 66, X(122), 38], w: [m - 9, y + 26, m - 22, 274, x0 + 48, 286, x0 + 20, 234, X(122), 262], b: [p + 14, y + 23, p + 42, y + 52, p + 42, 236, p + 23, 256, p + 40 + 34, 212] },
        next: { w: [x0 + 4, 171], b: [p, 310] } };
    }
    var c = Math.round(Math.min(W * 0.49, W - 142)), r = W - 26, mx = Math.max(68, Math.round(c * 0.42)), Y = { m: 152, p: 264, s: 380, l: 502 };
    var up = function (ya, yb) { return [c - 24, ya, mx - 6, ya - 8, mx - 6, yb + 14, c - 27, yb + 4, mx, (ya + yb) / 2]; };
    return { h: 586, tight: W < 310, x: [26, 28], w: [r, 28], mul: [c, Y.m], add: [c, Y.p], b: [r, Y.p], sig: [c, Y.s], loss: [c, Y.l], y: [r, Y.l],
      arc: { L: [c, Y.l + 64, c, Y.l + 60, c, Y.l + 56, c, Y.l + 52, c, Y.l + 73], a: [c - 40, Y.l - 50, mx - 20, Y.l - 62, mx - 20, Y.s + 10, c - 27, Y.s + 4, mx, 426], z: up(Y.s - 6, Y.p), wx: up(Y.p - 6, Y.m),
        x: [c - 25, Y.m - 5, 50, Y.m - 6, 26, 116, 26, 56, mx, 131], w: [c + 25, Y.m, r - 24, Y.m - 2, r, 116, r, 56, W - 62, 131], b: [c + 18, Y.p + 20, c + 44, Y.p + 60, r, Y.p + 66, r, Y.p + 28, W - 62, Y.p + 50] },
      val: { wx: [c + 8, 204], z: [c + 8, 346], a: [c + 8, 434] },
      next: { w: [r - 68, 22], b: [W - 40, Y.p - 40] } };
  }
  var ACTIVE = { 1: ['mul'], 2: ['add'], 3: ['sig'], 4: ['loss'], 5: ['loss'], 6: ['sig'], 7: ['add'], 8: ['mul'], 9: ['w', 'b'] };

  var box = Kit.h('div'), graph = null, over = null, at = null;
  stage.appendChild(box);
  V.legend(stage, [{ label: 'value (forward)', kind: 'line', color: 'c1' }, { label: '∂L/∂(·) (backward)', kind: 'dash', color: 'c2' }]);

  function build() {
    V.clear(box);
    var W = V.innerW(box, 280, 780), svg;
    at = layout(W);
    svg = V.svg(box, { w: W, h: at.h, label: 'Computational graph of one sigmoid neuron with forward values and backward gradients', minFont: true });
    graph = V.graph(svg, Object.keys(NODES).map(function (id) { return Object.assign({ id: id, x: at[id][0], y: at[id][1] }, NODES[id]); }),
      E.map(function (e) { return { from: e[0], to: e[1] }; }));
    over = V.el('g', { 'pointer-events': 'none' }, svg);
    V.onFontK(svg, over, draw);
  }

  /** Vẽ đè lên đồ thị: cung ngược và viên số, ruột thẻ loss, w′ b′ ở bước cuối. */
  function drawOver(p, r, s) {
    var g = V.clear(over);
    Object.keys(BACK).forEach(function (id) {
      var B = BACK[id], on = s >= B[2], q = at.arc[id], arc = V.el('g', { opacity: on ? null : 0.5 }, g), now = s === B[2];
      var dx = q[6] - q[4], dy = q[7] - q[5], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;   // hướng vào của đầu mũi tên
      if (id !== 'L') {
        V.el('path', { class: 'k-dash-flow', d: 'M' + q[0] + ',' + q[1] + 'C' + q.slice(2, 6).join(',') + ',' + (q[6] - ux * 7).toFixed(1) + ',' + (q[7] - uy * 7).toFixed(1), fill: 'none', stroke: 'var(--c2)', 'stroke-width': now ? 2.25 : 1.75, 'stroke-dasharray': '5 5', 'stroke-linecap': 'round' }, arc);
        V.vector(arc, q[6] - ux * 9.2, q[7] - uy * 9.2, q[6], q[7], { color: 'c2', width: 1.75, head: 9 });
      }
      V.chip(arc, q[8], q[9], B[0] + (on ? (at.tight ? '=' : ' = ') + (B[1] ? f5(r[B[1]]) : '1') : ''), { color: 'c2' });
    });
    E.forEach(function (e) { if (at.val && e[2] && s >= e[4]) V.text(g, at.val[e[2]][0], at.val[e[2]][1], e[2] + ' = ' + f5(r[e[3]]), { class: 'k-t-mono k-gedge__t k-t-halo', style: { fill: V.textColor('c1') } }); });
    /* Thẻ loss: tên, parabol ½(a − y)² trên a ∈ [0, 1], điểm (a, L), giá trị L. */
    var cx = at.loss[0], T = at.loss[1] - 48, Lf = function (a) { return 0.5 * (a - p.y) * (a - p.y); };
    var x = V.linear([0, 1], [cx - 50, cx + 50]), y = V.linear([0, Math.max(Lf(0), Lf(1))], [T + 64, T + 30]);
    V.text(g, cx, T + 18, '½(a − y)²', { 'text-anchor': 'middle', class: 'k-t-strong' });
    V.line(g, V.fn(Lf, [0, 1], 40), { x: x, y: y, y0: 0, color: 'viz-3', width: 2, area: true });
    if (s >= 4) V.marker(g, 'dot', x(r.a), y(r.L), { r: 4.5, color: s === 4 ? 'c1' : 'c2', halo: true });
    V.text(g, cx, T + 85, s >= 4 ? 'L = ' + f5(r.L) : 'L = ?', { 'text-anchor': 'middle', class: 'k-t-mono k-t-strong' });
    if (s >= 9) { V.chip(g, at.next.w[0], at.next.w[1], '→ ' + f5(r.w2), { color: 'c1' }); V.chip(g, at.next.b[0], at.next.b[1], '→ ' + f5(r.b2), { color: 'c1' }); }
  }

  /** Mọi chuỗi nằm chồng một ô lưới, chỉ hiện chuỗi thứ i: hàng số đọc luôn cao bằng chuỗi dài nhất nên hình không nhảy khi bấm Next. */
  function put(key, list, i) {
    var dd = V.clear(q('[data-k="' + key + '"]'));
    dd.style.display = 'grid';
    list.forEach(function (t, j) { dd.appendChild(Kit.h('span', { style: 'grid-area: 1 / 1' + (j === i ? '' : '; visibility: hidden'), 'aria-hidden': j === i ? null : 'true' }, t)); });
  }

  function draw() {
    var p = st.p, r = compute(p), s = st.step, act = ACTIVE[s] || [], nodes = {}, edges = {};
    Object.keys(NODES).forEach(function (id) { nodes[id] = { on: act.indexOf(id) >= 0, color: s <= 4 || s === 9 ? 'c1' : 'c2' }; });
    ['x', 'w', 'b', 'y'].forEach(function (k) { nodes[k].text = raw(p[k]); nodes[k].sub = k; });
    E.forEach(function (e) {
      var on = s >= e[4];
      edges[e[0] + '-' + e[1]] = { text: !at.val && e[2] && on ? e[2] + ' = ' + f5(r[e[3]]) : '', color: on ? 'c1' : 'viz-axis', width: on ? 2 : 1.6 };
    });
    graph.update({ nodes: nodes, edges: edges });
    drawOver(p, r, s);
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
  V.onResize(box, function () { build(); draw(); }, { measure: function () { return V.innerW(box, 280, 780); } });
});
