/* ch04-gan-1d.js — "Generator vs Discriminator trên một trục số" (chương 04, mục #toy-1d). MÔ HÌNH ĐỒ CHƠI, tất định.
   Ideal: D*(x) = p_data/(p_data+p_g); C(μ,s) = Σ p_data log D* dx + Σ p_g log(1−D*) dx trên lưới 1201 điểm [−3, 9];
     gradient số (h = 1e−4), μ ← μ − 0.5 g_μ, s ← max(0.05, s − 0.5 g_s); khởi đầu μ = 0, s = 1.
   Realistic: 64 z cố định z_i = Φ⁻¹((i+0.5)/64); D = σ(w0 + w1 x + w2 x²); k bước D (lr 0.1·(1, 0.1, 0.01)) rồi một bước G non-saturating.
   Kiểm (content/verify/gan.md #16): t=20 μ=1.466 s=2.516; t=40 2.796/1.949; t=60 4.000/0.527 C=−1.385; t=200 s=0.509 C=−1.3861;
   realistic 4000 vòng, k=1: lrG .01 → μ≈4.03 s≈0.04; lrG .05 → s≈1e−4. Chạy tiếp: s xuống ~0.001 rồi bung lên > 1 quanh vòng 21,000, co và bung lặp lại.
   k=50, lrG .01: s không sụp hẳn, dao động ~0.1–0.9 ở vòng 1000–4000 (t=4000 μ≈3.99 s≈0.62), tắt dần về 0.5 (0.47–0.53 sau vòng 20,000).
   σ(bậc hai) biểu diễn được đúng D* giữa hai chuông, nên collapse ở k=1 là do D học chậm hơn G (D lag), không phải D thiếu capacity.
   Dùng Kit.viz: axes, line, normal, numberLine, mapArrows (z → x), labels, legend, loop. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-gan-1d');
  if (!fig) return;
  var V = Kit.viz;
  /* Nhóm chọn một: [[giá trị, nhãn], …], giá trị đầu đang chọn. */
  function group(attr, label, opts) {
    return ['div.k-btn-group', { role: 'group', 'aria-label': label }].concat(opts.map(function (o, i) {
      var a = { type: 'button', 'aria-pressed': String(!i) };
      a[attr] = o[0];
      return ['button.k-btn.k-btn--sm', a, o[1]];
    }));
  }
  function control(attr, label, opts) { return ['div.k-control', ['span.k-control__label', label], ['div.k-btns', group(attr, label, opts)]]; }
  V.ui(fig, {
    head: [group('data-mode', 'Discriminator', [['ideal', 'Ideal D'], ['real', 'Realistic']]), ['div.k-btns',
      ['button.k-btn.k-btn--sm.k-btn--primary', { type: 'button', 'data-act': 'step' }, 'Step'],
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'play', 'aria-pressed': 'false' }, 'Play'],
      ['button.k-btn.k-btn--sm.k-btn--ghost', { type: 'button', 'data-act': 'reset' }, 'Reset']]],
    ui: [V.ui.controls([
      control('data-speed', 'Play speed', [['20', '20 steps/s'], ['400', '400 steps/s']]),
      control('data-lr', 'G learning rate (Realistic)', [['0.01', '0.01'], ['0.05', '0.05']]),
      control('data-kd', 'D steps per round k (Realistic)', [['1', 'k = 1'], ['50', 'k = 50']])]),
      V.ui.readouts([['t', 'Step t'], ['mu', 'μ'], ['s', 's'], ['c', 'C(G) = V(D*, G)'], ['status', 'Status']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]'), box = stage.appendChild(Kit.h('div'));

  /* ---- toán ---- */
  var NX = 1201, DX = 0.01, XS = [];
  for (var i = 0; i < NX; i++) XS.push(-3 + i * DX);
  var pdf = V.normal;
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
  /* Cột nền của phân phối thật: xác suất trong mỗi ô rộng 0.2, chia cho bề rộng (tính từ mật độ, không phải số ngẫu nhiên). */
  var BINS = V.range(22).map(function (i) { var a = 1.8 + i * 0.2; return [a, V.sum(V.range(20).map(function (j) { return pdf(a + (j + .5) * .01, 4, 0.5); })) / 20]; });
  /* Chuông: đường, vùng tô, vạch trung bình có vòng ở đỉnh. */
  function bell(g, pts, mu, s, color) {
    var top = pdf(mu, mu, s), c = C2, hi = c.y.domain[1];
    V.line(g, pts, { x: c.x, y: c.y, color: color, width: 2.5, area: .36, y0: 0 });
    if (mu < c.x.domain[0] || mu > c.x.domain[1]) return;
    V.el('line', { class: 'k-dash-flow', x1: c.x(mu), x2: c.x(mu), y1: c.y(Math.min(top, hi)), y2: c.y(0), stroke: V.css(color), 'stroke-width': 1.25, 'stroke-dasharray': '2 3' }, g);
    if (top <= hi) V.marker(g, 'ring', c.x(mu), c.y(top), { r: 4.5, color: color });
  }
  var ZS = V.range(15).map(function (i) { return -2.1 + i * 0.3; }), YZ = 288, C2 = null;
  function putS(dd, x) {
    if (Math.abs(x) >= 1e-3) { dd.textContent = x.toFixed(3); return; }
    var e = x.toExponential(1).split('e');
    dd.textContent = V.minus(e[0]) + '·10';
    dd.appendChild(Kit.h('sup', null, V.minus(+e[1])));
  }
  /* Phần đứng yên: hai trục số, phân phối thật. */
  function build() {
    V.clear(box);
    var W = V.innerW(stage), svg = V.svg(box, { w: W, h: 310, minFont: true, label: 'Real and generated distributions on a number line, with the discriminator curve; arrows map z to G of z' });
    var f = V.frame(svg, { m: { l: 50, r: 12, t: 14, b: 114 } }), x = V.linear([-3, 9], [f.x0, f.x1]), y = V.linear([0, 1], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: V.ticks(-3, 9, W < 480 ? 6 : 12), yTicks: [0, 0.25, 0.5, 0.75, 1], yLabel: 'density, D(x)' });
    V.refLine(svg, 0.5, { y: y, frame: f, color: 'viz-axis', dash: '1 4' });
    V.text(svg, f.x0 - 20, f.y0 + 17, 'x', { 'text-anchor': 'end', class: 'k-t-strong' });
    V.text(svg, f.x0 - 20, YZ + 4, 'z', { 'text-anchor': 'end', class: 'k-t-strong' });
    V.numberLine(svg, { x: x, y: YZ, ticks: [-2, -1, 0, 1, 2] });
    var arrows = V.el('g', null, svg), plot = V.clip(svg, { x: f.x0, y: f.y1 - 2, width: f.w, height: f.h + 2 });
    BINS.forEach(function (b) { V.el('rect', { x: x(b[0]) + .75, y: y(b[1]), width: x(.2) - x(0) - 1.5, height: f.y0 - y(b[1]), rx: 1.5, fill: V.css('viz-3'), 'fill-opacity': .22 }, plot); });
    C2 = { x: x, y: y, frame: f, arrows: arrows, dyn: V.el('g', null, plot), labels: V.labels(svg, [], { box: f }) };
    bell(plot, XS.filter(function (_, i) { return i % 4 === 0; }).map(function (v) { return [v, pdf(v, 4, 0.5)]; }), 4, 0.5, 'c1');
    plot.appendChild(C2.dyn);
    paint();
  }
  /* Phần theo (μ, s) và D: chuông giả, đường D, mũi tên z → x, readout. */
  function paint() {
    if (!C2) return;
    var x = C2.x, y = C2.y, f = C2.frame, peak = pdf(st.mu, st.mu, st.s);
    /* thêm điểm quanh μ để chuông rất hẹp vẫn hiện đúng đỉnh */
    var xs = XS.filter(function (_, i) { return i % 4 === 0; }).concat(V.range(33).map(function (i) { return st.mu + (i - 16) / 4 * st.s; }))
      .filter(function (v) { return v >= -3 && v <= 9; }).sort(function (a, b) { return a - b; });
    var pg = xs.map(function (v) { return [v, pdf(v, st.mu, st.s)]; });
    var D = xs.map(function (v) {
      if (st.mode === 'real') return [v, Dreal(v)];
      var pd = pdf(v, 4, 0.5), g = pdf(v, st.mu, st.s);
      return [v, pd + g > 0 ? pd / (pd + g) : 0.5];
    });
    V.clear(C2.dyn); V.clear(C2.arrows);
    bell(C2.dyn, pg, st.mu, st.s, 'c2');
    V.line(C2.dyn, D, { x: x, y: y, color: 'c3', width: 2, dash: '7 5', flow: true });
    V.mapArrows(C2.arrows, ZS, function (z) { return st.mu + st.s * z; }, { x: x, y0: YZ, y1: f.y0 + 24, color: 'viz-3' });
    var px = Kit.clamp(x(st.mu), f.x0, f.x1);
    C2.labels.update(peak > 1 ? [{ key: 'peak', x: px, y: f.y1 + 8, r: 6, prefer: ['e', 'w'], text: '↑ generated peak ' + peak.toFixed(1), class: 'k-t-muted' }] : [], { segs: V.segs(D, x, y, 2).concat([[px, f.y1, px, f.y0, 4]]) });
    readouts();
  }
  function readouts() {
    out('t').textContent = String(st.t);
    out('mu').textContent = st.mu.toFixed(3);
    putS(out('s'), st.s);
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

  function sub(a, b, c) { return Kit.h('span', null, [a, Kit.h('sub', null, b), c]); }
  var legend = V.legend(stage, []);
  function drawLegend() {
    legend.update([
      { label: sub('p', 'data', ', real'), kind: 'area', color: 'c1' }, { label: sub('p', 'g', ', generated'), kind: 'area', color: 'c2' },
      { label: st.mode === 'ideal' ? 'D*(x), optimal D' : 'D(x), learned D', kind: 'dash', color: 'c3' },
      { label: 'z ~ N(0, 1); arrow to x = G(z) = μ + s·z', kind: 'dot', color: 'c2' }]);
  }

  /* ---- điều khiển ---- */
  var playBtn = q('[data-act=play]'), acc = 0;
  var loop = V.loop(function (dt) {
    acc += dt * st.speed;
    var n = Math.floor(acc);
    if (n < 1) return;
    acc -= n;
    for (var i = 0; i < n; i++) step();
    paint();
  }, fig);
  function stop() { loop.stop(); playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Play'; }
  playBtn.addEventListener('click', function () {
    if (loop.running) { stop(); return; }
    acc = 0; loop.start(); playBtn.setAttribute('aria-pressed', 'true'); playBtn.textContent = 'Pause';
  });
  q('[data-act=step]').addEventListener('click', function () { stop(); step(); paint(); });
  function reset() { stop(); st.t = 0; st.mu = 0; st.s = 1; st.w = [0, 0, 0]; paint(); }
  function seg(attr, fn) {
    var bs = Kit.$$('[' + attr + ']', fig);
    function show(v) { bs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute(attr) === String(v))); }); }
    bs.forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute(attr); show(v); fn(v); }); });
    return { show: show, enable: function (on) { bs.forEach(function (b) { b.disabled = !on; }); } };
  }
  var speed = seg('data-speed', function (v) { st.speed = +v; });
  var lr = seg('data-lr', function (v) { st.lr = +v; reset(); }), kd = seg('data-kd', function (v) { st.k = +v; reset(); });
  /* Realistic chạy chậm (μ chỉ nhích ~0.07 sau 50 vòng) → tự chuyển 400 steps/s cho thấy thay đổi trong vài giây.
     Learning rate của G và k chỉ có tác dụng ở Realistic, nên bị khoá ở Ideal. */
  function setMode(v) {
    st.mode = v; st.speed = v === 'real' ? 400 : 20;
    speed.show(st.speed); lr.enable(v === 'real'); kd.enable(v === 'real');
    drawLegend(); reset();
  }
  seg('data-mode', setMode);
  q('[data-act=reset]').addEventListener('click', reset);

  build(); setMode('ideal');
  V.onResize(stage, function () { build(); });
  V.hold(q('.k-readouts'), { t: '20000', mu: '4.000', s: '9.9·10⁻⁴', c: '−1.3853  (−log 4 = −1.3863)', status: 'mean D* on real data = 0.994 (→ 0.5)' });   // giữ chỗ theo chữ dài nhất, để hình không nhảy
});
