/* ch03-conv-size.js — "Máy tính kích thước output và số parameter" (chương 03, mục #output-size).
   H_out = ⌊(H − k + 2p)/s⌋ + 1; params = K·(k·k·C + 1); so với fully-connected H·H·C → 4096.
   Kiểm (content/chapters/03-cnn-resnet.md): (32, 5, 0, 1) → 28; 64 kernel 3×3×3 → 1792; AlexNet conv1 (11, s4): 224 → 54.25, 227 → 55;
   96·11·11·3 = 34,848 weight; 224·224·3·4096 ≈ 616 triệu. Dùng Kit.viz: svg, bind. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-conv-size');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "quiz1" }, "Quiz 1"], ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "quiz2" }, "Quiz 2"], ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "alex224" }, "AlexNet @224"], ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "alex227" }, "@227"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ],
    /* Nhóm 1 (H, k, p, s) quyết định hình vẽ, dính đáy màn điện thoại cùng Hout; nhóm 2 (C, K) chỉ đổi số parameter, nằm dưới. */
    "ui": [ ["div.k-viz__dock",
        ["div.k-controls", { "style": "grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr))" }, ["label.k-control", ["span.k-control__label", "Input H ", ["output"] ], ["input.k-range", { "type": "range", "min": "5", "max": "256", "step": "1", "value": "5", "data-in": "H" } ] ], ["label.k-control", ["span.k-control__label", "Kernel k ", ["output"] ], ["input.k-range", { "type": "range", "min": "1", "max": "11", "step": "1", "value": "3", "data-in": "k" } ] ], ["label.k-control", ["span.k-control__label", "Padding p ", ["output"] ], ["input.k-range", { "type": "range", "min": "0", "max": "5", "step": "1", "value": "0", "data-in": "p" } ] ], ["label.k-control", ["span.k-control__label", "Stride s ", ["output"] ], ["input.k-range", { "type": "range", "min": "1", "max": "4", "step": "1", "value": "1", "data-in": "s" } ] ] ],
        ["dl.k-readouts", ["div", ["dt", "Hₒᵤₜ"], ["dd", { "data-k": "out" }, "—"] ] ] ],
      ["div.k-controls", { "style": "grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr))" }, ["label.k-control", ["span.k-control__label", "Input channels C ", ["output"] ], ["input.k-range", { "type": "range", "min": "1", "max": "256", "step": "1", "value": "1", "data-in": "C" } ] ], ["label.k-control", ["span.k-control__label", "Kernels K ", ["output"] ], ["input.k-range", { "type": "range", "min": "1", "max": "384", "step": "1", "value": "1", "data-in": "K" } ] ] ],
      ["dl.k-readouts", ["div", ["dt", "Conv params"], ["dd", { "data-k": "params" }, "—"] ], ["div", ["dt", "Fully-connected to 4096"], ["dd", { "data-k": "fc" }, "—"] ] ] ] });
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var st = { H: 5, k: 3, p: 0, s: 1, C: 1, K: 1 };
  /* viewBox theo bề rộng thật (320–680) để chữ không bé trên điện thoại; vẽ lại khi đổi cỡ. */
  var W = 680, HH = 150, X0 = 10, X1 = W - 10, svg = null;
  function n(x) { return Math.round(x).toLocaleString('en-US'); }

  function draw() {
    W = Math.round(Kit.clamp((stage.clientWidth || 704) - 24, 320, 680)); X1 = W - 10;
    V.clear(stage);
    svg = V.svg(stage, { w: W, h: HH, minFont: true, label: 'One row of the padded input with the kernel positions' });
    var c = V.colors(), H = st.H, k = st.k, p = st.p, s = st.s;
    var N = H + 2 * p, span = H - k + 2 * p, exact = span / s + 1, Hout = Math.floor(span / s) + 1;
    var cw = (X1 - X0) / N, sy = 100, sh = 18;
    /* dải ô: padding sọc, ảnh xám nhạt */
    if (N <= 64) {
      for (var i = 0; i < N; i++) {
        var pad = i < p || i >= p + H;
        V.el('rect', { x: X0 + i * cw + 0.5, y: sy, width: Math.max(1, cw - 1), height: sh, rx: 1.5, class: pad ? 'k-cell is-masked' : 'k-cell', fill: pad ? null : V.mix(c.surface, c.ink4, 0.3), stroke: c.ink4 }, svg);
      }
    } else {
      if (p) [0, p + H].forEach(function (a) { V.el('rect', { x: X0 + a * cw, y: sy, width: p * cw, height: sh, class: 'k-cell is-masked' }, svg); });
      V.el('rect', { x: X0 + p * cw, y: sy, width: H * cw, height: sh, fill: V.mix(c.surface, c.ink4, 0.3), stroke: c.ink4 }, svg);
    }
    V.text(svg, X0, sy + sh + 16, '0', { class: 'k-t-muted' });
    V.text(svg, X1, sy + sh + 16, String(N) + (p ? ' cells incl. padding' : ' cells'), { 'text-anchor': 'end', class: 'k-t-muted' });
    var out = q('[data-k=out]');
    if (span < 0) {
      V.text(svg, W / 2, 50, 'Kernel is larger than the (padded) input', { 'text-anchor': 'middle', class: 'k-t-strong' });
      out.textContent = 'k > H + 2p: no valid position';
    } else {
      var show = Hout <= 8 ? V.range(Hout) : [0, 1, 2, Hout - 1];
      show.forEach(function (t, idx) {
        var lane = idx % 3, y = 18 + lane * 24, x = X0 + t * s * cw;
        V.el('rect', { x: x + 1, y: y, width: k * cw - 2, height: 18, rx: 3, fill: V.series(idx === show.length - 1 && Hout > 8 ? 3 : 0), 'fill-opacity': 0.22, stroke: V.series(idx === show.length - 1 && Hout > 8 ? 3 : 0), 'stroke-width': 1.5 }, svg);
        V.text(svg, x + 5, y + 13, '#' + (t + 1), { class: 'k-t-mono' });
        V.el('line', { x1: x + 1, x2: x + 1, y1: y + 18, y2: sy, stroke: c.line, 'stroke-dasharray': '2 3' }, svg);
      });
      if (Hout > 8) V.text(svg, (X0 + (2 * s + k) * cw + X0 + (Hout - 1) * s * cw) / 2, 34, '… ' + (Hout - 4) + ' more positions …', { 'text-anchor': 'middle', class: 'k-t-muted' });
      var used = (Hout - 1) * s + k, left = N - used;
      if (left > 0) {
        V.el('rect', { x: X0 + used * cw, y: sy - 4, width: left * cw, height: sh + 8, rx: 2, fill: 'none', stroke: c.danger, 'stroke-width': 2 }, svg);
        V.text(svg, X1, sy - 10, left + ' cell' + (left > 1 ? 's' : '') + ' left over → not an integer', { 'text-anchor': 'end', class: 'k-t-strong' });
      }
      var f = '(' + H + ' − ' + k + ' + 2·' + p + ') / ' + s + ' + 1 = ';
      out.textContent = f + (Number.isInteger(exact) ? exact : (+exact.toFixed(2)) + ' → ' + Hout + ' (not an integer!)');
    }
    var wts = st.K * k * k * st.C;
    q('[data-k=params]').textContent = st.K + '·(' + k + '·' + k + '·' + st.C + ' + 1) = ' + n(wts + st.K) + ' (' + n(wts) + ' weights + ' + n(st.K) + ' bias)';
    var fc = H * H * st.C * 4096;
    q('[data-k=fc]').textContent = n(H * H * st.C) + ' × 4096 = ' + (fc >= 1e6 ? (fc / 1e6).toFixed(1) + 'M' : n(fc)) + ' weights';
  }
  var B = {};
  ['H', 'k', 'p', 's', 'C', 'K'].forEach(function (key) {
    B[key] = V.bind(q('[data-in=' + key + ']'), function (v) { st[key] = v; draw(); }, { fmt: function (v) { return String(v); } });
  });
  function preset(o) { Object.keys(o).forEach(function (key) { st[key] = o[key]; B[key].set(o[key]); }); }
  var PRE = {
    quiz1: { H: 32, k: 5, p: 0, s: 1, C: 1, K: 1 },
    quiz2: { H: 32, k: 3, p: 0, s: 1, C: 3, K: 64 },
    alex224: { H: 224, k: 11, p: 0, s: 4, C: 3, K: 96 },
    alex227: { H: 227, k: 11, p: 0, s: 4, C: 3, K: 96 },
    reset: { H: 5, k: 3, p: 0, s: 1, C: 1, K: 1 }
  };
  Kit.$$('[data-preset]', fig).forEach(function (b) { b.addEventListener('click', function () { preset(PRE[b.getAttribute('data-preset')]); }); });
  q('[data-act=reset]').addEventListener('click', function () { preset(PRE.reset); });
  V.onTheme(draw);
  draw();
  V.onResize(stage, draw, { key: function (w) { return Math.round(Kit.clamp(w - 24, 320, 680) / 16); } });
});
