/* Diamond — độ dài ngày theo vĩ độ. Cây rời quê ở 18° Bắc, đi d km chếch a độ lên bắc: vĩ độ nơi đến = 18 + d·sin a / 111.
   Độ dài ngày 2·ω0/15 giờ, cos ω0 = (sin h0 − sin φ·sin δ) / (cos φ·cos δ), h0 = −0.833°; xích vĩ δ = −23.44°·cos(2π(N + 10)/365); 21/6 và 22/12 dùng δ = ±23.44°.
   Chênh lệch lấy từ số phút đã làm tròn, nên số trên trang luôn cộng trừ khớp nhau. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'diamond-lab');
  if (!B) return;
  var LAT0 = 18, KM_PER_DEG = 111, TILT = 23.44, H0 = -0.833, RAD = Math.PI / 180, S = null;
  var MDAY = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349];   // ngày giữa mỗi tháng
  V.ui(B.fig, { ui: [V.ui.controls([V.ui.range({ label: 'Hướng đi', min: 0, max: 90, step: 5, value: 50, attrs: { 'data-dir': '' } }), V.ui.range({ label: 'Quãng đường', min: 0, max: 3000, step: 100, value: 2000, attrs: { 'data-km': '' } })]),
    V.ui.btns([{ label: 'Đường ngô', act: 'corn' }, { label: 'Về đông', act: 'east' }, { label: 'Lên bắc', act: 'north' }])].concat(B.result({ out: true })) });
  /* Giá trị dài: trên điện thoại mỗi thanh trượt một hàng, chữ không đè nhau. */
  B.fig.querySelectorAll('.k-control').forEach(function (e) { e.style.flexBasis = '200px'; });
  function dayLen(lat, decl) {
    var p = lat * RAD, d = decl * RAD, c = (Math.sin(H0 * RAD) - Math.sin(p) * Math.sin(d)) / (Math.cos(p) * Math.cos(d));
    return 2 * Math.acos(Kit.clamp(c, -1, 1)) / RAD / 15;
  }
  function declOf(n) { return -TILT * Math.cos(2 * Math.PI * (n + 10) / 365); }
  function mins(h) { return Math.round(h * 60); }
  function hm(m) { return Math.floor(m / 60) + ' giờ ' + (m % 60) + ' phút'; }
  function calc(a, km) {
    var north = a === 0 ? 0 : a === 90 ? km : km * Math.sin(a * RAD), lat = LAT0 + north / KM_PER_DEG;
    var o = { a: a, km: km, north: north, lat: lat, s0: mins(dayLen(LAT0, TILT)), s1: mins(dayLen(lat, TILT)), w0: mins(dayLen(LAT0, -TILT)), w1: mins(dayLen(lat, -TILT)) };
    o.gs = o.s1 - o.s0; o.gw = o.w0 - o.w1; o.top = Math.max(Math.abs(o.gs), Math.abs(o.gw));
    return o;
  }
  function words(o) {
    return B.say(!o.km ? 'stay' : o.lat - LAT0 < .05 ? 'same' : !o.top ? 'tiny' : 'far', { km: V.fmt(o.km, 0), l: V.fmt(o.lat, 1), s: o.gs, w: o.gw });
  }
  var redraw = B.chart(function (W, box) {
    if (!S) return;
    var svg = V.svg(box, { w: W, h: 290, label: B.say('aria', { l: V.fmt(S.lat, 1), a: hm(S.s0), b: hm(S.s1), t: S.top }), minFont: true });
    var f = V.frame(svg, { m: { l: 92, r: 8, t: 74, b: 40 } }), x = V.linear([1, 365], [f.x0, f.x1]), y = V.linear([8, 16], [f.y0, f.y1]), r = V.linear([10, 50], [f.y0, f.y1]), rx = 12;
    /* La bàn: mũi tên chỉ hướng đi. */
    V.el('circle', { cx: 24, cy: 32, r: 16, fill: 'var(--viz-card)', stroke: 'var(--viz-axis)' }, svg);
    V.text(svg, 24, 11, 'B', { class: 'k-t-muted', 'text-anchor': 'middle' }); V.text(svg, 45, 36, 'Đ', { class: 'k-t-muted' });
    V.vector(svg, 24, 32, 24 + 15 * Math.cos(S.a * RAD), 32 - 15 * Math.sin(S.a * RAD), { color: 'c2', head: 6 });
    /* Thước vĩ độ. */
    V.el('line', { x1: rx, x2: rx, y1: r(10), y2: r(50), stroke: 'var(--viz-axis)' }, svg);
    [10, 20, 30, 40, 50].forEach(function (v) { V.el('line', { x1: rx - 3, x2: rx + 4, y1: r(v), y2: r(v), stroke: 'var(--viz-axis)' }, svg); V.text(svg, rx + 11, r(v) + 4, v + '°', { class: 'k-t-muted' }); });
    V.text(svg, 0, 286, 'vĩ độ Bắc', { class: 'k-t-muted' });
    V.el('line', { x1: rx, x2: rx, y1: r(LAT0), y2: r(S.lat), stroke: 'var(--c1)', 'stroke-width': 2.75 }, svg);
    V.marker(svg, 'ring', rx, r(LAT0), { r: 6, color: 'viz-ink' }); V.marker(svg, 'dot', rx, r(S.lat), { r: 5 });
    /* Độ dài ngày cả năm ở hai nơi. */
    V.axes(svg, { x: null, y: y, frame: f, yTicks: [8, 10, 12, 14, 16] });
    V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0, stroke: 'var(--viz-axis)' }, svg);
    MDAY.forEach(function (d, i) { if (i % 2 === 0) V.text(svg, x(d), f.y0 + 17, 'T' + (i + 1), { class: 'k-t-muted', 'text-anchor': 'middle' }); });
    V.text(svg, f.x0 - 8, f.y1 - 14, 'giờ', { class: 'k-t-muted', 'text-anchor': 'end' });
    V.el('line', { x1: x(172), x2: x(172), y1: f.y1 - 4, y2: f.y0, stroke: 'var(--viz-axis)', 'stroke-dasharray': '2 3' }, svg);
    V.text(svg, x(172), f.y1 - 10, '21/6', { class: 'k-t-muted', 'text-anchor': 'middle' });
    var days = V.range(183).map(function (i) { return 1 + 2 * i; });
    function year(lat) { return days.map(function (n) { return [n, dayLen(lat, declOf(n))]; }); }
    var home = year(LAT0), far = year(S.lat);
    V.el('path', { d: V.path(far.concat(home.slice().reverse()), x, y) + 'Z', fill: 'var(--c1)', 'fill-opacity': .13 }, svg);
    V.line(svg, home, { x: x, y: y, color: 'viz-ink', dash: '4 3', width: 1.75 }); V.line(svg, far, { x: x, y: y, color: 'c1', width: 2.75 });
    if (S.gs >= 3) {
      var a = y(dayLen(S.lat, TILT)), b = y(dayLen(LAT0, TILT)), at = a - 9;
      if (at < f.y1 + 12) at = b - a >= 26 ? (a + b) / 2 + 4.5 : b + 20;
      V.text(svg, x(172) + 7, at, '+' + S.gs + ' phút', { class: 'k-t-strong k-t-halo' });
    }
    V.legend(box, [{ label: 'quê cây · 18° Bắc', kind: 'dash', color: 'viz-ink' }, { label: 'nơi đến · ' + V.fmt(S.lat, 1) + '° Bắc', kind: 'line' }]);
  });
  function render() {
    if (!D || !M) return;
    S = calc(D.get(), M.get());
    B.put('big', S.top + ' phút'); B.put('sub', words(S));
    B.put('out', ['Phần lên bắc: ' + V.fmt(S.km, 0) + ' × sin ' + S.a + '° ' + (S.a % 90 ? '≈' : '=') + ' ' + V.fmt(S.north, 0) + ' km', 'Vĩ độ: 18.0° → ' + V.fmt(S.lat, 1) + '° Bắc (≈ 111 km/độ)',
      '21/6:  ' + hm(S.s0) + ' → ' + hm(S.s1), '22/12: ' + hm(S.w0) + ' → ' + hm(S.w1)].join('\n'));
    redraw();
  }
  B.hold('sub', [words(calc(0, 3000)), words(calc(90, 3000)), words(calc(5, 100)), words(calc(0, 0))]);
  var D = B.slide('[data-dir]', render, function (a) { return a === 0 ? 'thẳng về đông' : a === 90 ? 'thẳng lên bắc' : 'chếch ' + a + '° lên bắc'; });
  var M = B.slide('[data-km]', render, function (v) { return V.fmt(v, 0) + ' km'; });
  render();
  function preset(a, keep) { if (!keep || !M.get()) M.set(2000); D.set(a); }
  B.click('corn', function () { preset(50, false); }); B.click('east', function () { preset(0, true); }); B.click('north', function () { preset(90, true); });
});
