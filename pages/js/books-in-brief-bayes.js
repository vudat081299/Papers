/* Sagan — tuyên bố phi thường. Độ hiếm 1 trong N; mỗi bằng chứng tốt có tỉ số hợp lý 10. Bayes: cược sau k bằng chứng = 10^k / (N − 1), xác suất = cược / (1 + cược).
   "Chép cùng một nguồn": k bản chép chỉ tính là một. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'sagan-lab');
  if (!B) return;
  var NN = [2, 10, 100, 1000, 10000, 100000, 1000000], LR = 10, KMAX = 8, ENDS = [1, 6], copy = false, S = null;
  V.ui(B.fig, { ui: [V.ui.controls([V.ui.range({ label: 'Độ hiếm', min: 0, max: 6, step: 1, value: 4, attrs: { 'data-rare': '' } }), V.ui.range({ label: 'Số bằng chứng tốt', min: 0, max: KMAX, step: 1, value: 3, attrs: { 'data-n': '' } })]),
    V.ui.btns([{ label: 'Độc lập nhau', act: 'ind', pressed: true }, { label: 'Chép cùng một nguồn', act: 'copy', pressed: false }])].concat(B.result()) });
  /* Giá trị dài: trên điện thoại mỗi thanh trượt một hàng. */
  B.fig.querySelectorAll('.k-control').forEach(function (e) { e.style.flexBasis = '260px'; });
  function rare(r) { return '1 trong ' + (r === 6 ? '1 triệu' : V.fmt(NN[r], 0)); }
  function prob(r, k) { var odds = Math.pow(LR, k) / (NN[r] - 1); return odds / (1 + odds); }
  /* Dưới 10% và trên 99% giữ một chữ số thập phân; hai đầu nói bằng chữ. */
  function fmt(p) {
    if (!(p >= 0.00095)) return 'dưới 0.1%';
    if (p >= 0.9995) return 'trên 99.9%';
    var v = p * 100;
    return (v < 10 || v > 99 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v))) + '%';
  }
  function need(r, target) { for (var k = 0; k < KMAX; k++) if (prob(r, k) >= target - 1e-12) return k; return KMAX; }
  function used(k) { return copy ? Math.min(k, 1) : k; }
  var redraw = B.chart(function (W, box) {
    if (!S) return;
    var svg = V.svg(box, { w: W, h: 270, label: B.say('aria', { r: rare(S.r), n: S.n, s: copy ? 'chép cùng một nguồn' : 'độc lập', p: fmt(S.p) }), minFont: true });
    var f = V.frame(svg, { m: { l: 44, r: 20, t: 28, b: 42 } }), x = V.linear([0, KMAX], [f.x0, f.x1]), y = V.linear([0, 1], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, grid: false, yLine: false, xTicks: V.range(KMAX + 1), yTicks: [0, .5, .95], fmtY: function (v) { return Math.round(v * 100) + '%'; }, xLabel: 'số bằng chứng tốt' });
    V.text(svg, 0, 13, 'khả năng đúng', { class: 'k-t-muted' });
    V.refLine(svg, .5, { y: y, frame: f, color: 'viz-axis' }); V.refLine(svg, .95, { y: y, frame: f, color: 'viz-axis', dash: '2 3' });
    function pts(r, eff) { return V.range(KMAX + 1).map(function (k) { return [k, prob(r, eff(k))]; }); }
    function id(k) { return k; }
    if (copy) V.line(svg, pts(S.r, id), { x: x, y: y, color: 'viz-ink', dash: '4 3', width: 1.5 });
    else ENDS.forEach(function (r) { if (r !== S.r) V.line(svg, pts(r, id), { x: x, y: y, color: 'viz-3', width: 1.5 }); });
    var main = pts(S.r, used);
    V.line(svg, main, { x: x, y: y, color: 'c1', width: 2.75 });
    main.forEach(function (p) { V.circle(svg, x(p[0]), y(p[1]), { r: 2.6, ring: false }); });
    V.marker(svg, 'dot', x(S.n), y(S.p), { r: 6, color: 'c2', halo: true });
    /* Nhãn đường mờ đứng bên phải đoạn dốc của chính nó; độ hiếm 100, 1,000 đi ngang chỗ nhãn "chuyện thường" thì chỉ còn chú giải. */
    if (!copy) [[1, 1.95, .79, 'chuyện thường'], [6, 5.9, .25, 'phi thường']].forEach(function (q) {
      if (q[0] === S.r || (q[0] === 1 && (S.r === 2 || S.r === 3))) return;
      V.text(svg, x(q[1]), y(q[2]), q[3], { class: 'k-t-muted' }); V.text(svg, x(q[1]), y(q[2]) + 15, rare(q[0]), { class: 'k-t-muted' });
    });
    V.labels(svg, [{ x: x(S.n), y: y(S.p), r: 7, text: fmt(S.p), class: 'k-t-strong', prefer: ['nw', 'se', 'ne', 'sw'] }], { box: { x0: f.x0 + 2, x1: W, y0: 2, y1: f.y0 - 1 }, segs: V.segs(main, x, y, 3) });
    V.legend(box, [{ label: 'đang chọn: ' + rare(S.r), kind: 'line' }].concat(copy ? [{ label: 'nếu độc lập nhau', kind: 'dash', color: 'viz-ink' }] : [{ label: '1 trong 10 và 1 trong 1 triệu', kind: 'line', color: 'viz-3' }]));
  });
  function words(r, n) {
    if (copy) return n <= 1 ? B.say('copy' + n) : B.say('copyN', { n: n, p1: fmt(prob(r, 1)), pn: fmt(prob(r, n)) });
    var a = need(r, .5), b = need(r, .95), p = prob(r, n);
    if (!n) return B.say(r ? 'zero' : 'zero0', { a: a, b: b });
    return B.say(p >= .95 ? 'over95' : p >= .5 ? 'over50' : 'under50', { a: a, b: b }) + ' ' + (r >= 2 ? B.say('common', { n: n, p: fmt(prob(1, n)) }) : B.say('rare', { n: n, p: fmt(prob(6, n)) }));
  }
  function render() {
    if (!R || !E) return;
    var r = R.get(), n = E.get();
    S = { r: r, n: n, p: prob(r, used(n)) };
    B.put('big', fmt(S.p)); B.put('sub', words(r, n));
    redraw();
  }
  var all = [];
  [true, false].forEach(function (c) { copy = c; NN.forEach(function (_, r) { V.range(KMAX + 1).forEach(function (n) { all.push(words(r, n)); }); }); });
  B.hold('sub', all);
  var R = B.slide('[data-rare]', render, rare), E = B.slide('[data-n]', render);
  render();
  function mode(v) { copy = v; B.press(['ind', 'copy'], v ? 'copy' : 'ind'); render(); }
  B.click('ind', function () { mode(false); }); B.click('copy', function () { mode(true); });
});
