/* ch04-g-loss.js — "Loss của G: saturating vs non-saturating" (chương 04, mục #non-saturating).
   D = σ(a), a là điểm thô của D trên một mẫu giả. Loss bản gốc log(1 − σ(a)) có đạo hàm −σ(a) = −D;
   loss non-saturating −log σ(a) có đạo hàm −(1 − D). Mặc định a = −4.6 (D ≈ 0.01): −0.010 so với −0.990.
   Toán chính xác, không đặt tay. −log D ngọc đậm có vùng tô, log(1 − D) ngọc nhạt đứt nét; hai tiếp tuyến san hô kèm tam giác độ dốc.
   Dùng Kit.viz: axes, line, tangent (cắt trong khung), refLine, labels, legend, bind. */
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
  var st = { a: -4.6 }, C = null, PALE = 'color-mix(in oklab, var(--viz-3) 45%, var(--viz-4))';   // nhạt hơn c1 mà vẫn ≥ 3:1 trên nền
  function sig(v) { return 1 / (1 + Math.exp(-v)); }
  function sat(a) { return Math.log(1 - sig(a)); }
  function ns(a) { return -Math.log(sig(a)); }

  /* Phần đứng yên: trục, hàng D = σ(a) phía trên, hai đường loss. */
  function build() {
    V.clear(box);
    var svg = V.svg(box, { w: V.innerW(stage), h: V.innerW(stage) < 520 ? 300 : 350, minFont: true, label: 'Two generator losses as functions of the discriminator raw score, with the tangent at the chosen score' });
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
    V.line(svg, V.fn(sat, [-6, 6], 160), { x: x, y: y, color: PALE, width: 2, dash: '7 5', flow: true });
    V.line(svg, V.fn(ns, [-6, 6], 160), { x: x, y: y, color: 'c1', width: 2.5, area: true, y0: 0 });
    C = { x: x, y: y, frame: f, back: back, dyn: V.el('g', null, svg), labels: V.labels(svg, [], { box: f }) };
    paint();
  }
  /* Phần theo a: vạch dọc, hai tiếp tuyến, hai tiếp điểm, readout. */
  function paint() {
    if (!C) return;
    var a = st.a, D = sig(a), num = function (v) { return v.toFixed(3).replace('-', '−'); };
    V.clear(C.dyn); V.clear(C.back);
    V.refLine(C.back, a, { x: C.x, frame: C.frame, color: 'viz-axis', dash: '2 4' });
    var segs = [[C.x(a), C.frame.y0, C.x(a), C.frame.y1, 1]], pts = [sat, ns].map(function (f) { return { x: C.x(a), y: C.y(f(a)), r: 15 }; });   // nhãn tránh cả vạch dọc và quầng của hai điểm
    [[sat, -D], [ns, -(1 - D)]].forEach(function (k) {
      V.tangent(C.dyn, k[0], a, { x: C.x, y: C.y, frame: C.frame, slope: k[1], len: 150, color: 'c2', rise: true });
      segs = segs.concat(V.segs(V.fn(k[0], [-6, 6], 40), C.x, C.y, 2), [[C.x(a - 1.4), C.y(k[0](a) - 1.4 * k[1]), C.x(a + 1.4), C.y(k[0](a) + 1.4 * k[1]), 3]]);
    });
    /* tên hai đường ghi ngay cạnh đường, tránh tiếp tuyến */
    C.labels.update([
      { key: 'ns', x: C.x(-2.6), y: C.y(ns(-2.6)), r: 4, text: '−log D', prefer: ['ne', 'e', 'n'], class: 'k-t-strong' },
      { key: 'sat', x: C.x(3), y: C.y(sat(3)), r: 4, text: 'log(1 − D)', prefer: ['sw', 'w', 'ne'], class: 'k-t-strong' }], { segs: segs, boxes: pts });
    q('[data-k=d]').textContent = D.toFixed(3);
    q('[data-k=sat]').textContent = num(-D) + (D < 0.1 ? '  ← nearly flat' : '');
    q('[data-k=ns]').textContent = num(-(1 - D)) + (1 - D < 0.1 ? '  ← nearly flat' : '');
  }
  V.legend(stage, [{ label: 'log(1 − D), original', kind: 'dash', color: PALE }, { label: '−log D, non-saturating', kind: 'line', color: 'c1' }, { label: 'tangent at a, its slope = gradient signal', kind: 'line', color: 'c2' }]);
  var b = V.bind(q('[data-in=a]'), function (v) { st.a = v; paint(); }, { fmt: function (v) { return v.toFixed(1); } });
  q('[data-act=reset]').addEventListener('click', function () { b.set(-4.6); });

  build();
  V.onResize(stage, function () { build(); });
  V.hold(q('.k-readouts'), { d: '0.998', sat: '−0.010  ← nearly flat', ns: '−0.990' });   // giữ chỗ theo chữ dài nhất, để hình không nhảy
});
