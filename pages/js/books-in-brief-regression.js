/* Kahneman — hồi quy về trung bình. Doanh số = năng lực (cố định) + may rủi (rút mới mỗi tháng), trộn theo tỉ trọng phương sai L:
   m = 100 + 20·(√(1 − L)·năng lực + √L·may rủi). Tương quan giữa hai tháng là 1 − L, nên nhóm chọn theo tháng 1 giữ lại, tính trung bình, (1 − L) khoảng cách. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'kahneman-lab');
  if (!B) return;
  var N = 1000, K = 100, MEAN = 100, SD = 20, SEED = 347;   // hạt giống chọn sẵn để lần mở đầu ra đúng giá trị kỳ vọng
  V.ui(B.fig, { ui: [V.ui.controls([V.ui.range({ label: 'Tỉ trọng may rủi', min: 0, max: 100, step: 5, value: 50, attrs: { 'data-luck': '' } })]),
    V.ui.btns([{ label: 'Rút may rủi mới', act: 'redraw' }])].concat(B.result()) });
  function normals(rand) {
    return V.range(N).map(function () { var u = Math.max(rand(), 1e-12), v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); });
  }
  var r0 = window.BRIEF.rng(SEED), skill = normals(r0), luck1 = normals(r0), luck2 = normals(r0), S = null;
  function gap(v) { var r = Math.round(v); return r === 0 ? '0' : (r > 0 ? '+' : '−') + Math.abs(r); }
  function avg(a, ids) { return ids.reduce(function (s, i) { return s + a[i]; }, 0) / ids.length; }
  function calc(pct) {
    var L = pct / 100, a = Math.sqrt(1 - L), b = Math.sqrt(L), ids = V.range(N);
    var m1 = ids.map(function (i) { return MEAN + SD * (a * skill[i] + b * luck1[i]); }), m2 = ids.map(function (i) { return MEAN + SD * (a * skill[i] + b * luck2[i]); });
    ids.sort(function (p, q) { return m1[q] - m1[p]; });
    var top = ids.slice(0, K), bot = ids.slice(N - K), u1 = avg(m1, ids), u2 = avg(m2, ids);
    return { m1: m1, m2: m2, top: top, bot: bot, u1: u1, u2: u2, t1: avg(m1, top) - u1, t2: avg(m2, top) - u2, b1: avg(m1, bot) - u1, b2: avg(m2, bot) - u2 };
  }
  function words(s, pct) {
    /* "Tiến bộ" tính từ hai số đã làm tròn đang hiện, để người đọc trừ nhẩm thì khớp. */
    var keep = Math.round(s.t2 / s.t1 * 100), rise = Math.round(s.b2) - Math.round(s.b1);
    return B.say(keep >= 3 ? 'keep' : keep > -3 ? 'lost' : 'below', { k: keep }) + ' ' + B.say(rise > 0 ? 'up' : 'flat', { r: 100 - pct, b1: gap(s.b1), b2: gap(s.b2), d: rise });
  }
  var redraw = B.chart(function (W, box) {
    if (!S) return;
    var narrow = W < 520, H = 290, svg = V.svg(box, { w: W, h: H, label: B.fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true });
    var x0 = narrow ? 92 : W * .3, x1 = narrow ? W - 48 : W * .7, y = V.linear([20, 185], [H - 12, 34]);
    function Y(v) { return y(Kit.clamp(v, 20, 185)); }
    function seg(a, b, o) { V.el('line', Object.assign({ x1: x0, y1: Y(a), x2: x1, y2: Y(b) }, o), svg); }
    [[x0, 'Tháng 1'], [x1, 'Tháng 2']].forEach(function (t) {
      V.text(svg, t[0], 18, t[1], { class: 'k-t-strong', 'text-anchor': 'middle' });
      V.el('line', { x1: t[0], x2: t[0], y1: 28, y2: H - 12, stroke: 'var(--viz-axis)' }, svg);
    });
    /* Một phần ba số người của mỗi nhóm, mỗi người một đường mảnh. */
    for (var i = 0; i < K; i += 3) [[S.top, 'var(--c1)'], [S.bot, 'var(--c2)']].forEach(function (g) {
      seg(S.m1[g[0][i]], S.m2[g[0][i]], { stroke: g[1], 'stroke-opacity': .2 });
    });
    seg(S.u1, S.u2, { stroke: 'var(--viz-ink)', 'stroke-dasharray': '4 3' });
    [[S.t1, S.t2, 'c1', 'được khen'], [S.b1, S.b2, 'c2', 'bị nhắc nhở']].forEach(function (g) {
      var a = S.u1 + g[0], b = S.u2 + g[1];
      seg(a, b, { stroke: V.css(g[2]), 'stroke-width': 2.75 });
      V.marker(svg, 'dot', x0, Y(a), { color: g[2] }); V.marker(svg, 'dot', x1, Y(b), { color: g[2] });
      V.text(svg, x0 - 12, Y(a) - 3, g[3], { class: 'k-t-muted', 'text-anchor': 'end' });
      V.text(svg, x0 - 12, Y(a) + 13, gap(g[0]), { class: 'k-t-strong', 'text-anchor': 'end' });
    });
    V.text(svg, x0 - 12, Y(S.u1) + 4, 'trung bình', { class: 'k-t-muted', 'text-anchor': 'end' });
    var lt = Y(S.u2 + S.t2) + 4.5, lb = Y(S.u2 + S.b2) + 4.5, m = (lt + lb) / 2;
    if (lb - lt < 18) { lt = m - 9; lb = m + 9; }
    V.text(svg, x1 + 12, lt, gap(S.t2), { class: 'k-t-strong' }); V.text(svg, x1 + 12, lb, gap(S.b2), { class: 'k-t-strong' });
  });
  function render(pct) {
    S = calc(pct);
    B.put('big', gap(S.t1) + ' → ' + gap(S.t2)); B.put('sub', words(S, pct));
    redraw();
  }
  B.hold('sub', [0, 50, 95, 100].map(function (p) { return words(calc(p), p); }));
  var luck = B.slide('[data-luck]', render, function (v) { return v + '%'; });
  /* Nút rút thật sự ngẫu nhiên; chỉ lần mở đầu là cố định. */
  B.click('redraw', function () { var r = window.BRIEF.rng(window.BRIEF.newSeed()); luck1 = normals(r); luck2 = normals(r); render(luck.get()); });
});
