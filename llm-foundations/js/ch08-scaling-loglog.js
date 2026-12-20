/* ch08-scaling-loglog.js — "Luật luỹ thừa trên trục log-log" (chương 08, mục #log-log).
   L(N) = (N_c / N)^α, N_c = 8.8e13 (Kaplan Eq. 1.1). Nút: trục log-log ↔ trục thường; thanh α ∈ [0.03, 0.2]; con trỏ N ∈ [1e6, 1e11].
   Đoạn N > 1.5e9 là ngoại suy (Kaplan đo tới ~1.5e9) → nét đứt, nền gạch chéo. Mốc §6.3: N* ~ 1e12, L* ~ 1.7.
   Kiểm (content/verify/kaplan.md #10, α = 0.076): L(1e6)=4.02, L(1e8)=2.83, L(1e9)=2.38, L(1e10)=1.99, L(1e11)=1.67; L(10N)/L(N)=0.839.
   Trục log viết tại chỗ (logScale) vì kit chưa có thang log — ứng viên đưa lên Kit.viz. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-scaling-loglog');
  if (!fig) return;
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var NC = 8.8e13, A0 = 0.076, MEAS = 1.5e9, NMIN = 1e6, NMAX = 1e12;
  var st = { log: true, alpha: A0, cur: 1e9 };
  var L = function (n) { return Math.pow(NC / n, st.alpha); };

  /* Thang log10: f(x) = r0 + (log x − log d0)·(r1 − r0)/(log d1 − log d0). */
  function logScale(d, r) {
    var l0 = Math.log10(d[0]), l1 = Math.log10(d[1]);
    var f = function (x) { return r[0] + (Math.log10(x) - l0) * (r[1] - r[0]) / (l1 - l0); };
    f.invert = function (y) { return Math.pow(10, l0 + (y - r[0]) * (l1 - l0) / (r[1] - r[0])); };
    f.domain = d; f.range = r;
    return f;
  }
  /* 1e9 → "1B", 3.22e10 → "32.2B" */
  function fmtN(x) {
    if (x === 0) return '0';
    var u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    for (var i = 0; i < u.length; i++) if (x >= u[i][0] * 0.9995) return String(+(x / u[i][0]).toPrecision(3)) + u[i][1];
    return String(+x.toPrecision(3));
  }
  function halo(o) { var c = V.colors(); return Object.assign({ stroke: c.bg, 'stroke-width': 3.5, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }, o); }

  var svg, x, y, fr, cursorG, narrow = false;
  function draw() {
    V.clear(stage);
    var c = V.colors();
    narrow = stage.clientWidth < 520;
    svg = V.svg(stage, { w: narrow ? 360 : 640, h: narrow ? 330 : 370, label: 'Kaplan power law L(N) = (8.8e13 / N)^alpha, ' + (st.log ? 'log-log axes' : 'linear axes') });
    fr = V.frame(svg, { m: { t: 22, r: 14, b: 46, l: narrow ? 44 : 52 } });
    var xt, yt, fx, fy;
    if (st.log) {
      x = logScale([NMIN, NMAX], [fr.x0, fr.x1]);
      y = logScale([1, 6], [fr.y0, fr.y1]);
      xt = narrow ? [1e6, 1e8, 1e10, 1e12] : [1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12]; yt = [1, 1.5, 2, 3, 4, 5, 6];
      fx = fmtN; fy = function (v) { return String(v); };
    } else {
      x = V.linear([0, NMAX], [fr.x0, fr.x1]);
      y = V.linear([0, 5], [fr.y0, fr.y1]);
      xt = narrow ? [0, 2.5e11, 5e11, 7.5e11, 1e12] : [0, 2e11, 4e11, 6e11, 8e11, 1e12]; yt = [0, 1, 2, 3, 4, 5];
      fx = fmtN; fy = function (v) { return String(v); };
    }
    /* Vùng ngoại suy: nền gạch chéo. */
    var defs = V.el('defs', null, svg);
    var pid = Kit.uid('k08-hatch'), cid = Kit.uid('k08-clip');
    var pat = V.el('pattern', { id: pid, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    V.el('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: c.ink4, 'stroke-width': 1.2, 'stroke-opacity': 0.35 }, pat);
    V.el('rect', { x: fr.x0, y: fr.y1, width: fr.w, height: fr.h }, V.el('clipPath', { id: cid }, defs));
    var xm = x(MEAS);
    V.el('rect', { x: xm, y: fr.y1, width: fr.x1 - xm, height: fr.h, fill: 'url(#' + pid + ')' }, svg);

    V.axes(svg, { x: x, y: y, frame: fr, xTicks: xt, yTicks: yt, fmtX: fx, fmtY: fy, grid: st.log ? 'both' : true,
      xLabel: (narrow ? 'N' : 'N — non-embedding parameters') + (st.log ? ' (log scale)' : ''), yLabel: narrow ? 'Loss L' : 'Loss L (nat/token)' + (st.log ? ', log' : '') });
    if (st.log) { /* vạch phụ 2…9 mỗi bậc */
      var mg = V.el('g', { class: 'k-axis' }, svg);
      for (var e = 6; e < 12; e++) for (var k = 2; k <= 9; k++) V.el('line', { x1: x(k * Math.pow(10, e)), x2: x(k * Math.pow(10, e)), y1: fr.y0, y2: fr.y0 + 2.5 }, mg);
    }
    V.text(svg, xm + 6, fr.y1 + 13, 'extrapolated →', { class: 'k-t-muted' });
    if (st.log) V.text(svg, xm - 6, fr.y1 + 13, '← measured (Kaplan)', { class: 'k-t-muted', 'text-anchor': 'end' });

    var plot = V.el('g', { 'clip-path': 'url(#' + cid + ')' }, svg);
    var lo = NMIN;
    var ptsA = [], ptsB = [], i, n;
    for (i = 0; i <= 400; i++) {
      n = st.log ? Math.pow(10, 6 + 6 * i / 400) : lo + (NMAX - lo) * Math.pow(i / 400, 3);
      (n <= MEAS ? ptsA : ptsB).push([n, L(n)]);
    }
    if (ptsA.length) ptsB.unshift(ptsA[ptsA.length - 1]);
    V.line(plot, ptsA, { x: x, y: y, color: c.c1, width: 2.5, label: 'measured range' });
    V.line(plot, ptsB, { x: x, y: y, color: c.c1, width: 2.5, dash: '6 5', label: 'extrapolated range' });

    /* Mốc §6.3 */
    var sx = x(1e12), sy = y(1.7);
    V.el('circle', { cx: sx, cy: sy, r: 5, fill: 'none', stroke: c.warn, 'stroke-width': 2 }, svg);
    if (!narrow) V.text(svg, sx - 4, sy - 12, '§6.3: trend must level off near here', halo({ class: 'k-t-muted', 'text-anchor': 'end' }));

    /* Các điểm 1e6 … 1e11 */
    var lastX = -1e9;
    for (var p = 6; p <= 11; p++) {
      n = Math.pow(10, p);
      var px = x(n), py = y(L(n));
      if (py < fr.y1 || py > fr.y0) continue;
      V.dot(svg, px, py, { r: 4, color: c.c1 });
      if (px - lastX > 34) {
        var first = p === 6 || !st.log;
        V.text(svg, px + (first ? 6 : 0), py - 10, V.fmt(L(n), 2), halo({ class: 'k-t-mono', 'text-anchor': first ? 'start' : 'middle' }));
        lastX = px;
      }
    }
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
    V.clear(cursorG);
    var n = st.cur, l = L(n), n2 = n * 10, l2 = L(n2);
    var cx = x(n), cy = y(l);
    V.el('line', { x1: cx, x2: cx, y1: fr.y0, y2: fr.y1, stroke: c.ink3, 'stroke-dasharray': '2 3' }, cursorG);
    if (cy >= fr.y1 && cy <= fr.y0) V.dot(cursorG, cx, cy, { r: 6, color: c.c2 });
    var x2 = x(n2), y2 = y(l2);
    if (st.log && y2 >= fr.y1 && y2 <= fr.y0 && cy >= fr.y1 && cy <= fr.y0) { /* bậc ×10: chỉ vẽ trên log-log */
      V.el('path', { d: 'M' + cx + ',' + cy + 'H' + x2 + 'V' + y2, fill: 'none', stroke: c.c2, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, cursorG);
      V.dot(cursorG, x2, y2, { r: 4, color: c.c2 });
      V.text(cursorG, x2 - 6, y2 + 20, '×10 N → ×' + V.fmt(l2 / l, 3) + ' L', halo({ class: 'k-t-strong', 'text-anchor': 'end' }));
    }
    q('[data-k=n]').textContent = fmtN(n);
    q('[data-k=l]').textContent = V.fmt(l, 3);
    q('[data-k=ratio]').textContent = V.fmt(l2 / l, 3) + ' (−' + V.fmt((1 - l2 / l) * 100, 1) + '%)';
    q('[data-k=slope]').textContent = '−α = −' + V.fmt(st.alpha, 3);
    q('[data-k=region]').textContent = n <= MEAS ? 'measured range' : 'extrapolated';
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
  new ResizeObserver(function () { if ((stage.clientWidth < 520) !== narrow) draw(); }).observe(stage);
});
