/* ch02-backprop-graph.js — "Đồ thị tính toán: forward rồi backward" (chương 02, mục #backprop-intuition).
   Đồ thị: [x], [w] → (×) → wx; wx, [b] → (+) → z → (σ) → a; a, [y] → (½(a−y)²) → [L]. Stepper #bp-steps 10 bước (0 … 9):
   1–4 forward (×, +, σ, loss), 5–8 backward (loss, σ, +, ×), 9 cập nhật w, b. Trên mỗi cạnh: giá trị forward (c1, trên), ∂L/∂(cạnh) (c2, dưới).
   Kiểm (data/02-learning.json, viz backprop-graph): z = 0.6, a = 0.6457, L = 0.0628; ∂L/∂a = −0.3543; ∂L/∂z = −0.0811;
   ∂L/∂w = ∂L/∂b = −0.0811; sau cập nhật (η = 1) L = 0.0506. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-backprop-graph');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", { "style": "grid-template-columns: repeat(3, minmax(0, 1fr))" }, ["label.k-control", ["span.k-control__label", "x"], ["input.k-input", { "type": "number", "step": "0.1", "value": "1", "data-in": "x" } ] ], ["label.k-control", ["span.k-control__label", "w"], ["input.k-input", { "type": "number", "step": "0.1", "value": "0.8", "data-in": "w" } ] ], ["label.k-control", ["span.k-control__label", "b"], ["input.k-input", { "type": "number", "step": "0.1", "value": "-0.2", "data-in": "b" } ] ], ["label.k-control", ["span.k-control__label", "Target y"], ["input.k-input", { "type": "number", "step": "0.1", "value": "1", "data-in": "y" } ] ], ["label.k-control", ["span.k-control__label", "Learning rate η"], ["input.k-input", { "type": "number", "step": "0.1", "value": "1", "data-in": "eta" } ] ] ], ["dl.k-readouts", ["div", ["dt", "Step"], ["dd", { "data-k": "step" }, "—"] ], ["div", ["dt", "This step"], ["dd", { "data-k": "calc" }, "—"] ], ["div", ["dt", "Loss"], ["dd", { "data-k": "loss" }, "—"] ], ["div", ["dt", "Gradient check"], ["dd", { "data-k": "check" }, "—"] ] ] ] });
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var stepper = q('#bp-steps');
  var D0 = { x: 1, w: 0.8, b: -0.2, y: 1, eta: 1 };
  var st = { p: Object.assign({}, D0), step: 0 };
  var sig = function (z) { return 1 / (1 + Math.exp(-z)); };
  var NAMES = ['Start', 'Forward ×', 'Forward +', 'Forward σ', 'Forward loss', 'Backward loss', 'Backward σ', 'Backward +', 'Backward ×', 'Update weights'];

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

  /* Bố cục rộng (viewBox 950 × 300) khi sân khấu ≥ 600px; hẹp hơn thì xếp dọc (viewBox = bề rộng thật × 560), không cuộn ngang. */
  var NW = {
    x: { t: 'leaf', cx: 60, cy: 56 }, w: { t: 'leaf', cx: 60, cy: 204 },
    mul: { t: 'op', cx: 220, cy: 130, s: '×' }, b: { t: 'leaf', cx: 400, cy: 252 },
    add: { t: 'op', cx: 400, cy: 130, s: '+' }, sig: { t: 'op', cx: 580, cy: 130, s: 'σ' },
    y: { t: 'leaf', cx: 760, cy: 252 }, loss: { t: 'op', cx: 760, cy: 130, s: '½(a−y)²', wide: true },
    L: { t: 'leaf', cx: 890, cy: 130 }
  };
  function narrowNodes(W) {
    var cx = W / 2;
    return {
      x: { t: 'leaf', cx: cx - 100, cy: 40 }, w: { t: 'leaf', cx: cx + 100, cy: 40 },
      mul: { t: 'op', cx: cx, cy: 125, s: '×' }, b: { t: 'leaf', cx: cx + 122, cy: 225 },
      add: { t: 'op', cx: cx, cy: 225, s: '+' }, sig: { t: 'op', cx: cx, cy: 325, s: 'σ' },
      y: { t: 'leaf', cx: cx + 122, cy: 425 }, loss: { t: 'op', cx: cx, cy: 425, s: '½(a−y)²', wide: true },
      L: { t: 'leaf', cx: cx, cy: 515 }
    };
  }
  /* Vị trí nhãn của từng cạnh khi xếp dọc (thay cột 8 của E). */
  var POS_NARROW = { x: 'dl', w: 'dr', wx: 'vv', b: 'hb', z: 'vv', a: 'vv', y: 'hb', L: 'vv' };
  var N = NW, narrow = false, LHW = 44;   // LHW: nửa bề rộng ô lá (nở ra khi chữ được phóng bởi minFont)
  /* Cạnh: [từ, tới, tên, khoá giá trị, khoá gradient, bước hiện giá trị, bước hiện gradient, vị trí nhãn]. */
  var E = [
    ['x', 'mul', 'x', 'x', 'dX', 0, 8, 'diag-up'], ['w', 'mul', 'w', 'w', 'dW', 0, 8, 'diag-down'],
    ['mul', 'add', 'wx', 'wx', 'dWX', 1, 7, 'h'], ['b', 'add', 'b', 'b', 'dB', 0, 7, 'v'],
    ['add', 'sig', 'z', 'z', 'dZ', 2, 6, 'h'], ['sig', 'loss', 'a', 'a', 'dA', 3, 5, 'h'],
    ['y', 'loss', 'y', 'y', null, 0, 99, 'v'], ['loss', 'L', 'L', 'L', 'one', 4, 5, 'h-short']
  ];
  var ACTIVE = { 1: ['mul'], 2: ['add'], 3: ['sig'], 4: ['loss'], 5: ['loss', 'L'], 6: ['sig'], 7: ['add'], 8: ['mul'], 9: ['w', 'b'] };

  var wrap = Kit.h('div');
  var inner = Kit.h('div');
  wrap.appendChild(inner);
  var legend = Kit.h('ul', { class: 'k-legend', style: 'margin-top: var(--s2)' }, [
    Kit.h('li', null, [Kit.h('span', { class: 'k-swatch', style: '--c: var(--c1)' }), 'value (forward)']),
    Kit.h('li', null, [Kit.h('span', { class: 'k-swatch', style: '--c: var(--c2)' }), '∂L/∂(·) (backward)'])
  ]);
  stage.appendChild(wrap); stage.appendChild(legend);

  function edgeEnds(a, b) {
    var A = N[a], B = N[b];
    var dx = B.cx - A.cx, dy = B.cy - A.cy, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
    function pad(n, ux2, uy2) {
      if (n.t === 'op') return n.wide ? (Math.abs(ux2) > Math.abs(uy2) ? 46 : 22) : 24;
      var hw = LHW + 2, hh = 20;
      return Math.min(Math.abs(ux2) > 1e-6 ? hw / Math.abs(ux2) : 1e9, Math.abs(uy2) > 1e-6 ? hh / Math.abs(uy2) : 1e9);
    }
    var pa = pad(A, ux, uy), pb = pad(B, ux, uy) + 4;
    return { x1: A.cx + ux * pa, y1: A.cy + uy * pa, x2: B.cx - ux * pb, y2: B.cy - uy * pb };
  }

  function draw() {
    var c = V.colors(), p = st.p, r = compute(p), s = st.step;
    var val = { x: p.x, w: p.w, b: p.b, y: p.y, wx: r.wx, z: r.z, a: r.a, L: r.L };
    var grad = { dX: r.dX, dW: r.dW, dWX: r.dWX, dB: r.dB, dZ: r.dZ, dA: r.dA, one: 1 };
    var sw0 = (stage.clientWidth || 884) - 24;
    narrow = sw0 < 600;
    var W = narrow ? Math.round(Math.max(330, Math.min(560, sw0))) : 950, H = narrow ? 560 : 300;
    N = narrow ? narrowNodes(W) : NW;
    V.clear(inner);
    var svg = V.svg(inner, { w: W, h: H, label: 'Computational graph of one sigmoid neuron with forward values and backward gradients', minFont: true });
    var fk = V.fontK(svg);   // bố cục rộng thu nhỏ trong sân khấu hẹp → chữ được phóng để ≥ 11px; nhãn cạnh nâng lên, ô lá nở ra
    LHW = Math.round(44 * fk);
    var arrow = V.arrow(svg, { color: c.ink3, size: 6 });
    var halo = { paintOrder: 'stroke', stroke: c.bg, strokeWidth: '4px', strokeLinejoin: 'round' };
    E.forEach(function (e) {
      var g = edgeEnds(e[0], e[1]);
      V.el('line', Object.assign({ stroke: c.ink4, 'stroke-width': 1.6, 'marker-end': arrow }, g), svg);
      var mx = (g.x1 + g.x2) / 2, my = (g.y1 + g.y2) / 2, showG = e[4] && s >= e[6];
      /* Xếp dọc: cạnh b → +, y → loss quá ngắn; ô lá đã ghi giá trị nên bỏ nhãn giá trị trên cạnh. */
      var showV = s >= e[5] && !(narrow && (e[0] === 'b' || e[0] === 'y'));
      var vs = e[2] + ' = ' + (e[5] === 0 ? raw(val[e[3]]) : f4(val[e[3]])), gs = '∂L/∂' + e[2] + ' = ' + f4(grad[e[4]]);
      if (e[4] === 'one') gs = '∂L/∂L = 1';
      var pv, pg, anc = 'middle', mode = narrow ? POS_NARROW[e[2]] : e[7], ancV = null, ancG = null;
      if (mode === 'vv') { pv = [mx - 12, my + 4]; pg = [mx + 12, my + 4]; ancV = 'end'; ancG = 'start'; }
      else if (mode === 'hb') { pv = [mx, my - 9]; pg = [N.add.cx + 30, my + 30]; ancG = 'start'; }
      else if (mode === 'dl') { pv = [mx - 12, my - 6]; pg = [mx - 8, my + 16]; ancV = ancG = 'end'; }
      else if (mode === 'dr') { pv = [mx + 12, my - 6]; pg = [mx + 8, my + 16]; ancV = ancG = 'start'; }
      else if (mode === 'h') { pv = [mx, fk > 1.05 ? my - 30 : my - 9]; pg = [mx, fk > 1.05 ? my + 40 : my + 19]; }
      else if (mode === 'h-short') { pv = [mx, my - 30]; pg = [mx, my + 38]; }
      else if (mode === 'v') { pv = [mx - 8, my + 4]; pg = [mx + 8, my + 4]; }
      else if (mode === 'diag-up') { pv = [mx + 14, my - 10]; pg = [mx - 20, my + 20]; }
      else { pv = [mx - 20, my - 8]; pg = [mx + 16, my + 24]; }
      if (showV) V.text(svg, pv[0], pv[1], vs, { 'text-anchor': ancV || (mode === 'v' ? 'end' : anc), class: 'k-t-mono', style: Object.assign({ fill: c.c1, fontWeight: 600 }, halo) });
      if (showG) V.text(svg, pg[0], pg[1], gs, { 'text-anchor': ancG || (mode === 'v' ? 'start' : anc), class: 'k-t-mono', style: Object.assign({ fill: c.c2, fontWeight: 600 }, halo) });
    });
    var act = ACTIVE[s] || [];
    Object.keys(N).forEach(function (k) {
      var n = N[k], on = act.indexOf(k) >= 0;
      var stroke = on ? c.c2 : c.ink3, sw = on ? 3 : 1.5;
      if (n.t === 'op') {
        if (n.wide) V.el('rect', { x: n.cx - 44, y: n.cy - 20, width: 88, height: 40, rx: 20, fill: c.surface, stroke: stroke, 'stroke-width': sw }, svg);
        else V.el('circle', { cx: n.cx, cy: n.cy, r: 22, fill: c.surface, stroke: stroke, 'stroke-width': sw }, svg);
        V.text(svg, n.cx, n.cy + 5, n.s, { 'text-anchor': 'middle', class: 'k-t-strong', style: { fontSize: n.wide ? 'calc(13px * var(--k-fk, 1))' : 'calc(17px * var(--k-fk, 1))' } });
      } else {
        var hw = LHW;
        V.el('rect', { x: n.cx - hw, y: n.cy - 18, width: hw * 2, height: 36, rx: 7, fill: c.surface2, stroke: stroke, 'stroke-width': sw }, svg);
        var label = k;
        if (k === 'L') label = s >= 4 ? 'L = ' + f4(r.L) : 'L = ?';
        else label = k + ' = ' + raw(p[k]);
        if (s >= 9 && (k === 'w' || k === 'b')) {
          V.text(svg, n.cx, n.cy - 2, label, { 'text-anchor': 'middle', class: 'k-t-strong k-t-mono' });
          V.text(svg, n.cx, n.cy + 12, '→ ' + f4(k === 'w' ? r.w2 : r.b2), { 'text-anchor': 'middle', class: 'k-t-mono', style: { fill: c.c2, fontWeight: 700 } });
        } else V.text(svg, n.cx, n.cy + 4, label, { 'text-anchor': 'middle', class: 'k-t-strong k-t-mono' });
      }
    });
    // readouts
    var calc = [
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
    ];
    out('step').textContent = s + ' / 9 · ' + NAMES[s];
    out('calc').textContent = calc[s];
    out('loss').textContent = s < 4 ? '— (not computed yet)' : s < 9 ? f4(r.L) : f4(r.L) + ' → ' + f4(r.L2);
    out('check').textContent = s < 8 ? '— (after step 8)' : '(L(w+ε) − L(w−ε)) / 2ε = ' + f4(r.fd) + (Math.abs(r.fd - r.dW) < 1e-6 ? ' ✓ matches' : '');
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
  V.onTheme(draw);
  draw();
  V.onResize(stage, draw, { key: function (w) { return w < 600 ? 'n' + Math.round(Math.min(560, w) / 20) : 'w'; } });
});
