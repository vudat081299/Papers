/* ch03-conv-slider.js — "Kernel trượt trên ảnh" (chương 03, mục #convolution) và ba lưới số trong tab Image / Kernel / Feature map ngay trên hình.
   Ảnh 5×5, kernel 3×3, stride 1, không padding → feature map 3×3: out[i][j] = Σ_u Σ_v I[i+u][j+v]·K[u][v] (cross-correlation).
   Kiểm (data/03-cnn-resnet.json, viz conv-slider): ảnh cạnh dọc + kernel cạnh dọc → ba hàng (0, 27, 27);
   kernel cạnh ngang → toàn 0; kernel đảo dấu (Custom mặc định) + ReLU → toàn 0.
   Bố cục: ảnh → chùm tia → feature map; bên phải (hẹp thì bên dưới) kernel và tích trong khung. Mở ở vị trí 6 / 9 (khung nằm trên cạnh, tổng 27).
   Màu ảnh: 0 = ô trống, 9 = ngọc đậm nhất.
   Dùng Kit.viz: windowGrid (ảnh có khung trượt, kernel, tích, feature map), ribbon (chùm tia), matrix (kernel tự gõ), legend, loop. */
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
    image: [IMG.v, { gray: 'ink', min: 0, max: 9, label: 'Image 5 by 5: three blank columns of 0, two filled columns of 9' }],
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
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'play', 'aria-pressed': 'false' }, 'Play'],
      ['label.k-choice', ['input', { type: 'checkbox', role: 'switch', 'data-act': 'relu' }], ['span', 'ReLU']],
      ['button.k-btn.k-btn--sm.k-btn--ghost', { type: 'button', 'data-act': 'reset' }, 'Reset']]],
    ui: [V.ui.controls([
      select('img', 'Image', [['v', 'Vertical edge'], ['h', 'Horizontal edge'], ['d', 'Diagonal edge']]),
      select('ker', 'Kernel', [['v', 'Vertical edge'], ['h', 'Horizontal edge'], ['b', 'Blur (all 1/9)'], ['c', 'Custom']])]),
      V.ui.readouts([['pos', 'Position'], ['sum', 'Window sum'], ['fm', 'Feature map'], ['size', 'Output size', '(5 − 3)/1 + 1 = 3 → 3×3']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]'), POS0 = 5;
  var st = { img: 'v', ker: 'v', custom: CUSTOM0, relu: false, pos: POS0 };
  function kernel() { return st.ker === 'c' ? st.custom : KER[st.ker]; }

  /* sân khấu: 4 ô, dòng tính của cửa sổ, chú giải */
  function row(parent, css) { return parent.appendChild(Kit.h('div', { style: 'display: flex; ' + css })); }
  var panels = row(stage, 'flex-wrap: wrap; align-items: center; gap: var(--s4) var(--s7)');
  var main = row(panels, 'position: relative; isolation: isolate; flex: 10 1 300px; max-width: 480px; align-items: center; gap: clamp(36px, 14%, 72px)'), side = row(panels, 'flex: 7 1 210px; max-width: 300px; gap: var(--s5)');
  /* cols: số cột của lưới, để ô của ảnh và của feature map bằng nhau. */
  function panel(parent, cols, title) { return parent.appendChild(Kit.h('div', { class: 'k-viz__panel', style: 'flex: ' + cols + ' 1 0; min-width: 0' }, Kit.h('p', { class: 'k-label' }, title))); }
  /* Thang âm / dương nới rộng hơn số lớn nhất, để ô không chạm hai đầu đậm nhất. */
  function soft(o, M) { var t = 1.5 * Math.max.apply(null, [].concat.apply([], M).map(Math.abs)) || 1; o.min = -t; o.max = t; return M; }
  var oKer = { diverging: true, fmt: fmtK, cell: 46, label: 'Kernel 3 by 3' }, oProd = { diverging: true, fmt: fmtN, cell: 46, label: 'Element-wise products in the current window' }, oOut = { diverging: true, fmt: fmtN, cell: 46, label: 'Feature map 3 by 3', onMove: go };
  function go(r, c) { stop(); st.pos = r * 3 + c; paint(); }
  var blank = R3.map(function () { return [0, 0, 0]; });
  var gImg = V.windowGrid(panel(main, 5, 'Image I'), IMG.v, { win: 3, gray: 'ink', cell: 46, min: 0, max: 9, label: 'Input image 5 by 5, sliding 3 by 3 window', onMove: go });
  var pMap = panel(main, 3, 'Feature map'), pKer = panel(side, 3, 'Kernel K');
  var gKer = V.windowGrid(pKer, soft(oKer, KV), oKer);
  var gProd = V.windowGrid(panel(side, 3, 'I × K in window'), blank, oProd);
  var gOut = V.windowGrid(pMap, blank, oOut);
  /* Chùm tia từ khung 3×3 sang ô ra: một svg nằm dưới hai lưới, nên không che số trong ô. */
  var beam = V.el('svg', { class: 'k-svg', 'aria-hidden': 'true', style: 'position: absolute; z-index: -1; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none' }, main);
  function shine() {
    var b = main.getBoundingClientRect(), r = Math.floor(st.pos / 3), c = st.pos % 3, a = gImg.rect(r, c, 3, 3), o = gOut.rect(r, c);
    if (!b.width) return;
    var x0 = a.x1 - b.left, x1 = o.x0 - b.left, e = [[a.y0 - b.top + 2, o.y0 - b.top + 2], [a.y1 - b.top - 2, o.y1 - b.top - 2]];
    [gKer, gProd].forEach(function (g) { g.el.style.maxWidth = 3 * (o.x1 - o.x0) + 16 + 'px'; });   // kernel và tích: ô bằng ô của ảnh
    V.clear(beam);
    V.ribbon(beam, [x0, e[0][0], e[1][0]], [x1, e[0][1], e[1][1]], { straight: true, color: 'c3', from: .16, to: .2 });
    e.forEach(function (y) { V.el('line', { x1: x0, y1: y[0], x2: x1, y2: y[1], stroke: V.css('c3'), 'stroke-width': 1.25 }, beam); });
  }
  /* Custom: ma trận gõ được thay chỗ lưới kernel, co theo bề rộng ô nên không bị cắt. */
  var ed = V.matrix(pKer, st.custom, { editable: true, step: 1, label: 'Custom kernel values, 3 by 3', onChange: function (m) { st.custom = m; paint(); } });
  Kit.$$('th', ed.el).forEach(function (th) { th.remove(); });
  [ed.el, ed.el.firstChild, Kit.$('table', ed.el)].concat(Kit.$$('input', ed.el)).forEach(function (e) { e.style.width = '100%'; });
  ed.el.style.maxWidth = '11em';
  /* Hai bản chồng cùng một ô lưới, chỉ ẩn / hiện: đổi sang Custom thì hình không cao thêm. */
  pKer.style.cssText += '; display: grid; align-content: start';
  [gKer.el, ed.el].forEach(function (e) { e.style.gridArea = '2 / 1'; });
  var calc = stage.appendChild(Kit.h('p', { class: 'k-control__hint', style: 'margin: var(--s3) 0 0' }));
  V.legend(stage, [{ label: 'current window → its output cell', kind: 'box', color: 'c3' }, { label: 'negative', color: 'c2' }, { label: 'positive', color: 'c1' }]);

  function paint() {
    var I = IMG[st.img], K = kernel(), F = conv(I, K, st.relu), pi = Math.floor(st.pos / 3), pj = st.pos % 3, custom = st.ker === 'c';
    gKer.el.style.visibility = custom ? 'hidden' : ''; ed.el.style.visibility = custom ? '' : 'hidden';
    var P = R3.map(function (u) { return R3.map(function (v) { return Math.round(I[pi + u][pj + v] * K[u][v] * 1e9) / 1e9; }); });
    gImg.update(I); gImg.move(pi, pj);
    if (!custom) gKer.update(soft(oKer, K));
    gProd.update(soft(oProd, P));
    soft(oOut, F);
    gOut.update(R3.map(function (i) { return R3.map(function (j) { return i * 3 + j <= st.pos ? F[i][j] : null; }); })); gOut.move(pi, pj); shine();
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
  }, fig);
  function stop() { loop.stop(); playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Play'; }
  playBtn.addEventListener('click', function () {
    if (loop.running) { stop(); return; }
    if (st.pos >= 8) { st.pos = 0; paint(); }
    acc = 0; loop.start(); playBtn.setAttribute('aria-pressed', 'true'); playBtn.textContent = 'Pause';
  });
  q('[data-act=step]').addEventListener('click', function () { stop(); st.pos = (st.pos + 1) % 9; paint(); });
  relu.addEventListener('change', function () { st.relu = relu.checked; paint(); });
  selImg.addEventListener('change', function () { st.img = selImg.value; paint(); });
  selKer.addEventListener('change', function () { st.ker = selKer.value; paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    stop();
    st = { img: 'v', ker: 'v', custom: CUSTOM0, relu: false, pos: POS0 };
    ed.set(CUSTOM0); selImg.value = 'v'; selKer.value = 'v'; relu.checked = false;
    if (Kit.dropdown && Kit.dropdown.sync) { Kit.dropdown.sync(selImg); Kit.dropdown.sync(selKer); }
    paint();
  });

  paint();
  new ResizeObserver(shine).observe(main);
  /* Giữ chỗ theo chữ dài nhất, để hình không đổi chiều cao khi số đổi. */
  V.hold(q('.k-readouts'), { pos: 'row 3, col 3 · 9 / 9', sum: 'ReLU(−27) = 0', fm: '(−18, −18, −9) (−18, −18, −9) (−18, −18, −9)' });
  V.hold(calc, 'Window (3, 3): ' + V.range(9).map(function () { return '9·(−1)'; }).join(' + ') + ' = −27 → ReLU → 0');
});
