/* Acemoglu và Robinson — bước ngoặt và vòng hồi tiếp. Mô hình đồ chơi do trang dựng, không có trong sách. x: quyền lực trải rộng, 0–100; d = x − 50.
   Mỗi thế hệ d ← d + K·d·(1 − (d/50)²), K = 0.12; bước từ thế hệ 4 sang 5 là bước ngoặt: d ← d·M, kẹp trong [−49, 49]. B luôn = 100 − A. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'acemoglu-lab');
  if (!B) return;
  var K = 0.12, T = 16, J = 4, S = null;
  V.ui(B.fig, { ui: [V.ui.controls([V.ui.range({ label: 'Chênh lệch ban đầu', min: 0, max: 10, step: 1, value: 4, attrs: { 'data-gap': '' } }), V.ui.range({ label: 'Sức bước ngoặt', min: 1, max: 8, step: 1, value: 5, attrs: { 'data-amp': '' } })]),
    V.ui.btns([{ label: 'Cái Chết Đen', act: 'plague' }, { label: 'Không có bước ngoặt', act: 'none' }, { label: 'Khởi điểm như nhau', act: 'same' }])].concat(B.result({ out: true })) });
  /* Giá trị dài: trên điện thoại mỗi thanh trượt một hàng, chữ không đè nhau. */
  B.fig.querySelectorAll('.k-control').forEach(function (e) { e.style.flexBasis = '200px'; });
  function series(gap, amp) {
    var d = gap / 2, a = [50 + d];
    for (var t = 0; t < T; t++) {
      if (t === J && amp > 1) d = Kit.clamp(d * amp, -49, 49); else d += K * d * (1 - (d / 50) * (d / 50));
      a.push(50 + d);
    }
    return a;
  }
  function words(gap, amp) {
    var a = Math.round(series(gap, amp)[T]);
    return B.say(!gap ? 'same' : amp === 1 ? 'none' : 'jump', { a: a, b: 100 - a, n: 2 * Math.round(series(gap, 1)[T]) - 100 });
  }
  var redraw = B.chart(function (W, box) {
    if (!S) return;
    var a = S.a, end = Math.round(a[T]), svg = V.svg(box, { w: W, h: 280, label: B.say('aria', { a0: a[0], b0: 100 - a[0], a: end, b: 100 - end }), minFont: true });
    var f = V.frame(svg, { m: { l: 34, r: 52, t: 48, b: 42 } }), x = V.linear([0, T], [f.x0, f.x1]), y = V.linear([0, 100], [f.y0, f.y1]);
    V.text(svg, 0, 13, 'quyền lực chia cho nhiều người tới đâu', { class: 'k-t-muted' });
    if (S.amp > 1) { V.region(svg, [J, J + 1], { x: x, frame: f, color: 'c2', opacity: .16 }); V.text(svg, x(J + .5), f.y1 - 9, 'bước ngoặt', { class: 'k-t-muted', 'text-anchor': 'middle' }); }
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [0, 4, 8, 12, 16], yTicks: [0, 50, 100], xLabel: 'thế hệ' });
    V.refLine(svg, 50, { y: y, frame: f, color: 'viz-axis' });
    function pts(g) { return a.map(function (v, t) { return [t, g(v)]; }); }
    V.line(svg, pts(function (v) { return 100 - v; }), { x: x, y: y, color: 'c2', dash: '6 4' });
    V.line(svg, pts(function (v) { return v; }), { x: x, y: y, color: 'c1', width: 2.75 });
    V.marker(svg, 'ring', x(T), y(100 - a[T]), { r: 5, color: 'c2' }); V.marker(svg, 'dot', x(T), y(a[T]), { r: 5 });
    var ya = y(a[T]) + 4.5, yb = y(100 - a[T]) + 4.5, m = (ya + yb) / 2;
    if (yb - ya < 18) { ya = m - 9; yb = m + 9; }
    V.text(svg, x(T) + 12, ya, 'A ' + end, { class: 'k-t-strong' }); V.text(svg, x(T) + 12, yb, 'B ' + (100 - end), { class: 'k-t-strong' });
  });
  function render() {
    if (!G || !M) return;
    var gap = G.get(), amp = M.get(), a = series(gap, amp), end = Math.round(a[T]);
    S = { a: a, amp: amp };
    function line(t) { var v = Math.round(a[t] * 10) / 10; return 'Thế hệ ' + t + ':' + (t < 10 ? '  ' : ' ') + 'A ' + v.toFixed(1) + ' · B ' + (100 - v).toFixed(1) + ' · cách ' + (2 * v - 100).toFixed(1); }
    B.put('big', 2 * end - 100 + ' điểm'); B.put('sub', words(gap, amp));
    B.put('out', [line(0)].concat(amp > 1 ? [line(J), 'Bước ngoặt: chênh lệch × ' + amp, line(J + 1)] : ['Không có bước ngoặt'], [line(T)]).join('\n'));
    redraw();
  }
  B.hold('sub', [words(0, 5), words(4, 1), words(4, 5)]);
  B.hold('out', ['1\n2\n3\n4\n5']);
  var G = B.slide('[data-gap]', render, function (v) { return v + ' điểm'; }), M = B.slide('[data-amp]', render, function (v) { return v === 1 ? 'không có bước ngoặt' : 'phóng đại ' + v + ' lần'; });
  render();
  B.click('plague', function () { G.set(4); M.set(5); });
  B.click('none', function () { if (!G.get()) G.set(4); M.set(1); });
  B.click('same', function () { if (M.get() === 1) M.set(5); G.set(0); });
});
