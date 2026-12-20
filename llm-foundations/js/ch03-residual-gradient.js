/* ch03-residual-gradient.js — "Vì sao lối tắt giúp gradient đi qua mạng sâu" (chương 03, mục #resnet). MÔ HÌNH ĐỒ CHƠI vô hướng.
   Plain: x_{l+1} = f(x_l), đạo hàm g → gradient tại layer l (đếm từ trái, 1..L) = g^(L−l+1). Residual: đạo hàm 1+g → (1+g)^(L−l+1).
   Kiểm: mặc định L=20, g=0.05 → plain 9.54e−27, residual 1.05^20 = 2.653, 1+Lg = 2 (25% off); g=0.5 → plain 9.54e−7, residual 3325. Dùng Kit.viz: svg, linear, bind. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-residual-gradient');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "Layers L ", ["output"] ], ["input.k-range", { "type": "range", "min": "1", "max": "60", "step": "1", "value": "20", "data-in": "L" } ] ], ["label.k-control", ["span.k-control__label", "Local derivative g ", ["output"] ], ["input.k-range", { "type": "range", "min": "-0.9", "max": "1.5", "step": "0.05", "value": "0.05", "data-in": "g" } ] ] ], ["dl.k-readouts", ["div", ["dt", "Plain gᴸ"], ["dd", { "data-k": "plain" }, "—"] ], ["div", ["dt", "Residual (1+g)ᴸ"], ["dd", { "data-k": "res" }, "—"] ], ["div", ["dt", "1 + L·g"], ["dd", { "data-k": "lin" }, "—"] ] ] ] });
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var st = { L: 20, g: 0.05 };
  /* Bề rộng viewBox theo bề rộng thật của sân khấu (chữ không bị thu nhỏ trên điện thoại); vẽ lại khi đổi cỡ. */
  var W = 680, H = 340, LX = 76, RX = 12, LOG = 8, BAR = 44, svg = null;
  var ROWS = [{ name: 'Plain', y: 80, res: false }, { name: 'Residual', y: 226, res: true }];

  function fmtG(x) {
    var a = Math.abs(x);
    if (a === 0) return '0';
    if (a >= 1e4 || a < 1e-3) return x.toExponential(2).replace('+', '').replace('-', '−');
    return String(+x.toPrecision(4)).replace('-', '−');
  }
  function draw() {
    W = Math.round(Math.max(320, Math.min(680, stage.clientWidth - 24 || 680)));
    V.clear(stage);
    svg = V.svg(stage, { w: W, h: H, label: 'Gradient size at each layer, plain network versus residual network, log scale' });
    var c = V.colors(), L = st.L, g = st.g;
    var cw = (W - LX - RX) / L, bw = Math.max(2, Math.min(26, cw * 0.68));
    var ly = V.linear([0, LOG], [0, BAR]);
    V.text(svg, W - RX, 14, W < 480 ? '← gradient: output → input' : '← gradient flows from output (right) to input (left)', { 'text-anchor': 'end', class: 'k-t-muted' });
    ROWS.forEach(function (row) {
      var base = row.y, boxY = base + BAR + 14, col = row.res ? c.c1 : c.c2;
      V.text(svg, 6, base + 4, row.name, { class: 'k-t-strong' });
      V.text(svg, 6, base + 20, row.res ? '× (1+g) each' : '× g each', { class: 'k-t-muted' });
      /* vạch "= 1" và khung ±10^8 */
      V.el('line', { x1: LX, x2: W - RX, y1: base, y2: base, stroke: c.axis, 'stroke-width': 1 }, svg);
      V.text(svg, LX - 6, base + 4, '1', { 'text-anchor': 'end', class: 'k-t-mono' });
      V.text(svg, LX - 6, base - BAR + 4, '10⁸', { 'text-anchor': 'end', class: 'k-t-muted' });
      V.text(svg, LX - 6, base + BAR + 4, '10⁻⁸', { 'text-anchor': 'end', class: 'k-t-muted' });
      [-BAR, BAR].forEach(function (d) { V.el('line', { x1: LX, x2: W - RX, y1: base + d, y2: base + d, stroke: c.grid, 'stroke-dasharray': '3 3' }, svg); });
      for (var l = 1; l <= L; l++) {
        var cx = LX + (l - 0.5) * cw, e = L - l + 1;
        var val = Math.pow(row.res ? 1 + g : g, e), a = Math.abs(val);
        var lg = a === 0 ? -Infinity : Math.log10(a), over = lg > LOG || lg < -LOG;
        var hgt = ly(Math.min(LOG, Math.abs(Math.max(-LOG, lg))));
        var up = lg >= 0;
        if (hgt > 0.3) V.el('rect', { x: cx - bw / 2, y: up ? base - hgt : base, width: bw, height: hgt, rx: 1.5, fill: col, 'fill-opacity': val < 0 ? 0.45 : 0.9 }, svg);
        if (over) {
          var ty = up ? base - BAR - 2 : base + BAR + 2, s = up ? -1 : 1;
          V.el('path', { d: 'M' + (cx - 4) + ',' + ty + 'L' + (cx + 4) + ',' + ty + 'L' + cx + ',' + (ty + s * 6) + 'Z', fill: col }, svg);
        }
        /* ô layer + cung lối tắt */
        V.el('rect', { x: cx - bw / 2, y: boxY, width: bw, height: 16, rx: 2, class: 'k-node' }, svg);
        if (row.res) V.el('path', { d: 'M' + (cx - cw / 2 + 1) + ',' + (boxY + 16) + 'Q' + cx + ',' + (boxY + 34) + ' ' + (cx + cw / 2 - 1) + ',' + (boxY + 16), class: 'k-edge', 'stroke-width': 1.4, stroke: c.c1 }, svg);
      }
      var v1 = Math.pow(row.res ? 1 + g : g, L);
      V.text(svg, LX, boxY + (row.res ? 46 : 32), (W < 480 ? 'layer 1: ' : 'layer 1 (input side): ') + fmtG(v1), { class: 'k-t-mono' });
      V.text(svg, W - RX, boxY + (row.res ? 46 : 32), 'layer ' + L + ': ' + fmtG(row.res ? 1 + g : g), { 'text-anchor': 'end', class: 'k-t-muted' });
    });
    q('[data-k=plain]').textContent = fmtG(Math.pow(g, L));
    q('[data-k=res]').textContent = fmtG(Math.pow(1 + g, L));
    /* So 1 + L·g với (1+g)ᴸ bằng độ lệch tương đối, không phán "lớn / nhỏ". */
    var r = Math.pow(1 + g, L), lin = 1 + L * g, gap = r > 0 ? Math.abs(lin - r) / r : Infinity;
    q('[data-k=lin]').textContent = fmtG(lin) + (gap < 0.01 ? ' ≈ (1+g)ᴸ' : gap < 10 ? ' · ' + Math.round(gap * 100) + '% off (1+g)ᴸ' : ' · far from (1+g)ᴸ');
  }
  var bL = V.bind(q('[data-in=L]'), function (v) { st.L = v; draw(); }, { fmt: function (v) { return String(v); } });
  var bg = V.bind(q('[data-in=g]'), function (v) { st.g = v; draw(); }, { fmt: function (v) { return v.toFixed(2); } });
  q('[data-act=reset]').addEventListener('click', function () { bL.set(20); bg.set(0.05); });
  V.onTheme(draw);
  V.onResize(stage, function () { draw(); });
  draw();
});
