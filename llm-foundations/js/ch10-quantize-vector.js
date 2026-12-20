/* ch10-quantize-vector.js — "Lượng tử hoá một vector weight" (chương 10, mục #quantization).
   Absmax đối xứng: q_max = 2^(b−1) − 1; scale = max|w_nhóm| / q_max; q = clip(round(w/scale), ±q_max); ŵ = q·scale.
   round = làm tròn nửa về số chẵn (như NumPy). Nhóm: 1 × 8 hoặc 2 × 4 (mỗi nhóm một scale). Outlier: w[3] = 8.0.
   Kiểm (content): b=8 → scale 0.003937, max err 0.0019, MSE ≈ 1e−6; b=4 → 0.07143, 0.0271, 0.00035; b=2 → 0.5, 0.24, 0.0191;
   outlier b=4 → q = [0,0,0,7,0,0,0,0]; b=8 → q = [2,−8,5,127,−3,8,−1,4]. Dùng Kit.viz: svg, el, text, linear. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-quantize-vector');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var W0 = [0.12, -0.5, 0.33, 0.05, -0.21, 0.48, -0.07, 0.26];
  var st = { w: W0.slice(), bits: 8, groups: 1, outlier: false, drag: null };

  function rhe(x) {
    var f = Math.floor(x), d = x - f;
    if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
    return Math.round(x);
  }
  function weights() { var w = st.w.slice(); if (st.outlier) w[3] = 8; return w; }
  function compute() {
    var w = weights(), b = st.bits, qm = Math.pow(2, b - 1) - 1, size = 8 / st.groups, groups = [];
    for (var g = 0; g < st.groups; g++) {
      var idx = V.range(size).map(function (i) { return g * size + i; });
      var m = Math.max.apply(null, idx.map(function (i) { return Math.abs(w[i]); })) || 1e-9;
      var s = m / qm;
      groups.push({ idx: idx, max: m, s: s, qm: qm });
    }
    var rows = w.map(function (wi, i) {
      var G = groups[Math.floor(i / size)];
      var qi = Math.max(-G.qm, Math.min(G.qm, rhe(wi / G.s)));
      if (qi === 0) qi = 0; /* bỏ −0 */
      var hat = qi * G.s;
      return { i: i, w: wi, q: qi, hat: hat, err: Math.abs(wi - hat), g: Math.floor(i / size) };
    });
    var maxErr = Math.max.apply(null, rows.map(function (r) { return r.err; }));
    var mse = rows.reduce(function (a, r) { return a + r.err * r.err; }, 0) / rows.length;
    var zero = rows.filter(function (r) { return r.q === 0 && r.w !== 0; }).length;
    return { groups: groups, rows: rows, maxErr: maxErr, mse: mse, zero: zero, bitsTotal: b * 8 + 16 * st.groups };
  }

  /* ---- SVG: một trục số mỗi nhóm ---- */
  var svgBox = h('div');
  var tableBox = h('div', { class: 'k-sheet', style: 'margin-top:12px' });
  stage.appendChild(svgBox); stage.appendChild(tableBox);
  var svg = null, frozen = null, calc = null;
  var ROW = 96, W = 620, M = 72;
  function fitW() { return Math.max(320, Math.min(640, Math.round(stage.clientWidth - 24))); }

  function f4(x) { return Math.abs(x) < 5e-5 ? '0' : (+x).toFixed(4); }
  function draw() {
    calc = compute();
    var c = V.colors();
    W = fitW(); M = W < 480 ? 56 : 72;
    V.clear(svgBox);
    svg = V.svg(svgBox, { w: W, h: ROW * st.groups + 8, label: 'Number line: original weights as circles, quantized values as squares, ' + st.bits + ' bits' });
    calc.groups.forEach(function (G, gi) {
      var D = frozen && frozen[gi] ? frozen[gi] : G.max * 1.08;
      var y0 = 8 + gi * ROW, ax = y0 + 52;
      var x = V.linear([-D, D], [M, W - M]);
      G.x = x; G.ax = ax;
      var g = V.el('g', null, svg);
      V.text(g, M, y0 + 10, (st.groups > 1 ? 'Group ' + (gi + 1) + ' · ' : '') + 'scale s = ' + V.fmt(G.s, 6) + ' · ' + (2 * G.qm + 1) + ' levels', { class: 'k-t-muted' });
      /* vạch mức lượng tử */
      var step = G.s, n = G.qm;
      var stride = n > 60 ? 4 : 1;
      for (var k = -n; k <= n; k++) {
        if (k % stride !== 0 && Math.abs(k) !== n) continue;
        var xv = x(k * step);
        V.el('line', { x1: xv, x2: xv, y1: ax - 7, y2: ax + 7, stroke: c.ink4, 'stroke-width': k === 0 ? 1.5 : 0.8, opacity: k === 0 ? 1 : 0.55 }, g);
      }
      V.el('line', { x1: M, x2: W - M, y1: ax, y2: ax, stroke: c.axis }, g);
      V.text(g, M - 6, ax + 4, V.fmt(-D, 3), { class: 'k-t-muted k-t-mono', 'text-anchor': 'end' });
      V.text(g, W - M + 6, ax + 4, V.fmt(D, 3), { class: 'k-t-muted k-t-mono', 'text-anchor': 'start' });
      V.text(g, x(0), ax + 30, '0', { class: 'k-t-muted k-t-mono', 'text-anchor': 'middle' });
      G.idx.forEach(function (i, j) {
        var r = calc.rows[i], lane = j % 2 === 0 ? -1 : 1;
        var xo = x(r.w), xh = x(r.hat), yo = ax + 22 * lane;
        var col = r.q === 0 && r.w !== 0 ? c.c2 : c.c1;
        V.el('line', { x1: xo, x2: xh, y1: yo, y2: ax, stroke: col, 'stroke-width': 1.5, opacity: 0.7 }, g);
        V.el('rect', { x: xh - 4.5, y: ax - 4.5, width: 9, height: 9, fill: col, stroke: c.surface, 'stroke-width': 1.5 }, g);
        var dot = V.el('circle', { cx: xo, cy: yo, r: 7, fill: col, stroke: c.surface, 'stroke-width': 2 }, g);
        dot.setAttribute('class', 'k-hot');
        dot.setAttribute('tabindex', '0');
        dot.setAttribute('role', 'slider');
        dot.setAttribute('aria-label', 'Weight ' + (i + 1) + ' = ' + V.fmt(r.w, 3));
        dot.style.cursor = 'ew-resize';
        dot.style.touchAction = 'none';
        dot.addEventListener('pointerdown', function (e) { startDrag(e, i, gi); });
        dot.addEventListener('keydown', function (e) {
          var d = e.key === 'ArrowRight' ? 0.01 : e.key === 'ArrowLeft' ? -0.01 : 0;
          if (!d || (st.outlier && i === 3)) return;
          e.preventDefault(); st.w[i] = Math.max(-1, Math.min(1, +(st.w[i] + d).toFixed(2))); draw();
          var again = svg.querySelectorAll('circle.k-hot')[i]; if (again) again.focus();
        });
        V.text(g, xo, yo + (lane < 0 ? -11 : 19), 'w' + (i + 1), { class: 'k-t-muted', 'text-anchor': 'middle' });
      });
    });
    table();
    readouts();
  }
  function startDrag(e, i, gi) {
    if (st.outlier && i === 3) return;
    e.preventDefault();
    frozen = calc.groups.map(function (G) { return G.x.invert(W - M); });
    var G = calc.groups[gi];
    var xs = G.x;
    function move(ev) {
      var p = V.point(svg, ev);
      st.w[i] = +Math.max(-1, Math.min(1, xs.invert(p.x))).toFixed(3);
      draw();
    }
    function up() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); frozen = null; draw(); }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function table() {
    V.clear(tableBox);
    var sc = h('div', { class: 'k-sheet__scroll' });
    var head = h('tr', null, [h('th', null, ''), ].concat(calc.rows.map(function (r) { return h('th', { class: 'num' }, 'w' + (r.i + 1)); })));
    function row(name, f, cls) {
      return h('tr', { class: cls || null }, [h('td', null, name)].concat(calc.rows.map(function (r) {
        var z = r.q === 0 && r.w !== 0;
        return h('td', { class: 'num', style: z && name !== 'w' ? 'color:var(--c2);font-weight:700' : null }, f(r));
      })));
    }
    var t = h('table', { class: 'k-table k-table--compact k-table--nowrap' }, [
      h('thead', null, head),
      h('tbody', null, [
        row('w', function (r) { return V.fmt(r.w, 3); }),
        row('q', function (r) { return String(r.q); }),
        row('ŵ', function (r) { return f4(r.hat); }),
        row('|w − ŵ|', function (r) { return f4(r.err); })
      ])
    ]);
    sc.appendChild(t); tableBox.appendChild(sc);
  }
  function readouts() {
    out('scale').textContent = calc.groups.map(function (G) { return V.fmt(G.s, 6); }).join(' | ');
    out('max').textContent = calc.maxErr.toFixed(4);
    out('mse').textContent = calc.mse < 1e-4 ? calc.mse.toExponential(1) : calc.mse.toFixed(5);
    out('zero').textContent = calc.zero + ' / 8';
    out('mem').textContent = calc.bitsTotal + ' bit (' + st.bits + '×8 + 16×' + st.groups + ' scale) vs 128 bit FP16';
  }

  var bitsSel = q('[data-in=bits]'), grpSel = q('[data-in=groups]'), outBtn = q('[data-act=outlier]');
  bitsSel.addEventListener('change', function () { st.bits = +bitsSel.value; draw(); });
  grpSel.addEventListener('change', function () { st.groups = +grpSel.value; draw(); });
  outBtn.addEventListener('click', function () { st.outlier = !st.outlier; outBtn.setAttribute('aria-pressed', String(st.outlier)); draw(); });
  q('[data-act=reset]').addEventListener('click', function () {
    st.w = W0.slice(); st.bits = 8; st.groups = 1; st.outlier = false;
    bitsSel.value = '8'; grpSel.value = '1'; outBtn.setAttribute('aria-pressed', 'false');
    draw();
  });
  V.onTheme(draw);
  var lastW = 0;
  new ResizeObserver(function () { var w = fitW(); if (w !== lastW && !frozen) { lastW = w; draw(); } }).observe(stage);
  draw();
});
