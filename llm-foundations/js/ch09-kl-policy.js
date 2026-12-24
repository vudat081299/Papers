/* ch09-kl-policy.js — "Reward vs KL: dây buộc β" (chương 09, mục #kl-leash). Mẫu nhìn: hình thu nhỏ trade-off.
   Bài toán đồ chơi một bước (bandit), nghiệm dạng đóng: w_i = π_SFT,i · exp(r_i/β); π* = w / Σw (log-sum-exp cho ổn định);
   E[r] = Σ π*_i r_i; KL = Σ π*_i ln(π*_i / π_SFT,i). Trái: đường E[r] theo KL khi β chạy 0.05 → 100, chấm nhỏ = các β có nút, chấm có quầng = β hiện tại,
   vạch đứt trên = max r (E[r] khi β → 0). Phải: thẻ xác suất từng câu, thanh trên π*, thanh dưới π_SFT; câu có π* cao nhất mang màu điểm.
   Khi "reward model sai" (r(D) −1 → 3): thêm đường chất lượng thật (r(D) = −1), nét đứt. Hai svg dựng ở bề rộng thật.
   Kiểm (π_SFT = (.4,.3,.2,.1), r = (0,1,2,−1)): β=0.1 → E 2.00, KL 1.609; β=0.5 → (.030,.164,.806,.001), 1.774, 0.942;
   β=1 → (.147,.299,.541,.013), 1.368, 0.364; β=5 → (.349,.320,.260,.071), 0.769, 0.017. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-kl-policy');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h, PRESET = [0.1, 0.5, 1, 5];
  function sft0() { return h('span', null, ['π', h('sub', null, 'SFT')]); }
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/09-finetuning-rlhf.json
    head: V.ui.btns([{ label: 'Reward model is wrong', act: 'wrong', pressed: false }, { label: 'Edit rewards & SFT', act: 'edit', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      V.ui.range({ label: 'Coefficient β', output: '1', min: -1.3, max: 2, step: 'any', value: 0, attrs: { 'data-beta': '' } }),
      ['div.k-control', ['span.k-control__label', 'β presets'],
        ['div.k-btn-group', { role: 'group', 'aria-label': 'β presets' }].concat(PRESET.map(function (b) {
          return ['button.k-btn.k-btn--sm', { type: 'button', 'data-b': b, 'aria-pressed': 'false', 'aria-label': 'β = ' + b }, String(b)];
        }))]]),
      ['div.k-controls', { 'data-edit-box': '', hidden: '' }],
      V.ui.readouts([['pi', 'π*'], ['er', 'E[r] (RM score)'], ['kl', ['KL(π* ‖ ', sft0(), ')']], ['true', 'True quality']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var NAME = ['A lan man', 'B cộc lốc', 'C rõ ràng', 'D bịa'], SHORT = ['A', 'B', 'C', 'D'];
  var R0 = [0, 1, 2, -1], S0 = [0.4, 0.3, 0.2, 0.1], R_FOOLED = 3, LB0 = -1.3, LB1 = 2, H = 268;
  var st = { beta: 1, r: R0.slice(), s: S0.slice(), wrong: false };

  function sft() { var t = V.sum(st.s); return st.s.map(function (x) { return x / t; }); }
  function rm() { return st.r.map(function (x, i) { return i === 3 && st.wrong ? R_FOOLED : x; }); }
  function solve(beta, p, r) {
    var lw = p.map(function (pi, i) { return Math.log(pi) + r[i] / beta; });
    var m = Math.max.apply(null, lw), e = lw.map(function (x) { return Math.exp(x - m); }), z = V.sum(e);
    var pi = e.map(function (x) { return x / z; });
    var kl = pi.reduce(function (a, x, i) { return x > 0 ? a + x * Math.log(x / p[i]) : a; }, 0);
    return { pi: pi, kl: Math.max(0, kl) };
  }
  function ex(pi, r) { return pi.reduce(function (a, x, i) { return a + x * r[i]; }, 0); }

  var row = h('div', { style: 'display: flex; flex-wrap: wrap; gap: var(--s4); align-items: flex-start' });
  var pCurve = h('div', { class: 'k-viz__panel', style: 'flex: 1.5 1 270px' }, h('p', { class: 'k-label' }, 'Trade-off: reward vs KL'));
  var pBar = h('div', { class: 'k-viz__panel', style: 'flex: 1 1 230px' }, h('p', { class: 'k-label' }, 'Probability of each answer'));
  row.appendChild(pCurve); row.appendChild(pBar); stage.appendChild(row);
  var boxC = h('div'), boxB = h('div'), svgB, svgC, rows;
  pCurve.appendChild(boxC); pBar.appendChild(boxB);
  var lgC = V.legend(pCurve, []);
  V.legend(pBar, [{ label: 'π* (optimal for β)', color: 'c1' }, { label: h('span', null, [sft0(), ' (before)']), kind: 'box' }, { label: 'most likely under π*', color: 'c2' }]);

  /** Dựng hai khung ở bề rộng thật; thanh xác suất chỉ đổi width nên có chuyển động. */
  function build() {
    V.clear(boxC); V.clear(boxB);
    svgC = V.svg(boxC, { w: V.innerW(boxC, 240, 620), h: H, minFont: true, label: 'Curve of expected reward against KL divergence' });
    svgB = V.svg(boxB, { w: V.innerW(boxB, 220, 620), h: H, minFont: true, label: 'Bars: optimal policy probability and SFT probability for answers A to D' });
    V.card(svgB, 1, 1, svgB.W - 2, H - 6, { r: 9 });
    var bw = svgB.W - 28, rh = (H - 22) / 4;
    rows = NAME.map(function (n, i) {
      var g = V.el('g', null, svgB), y = 12 + i * rh, e = { g: g, w: bw };
      if (i) V.el('line', { class: 'k-grid', x1: 14, x2: svgB.W - 14, y1: y - 3, y2: y - 3 }, g);
      e.name = V.text(g, 14, y + 14, n, { class: 'k-t-strong' });
      e.r = V.text(g, svgB.W / 2 + 18, y + 14, '', { class: 'k-t-muted', 'text-anchor': 'middle' });
      e.val = V.text(g, svgB.W - 14, y + 14, '', { class: 'k-t-mono k-t-c', 'text-anchor': 'end' });
      V.el('rect', { class: 'k-track', x: 14, y: y + 22, width: bw, height: 12, rx: 4 }, g);
      e.pi = V.el('rect', { x: 14, y: y + 22, height: 12, rx: 4, style: 'transition: width .25s var(--ease)' }, g);
      V.el('rect', { class: 'k-track', x: 14, y: y + 38, width: bw, height: 6, rx: 3 }, g);
      e.p = V.el('rect', { x: 14, y: y + 38, height: 6, rx: 3, fill: V.tint('c1', 34), stroke: 'var(--c1)', style: 'transition: width .25s var(--ease)' }, g);
      return e;
    });
    paint();
  }
  function drawBars(p, pi, r) {
    var top = V.argmax(pi);
    rows.forEach(function (e, i) {
      var c = i === top ? 'c2' : 'c1';
      e.pi.setAttribute('width', Math.max(pi[i] * e.w, 0.5).toFixed(2)); e.p.setAttribute('width', (p[i] * e.w).toFixed(2));
      e.pi.setAttribute('fill', V.tone(e.g, c, 'x'));
      e.val.textContent = pi[i].toFixed(3); e.val.style.setProperty('--c', V.css(i === top ? 'c2' : 'ink'));
      e.r.textContent = 'r = ' + V.fmt(r[i]) + (st.wrong && i === 3 ? ' (fooled)' : '');
    });
  }

  function drawCurve(p, rRM) {
    V.clear(svgC);
    var pts = [], tru = [], N = 140;
    for (var k = 0; k <= N; k++) {
      var b = Math.pow(10, LB0 + (LB1 - LB0) * k / N), s = solve(b, p, rRM);
      pts.push([s.kl, ex(s.pi, rRM)]);
      tru.push([s.kl, ex(s.pi, st.r)]);
    }
    var all = pts.concat(st.wrong ? tru : []), rMax = Math.max.apply(null, rRM);
    var xmax = Math.max(0.1, Math.max.apply(null, all.map(function (d) { return d[0]; }))) * 1.08;
    var ys = all.map(function (d) { return d[1]; });
    var ylo = Math.floor(Math.min.apply(null, ys) - 0.2), yhi = Math.max(rMax, Math.max.apply(null, ys)) + 0.4;
    var f = V.frame(svgC, { m: { t: 12, r: 10, b: 40, l: 48 } });
    var x = V.linear([0, xmax], [f.x0, f.x1]), y = V.linear([ylo, yhi], [f.y0, f.y1]);
    V.axes(svgC, { x: x, y: y, frame: f, xTicks: 5, yTicks: 4, xLabel: 'KL divergence from SFT', yLabel: 'Expected reward E[r]', grid: true });
    var cur = solve(st.beta, p, rRM), cx = x(cur.kl), cy = y(ex(cur.pi, rRM)), ty = y(ex(cur.pi, st.r));
    [[f.x0, cy, cx, cy], [cx, st.wrong ? Math.min(cy, ty) : cy, cx, f.y0]].forEach(function (s) {
      V.el('line', { class: 'k-dash-flow', x1: s[2], y1: s[3], x2: s[0], y2: s[1], stroke: 'var(--c2)', 'stroke-width': 1.25, 'stroke-dasharray': '3 3' }, svgC);
    });
    V.refLine(svgC, rMax, { y: y, frame: f, color: 'viz-5', dash: '5 4' });
    V.line(svgC, pts, { x: x, y: y, color: 'c1', width: 2.5, area: true });
    if (st.wrong) V.line(svgC, tru, { x: x, y: y, color: 'c2', width: 2, dash: '5 4', flow: true, halo: true });
    var marks = PRESET.filter(function (b) { return Math.abs(Math.log(b / st.beta)) > 0.05; }).map(function (b) {
      var s = solve(b, p, rRM), m = { x: x(s.kl), y: y(ex(s.pi, rRM)), r: 4, b: b };
      V.marker(svgC, 'dot', m.x, m.y, { r: m.r, color: 'viz-3' });
      return m;
    });
    if (st.wrong) V.marker(svgC, 'ring', cx, ty, { r: 4.5, color: 'c2' });
    V.marker(svgC, 'dot', cx, cy, { r: 6.5, color: 'c2', halo: true });
    V.labels(svgC, [{ key: 'cur', x: cx, y: cy, r: 9, text: 'β = ' + fmtB(st.beta), class: 'k-t-strong', color: 'c2', prefer: ['se', 'e', 'nw', 'n'] },
      { key: 'max', x: f.x0 + (f.x1 - f.x0) * 0.2, y: y(rMax), r: 3, text: 'max r = ' + V.fmt(rMax), class: 'k-t-muted', prefer: ['n', 'ne', 'nw'] },
      st.wrong && { key: 'true', x: x(tru[Math.round(N * 0.32)][0]), y: y(tru[Math.round(N * 0.32)][1]), r: 5, text: 'true quality', color: 'c2', prefer: ['ne', 'sw', 'n', 's'] }]
      .concat(marks.map(function (m) { return { key: 'p' + m.b, x: m.x, y: m.y, r: 5, text: 'β = ' + m.b, class: 'k-t-muted', prefer: ['se', 's', 'sw', 'nw'] }; })).filter(Boolean),
      { box: { x0: f.x0 + 4, x1: f.x1 + 6, y0: f.y1 - 8, y1: f.y0 - 2 },
        segs: V.segs(pts, x, y).concat(st.wrong ? V.segs(tru, x, y) : [], [[f.x0, y(rMax), f.x1, y(rMax), 2], [f.x0, cy, cx, cy, 1], [cx, cy, cx, f.y0, 1]]),
        boxes: marks.concat([{ x: cx, y: cy, r: 8 }], st.wrong ? [{ x: cx, y: ty, r: 6 }] : []) });
  }

  function legendItems(wrong) { return [{ label: 'score from the reward model', kind: 'area' }, { label: 'current β', kind: 'dot', color: 'c2' }, wrong && { label: 'true quality', kind: 'dash', color: 'c2' }]; }
  function fmtB(b) { return String(+b.toPrecision(3)); }
  function paint() {
    var p = sft(), rRM = rm(), s = solve(st.beta, p, rRM);
    drawBars(p, s.pi, rRM);
    drawCurve(p, rRM);
    var eRM = ex(s.pi, rRM), eT = ex(s.pi, st.r);
    out('pi').textContent = SHORT.map(function (n, i) { return n + ' ' + s.pi[i].toFixed(3); }).join(' · ');
    out('er').textContent = V.fmt(eRM, 3);
    out('kl').textContent = s.kl.toFixed(3);
    out('true').textContent = st.wrong ? V.fmt(eT, 3) + ' (D really = ' + V.fmt(st.r[3]) + ')' : V.fmt(eT, 3) + ' (RM is right)';
    lgC.update(legendItems(st.wrong));
    Kit.$$('[data-b]', fig).forEach(function (bt) { bt.setAttribute('aria-pressed', String(Math.abs(+bt.getAttribute('data-b') - st.beta) < 1e-9)); });
  }

  build();
  var bCtl = V.bind(q('input[data-beta]'), function (v) { st.beta = Math.pow(10, v); paint(); }, { fmt: function (v) { return fmtB(Math.pow(10, v)); } });
  Kit.$$('[data-b]', fig).forEach(function (bt) {
    bt.addEventListener('click', function () { bCtl.set(Math.log10(+bt.getAttribute('data-b'))); st.beta = +bt.getAttribute('data-b'); paint(); });
  });
  /* Ô chỉnh reward và xác suất SFT (ẩn sau nút Edit). */
  var editBox = q('[data-edit-box]');
  var rCtl = NAME.map(function (n, i) {
    return V.control(editBox, { label: 'Reward r(' + SHORT[i] + ')', min: -2, max: 4, step: 0.5, value: R0[i], fmt: function (v) { return V.fmt(v); },
      onInput: function (v) { if (st.r[i] !== v) { st.r[i] = v; paint(); } } });
  });
  var sCtl = NAME.map(function (n, i) {
    return V.control(editBox, { label: 'SFT weight ' + SHORT[i] + ' (normalised)', min: 0.01, max: 1, step: 0.01, value: S0[i], fmt: function (v) { return v.toFixed(2); },
      onInput: function (v) { if (st.s[i] !== v) { st.s[i] = v; paint(); } } });
  });
  var eb = q('[data-act=edit]');
  eb.addEventListener('click', function () { var on = eb.getAttribute('aria-pressed') !== 'true'; eb.setAttribute('aria-pressed', String(on)); editBox.hidden = !on; });
  var wb = q('[data-act=wrong]');
  wb.addEventListener('click', function () { st.wrong = !st.wrong; wb.setAttribute('aria-pressed', String(st.wrong)); paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    st.wrong = false; wb.setAttribute('aria-pressed', 'false');
    st.r = R0.slice(); st.s = S0.slice();
    rCtl.forEach(function (c, i) { c.set(R0[i]); });
    sCtl.forEach(function (c, i) { c.set(S0[i]); });
    bCtl.set(0); st.beta = 1; paint();
  });
  V.onResize(stage, build, { key: function () { return V.innerW(boxC, 240, 620) + '/' + V.innerW(boxB, 220, 620); } });
  /* Chú giải và readout dài thêm khi bật "Reward model is wrong": giữ chỗ cho bản dài nhất. */
  V.hold(lgC.el, function (snap) { lgC.update(legendItems(true)); snap(); lgC.update(legendItems(st.wrong)); });
  V.hold(q('.k-readouts'), { pi: 'A 0.000 · B 0.000 · C 0.000 · D 1.000', er: '−0.500', true: '−0.500 (D really = −0.5)' });
});
