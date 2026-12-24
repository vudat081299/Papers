/* ch04-g-loss.js — "Loss của G: saturating vs non-saturating" (chương 04, mục #non-saturating).
   D = σ(a), a là điểm thô của D trên một mẫu giả. Loss bản gốc log(1 − σ(a)) có đạo hàm −σ(a) = −D;
   loss non-saturating −log σ(a) có đạo hàm −(1 − D). Mặc định a = −4.6 (D ≈ 0.01): −0.010 so với −0.990.
   Toán chính xác, không đặt tay. Dùng Kit.viz: axes, line, tangent (cắt trong khung), refLine, legend, bind. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-g-loss');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: "D's raw score a on a fake sample", min: -6, max: 6, step: 0.1, value: -4.6, attrs: { 'data-in': 'a' } })]),
      V.ui.readouts([['d', 'D(G(z)) = σ(a)'], ['sat', 'Slope of log(1 − D)'], ['ns', 'Slope of −log D']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]'), box = stage.appendChild(Kit.h('div'));
  var st = { a: -4.6 }, C = null;
  function sig(v) { return 1 / (1 + Math.exp(-v)); }
  function sat(a) { return Math.log(1 - sig(a)); }
  function ns(a) { return -Math.log(sig(a)); }

  /* Phần đứng yên: trục, hàng D = σ(a) phía trên, hai đường loss. */
  function build() {
    V.clear(box);
    var svg = V.svg(box, { w: V.innerW(stage), h: 300, minFont: true, label: 'Two generator losses as functions of the discriminator raw score, with the tangent at the chosen score' });
    var f = V.frame(svg, { m: { t: 30, r: 22, b: 40, l: 42 } });
    var x = V.linear([-6, 6], [f.x0, f.x1]), y = V.linear([-6.5, 6.5], [f.y0, f.y1]), T = [-6, -4, -2, 0, 2, 4, 6];
    V.axes(svg, { x: x, y: y, frame: f, xTicks: T, yTicks: T, xLabel: 'raw score a  (G wants →)', yLabel: 'loss' });
    var top = V.el('g', { class: 'k-axis' }, svg);
    [0.01, 0.1, 0.5, 0.9, 0.99].forEach(function (d) {
      var p = x(Math.log(d / (1 - d)));
      V.el('line', { x1: p, x2: p, y1: f.y1 - 4, y2: f.y1 }, top);
      V.text(svg, p, f.y1 - 10, 'D=' + d, { 'text-anchor': 'middle', class: 'k-t-muted' });
    });
    var back = V.el('g', null, svg);
    V.line(svg, V.fn(sat, [-6, 6], 160), { x: x, y: y, color: 'var(--c2)', width: 2.5 });
    V.line(svg, V.fn(ns, [-6, 6], 160), { x: x, y: y, color: 'var(--c1)', width: 2.5 });
    C = { x: x, y: y, frame: f, back: back, dyn: V.el('g', null, svg) };
    paint();
  }
  /* Phần theo a: vạch dọc, hai tiếp tuyến, hai tiếp điểm, readout. */
  function paint() {
    if (!C) return;
    var a = st.a, D = sig(a), num = function (v) { return v.toFixed(3).replace('-', '−'); };
    V.clear(C.dyn); V.clear(C.back);
    V.refLine(C.back, a, { x: C.x, frame: C.frame, color: 'var(--ink-4)', dash: '2 4' });
    [[sat, -D, 'var(--c2)'], [ns, -(1 - D), 'var(--c1)']].forEach(function (k) {
      V.tangent(C.dyn, k[0], a, { x: C.x, y: C.y, frame: C.frame, slope: k[1], len: 130, color: 'var(--ink)', point: k[2] });
    });
    q('[data-k=d]').textContent = D.toFixed(3);
    q('[data-k=sat]').textContent = num(-D) + (D < 0.1 ? '  ← nearly flat' : '');
    q('[data-k=ns]').textContent = num(-(1 - D)) + (1 - D < 0.1 ? '  ← nearly flat' : '');
  }
  V.legend(stage, [{ label: 'log(1 − D), original', kind: 'line', color: 'c2' }, { label: '−log D, non-saturating', kind: 'line', color: 'c1' }, { label: 'tangent at a', kind: 'line', color: 'ink' }]);
  var b = V.bind(q('[data-in=a]'), function (v) { st.a = v; paint(); }, { fmt: function (v) { return v.toFixed(1); } });
  q('[data-act=reset]').addEventListener('click', function () { b.set(-4.6); });

  /* Giữ chỗ hàng readout theo chữ dài nhất, để hình không đổi chiều cao khi số đổi. */
  function hold(ro, worst) {
    var dd = Kit.$$('dd', ro), old = dd.map(function (d) { return Array.from(d.childNodes); });
    ro.style.minHeight = '';
    dd.forEach(function (d) { var w = worst[d.getAttribute('data-k')]; if (w) d.textContent = w; });
    var h = ro.offsetHeight;
    dd.forEach(function (d, i) { d.replaceChildren.apply(d, old[i]); });
    ro.style.minHeight = h + 'px'; ro.style.alignContent = 'start';
  }
  function holdAll() { hold(q('.k-readouts'), { d: '0.998', sat: '−0.010  ← nearly flat', ns: '−0.990' }); }
  build();
  V.onResize(stage, function () { build(); holdAll(); });
  document.fonts.ready.then(holdAll);
});
