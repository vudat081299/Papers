/* ch03-residual-gradient.js — "Vì sao lối tắt giúp gradient đi qua mạng sâu" (chương 03, mục #resnet). MÔ HÌNH ĐỒ CHƠI vô hướng.
   Plain: x_{l+1} = f(x_l), đạo hàm g → gradient tại layer l (đếm từ trái, 1..L) = g^(L−l+1). Residual: đạo hàm 1+g → (1+g)^(L−l+1).
   Kiểm: mặc định L=20, g=0.05 → plain 9.54e−27, residual 1.05^20 = 2.653, 1+Lg = 2 (25% off); g=0.5 → plain 9.54e−7, residual 3325.
   Dùng Kit.viz: logBars (cột trên trục log, ô layer, cung lối tắt), legend, bind. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-residual-gradient');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      V.ui.range({ label: 'Layers L', min: 1, max: 60, step: 1, value: 20, attrs: { 'data-in': 'L' } }),
      V.ui.range({ label: 'Local derivative g', min: -0.9, max: 1.5, step: 0.05, value: 0.05, attrs: { 'data-in': 'g' } })]),
      V.ui.readouts([['plain', 'Plain gᴸ'], ['res', 'Residual (1+g)ᴸ'], ['lin', '1 + L·g']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]'), box = stage.appendChild(Kit.h('div'));
  var st = { L: 20, g: 0.05 };
  /* y: mốc 1 của hàng; tên hàng nằm trên khung 10⁸, giá trị layer đầu / cuối nằm dưới dãy ô layer. */
  var H = 376, ROWS = [
    { name: 'Plain', note: '× g per layer', y: 98, color: 'var(--c2)', f: function (g) { return g; } },
    { name: 'Residual', note: '× (1 + g) per layer', y: 272, color: 'var(--c1)', f: function (g) { return 1 + g; }, skip: true }];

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
  function draw() {
    var W = V.innerW(stage), L = st.L, g = st.g;
    V.clear(box);
    var svg = V.svg(box, { w: W, h: H, minFont: true, label: 'Gradient size at each layer, plain network versus residual network, log scale' });
    var x0 = 42, x1 = W - 4;
    V.text(svg, x1, 14, W < 480 ? 'gradient: input ← output' : '← gradient flows from output (right) to input (left)', { 'text-anchor': 'end', class: 'k-t-muted' });
    ROWS.forEach(function (row) {
      var b = V.logBars(svg, V.range(L).map(function (i) { return Math.pow(row.f(g), L - i); }), { x0: x0, x1: x1, y: row.y, color: row.color, layers: true, skip: row.skip });
      var t = V.text(svg, x0, row.y - 60, row.name, { class: 'k-t-strong' });
      V.el('tspan', { dx: 8, class: 'k-t-muted', text: row.note, style: { fontWeight: 400 } }, t);
      V.text(svg, x0, b.bottom + 16, (W < 480 ? 'layer 1: ' : 'layer 1 (input side): ') + fmtG(Math.pow(row.f(g), L)));
      if (L > 1) V.text(svg, x1, b.bottom + 16, 'layer ' + L + ': ' + fmtG(row.f(g)), { 'text-anchor': 'end' });
    });
    put('plain', Math.pow(g, L)); put('res', Math.pow(1 + g, L));
    /* So 1 + L·g với (1+g)ᴸ bằng độ lệch tương đối, không phán "lớn / nhỏ". */
    var r = Math.pow(1 + g, L), lin = 1 + L * g, gap = r > 0 ? Math.abs(lin - r) / r : Infinity;
    put('lin', lin, (gap < 0.01 ? ' ≈ (1+g)ᴸ' : gap < 10 ? ' · ' + Math.round(gap * 100) + '% off (1+g)ᴸ' : ' · far from (1+g)ᴸ'));
  }
  V.legend(stage, [
    { label: 'plain', color: 'c2' }, { label: 'residual', color: 'c1' },
    { label: 'faded bar: negative gradient', color: 'color-mix(in srgb, var(--c2) 45%, var(--bg))' }]);
  var bL = V.bind(q('[data-in=L]'), function (v) { st.L = v; draw(); });
  var bg = V.bind(q('[data-in=g]'), function (v) { st.g = v; draw(); }, { fmt: function (v) { return v.toFixed(2); } });
  q('[data-act=reset]').addEventListener('click', function () { bL.set(20); bg.set(0.05); });

  /* Giữ chỗ hàng readout theo chữ dài nhất, để hình không đổi chiều cao khi số đổi. */
  function hold(ro, worst) {
    var dd = Kit.$$('dd', ro), old = dd.map(function (d) { return Array.from(d.childNodes); });
    ro.style.minHeight = '';
    dd.forEach(function (d) { var w = worst[d.getAttribute('data-k')]; if (w) d.textContent = w; });
    var h = ro.offsetHeight;
    dd.forEach(function (d, i) { d.replaceChildren.apply(d, old[i]); });
    ro.style.minHeight = h + 'px'; ro.style.alignContent = 'start';
  }
  function holdAll() { hold(q('.k-readouts'), { plain: '−9.54·10⁻⁷⁹', res: '7.52·10⁻²³', lin: '0.7273 · 100% off (1+g)ᴸ' }); }
  V.onResize(stage, function () { draw(); holdAll(); });
  document.fonts.ready.then(holdAll);
});
