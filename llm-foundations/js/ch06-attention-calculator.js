/* ch06-attention-calculator.js — "Máy tính attention 3 token" (chương 06, mục #causal-mask).
   Q, K, V (3×2) sửa được → S = c·Q·Kᵀ / √d_k (tuỳ chọn chia), causal mask tuỳ chọn → A = softmax theo hàng → Out = A·V.
   Số mặc định khớp data/06-transformer.json (mục "Attention bằng số" và #causal-mask). Dùng Kit.viz: matrixRow, matrix, heatmap, arcs. K vẽ ở dạng chuyển vị (mỗi cột một token) để thấy hàng của Q nhân cột của Kᵀ. */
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

  function panel(name, sub) {   // hai dòng: tên (viết hoa), rồi nó là gì (giữ nguyên chữ thường / hoa của ký hiệu)
    return Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, [name.replace(/ \S+$/, ' '), Kit.h('span', { style: 'text-transform: none' }, (/ \S+$/.exec(name) || [''])[0].trim()), Kit.h('small', { style: 'display: block; margin-top: 3px; font-size: 1em; letter-spacing: 0; text-transform: none; white-space: nowrap' }, sub)]));
  }
  /* Bố cục theo hình mini `matrix-arcs`: hai phép nhân ma trận (Q × Kᵀ = S, A × V = Out), dưới là cung từ token đang hỏi. */
  var tight = V.innerW(stage, 200, 1000) < 480, ed = { editable: true, step: 0.5, fit: false }, cell = tight ? 43 : 46, mx = tight ? 39 : 43;   // ô sửa được cao bằng ô heatmap (cách nhau 3px) nên hàng nào ngang hàng ấy
  var cols2 = tight ? ['d1', 'd2'] : ['dim 1', 'dim 2'];
  var pQ = panel('Query Q', 'what I look for'), pK = panel('Key Kᵀ', 'what I am'), pS = panel('Scores S', '');
  var pA = panel('Weights A', 'softmax(S)'), pV = panel('Value V', 'what I carry'), pO = panel('Output O', 'A · V');
  V.matrixRow(stage, [pQ, '×', pK, '=', pS]);
  V.matrixRow(stage, [pA, '×', pV, '=', pO]);
  var T = function (M) { return V.transpose(M); };
  var mQ = V.matrix(pQ, st.Q, Object.assign({ label: 'Q', rows: TOK, cols: cols2, onChange: function (m) { st.Q = m; run(); } }, ed));
  var mK = V.matrix(pK, T(st.K), Object.assign({ label: 'K transposed', rows: cols2, cols: TOK, onChange: function (m) { st.K = T(m); run(); } }, ed));
  var mV = V.matrix(pV, st.V, Object.assign({ label: 'V', rows: TOK, cols: cols2, onChange: function (m) { st.V = m; run(); } }, ed));
  [mQ, mK, mV].forEach(function (m) { m.el.style.setProperty('--k-mx', mx + 'px'); m.el.style.setProperty('--h-sm', cell - 3 + 'px'); });
  var arcBox = Kit.h('div', { class: 'k-viz__panel', style: 'margin-top: var(--s5)' }, Kit.h('p', { class: 'k-label' }, 'Who does the selected token look at?'));
  stage.appendChild(arcBox);

  var calc = compute();
  var hmS = V.heatmap(pS, calc.Sview, { rows: TOK, cols: TOK, values: true, diverging: true, cell: tight ? 52 : cell, labelW: 36, labelH: 22, label: 'Score matrix S', fmt: function (x) { return V.fmt(x, Math.abs(x) < 10 ? 3 : 1); },
    onHover: hover, onClick: pin, onLeave: unhover, keys: false });   // chọn ô bằng phím ở hmA
  var hmA = V.heatmap(pA, calc.A, { rows: TOK, cols: TOK, min: 0, max: 1, values: true, cell: cell, labelW: 36, labelH: 22, label: 'Attention weight matrix A', fmt: function (x) { return V.fmt(x, 3); },
    onHover: hover, onClick: pin, onLeave: unhover });
  var hmO = V.heatmap(pO, calc.Out, { rows: TOK, cols: cols2, min: 0, max: 1, values: true, cell: cell, labelW: 36, labelH: 22, label: 'Output matrix', fmt: function (x) { return V.fmt(x, 3); },
    onHover: function (i) { st.row = i; st.cell = null; paint(); }, onLeave: unhover });
  [hmS, hmA, hmO].forEach(function (h) { h.el.style.width = h.layout.w + 'px'; });
  var arcs = V.arcs(arcBox, TOK, { gap: tight ? 104 : 190, h: 132, maxW: 600, label: 'Attention arcs from the selected token' });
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
    hmS.update(calc.Sview); hmA.update(calc.A); hmO.update(calc.Out);
    hmA.focus(i, cell ? cell[1] : null); hmS.focus(i, cell ? cell[1] : null);
    mQ.mark(i); hmO.focus(i);
    mK.mark(null, cell ? cell[1] : null, 'is-hl-2');
    mV.mark(cell ? cell[1] : null, null, 'is-hl-2');
    pS.querySelector('.k-label > small').textContent = (st.c !== 1 ? 'c·' : '') + 'QKᵀ' + (st.scale ? '/√dₖ' : '');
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
    mQ.set(Q0); mK.set(T(K0)); mV.set(V0);
    cSlider.set(1);
  });
  run();
});
