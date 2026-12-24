/* ch03-conv-slider.js — "Kernel trượt trên ảnh" (chương 03, mục #convolution) và ba lưới số trong tab Image / Kernel / Feature map ngay trên hình.
   Ảnh 5×5, kernel 3×3, stride 1, không padding → feature map 3×3: out[i][j] = Σ_u Σ_v I[i+u][j+v]·K[u][v] (cross-correlation).
   Kiểm (data/03-cnn-resnet.json, viz conv-slider): ảnh cạnh dọc + kernel cạnh dọc → ba hàng (0, 27, 27);
   kernel cạnh ngang → toàn 0; kernel đảo dấu (Custom mặc định) + ReLU → toàn 0.
   Dùng Kit.viz: windowGrid (ảnh có khung trượt, kernel, tích, feature map), matrix (kernel tự gõ), legend, loop. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, R5 = V.range(5), R3 = V.range(3);
  var IMG = {
    v: R5.map(function () { return [0, 0, 0, 9, 9]; }),
    h: R5.map(function (i) { return R5.map(function () { return i >= 3 ? 9 : 0; }); }),
    d: R5.map(function (i) { return R5.map(function (j) { return j >= i ? 9 : 0; }); })
  };
  var KV = R3.map(function () { return [-1, 0, 1]; });
  var KER = { v: KV, h: V.transpose(KV), b: R3.map(function () { return [1 / 9, 1 / 9, 1 / 9]; }) };
  var CUSTOM0 = R3.map(function () { return [1, 0, -1]; });
  function conv(I, K, relu) {
    return R3.map(function (i) { return R3.map(function (j) {
      var s = 0;
      R3.forEach(function (u) { R3.forEach(function (v) { s += I[i + u][j + v] * K[u][v]; }); });
      s = Math.round(s * 1e9) / 1e9;
      return relu ? Math.max(0, s) : s;
    }); });
  }
  function fmtK(x) { return Math.abs(x - 1 / 9) < 1e-9 ? '1/9' : V.fmt(x); }
  function fmtN(x) { return V.fmt(x, Math.abs(x % 1) > 1e-9 ? 2 : 0); }

  /* ---- ba tab của ví dụ tính tay: cùng dữ liệu, cùng cách vẽ với hình tương tác ---- */
  var TAB = {
    image: [IMG.v, { gray: true, min: 0, max: 9, label: 'Image 5 by 5: three black columns of 0, two white columns of 9' }],
    kernel: [KV, { diverging: true, label: 'Kernel 3 by 3: every row is −1, 0, 1' }],
    map: [conv(IMG.v, KV), { diverging: true, label: 'Feature map 3 by 3: every row is 0, 27, 27' }]
  };
  Kit.$$('[data-conv-grid]').forEach(function (box) { var t = TAB[box.getAttribute('data-conv-grid')]; V.windowGrid(box, t[0], t[1]); });

  /* ---- hình tương tác ---- */
  var fig = document.getElementById('viz-conv-slider');
  if (!fig) return;
  function select(key, label, opts) {
    return ['label.k-control', ['span.k-control__label', label], ['select.k-select', { 'data-sel': key }].concat(opts.map(function (o) { return ['option', { value: o[0] }, o[1]]; }))];
  }
  V.ui(fig, {
    head: [['div.k-btns',
      ['button.k-btn.k-btn--sm.k-btn--primary', { type: 'button', 'data-act': 'step' }, 'Step'],
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'play', style: 'min-width: calc(2 * var(--h-sm))' }, 'Play'],
      ['label.k-choice', ['input', { type: 'checkbox', role: 'switch', 'data-act': 'relu' }], ['span', 'ReLU']],
      ['button.k-btn.k-btn--sm.k-btn--ghost', { type: 'button', 'data-act': 'reset' }, 'Reset']]],
    ui: [V.ui.controls([
      select('img', 'Image', [['v', 'Vertical edge'], ['h', 'Horizontal edge'], ['d', 'Diagonal edge']]),
      select('ker', 'Kernel', [['v', 'Vertical edge'], ['h', 'Horizontal edge'], ['b', 'Blur (all 1/9)'], ['c', 'Custom']])]),
      V.ui.readouts([['pos', 'Position'], ['sum', 'Window sum'], ['fm', 'Feature map'], ['size', 'Output size', '(5 − 3)/1 + 1 = 3 → 3×3']])]
  });
  Kit.$$('dt', fig).forEach(function (d) { d.classList.add('k-nowrap'); });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var st = { img: 'v', ker: 'v', custom: CUSTOM0, relu: false, pos: 0 };
  function kernel() { return st.ker === 'c' ? st.custom : KER[st.ker]; }

  /* sân khấu: 4 ô, dòng tính của cửa sổ, chú giải */
  var panels = stage.appendChild(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 150px' }));
  function panel(title) { return panels.appendChild(Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, title))); }
  function go(r, c) { stop(); st.pos = r * 3 + c; paint(); }
  var blank = R3.map(function () { return [0, 0, 0]; });
  var gImg = V.windowGrid(panel('Image I'), IMG.v, { win: 3, gray: true, cell: 34, min: 0, max: 9, label: 'Input image 5 by 5, sliding 3 by 3 window', onMove: go });
  var pKer = panel('Kernel K');
  var gKer = V.windowGrid(pKer, KV, { diverging: true, fmt: fmtK, label: 'Kernel 3 by 3' });
  var gProd = V.windowGrid(panel('I × K in window'), blank, { diverging: true, fmt: fmtN, label: 'Element-wise products in the current window' });
  var gOut = V.windowGrid(panel('Feature map'), blank, { diverging: true, fmt: fmtN, label: 'Feature map 3 by 3', onMove: go });
  /* Custom: ma trận gõ được thay chỗ lưới kernel, co theo bề rộng ô nên không bị cắt. */
  var ed = V.matrix(pKer, st.custom, { editable: true, step: 1, label: 'Custom kernel values, 3 by 3', onChange: function (m) { st.custom = m; paint(); } });
  Kit.$$('th', ed.el).forEach(function (th) { th.remove(); });
  [ed.el, ed.el.firstChild, Kit.$('table', ed.el)].concat(Kit.$$('input', ed.el)).forEach(function (e) { e.style.width = '100%'; });
  ed.el.style.maxWidth = '11em';
  var calc = stage.appendChild(Kit.h('p', { class: 'k-control__hint', style: 'margin: var(--s3) 0 0' }));
  V.legend(stage, [{ label: 'current window', kind: 'box', color: 'c4' }, { label: 'negative', color: 'c2' }, { label: 'positive', color: 'c1' }]);

  function paint() {
    var I = IMG[st.img], K = kernel(), F = conv(I, K, st.relu), pi = Math.floor(st.pos / 3), pj = st.pos % 3, custom = st.ker === 'c';
    gKer.el.style.display = custom ? 'none' : ''; ed.el.style.display = custom ? '' : 'none';
    var P = R3.map(function (u) { return R3.map(function (v) { return Math.round(I[pi + u][pj + v] * K[u][v] * 1e9) / 1e9; }); });
    gImg.update(I); gImg.move(pi, pj);
    if (!custom) gKer.update(K);
    gProd.update(P);
    gOut.update(R3.map(function (i) { return R3.map(function (j) { return i * 3 + j <= st.pos ? F[i][j] : null; }); })); gOut.move(pi, pj);
    var raw = V.sum([].concat.apply([], P)), val = F[pi][pj], terms = [];
    R3.forEach(function (u) { R3.forEach(function (v) { terms.push(I[pi + u][pj + v] + '·' + (K[u][v] < 0 ? '(' + fmtK(K[u][v]) + ')' : fmtK(K[u][v]))); }); });
    calc.textContent = 'Window (' + (pi + 1) + ', ' + (pj + 1) + '): ' + terms.join(' + ') + ' = ' + fmtN(raw) + (st.relu ? ' → ReLU → ' + fmtN(val) : '');
    out('pos').textContent = 'row ' + (pi + 1) + ', col ' + (pj + 1) + ' · ' + (st.pos + 1) + ' / 9';
    out('sum').textContent = (st.relu ? 'ReLU(' + fmtN(raw) + ') = ' : '') + fmtN(val);
    out('fm').textContent = F.map(function (r) { return '(' + r.map(fmtN).join(', ') + ')'; }).join(' ');
  }

  /* ---- điều khiển ---- */
  var playBtn = q('[data-act=play]'), relu = q('[data-act=relu]'), selImg = q('[data-sel=img]'), selKer = q('[data-sel=ker]'), acc = 0;
  var loop = V.loop(function (dt) {
    acc += dt;
    if (acc < 0.6) return;
    acc = 0;
    if (st.pos < 8) { st.pos++; paint(); }
    if (st.pos >= 8) { stop(); return false; }
  });
  function stop() { loop.stop(); playBtn.textContent = 'Play'; }
  playBtn.addEventListener('click', function () {
    if (loop.running) { stop(); return; }
    if (st.pos >= 8) { st.pos = 0; paint(); }
    acc = 0; loop.start(); playBtn.textContent = 'Pause';
  });
  q('[data-act=step]').addEventListener('click', function () { stop(); st.pos = (st.pos + 1) % 9; paint(); });
  relu.addEventListener('change', function () { st.relu = relu.checked; paint(); });
  selImg.addEventListener('change', function () { st.img = selImg.value; paint(); });
  selKer.addEventListener('change', function () { st.ker = selKer.value; paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    stop();
    st = { img: 'v', ker: 'v', custom: CUSTOM0, relu: false, pos: 0 };
    ed.set(CUSTOM0); selImg.value = 'v'; selKer.value = 'v'; relu.checked = false;
    if (Kit.dropdown && Kit.dropdown.sync) { Kit.dropdown.sync(selImg); Kit.dropdown.sync(selKer); }
    paint();
  });

  /* Giữ chỗ hàng readout theo chữ dài nhất, để hình không đổi chiều cao khi số đổi. */
  function hold(ro, worst) {
    var dd = Kit.$$('dd', ro), old = dd.map(function (d) { return Array.from(d.childNodes); });
    ro.style.minHeight = '';
    dd.forEach(function (d) { var w = worst[d.getAttribute('data-k')]; if (w) d.textContent = w; });
    var h = ro.offsetHeight;
    dd.forEach(function (d, i) { d.replaceChildren.apply(d, old[i]); });
    ro.style.minHeight = h + 'px'; ro.style.alignContent = 'start';
  }
  function holdAll() {
    hold(q('.k-readouts'), { pos: 'row 3, col 3 · 9 / 9', sum: 'ReLU(−27) = 0', fm: '(0, −27, −27) (0, −27, −27) (0, −27, −27)' });
    var t = calc.textContent;
    calc.style.minHeight = '';
    calc.textContent = 'Window (3, 3): ' + V.range(9).map(function () { return '9·(−1)'; }).join(' + ') + ' = −27 → ReLU → 0';
    var h = calc.offsetHeight;
    calc.textContent = t; calc.style.minHeight = h + 'px';
  }
  paint();
  V.onResize(stage, holdAll);
  document.fonts.ready.then(holdAll);
});
