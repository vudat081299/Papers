/* ch08-scaling-loglog.js — "Luật luỹ thừa trên trục log-log" (chương 08, mục #log-log).
   L(N) = (N_c / N)^α_N, N_c = 8.8e13 (Kaplan Eq. 1.1). Nút: trục log-log ↔ trục thường; thanh α_N ∈ [0.04, 0.1] (cả đường nằm trong khung); con trỏ N ∈ [1e6, 1e11].
   Chỉ α_N = 0.076 là số đo: giá trị khác thì cả đường nét đứt, ẩn mốc §6.3, readout Region ghi "what-if".
   Đoạn N > 1.5e9 là ngoại suy (Kaplan đo tới ~1.5e9) → nét đứt, nền gạch chéo. Mốc §6.3: N* ~ 1e12, L* ~ 1.7 (nhãn ở góc dưới phải, vạch dẫn).
   Kiểm (content/verify/kaplan.md #10, α = 0.076): L(1e6)=4.02, L(1e8)=2.83, L(1e9)=2.38, L(1e10)=1.99, L(1e11)=1.67; L(10N)/L(N)=0.839.
   Thang log, vạch phụ, số gọn (1B), vùng cắt, viền chữ, vẽ lại theo bề rộng: Kit.viz (log, compact, clip, k-t-halo, onResize). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-scaling-loglog');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/08-scaling-laws.json
    head: V.ui.btns([{ label: 'Log-log axes', act: 'log', pressed: true }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      V.ui.range({ label: 'Exponent α_N', output: '0.076', min: 0.04, max: 0.1, step: 0.001, value: 0.076, attrs: { 'data-alpha': '' } }),
      V.ui.range({ label: 'Cursor N', output: '1B', min: 6, max: 11, step: 0.05, value: 9, attrs: { 'data-cursor': '' } })]),
      V.ui.readouts([['n', 'N'], ['l', 'L(N)'], ['ratio', 'L(10N) / L(N)'], ['slope', 'Log-log slope'], ['region', 'Region']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var NC = 8.8e13, A0 = 0.076, MEAS = 1.5e9, NMIN = 1e6, NMAX = 1e12;
  var st = { log: true, alpha: A0, cur: 1e9 };
  var L = function (n) { return Math.pow(NC / n, st.alpha); };
  function isPaper() { return Math.abs(st.alpha - A0) < 5e-4; }

  var fmtN = V.compact;
  function innerW() { var cs = getComputedStyle(stage); return Math.max(280, Math.round(stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight))); }
  function halo(o) { o.class = (o.class ? o.class + ' ' : '') + 'k-t-halo'; return o; }

  var svg, x, y, fr, cursorG, lblG, narrow = false;
  function draw() {
    V.clear(stage);
    var c = V.colors();
    narrow = stage.clientWidth < 520;
    /* Hẹp: viewBox = bề rộng thật của stage để chữ SVG giữ ~11px (không bị co nhỏ trên điện thoại). */
    svg = V.svg(stage, { w: narrow ? innerW() : 640, h: narrow ? 330 : 370, label: 'Kaplan power law L(N) = (8.8e13 / N)^alpha_N, ' + (st.log ? 'log-log axes' : 'linear axes') });
    fr = V.frame(svg, { m: { t: 22, r: 14, b: 46, l: narrow ? 44 : 52 } });
    var xt, yt, fx, fy;
    if (st.log) {
      x = V.log([NMIN, NMAX], [fr.x0, fr.x1]);
      y = V.log([1, 6.5], [fr.y0, fr.y1]);
      xt = narrow ? [1e6, 1e8, 1e10, 1e12] : [1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12]; yt = [1, 1.5, 2, 3, 4, 5, 6];
      fx = fmtN; fy = function (v) { return String(v); };
    } else {
      x = V.linear([0, NMAX], [fr.x0, fr.x1]);
      y = V.linear([0, 6.5], [fr.y0, fr.y1]);
      xt = narrow ? [0, 2.5e11, 5e11, 7.5e11, 1e12] : [0, 2e11, 4e11, 6e11, 8e11, 1e12]; yt = [0, 1, 2, 3, 4, 5, 6];
      fx = fmtN; fy = function (v) { return String(v); };
    }
    /* Vùng ngoại suy: nền gạch chéo. */
    var defs = V.el('defs', null, svg);
    var pid = Kit.uid('k08-hatch');
    var pat = V.el('pattern', { id: pid, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    V.el('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: c.ink4, 'stroke-width': 1.2, 'stroke-opacity': 0.35 }, pat);
    var xm = x(MEAS);
    V.el('rect', { x: xm, y: fr.y1, width: fr.x1 - xm, height: fr.h, fill: 'url(#' + pid + ')' }, svg);

    V.axes(svg, { x: x, y: y, frame: fr, xTicks: xt, yTicks: yt, fmtX: fx, fmtY: fy, grid: st.log ? 'both' : true, xMinor: st.log,
      xLabel: (narrow ? 'N' : 'N — non-embedding parameters') + (st.log ? ' (log scale)' : ''), yLabel: narrow ? 'Loss L' : 'Loss L (nat/token)' + (st.log ? ', log' : '') });
    /* Trục thường: mốc 1.5e9 dính sát trục tung, nhãn sẽ đè số liệu → chỉ ghi nhãn vùng trên log-log. */
    if (!isPaper()) V.text(svg, fr.x1 - 8, fr.y1 + 13, narrow ? 'what-if: paper has 0.076' : 'what-if: the paper measured α_N = 0.076', halo({ class: 'k-t-muted', 'text-anchor': 'end' }));
    else if (st.log) {
      V.text(svg, xm + 6, fr.y1 + 13, 'extrapolated →', halo({ class: 'k-t-muted' }));
      V.text(svg, xm - 6, fr.y1 + 13, '← measured (Kaplan)', halo({ class: 'k-t-muted', 'text-anchor': 'end' }));
    } else V.text(svg, fr.x1 - 8, fr.y1 + 13, 'hatched: extrapolated', halo({ class: 'k-t-muted', 'text-anchor': 'end' }));

    var plot = V.clip(svg, fr);
    var lo = NMIN;
    var ptsA = [], ptsB = [], i, n;
    for (i = 0; i <= 400; i++) {
      n = st.log ? Math.pow(10, 6 + 6 * i / 400) : lo + (NMAX - lo) * Math.pow(i / 400, 3);
      (n <= MEAS ? ptsA : ptsB).push([n, L(n)]);
    }
    if (ptsA.length) ptsB.unshift(ptsA[ptsA.length - 1]);
    V.line(plot, ptsA, { x: x, y: y, color: c.c1, width: 2.5, dash: isPaper() ? null : '6 5', label: isPaper() ? 'measured range' : 'what-if' });
    V.line(plot, ptsB, { x: x, y: y, color: c.c1, width: 2.5, dash: '6 5', label: 'extrapolated range' });

    /* Mốc §6.3: chỉ có nghĩa với số mũ của bài báo */
    if (isPaper()) {
      var sx = x(1e12), sy = y(1.7);
      V.el('circle', { cx: sx, cy: sy, r: 5, fill: 'none', stroke: c.warn, 'stroke-width': 2 }, svg);
      /* Nhãn §6.3 đặt ở góc dưới phải (vùng trống dưới đường), nối bằng vạch dẫn — tránh đè nhãn số 1.99 / 1.67. */
      var ly = fr.y0 - 10;
      V.el('line', { x1: sx, y1: sy + 6, x2: sx, y2: ly - 22, stroke: c.warn, 'stroke-width': 1, 'stroke-dasharray': '2 2' }, svg);
      V.text(svg, sx - 8, ly - 14, narrow ? '§6.3: must level off' : '§6.3: trend must level off', halo({ class: 'k-t-muted', 'text-anchor': 'end' }));
      V.text(svg, sx - 8, ly, narrow ? 'near L ≈ 1.7' : 'before L ≈ 1.7 (circle)', halo({ class: 'k-t-muted', 'text-anchor': 'end' }));
    }

    /* Các điểm 1e6 … 1e11 (chấm ở đây; số nằm trong lblG, vẽ lại cùng con trỏ để né nó) */
    for (var p = 6; p <= 11; p++) {
      n = Math.pow(10, p);
      var py = y(L(n));
      if (py < fr.y1 || py > fr.y0) continue;
      V.circle(svg, x(n), py, { r: 4, color: c.c1 });
    }
    lblG = V.el('g', null, svg);
    cursorG = V.el('g', null, svg);
    svg.addEventListener('pointermove', pick);
    svg.addEventListener('pointerdown', pick);
    paintCursor();
  }

  function pick(e) {
    var pt = V.point(svg, e);
    if (pt.x < fr.x0 || pt.x > fr.x1) return;
    var n = Kit.clamp(x.invert(pt.x), 1e6, 1e11);
    curSlider.set(V.round(Math.log10(n), 2));
  }

  function paintCursor() {
    var c = V.colors();
    V.clear(cursorG); V.clear(lblG);
    var n = st.cur, l = L(n), n2 = n * 10, l2 = L(n2);
    var cx = x(n), cy = y(l);
    var x2 = x(n2), y2 = y(l2);
    /* Số trên các điểm 1e6 … 1e11: bỏ số nào nằm sát con trỏ hoặc sát điểm ×10 (đã có readout và nhãn ×10). */
    var lastX = -1e9;
    for (var p = 6; p <= 11; p++) {
      var pn = Math.pow(10, p), px = x(pn), py = y(L(pn));
      if (py < fr.y1 || py > fr.y0) continue;
      if (Math.abs(px - cx) < 30 || (st.log && Math.abs(px - x2) < 30)) continue;
      if (px - lastX > 34) {
        var first = p === 6 || !st.log;
        V.text(lblG, px + (first ? 6 : 0), py - 10, V.fmt(L(pn), 2), halo({ class: 'k-t-mono', 'text-anchor': first ? 'start' : 'middle' }));
        lastX = px;
      }
    }
    V.el('line', { x1: cx, x2: cx, y1: fr.y0, y2: fr.y1, stroke: c.ink3, 'stroke-dasharray': '2 3' }, cursorG);
    if (cy >= fr.y1 && cy <= fr.y0) V.circle(cursorG, cx, cy, { r: 6, color: c.c2 });
    if (st.log && y2 >= fr.y1 && y2 <= fr.y0 && cy >= fr.y1 && cy <= fr.y0) { /* bậc ×10: chỉ vẽ trên log-log */
      V.el('path', { d: 'M' + cx + ',' + cy + 'H' + x2 + 'V' + y2, fill: 'none', stroke: c.c2, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, cursorG);
      V.circle(cursorG, x2, y2, { r: 4, color: c.c2 });
      var atLeft = x2 - 6 - 125 < fr.x0;   // sát trục tung: neo chữ vào mép trái khung, hạ xuống dưới đường ở đầu phải của chữ
      var ty = atLeft ? Math.max(y2 + 20, y(L(x.invert(fr.x0 + 131))) + 18) : y2 + 20;
      V.text(cursorG, atLeft ? fr.x0 + 6 : x2 - 6, ty, '×10 N → ×' + V.fmt(l2 / l, 3) + ' L', halo({ class: 'k-t-strong', 'text-anchor': atLeft ? 'start' : 'end' }));
    }
    q('[data-k=n]').textContent = fmtN(n);
    q('[data-k=l]').textContent = V.fmt(l, 3);
    q('[data-k=ratio]').textContent = V.fmt(l2 / l, 3) + ' (−' + V.fmt((1 - l2 / l) * 100, 1) + '%)';
    q('[data-k=slope]').textContent = '−α_N = −' + V.fmt(st.alpha, 3);
    q('[data-k=region]').textContent = !isPaper() ? 'what-if (not measured)' : n <= MEAS ? 'measured range' : 'extrapolated';
  }

  var logBtn = q('[data-act=log]');
  logBtn.addEventListener('click', function () { st.log = !st.log; logBtn.setAttribute('aria-pressed', String(st.log)); draw(); });
  var ready = false;
  var aSlider = V.bind(q('[data-alpha]'), function (v) { st.alpha = v; if (ready) draw(); }, { fmt: function (v) { return v.toFixed(3); } });
  var curSlider = V.bind(q('[data-cursor]'), function (v) { st.cur = Math.pow(10, v); if (ready) paintCursor(); }, { fmt: function (v) { return fmtN(Math.pow(10, v)); } });
  q('[data-act=reset]').addEventListener('click', function () {
    st.log = true; logBtn.setAttribute('aria-pressed', 'true');
    ready = false; aSlider.set(A0); curSlider.set(9); ready = true; draw();
  });
  ready = true;
  draw();
  V.onTheme(draw);
  V.onResize(stage, draw, { key: function (w) { return w < 520; } });
});
