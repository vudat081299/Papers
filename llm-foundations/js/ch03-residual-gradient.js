/* ch03-residual-gradient.js — "Vì sao lối tắt giúp gradient đi qua mạng sâu" (chương 03, mục #resnet). MÔ HÌNH ĐỒ CHƠI vô hướng.
   Plain: x_{l+1} = f(x_l), đạo hàm g → gradient tại layer l (đếm từ trái, 1..L) = g^(L−l+1). Residual: đạo hàm 1+g → (1+g)^(L−l+1).
   Kiểm: mặc định L=20, g=0.05 → plain 9.54e−27, residual 1.05^20 = 2.653, 1+Lg = 2 (25% off); g=0.5 → plain 9.54e−7, residual 3325.
   Hai hàng, hai thang: plain trên thang log, cột treo từ mốc 1 xuống (dài = mất nhiều); residual trên thang thường từ 0, cột đứng, vạch đứt là mốc 1.
   Dùng Kit.viz: logBars (cột trên trục log, ô layer), linear, ticks, legend, bind. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-residual-gradient');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      V.ui.range({ label: 'Layers L', min: 1, max: 60, step: 1, value: 20, attrs: { 'data-in': 'L' } }),
      V.ui.range({ label: 'Derivative g', min: -0.9, max: 1.5, step: 0.05, value: 0.05, attrs: { 'data-in': 'g' } })]),
      V.ui.readouts([['plain', 'Plain gᴸ'], ['res', 'Residual (1+g)ᴸ'], ['lin', '1 + L·g']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]'), box = stage.appendChild(Kit.h('div'));
  var st = { L: 20, g: 0.05 };
  /* y: mép trên của vùng cột, cao HB; tên hàng nằm trên, giá trị layer đầu / cuối nằm dưới dãy ô layer. */
  var H = 396, HB = 92, ROWS = [
    { name: 'Plain', note: '× g per layer · log scale', y: 56, color: 'c2', f: function (g) { return g; }, bars: plainBars },
    { name: 'Residual', note: '× (1 + g) per layer · linear scale', y: 250, color: 'c1', f: function (g) { return 1 + g; }, bars: resBars }];

  /* [phần số, số mũ của 10 hoặc '']: chữ trong SVG dùng V.pow10, readout dùng <sup>. */
  function parts(x) {
    var a = Math.abs(x);
    if (a === 0) return ['0', ''];
    if (a >= 1e4 || a < 1e-3) { var e = x.toExponential(2).split('e'); return [V.minus(e[0]), +e[1]]; }
    return [V.minus(String(+x.toPrecision(4))), ''];
  }
  function fmtG(x) { var p = parts(x); return p[1] === '' ? p[0] : p[0] + '·' + V.pow10(p[1]); }
  function put(key, x, tail) {
    var dd = q('[data-k=' + key + ']'), p = parts(x);
    dd.textContent = p[0];
    if (p[1] !== '') dd.append('·10', Kit.h('sup', null, V.minus(p[1])));
    if (tail) dd.append(tail);
  }
  /* Plain: |g| < 1 thì cột treo từ mốc 1 xuống, |g| > 1 thì mọc lên; số bậc 10 của trục theo layer nhỏ nhất (lớn nhất), làm tròn cho đẹp. */
  function plainBars(svg, vals, o) {
    var e = Math.max.apply(null, vals.map(function (v) { return v ? Math.abs(Math.log10(Math.abs(v))) : 9; })), up = Math.abs(vals[0]) > 1;
    var d = [1, 2, 4, 6, 10, 15, 20, 30, 40, 60, 80].find(function (n) { return n >= e - 1e-9; }) || 80, mid = d === 1 ? [] : d % 3 ? [d / 2] : [d / 3, 2 * d / 3];
    return V.logBars(svg, vals, { x0: o.x0, x1: o.x1, y: up ? o.y + HB : o.y, half: HB, decades: d, dir: up ? 'up' : 'down', ticks: mid.map(Math.round), color: o.color, layers: true });
  }
  /* Residual: trục thường từ 0, cùng ô layer, thêm cung lối tắt. */
  function resBars(svg, vals, o) {
    var n = vals.length, cw = (o.x1 - o.x0) / n, bw = Math.max(1.5, Math.min(26, cw * .68)), c = V.css(o.color), hi = Math.max.apply(null, vals.concat(1)), T = V.ticks(0, hi, 3), top = T[T.length - 1];
    if (top < hi) { top += T[1] - T[0]; T.push(top); }
    var y = V.linear([0, top], [o.y + HB, o.y]), g = V.el('g', null, svg), ax = V.el('g', { class: 'k-axis' }, g);
    T.forEach(function (t) {
      V.el('line', { x1: o.x0, x2: o.x1, y1: y(t), y2: y(t), style: t ? 'stroke: var(--viz-grid)' : null }, ax);
      V.text(ax, o.x0 - 7, y(t) + 4, t >= 1e4 ? V.fmt(t / Math.pow(10, Math.floor(Math.log10(t) + 1e-9))) + '·' + V.pow10(Math.floor(Math.log10(t) + 1e-9)) : t.toLocaleString('en-US'), { 'text-anchor': 'end' });
    });
    vals.forEach(function (v, i) {
      var x = o.x0 + (i + .5) * cw, h = o.y + HB - y(v), b = o.y + HB + 12, hw = cw / 2 - 1;
      if (h > .3) V.el('rect', { x: x - bw / 2, y: y(v), width: bw, height: h, rx: Math.min(3, bw / 4), fill: V.tone(g, c, 'y') }, g);
      V.el('rect', { x: x - bw / 2, y: b, width: bw, height: 14, rx: Math.min(4, bw / 3), class: 'k-vcard', style: { stroke: c } }, g);
      if (i < n - 1) V.el('path', { d: 'M' + x + ',' + (b + 16) + 'q' + cw / 2 + ',' + Math.min(16, 6 + cw / 3) + ' ' + cw + ',0', fill: 'none', stroke: 'var(--viz-3)', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, g);
    });
    if (top <= 20) V.el('line', { class: 'k-dash-flow', x1: o.x0, x2: o.x1, y1: y(1), y2: y(1), stroke: 'var(--viz-5)', 'stroke-width': 1.25, 'stroke-dasharray': '4 3' }, g);
    return { bottom: o.y + HB + 38 };
  }
  function draw() {
    var W = V.innerW(stage), L = st.L, g = st.g;
    V.clear(box);
    var svg = V.svg(box, { w: W, h: H, minFont: true, label: 'Gradient size at each layer, plain network on a log scale versus residual network on a linear scale' });
    var x0 = 46, x1 = W - 4;
    V.text(svg, x1, 14, W < 480 ? 'gradient: input ← output' : '← gradient flows from output (right) to input (left)', { 'text-anchor': 'end', class: 'k-t-muted' });
    ROWS.forEach(function (row) {
      var b = row.bars(svg, V.range(L).map(function (i) { return Math.pow(row.f(g), L - i); }), { x0: x0, x1: x1, y: row.y, color: row.color });
      var t = V.text(svg, x0, row.y - 16, row.name, { class: 'k-t-strong' });
      V.el('tspan', { dx: 8, class: 'k-t-muted', text: W < 300 ? row.note.split(' · ')[1] : row.note, style: { fontWeight: 400 } }, t);
      V.text(svg, x0, b.bottom + 16, (W < 480 ? 'layer 1: ' : 'layer 1 (input side): ') + fmtG(Math.pow(row.f(g), L)));
      if (L > 1) V.text(svg, x1, b.bottom + 16, 'layer ' + L + ': ' + fmtG(row.f(g)), { 'text-anchor': 'end' });
    });
    lg.el.lastChild.style.visibility = g < 0 ? '' : 'hidden';   // chỉ g âm mới có cột nhạt; giữ chỗ để hình không nhảy
    put('plain', Math.pow(g, L)); put('res', Math.pow(1 + g, L));
    /* So 1 + L·g với (1+g)ᴸ bằng độ lệch tương đối, không phán "lớn / nhỏ". */
    var r = Math.pow(1 + g, L), lin = 1 + L * g, gap = r > 0 ? Math.abs(lin - r) / r : Infinity;
    put('lin', lin, (gap < 0.01 ? ' ≈ (1+g)ᴸ' : gap < 10 ? ' · ' + Math.round(gap * 100) + '% off (1+g)ᴸ' : ' · far from (1+g)ᴸ'));
  }
  var lg = V.legend(stage, [
    { label: 'plain', color: 'c2' }, { label: 'residual', color: 'c1' },
    { label: 'faded bar: negative gradient', color: 'color-mix(in srgb, var(--c2) 45%, var(--viz-bg))' }]);
  var bL = V.bind(q('[data-in=L]'), function (v) { st.L = v; draw(); });
  var bg = V.bind(q('[data-in=g]'), function (v) { st.g = v; draw(); }, { fmt: function (v) { return v.toFixed(2); } });
  q('[data-act=reset]').addEventListener('click', function () { bL.set(20); bg.set(0.05); });

  V.onResize(stage, function () { draw(); });
  V.hold(q('.k-readouts'), { plain: '−9.54·10⁻⁷⁹', res: '7.52·10⁻²³', lin: '−0.7273 · far from (1+g)ᴸ' });   // giữ chỗ theo chữ dài nhất, để hình không nhảy
});
