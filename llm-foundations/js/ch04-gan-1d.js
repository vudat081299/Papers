/* ch04-gan-1d.js — "Generator vs Discriminator trên một trục số" (chương 04, mục #toy-1d). MÔ HÌNH ĐỒ CHƠI, tất định.
   Ideal: D*(x) = p_data/(p_data+p_g); C(μ,s) = Σ p_data log D* dx + Σ p_g log(1−D*) dx trên lưới 1201 điểm [−3, 9];
     gradient số (h = 1e−4), μ ← μ − 0.5 g_μ, s ← max(0.05, s − 0.5 g_s); khởi đầu μ = 0, s = 1.
   Realistic: 64 z cố định z_i = Φ⁻¹((i+0.5)/64); D = σ(w0 + w1 x + w2 x²); k bước D (lr 0.1·(1, 0.1, 0.01)) rồi một bước G non-saturating.
   Kiểm (content/verify/gan.md #16): t=20 μ=1.466 s=2.516; t=40 2.796/1.949; t=60 4.000/0.527 C=−1.385; t=200 s=0.509 C=−1.3861;
   realistic 4000 vòng, k=1: lrG .01 → μ≈4.03 s≈0.04; lrG .05 → s≈1e−4. Chạy tiếp: s xuống ~0.001 rồi bung lên > 1 quanh vòng 21,000, co và bung lặp lại.
   k=50, lrG .01: s không sụp hẳn, dao động ~0.1–0.9 ở vòng 1000–4000 (t=4000 μ≈3.99 s≈0.62), tắt dần về 0.5 (0.47–0.53 sau vòng 20,000).
   σ(bậc hai) biểu diễn được đúng D* giữa hai chuông, nên collapse ở k=1 là do D học chậm hơn G (D lag), không phải D thiếu capacity.
   Dùng Kit.viz: svg, linear, axes, line, loop. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-gan-1d');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "ideal", "aria-pressed": "true" }, "Ideal D"], ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "real", "aria-pressed": "false" }, "Realistic"], ["button.k-btn.k-btn--sm.k-btn--primary", { "type": "button", "data-act": "step" }, "Step"], ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "play", "aria-pressed": "false" }, "Play"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["div.k-control", ["span.k-control__label", "Realistic mode: G learning rate"], ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-lr": "0.01", "aria-pressed": "true" }, "lrG 0.01"], ["button.k-btn.k-btn--sm", { "type": "button", "data-lr": "0.05", "aria-pressed": "false" }, "lrG 0.05"] ] ], ["div.k-control", ["span.k-control__label", "Realistic mode: D steps per round k"], ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-kd": "1", "aria-pressed": "true" }, "k = 1"], ["button.k-btn.k-btn--sm", { "type": "button", "data-kd": "50", "aria-pressed": "false" }, "k = 50"] ] ], ["div.k-control", ["span.k-control__label", "Play speed"], ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-speed": "20", "aria-pressed": "true" }, "20 steps/s"], ["button.k-btn.k-btn--sm", { "type": "button", "data-speed": "400", "aria-pressed": "false" }, "400 steps/s"] ] ] ], ["dl.k-readouts", ["div", ["dt", "Step t"], ["dd", { "data-k": "t" }, "—"] ], ["div", ["dt", "μ"], ["dd", { "data-k": "mu" }, "—"] ], ["div", ["dt", "s"], ["dd", { "data-k": "s" }, "—"] ], ["div", ["dt", "C(G) = V(D*, G)"], ["dd", { "data-k": "c" }, "—"] ], ["div", ["dt", "Status"], ["dd", { "data-k": "status" }, "—"] ] ] ] });
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');

  /* ---- toán ---- */
  var NX = 1201, DX = 0.01, XS = [];
  for (var i = 0; i < NX; i++) XS.push(-3 + i * DX);
  var SQ2PI = Math.sqrt(2 * Math.PI);
  function pdf(x, m, s) { var u = (x - m) / s; return Math.exp(-0.5 * u * u) / (s * SQ2PI); }
  var PD = XS.map(function (x) { return pdf(x, 4, 0.5); });
  function C(mu, s) {
    var c = 0;
    for (var i = 0; i < NX; i++) {
      var pd = PD[i], pg = pdf(XS[i], mu, s), D = pd / (pd + pg || 1e-300);
      c += pd * Math.log(D + 1e-300) * DX + pg * Math.log(1 - D + 1e-300) * DX;
    }
    return c;
  }
  function ninv(p) { /* Φ⁻¹ (Acklam) */
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239],
      b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
      c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
      d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], pl = 0.02425, qq, r;
    if (p < pl) { qq = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * qq + c[1]) * qq + c[2]) * qq + c[3]) * qq + c[4]) * qq + c[5]) / ((((d[0] * qq + d[1]) * qq + d[2]) * qq + d[3]) * qq + 1); }
    if (p <= 1 - pl) { qq = p - 0.5; r = qq * qq; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * qq / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    qq = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * qq + c[1]) * qq + c[2]) * qq + c[3]) * qq + c[4]) * qq + c[5]) / ((((d[0] * qq + d[1]) * qq + d[2]) * qq + d[3]) * qq + 1);
  }
  var Z = V.range(64).map(function (i) { return ninv((i + 0.5) / 64); });
  function sig(v) { return 1 / (1 + Math.exp(-v)); }

  var st = { mode: 'ideal', lr: 0.01, k: 1, speed: 20, t: 0, mu: 0, s: 1, w: [0, 0, 0] };
  function Dreal(x) { return sig(st.w[0] + st.w[1] * x + st.w[2] * x * x); }
  function stepIdeal() {
    var h = 1e-4;
    var gm = (C(st.mu + h, st.s) - C(st.mu - h, st.s)) / (2 * h), gs = (C(st.mu, st.s + h) - C(st.mu, st.s - h)) / (2 * h);
    st.mu -= 0.5 * gm; st.s = Math.max(0.05, st.s - 0.5 * gs);
  }
  function stepReal() {
    var n = Z.length;
    for (var j = 0; j < st.k; j++) {
      var g = [0, 0, 0];
      Z.forEach(function (z) {
        var xr = 4 + 0.5 * z, xf = st.mu + st.s * z, kr = (1 - Dreal(xr)) / n, kf = Dreal(xf) / n;
        g[0] += kr - kf; g[1] += kr * xr - kf * xf; g[2] += kr * xr * xr - kf * xf * xf;
      });
      st.w = [st.w[0] + 0.1 * g[0], st.w[1] + 0.1 * g[1] * 0.1, st.w[2] + 0.1 * g[2] * 0.01];
    }
    var dm = 0, ds = 0;
    Z.forEach(function (z) { var x = st.mu + st.s * z, d = (1 - Dreal(x)) * (st.w[1] + 2 * st.w[2] * x); dm += d / n; ds += d * z / n; });
    st.mu += st.lr * dm; st.s += st.lr * ds;
  }
  function step() { if (st.mode === 'ideal') stepIdeal(); else stepReal(); st.t++; }

  /* ---- vẽ ---- */
  var W = 680, H = 330, svg = null;
  function fmtS(x) { return Math.abs(x) < 1e-3 ? x.toExponential(1).replace('-', '−') : x.toFixed(3); }
  function draw() {
    W = Math.round(Math.max(320, Math.min(680, stage.clientWidth - 24 || 680)));
    V.clear(stage);
    svg = V.svg(stage, { w: W, h: H, label: 'Real and generated distributions on a number line, with the discriminator curve' });
    var c = V.colors(), m = { l: 34, r: 34, t: 14, b: 0 }, yTop = 14, yBot = 196, zY = 296;
    var x = V.linear([-3, 9], [m.l, W - m.r]), y = V.linear([0, 1], [yBot, yTop]);
    /* lưới + trục */
    var gg = V.el('g', { class: 'k-grid' }, svg);
    [0.25, 0.5, 0.75, 1].forEach(function (v) { V.el('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, gg); });
    var ax = V.el('g', { class: 'k-axis' }, svg);
    V.el('line', { x1: m.l, x2: W - m.r, y1: yBot, y2: yBot }, ax);
    V.ticks(-3, 9, W < 480 ? 6 : 12).forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: yBot, y2: yBot + 4 }, ax); V.text(ax, x(v), yBot + 16, String(v), { 'text-anchor': 'middle' }); });
    V.text(ax, W - m.r + 4, y(1) + 4, '1', {}); V.text(ax, W - m.r + 4, y(0.5) + 4, '½', {}); V.text(ax, W - m.r + 4, y(0) + 4, '0', {});
    V.text(svg, W - 4, yTop - 2, 'D', { 'text-anchor': 'end', class: 'k-t-muted' });
    V.el('line', { x1: m.l, x2: W - m.r, y1: y(0.5), y2: y(0.5), stroke: c.ink4, 'stroke-dasharray': '1 4' }, svg);
    var plot = V.clip(svg, { x: m.l, y: yTop - 2, width: W - m.l - m.r, height: yBot - yTop + 2 });
    var sub = XS.filter(function (_, i) { return i % 4 === 0; });
    var pg = sub.map(function (xx) { return [xx, pdf(xx, st.mu, st.s)]; });
    var dcurve = sub.map(function (xx) {
      if (st.mode === 'real') return [xx, Dreal(xx)];
      var pd = pdf(xx, 4, 0.5), q2 = pdf(xx, st.mu, st.s); return [xx, pd + q2 > 0 ? pd / (pd + q2) : 0.5];
    });
    V.line(plot, sub.map(function (xx) { return [xx, pdf(xx, 4, 0.5)]; }), { x: x, y: y, color: c.ink, width: 2, dash: '2 4' });
    V.line(plot, pg, { x: x, y: y, color: c.c3, width: 2.5, area: 0.14, y0: 0 });
    V.line(plot, dcurve, { x: x, y: y, color: c.c1, width: 2, dash: '7 5' });
    if (pdf(st.mu, st.mu, st.s) > 1) V.text(svg, Math.min(W - m.r - 110, x(st.mu) + 8), yTop + 28, '↑ p_g peak ' + pdf(st.mu, st.mu, st.s).toFixed(1), { class: 'k-t-muted' });
    /* trục z và mũi tên z → G(z) */
    V.el('line', { x1: x(-3), x2: x(9), y1: zY, y2: zY, stroke: c.axis }, svg);
    V.text(svg, m.l - 6, zY + 4, 'z', { 'text-anchor': 'end', class: 'k-t-strong' });
    V.text(svg, m.l - 6, yBot + 4, 'x', { 'text-anchor': 'end', class: 'k-t-strong' });
    for (var k = 0; k < 15; k++) {
      var z = -2.1 + k * 0.3, gx = st.mu + st.s * z;
      var inR = gx >= -3 && gx <= 9, tx = x(Math.max(-3, Math.min(9, gx)));
      V.el('line', { x1: x(z), y1: zY - 3, x2: tx, y2: yBot + 22, stroke: c.c3, 'stroke-opacity': inR ? 0.55 : 0.2, 'stroke-width': 1.2 }, svg);
      V.circle(svg, x(z), zY, { r: 3, color: c.ink3, ring: false });
      if (inR) V.circle(svg, tx, yBot + 22, { r: 2.5, color: c.c3, ring: false });
    }
    V.text(svg, x(0), zY + 18, 'z ~ N(0, 1) · arrows: x = G(z) = μ + s·z', { 'text-anchor': 'middle', class: 'k-t-muted' });
    /* chú giải */
    var lg = [['p_data', c.ink, '2 4'], ['p_g', c.c3, null], [st.mode === 'ideal' ? 'D*(x)' : 'D(x)', c.c1, '7 5']];
    lg.forEach(function (l, i) {
      var lx = m.l + 8 + i * 84;
      V.el('line', { x1: lx, x2: lx + 22, y1: yTop + 8, y2: yTop + 8, stroke: l[1], 'stroke-width': 2.5, 'stroke-dasharray': l[2] }, svg);
      V.text(svg, lx + 27, yTop + 12, l[0], { class: 'k-t-mono' });
    });
    readouts();
  }
  function readouts() {
    out('t').textContent = String(st.t);
    out('mu').textContent = st.mu.toFixed(3);
    out('s').textContent = fmtS(st.s);
    out('c').textContent = C(st.mu, st.s).toFixed(4).replace('-', '−') + '  (−log 4 = −1.3863)';
    var stt;
    if (st.mode === 'ideal') {
      var md0 = 0;
      for (var i = 0; i < NX; i++) { var pd = PD[i], q2 = pdf(XS[i], st.mu, st.s); md0 += pd * (pd / (pd + q2 || 1e-300)) * DX; }
      stt = 'mean D* on real data = ' + md0.toFixed(3) + ' (→ 0.5)';
    } else {
      var md = V.sum(Z.map(function (z) { return Dreal(st.mu + st.s * z); })) / Z.length;
      stt = (st.s < 0.05 ? 'Mode collapse! ' : 'training · ') + 'mean D(fake) = ' + md.toFixed(3);
    }
    out('status').textContent = stt;
  }

  /* ---- điều khiển ---- */
  var playBtn = q('[data-act=play]'), acc = 0;
  var loop = V.loop(function (dt) {
    acc += dt * st.speed;
    var n = Math.floor(acc);
    if (n < 1) return;
    acc -= n;
    for (var i = 0; i < n; i++) step();
    draw();
  });
  function stop() { loop.stop(); playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Play'; }
  playBtn.addEventListener('click', function () {
    if (loop.running) { stop(); return; }
    acc = 0; loop.start(); playBtn.setAttribute('aria-pressed', 'true'); playBtn.textContent = 'Pause';
  });
  q('[data-act=step]').addEventListener('click', function () { stop(); step(); draw(); });
  function reset() { stop(); st.t = 0; st.mu = 0; st.s = 1; st.w = [0, 0, 0]; draw(); }
  function seg(attr, fn) {
    var bs = Kit.$$('[' + attr + ']', fig);
    bs.forEach(function (b) { b.addEventListener('click', function () {
      bs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      fn(b.getAttribute(attr));
    }); });
    return bs;
  }
  var speedBtns = seg('data-speed', function (v) { st.speed = +v; });
  function setSpeed(v) { st.speed = v; speedBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-speed') === v)); }); }
  /* Realistic chạy chậm (μ chỉ nhích ~0.07 sau 50 vòng) → tự chuyển 400 steps/s cho thấy thay đổi trong vài giây. */
  seg('data-mode', function (v) { st.mode = v; setSpeed(v === 'real' ? 400 : 20); reset(); });
  seg('data-lr', function (v) { st.lr = +v; if (st.mode === 'real') reset(); });
  seg('data-kd', function (v) { st.k = +v; if (st.mode === 'real') reset(); });
  q('[data-act=reset]').addEventListener('click', reset);
  V.onTheme(draw);
  V.onResize(stage, function () { draw(); });
  draw();
});
