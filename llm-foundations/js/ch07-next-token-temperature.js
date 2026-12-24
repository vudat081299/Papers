/* ch07-next-token-temperature.js — "Đoán token tiếp theo với temperature" (chương 07, mục #temperature).
   p_i = softmax(z / T) (trừ max trước exp, V.softmax); loss = −ln p(đô). Rút mẫu bằng V.rng(42) (mulberry32) — tất định;
   đổi T hay logits thì đặt lại bộ đếm và seed. Số mặc định khớp data/07-pretraining.json:
   T=1 → (0.823, 0.111, 0.041, 0.025), loss 0.195; T=0.5 → (0.979, 0.018, 0.002, 0.001); T=2 → (0.567, 0.208, 0.126, 0.098). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-next-token-temperature');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/07-pretraining.json
    head: V.ui.btns([{ label: 'Edit logits', act: 'logits', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      V.ui.range({ label: 'Temperature T', output: '1.00', min: 0.1, max: 3, step: 0.05, value: 1, attrs: { 'data-temp': '' } }),
      ['div.k-btns', { style: 'flex-basis: auto' },
        ['button.k-btn.k-btn--sm.k-btn--primary', { type: 'button', 'data-act': 'one' }, 'Sample 1'],
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'hundred' }, 'Sample 100'],
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'greedy' }, 'Greedy']]]),
      ['div.k-controls', { 'data-logit-box': '', hidden: '' }],
      V.ui.readouts([['p', 'p(đô)'], ['loss', 'Loss if answer = đô'], ['pick', 'Picked token'], ['n', 'Samples drawn']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var TOK = ['đô', 'phố', 'nhà', 'sông'], Z0 = [4, 2, 1, 0.5], SEED = 42;
  var st = { T: 1, z: Z0.slice(), counts: [0, 0, 0, 0], n: 0, pick: null, how: '', rng: V.rng(SEED) };

  /* Dòng ngữ cảnh: "Hà Nội là thủ ▢" — ô cuối (nét đứt) hiện token vừa chọn. */
  var slot = h('span', { class: 'k-token is-new', style: '--c: var(--c2)' }, '▢');
  var ctx = h('div', { class: 'k-tokens', 'aria-live': 'polite' }, ['Hà', 'Nội', 'là', 'thủ'].map(function (t) {
    return h('span', { class: 'k-token', style: '--c: var(--c1)' }, t);
  }).concat([slot]));
  var panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 250px' });
  var pP = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Probability after softmax'));
  var pC = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Share of samples drawn'));
  panels.appendChild(pP); panels.appendChild(pC);
  stage.appendChild(ctx); stage.appendChild(panels);
  var pct = function (x) { return (x * 100).toFixed(1) + '%'; };
  var probBars = V.bars(pP, [0, 0, 0, 0], { labels: TOK, max: 1, w: 320, rowH: 28, labelW: 50, fmt: function (x) { return x.toFixed(3); }, label: 'Next-token probabilities' });
  var cntBars = V.bars(pC, [0, 0, 0, 0], { labels: TOK, max: 1, w: 320, rowH: 28, labelW: 50, fmt: pct, label: 'Share of sampled tokens' });

  /* Thanh trượt logit (ẩn sau nút "Edit logits"). */
  var logitBox = q('[data-logit-box]');
  var logitCtl = TOK.map(function (t, i) {
    return V.control(logitBox, { label: 'Logit z(' + t + ')', min: -2, max: 6, step: 0.1, value: Z0[i], fmt: function (v) { return v.toFixed(1); },
      onInput: function (v) { if (st.z[i] !== v) { st.z[i] = v; restart(); } } });
  });

  function probs() { return V.softmax(st.z, st.T); }
  function restart() { st.counts = [0, 0, 0, 0]; st.n = 0; st.pick = null; st.rng = V.rng(SEED); paint(); }
  function draw(p) {
    var u = st.rng(), acc = 0;
    for (var i = 0; i < p.length; i++) { acc += p[i]; if (u < acc) return i; }
    return p.length - 1;
  }
  function sample(k) {
    var p = probs();
    for (var j = 0; j < k; j++) { var i = draw(p); st.counts[i]++; st.n++; st.pick = i; }
    st.how = k === 1 ? 'sampled' : 'last of ' + k;
    paint();
  }
  function paint() {
    var p = probs();
    var top = V.argmax(p);
    probBars.update(p, { highlight: st.pick == null ? top : st.pick });
    cntBars.update(st.counts.map(function (c) { return st.n ? c / st.n : 0; }), { highlight: st.pick });
    out('p').textContent = p[0].toFixed(3);
    out('loss').textContent = (-Math.log(p[0])).toFixed(3);
    slot.textContent = st.pick == null ? '▢' : TOK[st.pick];
    out('pick').textContent = st.pick == null ? '—' : TOK[st.pick] + ' (' + st.how + ', p = ' + p[st.pick].toFixed(3) + ')';
    out('n').textContent = st.n ? st.n + ' · ' + TOK.map(function (t, i) { return t + ' ' + st.counts[i]; }).join(' · ') : '0';
  }

  var tCtl = V.bind(q('input[data-temp]'), function (v) { if (st.T !== v) { st.T = v; restart(); } }, { fmt: function (v) { return v.toFixed(2); } });
  q('[data-act=one]').addEventListener('click', function () { sample(1); });
  q('[data-act=hundred]').addEventListener('click', function () { sample(100); });
  q('[data-act=greedy]').addEventListener('click', function () { st.pick = V.argmax(probs()); st.how = 'greedy'; paint(); });
  var lb = q('[data-act=logits]');
  lb.addEventListener('click', function () {
    var on = lb.getAttribute('aria-pressed') !== 'true';
    lb.setAttribute('aria-pressed', String(on));
    logitBox.hidden = !on;
  });
  q('[data-act=reset]').addEventListener('click', function () {
    st.z = Z0.slice(); st.T = 1;
    logitCtl.forEach(function (c, i) { c.set(Z0[i]); });
    tCtl.set(1);
    restart();
  });
  /* Giữ chỗ cho readout dài nhất, để bấm Sample không đẩy phần dưới. */
  var ro = q('.k-readouts');
  function hold() {
    ro.style.minHeight = '';
    out('pick').textContent = 'sông (last of 100, p = 0.000)';
    out('n').textContent = '900 · đô 700 · phố 100 · nhà 100 · sông 100';
    ro.style.minHeight = ro.offsetHeight + 'px';
    paint();
  }
  restart();
  V.onResize(fig, hold);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hold);
});
