/* ch08-scaling-loglog.js — "Luật luỹ thừa trên trục log-log" (chương 08, mục #log-log).
   L(N) = (N_c / N)^α_N, N_c = 8.8e13 (Kaplan Eq. 1.1). Chọn trục: log-log hoặc thường; thanh α_N ∈ [0.04, 0.1] (cả đường nằm trong khung); con trỏ N ∈ [1e6, 1e11].
   Chỉ α_N = 0.076 là số đo: giá trị khác thì cả đường nét đứt, ẩn mốc §6.3, chú giải và readout Region ghi "what-if".
   Đoạn N > 1.5e9 là ngoại suy (Kaplan đo tới ~1.5e9) → nét đứt, nền gạch chéo. Mốc §6.3: N* ~ 1e12, L* ~ 1.7 (vòng tròn, tên ở chú giải).
   Kiểm (content/verify/kaplan.md #10, α = 0.076): L(1e6)=4.02, L(1e8)=2.83, L(1e9)=2.38, L(1e10)=1.99, L(1e11)=1.67; L(10N)/L(N)=0.839.
   Bố cục theo hình mini `log-log`: lưới log dày, một đường, quầng ở con trỏ; bên cạnh (màn hẹp: bên dưới) là L ở từng bậc 10 trên thang thường,
   cột của bậc 10 gần con trỏ nhất được nhấn, cột ngoại suy nhạt và viền đứt. Dải nhạt dọc đường = đoạn đã đo.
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
  var LINE = 'c1', HOT = 'c2', INK = 'viz-ink';
  var st = { log: true, alpha: A0, cur: 1e9 };
  var L = function (n) { return Math.pow(NC / n, st.alpha); };
  function isPaper() { return Math.abs(st.alpha - A0) < 5e-4; }
  var fmtN = V.compact;

  function legendItems(paper) {
    var beyond = { label: 'beyond the measured range', kind: 'hatch', color: 'viz-axis' };
    return paper
      ? [{ label: 'measured (N ≤ 1.5B)', kind: 'line' }, { label: 'extrapolated', kind: 'dash' }, beyond, { label: '§6.3: must level off near L ≈ 1.7', kind: 'ring', color: 'viz-ink' }]
      : [{ label: h('span', null, ['what-if: the paper measured ', aN(), ' = 0.076']), kind: 'dash' }, beyond];
  }
  var lg = V.legend(stage, []);

  var svg, x, y, fr, cur, labels, marks, segs, gBars, bx, by, bf;
  function draw() {
    if (svg) svg.remove();
    var W = V.innerW(stage, 240, 900), narrow = W < 500, paper = isPaper();
    var H = narrow ? 330 : 390, side = narrow ? 0 : Math.min(250, W * .31), extra = narrow ? 176 : 0;
    svg = V.svg(stage, { w: W, h: H + extra, minFont: true, label: 'Kaplan power law L(N) = (8.8e13 / N)^alpha_N, ' + (st.log ? 'log-log axes' : 'linear axes') });
    stage.insertBefore(svg, lg.el);
    lg.update(legendItems(paper));
    fr = V.frame(svg, { m: { t: 20, r: side + (side ? 44 : 14), b: 46 + extra, l: narrow ? 44 : 56 } });
    bf = narrow ? { x0: fr.x0, x1: fr.x1, y0: H + extra - 24, y1: H + 34 } : { x0: W - side, x1: W - 4, y0: fr.y0, y1: fr.y1 + 24 };
    var xt, yt;
    if (st.log) {
      x = V.log([NMIN, NMAX], [fr.x0, fr.x1]);
      y = V.log([1, 6.5], [fr.y0, fr.y1]);
      xt = narrow || W < 640 ? [1e6, 1e8, 1e10, 1e12] : [1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12]; yt = [1, 1.5, 2, 3, 4, 5, 6];
    } else {
      x = V.linear([0, NMAX], [fr.x0, fr.x1]);
      y = V.linear([0, 6.5], [fr.y0, fr.y1]);
      xt = [0, 2.5e11, 5e11, 7.5e11, 1e12]; yt = [0, 1, 2, 3, 4, 5, 6];
    }
    V.region(svg, [MEAS, NMAX], { x: x, frame: fr, hatch: true, opacity: .4 });
    if (st.log) {      // lưới phụ 2…9 × 10^k của cả hai trục
      var gm = V.el('g', { class: 'k-grid', 'stroke-opacity': .75 }, svg), d = '', yM = [];
      for (var v = 1.1; v < 6.45; v += v < 2 ? .1 : .5) yM.push(v);
      x.minor().forEach(function (v) { d += 'M' + x(v).toFixed(1) + ',' + fr.y0 + 'V' + fr.y1; });
      yM.forEach(function (v) { d += 'M' + fr.x0 + ',' + y(v).toFixed(1) + 'H' + fr.x1; });
      V.el('path', { d: d, fill: 'none', stroke: 'var(--viz-grid)', 'stroke-width': .6 }, gm);
    }
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: xt, yTicks: yt, fmtX: fmtN, fmtY: String, grid: st.log ? 'both' : true, xMinor: st.log,
      xLabel: narrow ? null : 'N — non-embedding parameters' + (st.log ? ' (log scale)' : ''), yLabel: 'Loss L (nat/token)' + (st.log ? ', log' : '') });

    if (narrow) V.text(svg, (fr.x0 + fr.x1) / 2, fr.y0 + 34, 'N' + (st.log ? ' (log scale)' : ''), { 'text-anchor': 'middle', class: 'k-t-muted' });

    var plot = V.clip(svg, fr), ptsA = [], ptsB = [], i, n;
    for (i = 0; i <= 400; i++) {
      n = st.log ? Math.pow(10, 6 + 6 * i / 400) : NMIN + (NMAX - NMIN) * Math.pow(i / 400, 3);
      (n <= MEAS ? ptsA : ptsB).push([n, L(n)]);
    }
    if (ptsA.length) ptsB.unshift(ptsA[ptsA.length - 1]);
    if (paper) V.el('path', { d: V.path(ptsA, x, y), fill: 'none', stroke: 'var(--viz-3)', 'stroke-opacity': .22, 'stroke-width': 15 }, plot);
    V.line(plot, ptsA, { x: x, y: y, color: LINE, width: 2.5, dash: paper ? null : '6 5', flow: !paper, label: paper ? 'measured range' : 'what-if' });
    V.line(plot, ptsB, { x: x, y: y, color: LINE, width: 2.25, dash: '6 5', flow: true, label: 'extrapolated range' });
    segs = V.segs(ptsA, x, y, 2.5).concat(V.segs(ptsB, x, y, 2.5));

    /* Các điểm 1e6 … 1e11 và mốc §6.3 (chỉ có nghĩa với số mũ của bài báo) */
    marks = [];
    for (var p = 6; p <= 11; p++) {
      n = Math.pow(10, p);
      var py = y(L(n));
      if (py < fr.y1 || py > fr.y0) continue;
      V.marker(svg, 'dot', x(n), py, { r: 4.2, color: 'viz-3' });
      marks.push({ key: p, x: x(n), y: py, r: 4, text: V.fmt(L(n), 2), class: 'k-t-mono', prefer: ['ne', 'n', 'e'] });
    }
    if (paper) V.marker(svg, 'ring', x(1e12), y(1.7), { r: 5, color: INK });

    /* Cột: cùng các điểm ấy, trên thang thường */
    bx = V.band(6, [bf.x0, bf.x1], .26); by = V.linear([0, paper ? 4.6 : 6.8], [bf.y0, bf.y1]);
    var ga = V.el('g', null, svg);
    V.text(ga, bf.x0, bf.y1 - 14, 'L on a normal scale', { class: 'k-t-muted' });
    [1, 2, 3, 4].concat(paper ? [] : [5, 6]).forEach(function (v) { V.el('line', { x1: bf.x0, x2: bf.x1, y1: by(v), y2: by(v), stroke: 'var(--viz-grid)', 'stroke-width': .9 }, ga); });
    V.el('line', { x1: bf.x0, x2: bf.x1, y1: bf.y0, y2: bf.y0, stroke: 'var(--viz-axis)' }, ga);
    for (p = 6; p <= 11; p++) V.text(ga, bx.x(p - 6) + bx.bw / 2, bf.y0 + 16, fmtN(Math.pow(10, p)), { 'text-anchor': 'middle', class: 'k-t-muted', style: 'font-size: 11px' });
    gBars = V.el('g', { 'pointer-events': 'none' }, svg);

    cur = V.cursor(svg, { x: x, frame: fr, color: HOT, onMove: function (v) { curSlider.set(V.round(Math.log10(Kit.clamp(v, 1e6, 1e11)), 2)); } });
    labels = V.labels(svg, [], { box: { x0: fr.x0 + 2, x1: W - 2, y0: 1, y1: fr.y0 - 2 } });
    paintCursor();
  }

  function paintCursor() {
    var n = st.cur, l = L(n), n2 = n * 10, l2 = L(n2), cx = x(n), cy = y(l), x2 = x(n2), y2 = y(l2);
    var step = st.log && cy >= fr.y1 && y2 <= fr.y0;      // bậc ×10: chỉ vẽ trên log-log
    cur.set(n, [{ y: cy, r: 6.5, halo: true }]);
    V.clear(gBars);
    for (var p = 6, on = Math.round(Math.log10(n)); p <= 11; p++) {
      var N = Math.pow(10, p), v = L(N), top = by(v), far = N > MEAS || !isPaper(), c = p === on ? HOT : LINE, b = { x: bx.x(p - 6), y: top, width: bx.bw, height: bf.y0 - top, rx: 3 };
      V.el('rect', Object.assign(b, far ? { fill: V.tint(c, 30), stroke: V.css(c), 'stroke-width': 1.2, 'stroke-dasharray': '4 3' } : { fill: V.tone(gBars, c, 'y') }), gBars);
      V.text(gBars, bx.x(p - 6) + bx.bw / 2, top - 5, V.fmt(v, 2), { 'text-anchor': 'middle', class: 'k-t-mono' + (p === on ? ' k-t-on' : ''), style: 'font-size: 11px' });
    }
    if (step) {
      V.el('path', { d: 'M' + cx + ',' + cy + 'H' + x2 + 'V' + y2, fill: 'none', class: 'k-dash-flow', stroke: 'var(--c2)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, cur.el);
      V.marker(cur.el, 'dot', x2, y2, { r: 4.5, color: HOT });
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
  draw();
  V.onResize(stage, function () { draw(); });
  /* Chú giải và readout đổi theo trạng thái: giữ chỗ cho bản dài nhất, để kéo thanh trượt thì hình không nhảy. */
  V.hold(lg.el, function (snap) { [true, false].forEach(function (p) { lg.update(legendItems(p)); snap(); }); draw(); });
  V.hold(q('.k-readouts'), { region: 'extrapolated' });
});
