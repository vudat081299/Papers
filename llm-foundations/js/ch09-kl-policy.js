/* ch09-kl-policy.js — "Reward vs KL: dây buộc β" (chương 09, mục #kl-leash).
   Bài toán đồ chơi một bước (bandit), nghiệm dạng đóng: w_i = π_SFT,i · exp(r_i/β); π* = w / Σw (log-sum-exp cho ổn định);
   E[r] = Σ π*_i r_i; KL = Σ π*_i ln(π*_i / π_SFT,i). Trái: V.groupedBars, π_SFT (xám) và π* (màu). Phải: đường E[r] theo KL khi β chạy
   0.05 → 100, chấm = β hiện tại (nhãn β: V.label, tránh đường và chấm); khi "reward model sai" (r(D) −1 → 3), thêm đường chất lượng thật (r(D) = −1), nét đứt.
   Kiểm (π_SFT = (.4,.3,.2,.1), r = (0,1,2,−1)): β=0.1 → E 2.00, KL 1.609; β=0.5 → (.030,.164,.806,.001), 1.774, 0.942;
   β=1 → (.147,.299,.541,.013), 1.368, 0.364; β=5 → (.349,.320,.260,.071), 0.769, 0.017. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-kl-policy');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  function sft0() { return h('span', null, ['π', h('sub', null, 'SFT')]); }
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/09-finetuning-rlhf.json
    head: V.ui.btns([{ label: 'Reward model is wrong', act: 'wrong', pressed: false }, { label: 'Edit rewards & SFT', act: 'edit', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      V.ui.range({ label: 'Coefficient β', output: '1', min: -1.3, max: 2, step: 'any', value: 0, attrs: { 'data-beta': '' } }),
      ['div.k-control', ['span.k-control__label', 'β presets'],
        ['div.k-btn-group', { role: 'group', 'aria-label': 'β presets' }].concat(['0.1', '0.5', '1', '5'].map(function (b) {
          return ['button.k-btn.k-btn--sm', { type: 'button', 'data-b': b, 'aria-pressed': 'false', 'aria-label': 'β = ' + b }, b];
        }))]]),
      ['div.k-controls', { 'data-edit-box': '', hidden: '' }],
      V.ui.readouts([['pi', 'π*'], ['er', 'E[r] (RM score)'], ['kl', ['KL(π* ‖ ', sft0(), ')']], ['true', 'True quality']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var NAME = ['A lan man', 'B cộc lốc', 'C rõ ràng', 'D bịa'], SHORT = ['A', 'B', 'C', 'D'];
  var R0 = [0, 1, 2, -1], S0 = [0.4, 0.3, 0.2, 0.1], R_FOOLED = 3, LB0 = -1.3, LB1 = 2;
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

  var panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
  var pBar = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Probability of each answer'));
  var pCurve = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Trade-off: reward vs KL'));
  panels.appendChild(pBar); panels.appendChild(pCurve); stage.appendChild(panels);

  var svgB = V.svg(pBar, { w: 360, h: 230, minFont: true, label: 'Grouped bars: SFT probability and optimal policy probability for answers A to D' });
  var svgC = V.svg(pCurve, { w: 360, h: 230, minFont: true, label: 'Curve of expected reward against KL divergence' });
  V.legend(pBar, [{ label: h('span', null, [sft0(), ' (before)']), color: 'ink-4' }, { label: 'π* (optimal for β)', color: 'c1' }]);
  var lgC = V.legend(pCurve, []);

  function drawBars(p, pi, r) {
    V.clear(svgB);
    var c = V.colors(), k = V.fontK(svgB), f = V.frame(svgB, { m: { t: 16, r: 4, b: 30 + 16 * k, l: 12 + 22 * k } });      // k > 1: màn hẹp, chữ đã phóng
    var y = V.linear([0, 1], [f.y0, f.y1]), band = V.band(4, [f.x0, f.x1], 0.14);
    V.axes(svgB, { y: y, x: V.linear([0, 1], [f.x0, f.x1]), xTicks: [], frame: f, yTicks: 5, fmtY: function (v) { return v.toFixed(1); }, grid: true });
    var gb = V.groupedBars(svgB, p.map(function (v, i) { return [v, pi[i]]; }), { band: band, y: y, base: f.y0, gap: 8,
      attrs: function (i, j) { return j === 0 ? { fill: c.ink4, opacity: 0.55 } : { fill: st.wrong && i === 3 ? c.c2 : c.c1 }; } });
    for (var i = 0; i < 4; i++) {
      var fooled = st.wrong && i === 3;
      V.text(svgB, gb.x(i, 1) + gb.w / 2, y(pi[i]) - 4, pi[i].toFixed(3), { 'text-anchor': 'middle', class: 'k-t-mono' });
      V.text(svgB, band.center(i), f.y0 + 16, NAME[i], { 'text-anchor': 'middle', class: k > 1.15 ? 'k-t-muted' : 'k-t-strong' });
      V.text(svgB, band.center(i), f.y0 + 16 + 16 * k, 'r = ' + V.fmt(r[i]) + (fooled ? k > 1.15 ? ' ✗' : ' (fooled)' : ''), { 'text-anchor': 'middle', class: 'k-t-muted' });
    }
  }

  function drawCurve(p, rRM) {
    V.clear(svgC);
    var c = V.colors(), pts = [], tru = [], N = 140;
    for (var k = 0; k <= N; k++) {
      var b = Math.pow(10, LB0 + (LB1 - LB0) * k / N), s = solve(b, p, rRM);
      pts.push([s.kl, ex(s.pi, rRM)]);
      tru.push([s.kl, ex(s.pi, st.r)]);
    }
    var all = pts.concat(st.wrong ? tru : []);
    var xmax = Math.max(0.1, Math.max.apply(null, all.map(function (d) { return d[0]; }))) * 1.08;
    var ys = all.map(function (d) { return d[1]; });
    var ylo = Math.floor(Math.min.apply(null, ys) - 0.2), yhi = Math.ceil(Math.max.apply(null, ys) + 0.1);
    var f = V.frame(svgC, { m: { t: 20, r: 14, b: 40, l: 48 } });
    var x = V.linear([0, xmax], [f.x0, f.x1]), y = V.linear([ylo, yhi], [f.y0, f.y1]);
    V.axes(svgC, { x: x, y: y, frame: f, xLabel: 'KL divergence from SFT', yLabel: 'Expected reward E[r]', grid: true });
    V.line(svgC, pts, { x: x, y: y, color: c.c1, width: 2 });
    if (st.wrong) V.line(svgC, tru, { x: x, y: y, color: c.c2, width: 2, dash: '5 4' });
    var cur = solve(st.beta, p, rRM);
    var cx = x(cur.kl), dots = [[ex(cur.pi, rRM), c.c1]].concat(st.wrong ? [[ex(cur.pi, st.r), c.c2]] : []);
    dots.forEach(function (d) { V.circle(svgC, cx, y(d[0]), { r: 5, color: d[1] }); });
    V.label(svgC, cx, y(dots[0][0]), 'β = ' + fmtB(st.beta), { r: 6, class: 'k-t-mono', prefer: ['nw', 'n', 'se', 's'], box: { x0: f.x0 + 4, x1: f.x1, y0: f.y1 - 12, y1: f.y0 - 2 },
      segs: V.segs(pts, x, y).concat(st.wrong ? V.segs(tru, x, y) : []), boxes: dots.slice(1).map(function (d) { return { x: cx, y: y(d[0]), r: 6 }; }) });
  }

  function legendItems(wrong) { return [{ label: 'score from the reward model', kind: 'line' }, wrong && { label: 'true quality', kind: 'dash', color: 'c2' }]; }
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
  V.onTheme(paint);
  paint();
  V.onResize(stage, paint, { min: 8 });
  /* Chú giải và readout dài thêm khi bật "Reward model is wrong": giữ chỗ cho bản dài nhất. */
  V.hold(lgC.el, function (snap) { lgC.update(legendItems(true)); snap(); lgC.update(legendItems(st.wrong)); });
  V.hold(q('.k-readouts'), { pi: 'A 0.000 · B 0.000 · C 0.000 · D 1.000', er: '−0.500', true: '−0.500 (D really = −0.5)' });
});
