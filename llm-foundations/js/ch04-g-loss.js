/* ch04-g-loss.js — "Loss của G: saturating vs non-saturating" (chương 04, mục #non-saturating).
   D = σ(a), a là điểm thô của D trên một mẫu giả. Loss bản gốc log(1 − σ(a)) có đạo hàm −σ(a) = −D;
   loss non-saturating −log σ(a) có đạo hàm −(1 − D). Mặc định a = −4.6 (D ≈ 0.01): −0.010 so với −0.990.
   Toán chính xác, không đặt tay. Dùng Kit.viz: svg, linear, axes, line, dot, bind. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-g-loss');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "D's raw score a on a fake sample ", ["output"] ], ["input.k-range", { "type": "range", "min": "-6", "max": "6", "step": "0.1", "value": "-4.6", "data-in": "a" } ] ] ], ["dl.k-readouts", ["div", ["dt", "D(G(z)) = σ(a)"], ["dd", { "data-k": "d" }, "—"] ], ["div", ["dt", "Slope of log(1 − D)"], ["dd", { "data-k": "sat" }, "—"] ], ["div", ["dt", "Slope of −log D"], ["dd", { "data-k": "ns" }, "—"] ] ] ] });
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var st = { a: -4.6 };
  function sig(v) { return 1 / (1 + Math.exp(-v)); }
  function sat(a) { return Math.log(1 - sig(a)); }
  function ns(a) { return -Math.log(sig(a)); }
  var W = 680, H = 300;
  function draw() {
    W = Math.round(Math.max(320, Math.min(680, stage.clientWidth - 24 || 680)));
    V.clear(stage);
    var svg = V.svg(stage, { w: W, h: H, label: 'Two generator losses as functions of the discriminator raw score' });
    var c = V.colors(), f = V.frame(svg, { m: { t: 34, r: 14, b: 38, l: 40 } });
    var x = V.linear([-6, 6], [f.x0, f.x1]), y = V.linear([-6.5, 6.5], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [-6, -4, -2, 0, 2, 4, 6], yTicks: [-6, -4, -2, 0, 2, 4, 6], xLabel: 'raw score a  (G wants →)' });
    /* trục trên: giá trị D tương ứng */
    [0.01, 0.1, 0.5, 0.9, 0.99].forEach(function (d) {
      var a = Math.log(d / (1 - d));
      V.el('line', { x1: x(a), x2: x(a), y1: f.y1 - 4, y2: f.y1, stroke: c.axis }, svg);
      V.text(svg, x(a), f.y1 - 8, 'D=' + d, { 'text-anchor': 'middle', class: 'k-t-muted' });
    });
    V.line(svg, V.fn(sat, [-6, 6], 160), { x: x, y: y, color: c.c2, width: 2.5 });
    V.line(svg, V.fn(ns, [-6, 6], 160), { x: x, y: y, color: c.c1, width: 2.5 });
    var a = st.a, D = sig(a);
    [[sat, -D, c.c2], [ns, -(1 - D), c.c1]].forEach(function (k) {
      var y0 = k[0](a), h = 1.3;
      V.el('line', { x1: x(a - h), y1: y(y0 - k[1] * h), x2: x(a + h), y2: y(y0 + k[1] * h), stroke: c.ink, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg);
      V.circle(svg, x(a), y(y0), { r: 5, color: k[2] });
    });
    V.el('line', { x1: x(a), x2: x(a), y1: f.y0, y2: f.y1, stroke: c.ink4, 'stroke-dasharray': '2 4' }, svg);
    [['log(1 − D)  original', c.c2], ['−log D  non-saturating', c.c1]].forEach(function (l, i) {
      var lx = f.x0 + 12, ly = f.y0 - 34 + i * 18;
      V.el('line', { x1: lx, x2: lx + 20, y1: ly, y2: ly, stroke: l[1], 'stroke-width': 2.5 }, svg);
      V.text(svg, lx + 26, ly + 4, l[0], { class: 'k-t-mono' });
    });
    q('[data-k=d]').textContent = D.toFixed(3);
    q('[data-k=sat]').textContent = (-D).toFixed(3).replace('-', '−') + (D < 0.1 ? '  ← nearly flat' : '');
    q('[data-k=ns]').textContent = (-(1 - D)).toFixed(3).replace('-', '−') + (1 - D < 0.1 ? '  ← nearly flat' : '');
  }
  var b = V.bind(q('[data-in=a]'), function (v) { st.a = v; draw(); }, { fmt: function (v) { return v.toFixed(1); } });
  q('[data-act=reset]').addEventListener('click', function () { b.set(-4.6); });
  V.onTheme(draw);
  V.onResize(stage, function () { draw(); });
  draw();
});
