/* ch07-next-token-temperature.js — "Đoán token tiếp theo với temperature" (chương 07, mục #temperature).
   p_i = softmax(z / T) (trừ max trước exp, V.softmax); loss = −ln p(đô). Rút mẫu bằng V.rng(42) (mulberry32) — tất định;
   đổi T hay logits thì đặt lại bộ đếm và seed. Số mặc định khớp data/07-pretraining.json:
   Bố cục theo hình mini `trade-off`: trái là p theo T của cả bốn token (tính thật trên T ∈ [0.1, 3]), quầng ở T đang chọn; phải là thẻ các thanh.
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
      ['div.k-btns',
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
  var panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 230px' });
  var pT = h('div', { class: 'k-viz__panel' }), pP = h('div', { class: 'k-viz__panel' });
  panels.appendChild(pT); panels.appendChild(pP);
  stage.appendChild(ctx); stage.appendChild(panels);
  var probBars = V.bars(pP, [0, 0, 0, 0], { card: 'Probability after softmax', labels: TOK, max: 1, w: 290, rowH: 45, fmt: function (x) { return x.toFixed(3); }, label: 'Next-token probabilities; rings: share of samples drawn' });
  V.legend(pP, [{ label: 'share of samples drawn', kind: 'ring', color: 'viz-ink' }]);

  /* Đường p(token) theo T. Chỉ vẽ lại phần đường khi logits đổi; điểm đang xét vẽ lại mỗi lần. */
  var TMIN = 0.1, TMAX = 3, svg, fr, x, y, gNow, drawn;
  function drawCurves() {
    if (svg) svg.remove();
    drawn = st.z.join();
    var wide = V.innerW(stage, 200, 1000) >= 560;
    panels.style.gridTemplateColumns = wide ? 'minmax(0, 1.55fr) minmax(0, 1fr)' : '';
    var W = V.innerW(pT, 200, 700);
    svg = V.svg(pT, { w: W, h: wide ? 264 : 220, minFont: true, label: 'Probability of each token as temperature goes from 0.1 to 3' });
    fr = V.frame(svg, { m: { t: 14, r: 48, b: 42, l: 48 } });
    x = V.linear([0, TMAX], [fr.x0, fr.x1]); y = V.linear([0, 1], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: W < 340 ? [0, 1, 2, 3] : [0, 0.5, 1, 1.5, 2, 2.5, 3], yTicks: [0, 0.25, 0.5, 0.75, 1], xLabel: 'Temperature T', yLabel: 'Probability' });
    V.refLine(svg, 1 / TOK.length, { y: y, frame: fr, color: 'viz-axis' });
    var curves = TOK.map(function (t, i) { return V.fn(function (T) { return V.softmax(st.z, T)[i]; }, [TMIN, TMAX], 90); });
    [3, 2, 1, 0].forEach(function (i) { V.line(svg, curves[i], { x: x, y: y, color: i ? 'viz-3' : 'c1', width: i ? 1.5 : 2.5, area: !i, label: TOK[i] }); });
    [0.5, 1, 1.5, 2, 2.5].forEach(function (T) { V.marker(svg, 'dot', x(T), y(V.softmax(st.z, T)[0]), { r: 3.6, color: 'viz-3' }); });
    gNow = V.el('g', null, svg);
    /* Tên token ở cuối đường, xếp cách nhau cho khỏi đè. */
    var last = Infinity;
    TOK.map(function (t, i) { return [curves[i][90][1], t, i]; }).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (e) {
      last = Math.min(y(e[0]) + 4, last - 14);
      V.text(svg, fr.x1 + 16, last, e[1], { class: 'k-t-mono' + (e[2] ? '' : ' k-t-on') });
    });
  }
  function drawNow(p, i) {   // vạch dóng nét đứt + quầng ở T đang chọn, trên đường của token đang nhấn
    V.clear(gNow);
    var px = x(st.T), py = y(p[i]);
    V.el('path', { class: 'k-dash-flow', d: 'M' + px + ',' + py + 'V' + fr.y0 + 'M' + px + ',' + py + 'H' + fr.x0, fill: 'none', stroke: 'var(--c2)', 'stroke-width': 1.25, 'stroke-dasharray': '3 3' }, gNow);
    V.marker(gNow, 'dot', px, py, { r: 6.5, color: 'c2', halo: true });
  }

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
    var hl = st.pick == null ? top : st.pick;
    probBars.update(p, { highlight: hl, marks: st.n ? st.counts.map(function (c) { return c / st.n; }) : null });
    if (drawn !== st.z.join()) drawCurves();
    drawNow(p, hl);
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
  restart();
  V.onResize(stage, function () { drawCurves(); paint(); });
  V.hold(q('.k-readouts'), { pick: 'sông (last of 100, p = 0.000)', n: '900 · đô 700 · phố 100 · nhà 100 · sông 100' });   // để bấm Sample không đẩy phần dưới
});
