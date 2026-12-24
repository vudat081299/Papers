/* ch08-scaling-loglog.js — "Luật luỹ thừa trên trục log-log" (chương 08, mục #log-log).
   L(N) = (N_c / N)^α_N, N_c = 8.8e13 (Kaplan Eq. 1.1). Chọn trục: log-log hoặc thường; thanh α_N ∈ [0.04, 0.1] (cả đường nằm trong khung); con trỏ N ∈ [1e6, 1e11].
   Chỉ α_N = 0.076 là số đo: giá trị khác thì cả đường nét đứt, ẩn mốc §6.3, chú giải và readout Region ghi "what-if".
   Đoạn N > 1.5e9 là ngoại suy (Kaplan đo tới ~1.5e9) → nét đứt, nền gạch chéo. Mốc §6.3: N* ~ 1e12, L* ~ 1.7 (vòng tròn, tên ở chú giải).
   Kiểm (content/verify/kaplan.md #10, α = 0.076): L(1e6)=4.02, L(1e8)=2.83, L(1e9)=2.38, L(1e10)=1.99, L(1e11)=1.67; L(10N)/L(N)=0.839.
   viewBox = bề rộng thật của stage. Kit.viz: log, compact, region (gạch chéo), clip, cursor, labels (số ở các điểm + nhãn ×10 tự tránh nhau), legend. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-scaling-loglog');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  function aN(before) { return h('span', null, [before || '', 'α', h('sub', { style: 'line-height: 0' }, 'N')]); }
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/08-scaling-laws.json
    head: [['div.k-btn-group', { role: 'group', 'aria-label': 'Axes' },
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-axes': 'log', 'aria-pressed': 'true' }, 'Log-log'],
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-axes': 'linear', 'aria-pressed': 'false' }, 'Linear']],
      V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }])],
    ui: [V.ui.controls([
      ['label.k-control', ['span.k-control__label', aN('Exponent '), ' ', ['output', '0.076']],
        ['input.k-range', { type: 'range', min: 0.04, max: 0.1, step: 0.001, value: 0.076, 'data-alpha': '' }]],
      V.ui.range({ label: 'Cursor N', output: '1B', min: 6, max: 11, step: 0.05, value: 9, attrs: { 'data-cursor': '' } })]),
      V.ui.readouts([['l', 'L(N)'], ['ratio', 'L(10N) / L(N)'], ['slope', h('span', null, ['Slope ', aN('−')])], ['region', 'Region']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var NC = 8.8e13, A0 = 0.076, MEAS = 1.5e9, NMIN = 1e6, NMAX = 1e12;
  var LINE = 'var(--c1)', HOT = 'var(--c2)', WARN = 'var(--warn)';
  var st = { log: true, alpha: A0, cur: 1e9 };
  var L = function (n) { return Math.pow(NC / n, st.alpha); };
  function isPaper() { return Math.abs(st.alpha - A0) < 5e-4; }
  var fmtN = V.compact;

  function legendItems(paper) {
    var beyond = { label: 'beyond the measured range', kind: 'hatch', color: 'ink-4' };
    return paper
      ? [{ label: 'measured (N ≤ 1.5B)', kind: 'line' }, { label: 'extrapolated', kind: 'dash' }, beyond, { label: '§6.3: must level off near L ≈ 1.7', kind: 'ring', color: 'warn' }]
      : [{ label: h('span', null, ['what-if: the paper measured ', aN(), ' = 0.076']), kind: 'dash' }, beyond];
  }
  var lg = V.legend(stage, []);

  var svg, x, y, fr, cur, labels, marks, segs;
  function draw() {
    if (svg) svg.remove();
    var W = V.innerW(stage, 240, 900), narrow = W < 500, paper = isPaper();
    svg = V.svg(stage, { w: W, h: narrow ? 330 : 390, minFont: true, label: 'Kaplan power law L(N) = (8.8e13 / N)^alpha_N, ' + (st.log ? 'log-log axes' : 'linear axes') });
    stage.insertBefore(svg, lg.el);
    lg.update(legendItems(paper));
    fr = V.frame(svg, { m: { t: narrow ? 20 : 12, r: 14, b: 46, l: narrow ? 44 : 56 } });
    var xt, yt;
    if (st.log) {
      x = V.log([NMIN, NMAX], [fr.x0, fr.x1]);
      y = V.log([1, 6.5], [fr.y0, fr.y1]);
      xt = narrow ? [1e6, 1e8, 1e10, 1e12] : [1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12]; yt = [1, 1.5, 2, 3, 4, 5, 6];
    } else {
      x = V.linear([0, NMAX], [fr.x0, fr.x1]);
      y = V.linear([0, 6.5], [fr.y0, fr.y1]);
      xt = narrow ? [0, 2.5e11, 5e11, 7.5e11, 1e12] : [0, 2e11, 4e11, 6e11, 8e11, 1e12]; yt = [0, 1, 2, 3, 4, 5, 6];
    }
    V.region(svg, [MEAS, NMAX], { x: x, frame: fr, hatch: true });
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: xt, yTicks: yt, fmtX: fmtN, fmtY: String, grid: st.log ? 'both' : true, xMinor: st.log,
      xLabel: (narrow ? 'N' : 'N — non-embedding parameters') + (st.log ? ' (log scale)' : ''), yLabel: 'Loss L (nat/token)' + (st.log ? ', log' : '') });

    var plot = V.clip(svg, fr), ptsA = [], ptsB = [], i, n;
    for (i = 0; i <= 400; i++) {
      n = st.log ? Math.pow(10, 6 + 6 * i / 400) : NMIN + (NMAX - NMIN) * Math.pow(i / 400, 3);
      (n <= MEAS ? ptsA : ptsB).push([n, L(n)]);
    }
    if (ptsA.length) ptsB.unshift(ptsA[ptsA.length - 1]);
    V.line(plot, ptsA, { x: x, y: y, color: LINE, width: 2.5, dash: paper ? null : '6 5', label: paper ? 'measured range' : 'what-if' });
    V.line(plot, ptsB, { x: x, y: y, color: LINE, width: 2.5, dash: '6 5', label: 'extrapolated range' });
    segs = V.segs(ptsA, x, y, 2.5).concat(V.segs(ptsB, x, y, 2.5));

    /* Các điểm 1e6 … 1e11 và mốc §6.3 (chỉ có nghĩa với số mũ của bài báo) */
    marks = [];
    for (var p = 6; p <= 11; p++) {
      n = Math.pow(10, p);
      var py = y(L(n));
      if (py < fr.y1 || py > fr.y0) continue;
      V.marker(svg, 'dot', x(n), py, { r: 4, color: LINE });
      marks.push({ key: p, x: x(n), y: py, r: 4, text: V.fmt(L(n), 2), class: 'k-t-mono', prefer: ['ne', 'n', 'e'] });
    }
    if (paper) V.marker(svg, 'ring', x(1e12), y(1.7), { r: 5, color: WARN });

    cur = V.cursor(svg, { x: x, frame: fr, color: HOT, onMove: function (v) { curSlider.set(V.round(Math.log10(Kit.clamp(v, 1e6, 1e11)), 2)); } });
    labels = V.labels(svg, [], { box: { x0: fr.x0 + 2, x1: W - 2, y0: 1, y1: fr.y0 - 2 } });
    paintCursor();
  }

  function paintCursor() {
    var n = st.cur, l = L(n), n2 = n * 10, l2 = L(n2), cx = x(n), cy = y(l), x2 = x(n2), y2 = y(l2);
    var step = st.log && cy >= fr.y1 && y2 <= fr.y0;      // bậc ×10: chỉ vẽ trên log-log
    cur.set(n, [{ y: cy, r: 6 }]);
    if (step) {
      V.el('path', { d: 'M' + cx + ',' + cy + 'H' + x2 + 'V' + y2, fill: 'none', stroke: HOT, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, cur.el);
      V.marker(cur.el, 'dot', x2, y2, { r: 4, color: HOT });
    }
    /* Số ở các điểm: bỏ số trùng chỗ con trỏ (đã có readout); trục thường thì các điểm đầu dồn cục, chỉ giữ số cách nhau đủ xa. */
    var lastX = -1e9, items = marks.filter(function (m) {
      if (Math.abs(m.x - cx) < 14 || m.x - lastX < 34) return false;
      lastX = m.x;
      return true;
    });
    if (step) items = items.concat({ key: 'step', x: cx, y: cy, r: 6, text: '×10 N → ×' + V.fmt(l2 / l, 3) + ' L', prefer: ['ne', 'n', 'nw'] });
    labels.update(items, {
      boxes: marks.map(function (m) { return { x: m.x, y: m.y, r: 4 }; }).concat({ x: cx, y: cy, r: 6 }, isPaper() ? { x: x(1e12), y: y(1.7), r: 6 } : []),
      segs: segs.concat([cur.seg()], step ? [[cx, cy, x2, cy, 1.5], [x2, cy, x2, y2, 1.5]] : [])
    });
    q('[data-k=l]').textContent = V.fmt(l, 3);
    q('[data-k=ratio]').textContent = V.fmt(l2 / l, 3) + ' (−' + V.fmt((1 - l2 / l) * 100, 1) + '%)';
    q('[data-k=slope]').textContent = V.fmt(-st.alpha, 3);
    q('[data-k=region]').textContent = !isPaper() ? 'what-if' : n <= MEAS ? 'measured' : 'extrapolated';
  }

  function setAxes(log) {
    st.log = log;
    Kit.$$('[data-axes]', fig).forEach(function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-axes') === 'log') === log)); });
  }
  Kit.$$('[data-axes]', fig).forEach(function (b) {
    b.addEventListener('click', function () { setAxes(b.getAttribute('data-axes') === 'log'); draw(); });
  });
  var ready = false;
  var aSlider = V.bind(q('[data-alpha]'), function (v) { st.alpha = v; if (ready) draw(); }, { fmt: function (v) { return v.toFixed(3); } });
  var curSlider = V.bind(q('[data-cursor]'), function (v) { st.cur = Math.pow(10, v); if (ready) paintCursor(); }, { fmt: function (v) { return fmtN(Math.pow(10, v)); } });
  q('[data-act=reset]').addEventListener('click', function () {
    setAxes(true);
    ready = false; aSlider.set(A0); curSlider.set(9); ready = true; draw();
  });
  ready = true;
  lg.el.style.alignContent = 'flex-start';
  /* Chú giải và readout đổi theo trạng thái: giữ chỗ cho bản dài nhất, để kéo thanh trượt thì hình không nhảy. */
  function layout() {
    var max = 0;
    lg.el.style.minHeight = '';
    [true, false].forEach(function (p) { lg.update(legendItems(p)); max = Math.max(max, lg.el.offsetHeight); });
    lg.el.style.minHeight = max + 'px';
    var ro = q('.k-readouts');
    ro.style.minHeight = '';
    q('[data-k=region]').textContent = 'extrapolated';
    ro.style.minHeight = ro.offsetHeight + 'px';
    draw();
  }
  layout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  V.onResize(stage, layout);
});
