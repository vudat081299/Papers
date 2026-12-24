/* ch05-embedding-lookup.js — "Embedding = tra một hàng của E" (chương 05, mục #mechanism).
   Từ điển đồ chơi 5 token (ID 0–4), E là 5 × 2 lấy đúng các vector đặt tay của mục #embedding.
   Chọn một ID → vector one-hot o (1 × 5) · E (5 × 2) = đúng hàng ID của E. Thêm máy tính số parameter V × d_model.
   Kiểm: 50,000 × 768 = 38,400,000 (Tự kiểm tra, câu 2); 50,257 × 12,288 = 617,558,016 ≈ 617.6 triệu (Deep dive, GPT-3). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-embedding-lookup');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [['div.k-controls', ['label.k-control', ['span.k-control__label', 'Size of E'], ['select.k-select', { 'data-size': '', 'aria-label': 'Embedding matrix size' },
      ['option', { value: 'toy' }, 'Toy: V = 5, d = 2'], ['option', { value: 'quiz' }, 'V = 50,000, d = 768'], ['option', { value: 'gpt3' }, 'GPT-3 175B: V = 50,257, d = 12,288']]]],
      V.ui.readouts([['id', 'Token → ID'], ['row', 'Row picked'], ['size', 'V × d'], ['params', 'Parameters']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var TOK = ['vua', 'nữ hoàng', 'đàn ông', 'phụ nữ', 'quả táo'];
  var E = [[3, 3], [3, 1], [1, 3], [1, 1], [-2, -1]];
  var st = { id: 1 };

  var pick = h('div', { class: 'k-tokens k-mt-0 k-mb-0', role: 'group', 'aria-label': 'Pick a token' });
  var btns = TOK.map(function (t, i) {
    var b = h('button', { type: 'button', class: 'k-token', style: '--c: var(--c' + (i + 1) + ')', 'aria-pressed': 'false' }, [t, h('small', null, 'ID ' + i)]);
    b.addEventListener('click', function () { st.id = i; paint(); });
    pick.appendChild(b);
    return b;
  });
  /* Ba ma trận theo đúng thứ tự phép tính o · E = e; cỡ theo nội dung nên màn rộng nằm một hàng. */
  function panel(t, size) {
    return h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, [t, size ? h('span', { style: 'text-transform: none' }, ' · ' + size) : null]));
  }
  var pT = panel('Token → ID'), pO = panel('One-hot vector', '1 × V'), pE = panel('Embedding matrix', 'V × d'), pR = panel('Result', '1 × d');
  pT.appendChild(pick);
  stage.appendChild(h('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--s4)' }, [h('div', { style: 'flex: 1 0 100%; min-width: 0' }, pT), pO, pE, pR]));
  var mO = V.matrix(pO, [[0, 0, 0, 0, 0]], { name: 'o', rows: [''], cols: [0, 1, 2, 3, 4], digits: 0, label: 'One-hot vector' });
  var mE = V.matrix(pE, E, { name: 'E', rows: TOK.map(function (t, i) { return i + ' · ' + t; }), cols: ['dim 1', 'dim 2'], digits: 0, label: 'Embedding matrix' });
  var mR = V.matrix(pR, [[0, 0]], { name: 'e', rows: [''], cols: ['dim 1', 'dim 2'], digits: 0, label: 'Embedding vector' });

  var presets = {
    toy: { V: 5, d: 2 },
    quiz: { V: 50000, d: 768 },
    gpt3: { V: 50257, d: 12288 }
  };
  function group(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function human(n) {
    if (n >= 1e9) return V.fmt(n / 1e9, 2) + 'B';
    if (n >= 1e6) return V.fmt(n / 1e6, 1) + 'M';
    if (n >= 1e3) return V.fmt(n / 1e3, 1) + 'K';
    return String(n);
  }
  var sel = q('select[data-size]');
  function paint() {
    var i = st.id;
    var o = [TOK.map(function (_, j) { return j === i ? 1 : 0; })];
    var e = [[0, 1].map(function (d) { return o[0].reduce(function (a, v, j) { return a + v * E[j][d]; }, 0); })];
    mO.set(o); mR.set(e);
    mO.mark(0, i); mE.mark(i); mR.mark(0);
    btns.forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i)); });
    out('id').textContent = TOK[i] + ' → ' + i;
    out('row').textContent = V.minus('E[' + i + ', :] = (' + E[i].join(', ') + ')');
    var p = presets[sel.value], n = p.V * p.d;
    out('size').textContent = group(p.V) + ' × ' + group(p.d);
    out('params').textContent = group(n) + (sel.value === 'gpt3' ? ' (~0.35% of 175B)' : n >= 1e3 ? ' ≈ ' + human(n) : '');
  }
  sel.addEventListener('change', paint);
  q('[data-act=reset]').addEventListener('click', function () { st.id = 1; sel.value = 'toy'; paint(); });
  paint();
  V.hold(q('.k-readouts'), { id: 'nữ hoàng → 1', row: 'E[4, :] = (−2, −1)', size: '50,257 × 12,288', params: '617,558,016 (~0.35% of 175B)' });
});
