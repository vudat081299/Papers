/* ch03-conv-size.js — "Máy tính kích thước output và số parameter" (chương 03, mục #output-size).
   H_out = ⌊(H − k + 2p)/s⌋ + 1; params = K·(k·k·C + 1); so với fully-connected H·H·C → 4096.
   Kiểm (data/03-cnn-resnet.json): (32, 5, 0, 1) → 28; 64 kernel 3×3×3 → 1792; AlexNet conv1 (11, s4): 224 → 54.25, 227 → 55;
   96·11·11·3 = 34,848 weight; 224·224·3·4096 ≈ 616 triệu. Dùng Kit.viz: stride (dải ô), bind. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-conv-size');
  if (!fig) return;
  var V = Kit.viz;
  var PRE = {
    quiz1: { label: 'k = 5', v: { H: 32, k: 5, p: 0, s: 1, C: 1, K: 1 } },
    quiz2: { label: 'K = 64', v: { H: 32, k: 3, p: 0, s: 1, C: 3, K: 64 } },
    alex224: { label: 'AlexNet 224', v: { H: 224, k: 11, p: 0, s: 4, C: 3, K: 96 } },
    alex227: { label: '227', aria: 'AlexNet 227', v: { H: 227, k: 11, p: 0, s: 4, C: 3, K: 96 } }
  };
  var START = { H: 5, k: 3, p: 0, s: 1, C: 1, K: 1 };
  function range(key, label, min, max) { return V.ui.range({ label: label, min: min, max: max, step: 1, value: START[key], attrs: { 'data-in': key } }); }
  V.ui(fig, {
    head: [['div.k-btns',
      ['div.k-btn-group', { role: 'group', 'aria-label': 'Examples' }].concat(Object.keys(PRE).map(function (id) {
        return ['button.k-btn.k-btn--sm', { type: 'button', 'data-preset': id, 'aria-pressed': 'false', 'aria-label': PRE[id].aria || null }, PRE[id].label];
      })),
      ['button.k-btn.k-btn--sm.k-btn--ghost', { type: 'button', 'data-act': 'reset' }, 'Reset']]],
    /* Nhóm 1 (H, k, p, s) quyết định hình vẽ, dính đáy màn điện thoại cùng H_out; nhóm 2 (C, K) chỉ đổi số parameter, nằm dưới. */
    ui: [
      ['div.k-viz__dock',
        ['div.k-controls', { style: 'grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr))' },
          range('H', 'Input H', 5, 256), range('k', 'Kernel k', 1, 11), range('p', 'Padding p', 0, 5), range('s', 'Stride s', 1, 4)],
        ['dl.k-readouts', ['div', ['dt', 'H', ['sub', 'out']], ['dd', { 'data-k': 'out' }, '—']]]],
      V.ui.controls([range('C', 'Input channels C', 1, 256), range('K', 'Kernels K', 1, 384)]),
      V.ui.readouts([['params', 'Conv params'], ['fc', 'Fully-connected to 4096']])]
  });
  Kit.$$('dt', fig).forEach(function (d) { d.classList.add('k-nowrap'); });
  var q = function (s) { return fig.querySelector(s); };
  var st = Object.assign({}, START);
  function n(x) { return Math.round(x).toLocaleString('en-US'); }
  function strip() { return { n: st.H, k: st.k, p: st.p, s: st.s }; }
  var row = V.stride(q('[data-stage]'), strip());

  function draw() {
    var H = st.H, k = st.k, p = st.p, s = st.s, span = H - k + 2 * p, exact = span / s + 1;
    row.update(strip());
    q('[data-k=out]').textContent = span < 0 ? 'k > H + 2p: no valid position'
      : '(' + H + ' − ' + k + ' + 2·' + p + ') / ' + s + ' + 1 = ' + (Number.isInteger(exact) ? exact : (+exact.toFixed(2)) + ' → ' + row.out().out + ' (not an integer!)');
    var wts = st.K * k * k * st.C, fc = H * H * st.C * 4096;
    q('[data-k=params]').textContent = st.K + '·(' + k + '·' + k + '·' + st.C + ' + 1) = ' + n(wts + st.K) + ' (' + n(wts) + ' weights + ' + n(st.K) + ' bias)';
    q('[data-k=fc]').textContent = n(H * H * st.C) + ' × 4096 = ' + (fc >= 1e6 ? (fc / 1e6).toFixed(1) + 'M' : n(fc)) + ' weights';
    Kit.$$('[data-preset]', fig).forEach(function (b) {
      var v = PRE[b.getAttribute('data-preset')].v;
      b.setAttribute('aria-pressed', String(Object.keys(v).every(function (key) { return v[key] === st[key]; })));
    });
  }
  var B = {}, ready = false;
  Object.keys(START).forEach(function (key) {
    B[key] = V.bind(q('[data-in=' + key + ']'), function (v) { st[key] = v; if (ready) draw(); });
  });
  function preset(v) { ready = false; Object.keys(v).forEach(function (key) { B[key].set(v[key]); }); ready = true; draw(); }
  Kit.$$('[data-preset]', fig).forEach(function (b) { b.addEventListener('click', function () { preset(PRE[b.getAttribute('data-preset')].v); }); });
  q('[data-act=reset]').addEventListener('click', function () { preset(START); });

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
    Kit.$$('.k-readouts', fig).forEach(function (ro) {
      hold(ro, { out: '(224 − 11 + 2·0) / 4 + 1 = 54.25 → 54 (not an integer!)', params: '384·(11·11·256 + 1) = 11,895,168 (11,894,784 weights + 384 bias)', fc: '16,777,216 × 4096 = 68719.5M weights' });
    });
  }
  ready = true; draw();
  V.onResize(fig, holdAll);
  document.fonts.ready.then(holdAll);
});
