/* ch03-conv-slider.js — "Kernel trượt trên ảnh" (chương 03, mục #convolution).
   Ảnh 5×5, kernel 3×3, stride 1, không padding → feature map 3×3: out[i][j] = Σ_u Σ_v I[i+u][j+v]·K[u][v] (cross-correlation).
   Kiểm (data/03-cnn-resnet.json, viz conv-slider): ảnh cạnh dọc + kernel cạnh dọc → ba hàng (0, 27, 27);
   kernel cạnh ngang → toàn 0; kernel đảo dấu (Custom mặc định) + ReLU → toàn 0. Dùng Kit.viz: svg, heatmap, matrix, loop. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-conv-slider');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm.k-btn--primary", { "type": "button", "data-act": "step" }, "Step"], ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "play", "aria-pressed": "false" }, "Play"], ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "relu", "aria-pressed": "false" }, "ReLU"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "Image"], ["select.k-select", { "data-sel": "img" }, ["option", { "value": "v" }, "Vertical edge (cạnh dọc)"], ["option", { "value": "h" }, "Horizontal edge (cạnh ngang)"], ["option", { "value": "d" }, "Diagonal (chéo)"] ] ], ["label.k-control", ["span.k-control__label", "Kernel"], ["select.k-select", { "data-sel": "ker" }, ["option", { "value": "v" }, "Vertical edge (−1 0 1)"], ["option", { "value": "h" }, "Horizontal edge (chuyển vị)"], ["option", { "value": "b" }, "Blur (mọi ô 1/9)"], ["option", { "value": "c" }, "Custom (tự chỉnh)"] ] ] ], ["dl.k-readouts", ["div", ["dt", "Position"], ["dd", { "data-k": "pos" }, "—"] ], ["div", ["dt", "Window sum"], ["dd", { "data-k": "sum" }, "—"] ], ["div", ["dt", "Feature map"], ["dd", { "data-k": "fm" }, "—"] ], ["div", ["dt", "Output size"], ["dd", { "data-k": "size" }, "(5 − 3) / 1 + 1 = 3 → 3×3"] ] ] ] });
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var R5 = V.range(5), R3 = V.range(3);

  var IMG = {
    v: R5.map(function () { return [0, 0, 0, 9, 9]; }),
    h: R5.map(function (i) { return R5.map(function () { return i >= 3 ? 9 : 0; }); }),
    d: R5.map(function (i) { return R5.map(function (j) { return j >= i ? 9 : 0; }); })
  };
  var KV = R3.map(function () { return [-1, 0, 1]; });
  var KER = { v: KV, h: V.transpose(KV), b: R3.map(function () { return [1 / 9, 1 / 9, 1 / 9]; }) };
  var CUSTOM0 = R3.map(function () { return [1, 0, -1]; });
  var st = { img: 'v', ker: 'v', custom: CUSTOM0, relu: false, pos: 0 };

  function kernel() { return st.ker === 'c' ? st.custom : KER[st.ker]; }
  function conv(I, K) {
    return R3.map(function (i) { return R3.map(function (j) {
      var s = 0;
      R3.forEach(function (u) { R3.forEach(function (v) { s += I[i + u][j + v] * K[u][v]; }); });
      s = Math.round(s * 1e9) / 1e9;
      return st.relu ? Math.max(0, s) : s;
    }); });
  }
  function fmtK(x) { return Math.abs(x - 1 / 9) < 1e-9 ? '1/9' : V.fmt(x); }

  /* ---- dựng sân khấu: 4 ô ---- */
  var panels = Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 150px' });
  stage.appendChild(panels);
  function panel(title) { var p = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, title)); panels.appendChild(p); return p; }
  var pImg = panel('Image I · 0 black, 9 white'), pKer = panel('Kernel K'), pProd = panel('I × K in the window'), pOut = panel('Feature map');
  var calcP = Kit.h('p', { class: 'k-muted', style: 'margin: 12px 0 0; font-size: 13px' });
  stage.appendChild(calcP);

  /* Ảnh: lưới xám tự vẽ (màu điểm ảnh là dữ liệu, không phải màu giao diện) + khung trượt màu c4. */
  var CS = 34;
  var svgI = V.svg(pImg, { w: 5 * CS + 4, h: 5 * CS + 4, label: 'Input image 5 by 5 with the sliding 3 by 3 window', minFont: true });
  svgI.style.maxWidth = '190px';
  var gI = V.el('g', { transform: 'translate(2,2)' }, svgI), cellsI = [];
  R5.forEach(function (i) { cellsI.push(R5.map(function (j) {
    var r = V.el('rect', { x: j * CS, y: i * CS, width: CS, height: CS, rx: 2, class: 'k-cell' }, gI);
    var t = V.text(gI, j * CS + CS / 2, i * CS + CS / 2 + 4, '', { 'text-anchor': 'middle', class: 'k-t-mono' });
    return { r: r, t: t };
  })); });
  var win = V.el('rect', { x: 0, y: 0, width: 3 * CS, height: 3 * CS, rx: 4, fill: 'none', 'stroke-width': 3 }, gI);
  win.style.transition = V.reduced ? 'none' : 'transform .25s var(--ease)';

  var hmK = null, edK = null, hmP, hmO;
  function buildKernel() {
    V.clear(pKer);
    pKer.appendChild(Kit.h('p', { class: 'k-label' }, 'Kernel K' + (st.ker === 'c' ? ' (edit below)' : '')));
    hmK = V.heatmap(pKer, kernel(), { values: true, diverging: true, cell: 44, maxW: 140, fmt: fmtK, label: 'Kernel 3 by 3' });
    edK = null;
    if (st.ker === 'c') {
      edK = V.matrix(pKer, st.custom, { name: 'K', editable: true, step: 1, label: 'Custom kernel values', onChange: function (m) { st.custom = m; run(); } });
      edK.el.style.marginTop = '8px';
    }
  }
  buildKernel();
  hmP = V.heatmap(pProd, R3.map(function () { return [0, 0, 0]; }), { values: true, diverging: true, cell: 44, maxW: 140, fmt: function (x) { return fmtK(x) === '1/9' ? '1' : V.fmt(x, Math.abs(x % 1) > 1e-9 ? 2 : 0); }, label: 'Element-wise products in the current window' });
  hmO = V.heatmap(pOut, R3.map(function () { return [null, null, null]; }), { values: true, diverging: true, cell: 44, maxW: 140, fmt: function (x) { return V.fmt(x, Math.abs(x % 1) > 1e-9 ? 2 : 0); }, label: 'Feature map 3 by 3',
    onClick: function (i, j) { stop(); st.pos = i * 3 + j; paint(); } });

  function paint() {
    var I = IMG[st.img], K = kernel(), F = conv(I, K), c = V.colors();
    var pi = Math.floor(st.pos / 3), pj = st.pos % 3;
    R5.forEach(function (i) { R5.forEach(function (j) {
      var v = I[i][j], fill = V.mix('rgb(18,18,18)', 'rgb(246,246,246)', v / 9);
      cellsI[i][j].r.setAttribute('fill', fill);
      cellsI[i][j].t.textContent = v;
      cellsI[i][j].t.style.fill = V.inkOn(fill);
    }); });
    win.setAttribute('stroke', c.c4);
    win.style.transform = 'translate(' + pj * CS + 'px,' + pi * CS + 'px)';
    hmK.update(K);
    var P = R3.map(function (u) { return R3.map(function (v) { return Math.round(I[pi + u][pj + v] * K[u][v] * 1e9) / 1e9; }); });
    hmP.update(P);
    hmO.update(R3.map(function (i) { return R3.map(function (j) { return i * 3 + j <= st.pos ? F[i][j] : null; }); }));
    hmO.focus(pi, pj);
    var raw = V.sum([].concat.apply([], P)), val = F[pi][pj];
    var terms = [];
    R3.forEach(function (u) { R3.forEach(function (v) { var kv = fmtK(K[u][v]); terms.push(I[pi + u][pj + v] + '·' + (K[u][v] < 0 ? '(' + kv.replace('-', '−') + ')' : kv)); }); });
    calcP.textContent = 'Window (' + (pi + 1) + ', ' + (pj + 1) + '): ' + terms.join(' + ') + ' = ' + V.fmt(raw, raw % 1 ? 2 : 0).replace('-', '−') + (st.relu ? ' → ReLU → ' + V.fmt(val, val % 1 ? 2 : 0) : '');
    out('pos').textContent = 'row ' + (pi + 1) + ', col ' + (pj + 1) + ' · ' + (st.pos + 1) + ' / 9';
    out('sum').textContent = (st.relu ? 'ReLU(' + V.fmt(raw, raw % 1 ? 2 : 0) + ') = ' : '') + V.fmt(val, val % 1 ? 2 : 0);
    out('sum').textContent = out('sum').textContent.replace(/-/g, '−');
    out('fm').textContent = F.map(function (r) { return '(' + r.map(function (x) { return V.fmt(x, x % 1 ? 2 : 0); }).join(', ') + ')'; }).join(' ').replace(/-/g, '−');
  }
  function run() { paint(); }

  /* ---- điều khiển ---- */
  var playBtn = q('[data-act=play]'), reluBtn = q('[data-act=relu]');
  var acc = 0;
  var loop = V.loop(function (dt) {
    acc += dt;
    if (acc < 0.6) return;
    acc = 0;
    if (st.pos >= 8) { stop(); return false; }
    st.pos++; paint();
    if (st.pos >= 8) { stop(); return false; }
  });
  function stop() { loop.stop(); playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Play'; }
  playBtn.addEventListener('click', function () {
    if (loop.running) { stop(); return; }
    if (st.pos >= 8) { st.pos = 0; paint(); }
    acc = 0; loop.start();
    playBtn.setAttribute('aria-pressed', 'true'); playBtn.textContent = 'Pause';
  });
  q('[data-act=step]').addEventListener('click', function () { stop(); st.pos = (st.pos + 1) % 9; paint(); });
  reluBtn.addEventListener('click', function () { st.relu = !st.relu; reluBtn.setAttribute('aria-pressed', String(st.relu)); paint(); });
  var selImg = q('[data-sel=img]'), selKer = q('[data-sel=ker]');
  selImg.addEventListener('change', function () { st.img = selImg.value; paint(); });
  selKer.addEventListener('change', function () { st.ker = selKer.value; buildKernel(); paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    stop();
    st.img = 'v'; st.ker = 'v'; st.custom = CUSTOM0; st.relu = false; st.pos = 0;
    selImg.value = 'v'; selKer.value = 'v'; reluBtn.setAttribute('aria-pressed', 'false');
    buildKernel(); paint();
  });
  V.onTheme(paint);
  paint();
});
