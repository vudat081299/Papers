/* ch06-attention-calculator.js — "Máy tính attention 3 token" (chương 06, mục #causal-mask).
   Q, K, V (3×2) sửa được → S = c·Q·Kᵀ / √d_k (tuỳ chọn chia), causal mask tuỳ chọn → A = softmax theo hàng → Out = A·V.
   Số mặc định khớp data/06-transformer.json (mục "Attention bằng số" và #causal-mask). Dùng Kit.viz: matrix, heatmap, arcs. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-attention-calculator');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/06-transformer.json
    head: V.ui.btns([{ label: 'Causal mask', act: 'mask', pressed: false }, { label: 'Divide by √dₖ', act: 'scale', pressed: true },
      { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Multiply Q by c', output: '×1.00', min: 0.25, max: 8, step: 0.25, value: 1, attrs: { 'data-qscale': '' } })]),
      V.ui.readouts([['row', 'Selected row'], ['sum', 'Row sum'], ['max', 'Largest weight'], ['out', 'Output'], ['calc', 'Cell']])]
  });
  var TOK = ['con', 'mèo', 'ngủ'], DK = 2;
  var Q0 = [[1, 0], [0, 1], [1, 1]], K0 = [[1, 0], [0, 2], [1, 1]], V0 = [[1, 0], [0, 1], [0.5, 0.5]];
  var st = { Q: Q0, K: K0, V: V0, mask: false, scale: true, c: 1, row: 1, cell: null };
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');

  function panel(parent, title, sym) {   // sym: phần ký hiệu toán, giữ nguyên chữ thường / hoa
    var p = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, [title, sym ? Kit.h('span', { style: 'text-transform: none' }, ' ' + sym) : null]));
    parent.appendChild(p);
    return p;
  }
  var top = Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 200px' });
  var mid = Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 210px' });
  stage.appendChild(top); stage.appendChild(mid);
  var cols2 = ['dim 1', 'dim 2'];
  var mQ = V.matrix(panel(top, 'Query', '· what I look for'), st.Q, { name: 'Q', rows: TOK, cols: cols2, editable: true, step: 0.5, onChange: function (m) { st.Q = m; run(); } });
  var mK = V.matrix(panel(top, 'Key', '· what I am'), st.K, { name: 'K', rows: TOK, cols: cols2, editable: true, step: 0.5, onChange: function (m) { st.K = m; run(); } });
  var mV = V.matrix(panel(top, 'Value', '· what I carry'), st.V, { name: 'V', rows: TOK, cols: cols2, editable: true, step: 0.5, onChange: function (m) { st.V = m; run(); } });
  var pS = panel(mid, 'Scores', 'S'), pA = panel(mid, 'Weights', 'A = softmax(S)'), pO = panel(mid, 'Output', '= A · V');
  var arcBox = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, 'Who does the selected token look at?'));
  stage.appendChild(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 100%' }, arcBox));

  var calc = compute();
  var hmS = V.heatmap(pS, calc.Sview, { rows: TOK, cols: TOK, values: true, diverging: true, cell: 48, maxW: 240, label: 'Score matrix S', fmt: function (x) { return V.fmt(x, 3); },
    onHover: hover, onClick: pin, onLeave: unhover });
  var hmA = V.heatmap(pA, calc.A, { rows: TOK, cols: TOK, min: 0, max: 1, values: true, cell: 48, maxW: 240, label: 'Attention weight matrix A', fmt: function (x) { return V.fmt(x, 3); },
    onHover: hover, onClick: pin, onLeave: unhover });
  var mO = V.matrix(pO, calc.Out, { name: 'Out', rows: TOK, cols: cols2 });
  var arcs = V.arcs(arcBox, TOK, { gap: 110, h: 140, maxW: 440, label: 'Attention arcs from the selected token' });
  arcs.onPick(function (i) { st.row = i; st.cell = null; paint(); });

  function compute() {
    var s = (st.scale ? 1 / Math.sqrt(DK) : 1) * st.c;
    var S = st.Q.map(function (qi, i) {
      return st.K.map(function (kj, j) { return st.mask && j > i ? -Infinity : s * V.dot(qi, kj); });
    });
    var A = S.map(function (row) { return V.softmax(row); });
    var Out = A.map(function (a) { return [0, 1].map(function (d) { return a.reduce(function (acc, w, j) { return acc + w * st.V[j][d]; }, 0); }); });
    var Sview = S.map(function (r) { return r.map(function (v) { return isFinite(v) ? v : null; }); });
    var Aview = A.map(function (r, i) { return r.map(function (v, j) { return st.mask && j > i ? null : v; }); });
    return { S: S, Sview: Sview, A: Aview, Araw: A, Out: Out, s: s };
  }

  function f3(x) { return V.fmt(x, 3); }
  function paint() {
    var i = st.row, cell = st.cell;
    hmS.update(calc.Sview); hmA.update(calc.A); mO.set(calc.Out);
    hmA.focus(i, cell ? cell[1] : null); hmS.focus(i, cell ? cell[1] : null);
    mQ.mark(i); mO.mark(i);
    mK.mark(cell ? cell[1] : null, null, 'is-hl-2');
    mV.mark(cell ? cell[1] : null, null, 'is-hl-2');
    arcs.update(i, calc.A[i], { values: true });
    var row = calc.Araw[i];
    out('row').textContent = TOK[i];
    out('sum').textContent = f3(row.reduce(function (a, b) { return a + b; }, 0));
    out('max').textContent = f3(Math.max.apply(null, row)) + ' → ' + TOK[V.argmax(row)];
    out('out').textContent = '(' + f3(calc.Out[i][0]) + ', ' + f3(calc.Out[i][1]) + ')';
    var expl = out('calc');
    V.clear(expl);
    if (cell) {
      var j = cell[1], qi = st.Q[i], kj = st.K[j], m = function (v) { return V.minus(String(v)); };
      if (st.mask && j > i) {
        expl.textContent = TOK[i] + ' → ' + TOK[j] + ': masked (future token), score −∞, weight 0';
      } else {
        var div = st.scale ? ' / √2' : '';
        var cpart = st.c !== 1 ? V.fmt(st.c, 2) + ' × ' : '';
        expl.appendChild(Kit.h('span', null, ['q', Kit.h('sub', null, TOK[i]), ' · k', Kit.h('sub', null, TOK[j]), ' = ' + cpart + '(' + m(qi[0]) + '×' + m(kj[0]) + ' + ' + m(qi[1]) + '×' + m(kj[1]) + ')' + div +
          ' = ' + f3(calc.S[i][j]) + ' → weight ' + f3(calc.Araw[i][j])]));
      }
    } else {
      expl.textContent = '— (pick a cell in S or A)';
    }
  }
  function run() { calc = compute(); paint(); }
  var pinned = null;
  function hover(i, j) { st.row = i; st.cell = [i, j]; paint(); }
  function pin(i, j) { pinned = [i, j]; hover(i, j); }
  function unhover() { if (pinned) { st.row = pinned[0]; st.cell = pinned; } else st.cell = null; paint(); }

  function toggle(btn, key) {
    btn.addEventListener('click', function () {
      st[key] = !st[key];
      btn.setAttribute('aria-pressed', String(st[key]));
      run();
    });
  }
  toggle(q('[data-act=mask]'), 'mask');
  toggle(q('[data-act=scale]'), 'scale');
  var cSlider = V.bind(q('input[data-qscale]'), function (v) { st.c = v; run(); }, { fmt: function (v) { return '×' + v.toFixed(2); } });
  q('[data-act=reset]').addEventListener('click', function () {
    st.Q = Q0; st.K = K0; st.V = V0; st.mask = false; st.scale = true; st.row = 1; st.cell = null; pinned = null;
    q('[data-act=mask]').setAttribute('aria-pressed', 'false');
    q('[data-act=scale]').setAttribute('aria-pressed', 'true');
    mQ.set(Q0); mK.set(K0); mV.set(V0);
    cSlider.set(1);
  });
  run();
});
