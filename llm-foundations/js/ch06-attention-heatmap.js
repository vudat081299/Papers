/* ch06-attention-heatmap.js — "Heatmap attention trên một câu" (chương 06, mục #causal-mask). Số điểm ĐẶT TAY để minh hoạ.
   S[i][i] = 1; ô j < i mặc định 0, ghi đè theo bảng OVR; ô j > i bị che (causal mask). A[i] = softmax trên j ≤ i.
   Kiểm (content/verify/transformer.md #21): hàng "nó" = .032 .642 .032 .032 .143 .032 .087; hàng "mệt" = .041 .184 .041×4 .500 .111. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-attention-heatmap');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/06-transformer.json
    head: V.ui.btns([{ label: 'Show numbers', act: 'nums', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: V.ui.readouts([['row', 'Row'], ['top', 'Top 3']])
  });
  var TOK = ['Con', 'mèo', 'ngồi', 'trên', 'thảm', 'vì', 'nó', 'mệt'], n = TOK.length;
  var OVR = [[1, 0, 1.5], [2, 1, 2.0], [3, 2, 1.5], [4, 3, 2.0], [5, 2, 1.0], [6, 1, 3.0], [6, 4, 1.5], [7, 6, 2.5], [7, 1, 1.5]];
  var S = V.range(n).map(function (i) { return V.range(n).map(function (j) { return j === i ? 1 : 0; }); });
  OVR.forEach(function (o) { S[o[0]][o[1]] = o[2]; });
  var A = S.map(function (row, i) {
    var w = V.softmax(row.slice(0, i + 1));
    return V.range(n).map(function (j) { return j <= i ? w[j] : null; });
  });

  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var arcBox = Kit.h('div', { class: 'k-viz__panel' });
  var hmBox = Kit.h('div', { class: 'k-viz__panel' });
  stage.appendChild(arcBox); stage.appendChild(hmBox);
  /* Điện thoại: arcs.js vẽ viewBox rộng n·gap rồi co lại, chữ token có font-size inline (không theo --k-fk) → bé ~8px.
     Chọn gap theo bề rộng lúc dựng để 1 đơn vị ≈ 1px (tạm, chờ arcs.js hỗ trợ minFont). */
  var narrow = (stage.clientWidth || 640) < 520;
  var arcs = V.arcs(arcBox, TOK, narrow ? { gap: 42, fontSize: 12, h: 150, maxW: 336, label: 'Attention arcs of the selected row over the sentence' }
    : { gap: 76, h: 170, maxW: 640, label: 'Attention arcs of the selected row over the sentence' });
  var row = 6, pinned = 6, showNums = false, hm = null;

  function build() {
    V.clear(hmBox);
    hm = V.heatmap(hmBox, A, { rows: TOK, cols: TOK, min: 0, max: 1, values: showNums, cell: 44, maxW: 460,
      fmt: function (x) { return V.fmt(x, 2); }, label: 'Causal attention weights, 8 by 8, illustrative',
      onHover: function (i) { select(i, true); }, onClick: function (i) { pinned = i; select(i); }, onLeave: function () { select(pinned); } });
    select(row);
  }
  function select(i, temp) {
    row = i;
    if (!temp) pinned = i;
    hm.focus(i);
    arcs.update(i, A[i], { values: showNums && !narrow, min: 0.03 });   /* hẹp: nhãn số trên cung chồng nhau → số chỉ hiện trong heatmap */
    var top3 = A[i].map(function (w, j) { return [w, j]; }).filter(function (p) { return p[0] != null; })
      .sort(function (a, b) { return b[0] - a[0]; }).slice(0, 3);
    q('[data-k=row]').textContent = TOK[i];
    q('[data-k=top]').textContent = top3.map(function (p) { return TOK[p[1]] + ' ' + V.fmt(p[0], 3); }).join(' · ');
  }
  arcs.onPick(function (i) { select(i); });
  var btn = q('[data-act=nums]');
  btn.addEventListener('click', function () {
    showNums = !showNums;
    btn.setAttribute('aria-pressed', String(showNums));
    build();
  });
  q('[data-act=reset]').addEventListener('click', function () { pinned = 6; row = 6; build(); });
  build();
});
