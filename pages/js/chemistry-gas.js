/* Hình viz-gas: V = nRT/P, R = 0.082057 L·atm/(mol·K). Chấm chạy với tốc độ tỉ lệ √T, chỉ khi bấm Play. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-gas');
  if (!C) return;
  var V = C.V, s = C.s;
  var R = .082057, N = 200, rng = V.rng(7), dots = [], els = [], area = null;
  for (var i = 0; i < N; i++) { var a = rng() * 2 * Math.PI; dots.push({ x: rng(), y: rng(), u: Math.cos(a), v: Math.sin(a) }); }
  C.mount({ head: V.ui.btns([{ label: 'Play', act: 'play', pressed: false, attrs: { style: 'min-width: 5em' } }, { label: 'Reset', act: 'reset', ghost: true }]), sliders: [
    { key: 'P', label: 'Pressure', min: .5, max: 4, step: .1, value: 1, fmt: function (v) { return V.fmt(v, 1) + ' atm'; } },
    { key: 'T', label: 'Temperature', min: 100, max: 800, step: 1, value: 273, fmt: function (v) { return v + ' K'; } },
    { key: 'n', label: 'Amount', min: .2, max: 2, step: .1, value: 1, fmt: function (v) { return V.fmt(v, 1) + ' mol'; } }],
    readouts: [['V', 'Volume'], ['c', 'In Celsius']] });
  C.fig.querySelector('[data-act=reset]').addEventListener('click', function () { loop.stop(); label(); C.set('P', 1); C.set('T', 273); C.set('n', 1); });
  function place() { if (area) els.forEach(function (e, i) { e.setAttribute('cx', area.x + 5 + dots[i].x * (area.w - 10)); e.setAttribute('cy', area.y + 5 + dots[i].y * (area.h - 10)); }); }
  C.run(function () {
    var vol = s.n * R * s.T / s.P, svg = C.svg(300), w = Math.min(260, svg.W - 120), x0 = (svg.W - w - 60) / 2 + 50, H = 256, y1 = 280;
    // thang thẳng tới 60 L; lớn hơn thì dừng ở đỉnh và ghi rõ
    var MAX = 60, k = H / MAX, hh = Math.max(6, Math.min(vol, MAX) * k), top = y1 - hh;
    V.el('path', { d: 'M' + x0 + ' ' + (y1 - H - 8) + 'V' + y1 + 'H' + (x0 + w) + 'V' + (y1 - H - 8), fill: 'none', stroke: V.css('viz-ink'), 'stroke-width': 2.5 }, svg);
    V.el('rect', { x: x0 + 2, y: top, width: w - 4, height: hh - 2, fill: V.tint('c1', 10) }, svg);
    V.el('rect', { x: x0 + 2, y: top - 9, width: w - 4, height: 9, rx: 2, fill: V.css('viz-axis') }, svg);
    [0, 20, 40, 60].forEach(function (v) { V.text(svg, x0 - 10, y1 - v * k + 4, v + ' L', { 'text-anchor': 'end', class: 'k-t-mono' }); });
    area = { x: x0 + 3, y: top, w: w - 6, h: hh - 3 };
    els = dots.slice(0, Math.round(s.n * 40)).map(function () { return V.el('circle', { r: 2.6, fill: V.css('c1') }, svg); });
    place();
    if (vol > MAX) V.text(svg, x0 + w / 2, y1 - H + 22, 'Off the scale', { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo' });
    C.put('V', V.fmt(vol, 1) + ' L'); C.put('c', V.fmt(s.T - 273.15, 0) + ' °C');
  }, { V: '262.6 L', c: '−173 °C' });
  var play = C.fig.querySelector('[data-act=play]'), loop = V.loop(function (dt) {
    if (!area) return;
    var v = 70 * Math.sqrt(s.T / 273) * dt;
    dots.forEach(function (d) {
      d.x += d.u * v / Math.max(20, area.w); d.y += d.v * v / Math.max(20, area.h);
      if (d.x < 0 || d.x > 1) { d.u = -d.u; d.x = Kit.clamp(d.x, 0, 1); }
      if (d.y < 0 || d.y > 1) { d.v = -d.v; d.y = Kit.clamp(d.y, 0, 1); }
    });
    place();
  }, C.fig);
  function label() { play.textContent = loop.running ? 'Pause' : 'Play'; play.setAttribute('aria-pressed', String(loop.running)); }
  play.addEventListener('click', function () { loop.toggle(); label(); });
  document.addEventListener('visibilitychange', label);
});
