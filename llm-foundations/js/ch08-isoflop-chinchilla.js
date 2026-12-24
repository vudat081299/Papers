/* ch08-isoflop-chinchilla.js — "Cùng ngân sách compute: mô hình to hay dữ liệu nhiều?" (chương 08, mục #rule-of-20).
   Chinchilla Eq. 10 (Approach 3): L̂(N, D) = 1.69 + 406.4 / N^0.34 + 410.7 / D^0.28, với D = C / (6N) (đường isoFLOP).
   Cực tiểu dạng đóng: N_opt = G·(C/6)^a, G = ((αA)/(βB))^(1/(α+β)), a = β/(α+β) = 0.4516 (kiểm lại bằng lưới — khớp).
   Kiểm (content/verify/chinchilla.md) tại C = 5.76e23: N_opt ≈ 32.2B, D ≈ 2.98T, L̂ ≈ 1.931; 20 tok/param: 69.3B, 1.39T, 1.937;
   trên đường: 10B 1.947 · 40B 1.931 · 70B 1.938 · 175B 1.963 · 280B 1.984 · 530B 2.021. C = 1e21: N_opt ≈ 1.8B (D/N ≈ 50), 20 tok/param 2.9B, 2.335.
   Bài báo ghi ~40B (Approach 3, Figure 4) và 67B (Table 3, Approach 1) ở ngân sách Gopher — vẽ mốc khi C ≈ 5.76e23, xem chú thích hình.
   viewBox = bề rộng thật của stage. Kit.viz: log, compact, region (đáy phẳng), refLine, clip, marker, cursor, labels (tên điểm tự tránh nhau), legend. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-isoflop-chinchilla');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/08-scaling-laws.json
    head: V.ui.btns([{ label: 'Real models', act: 'models', pressed: true }, { label: 'Zoom to minimum', act: 'zoom', pressed: true }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: V.ui.controls([
      V.ui.range({ label: 'Compute budget C (FLOPs)', output: '', min: 18, max: 26, step: 0.01, value: 23.76, attrs: { 'data-logc': '' } }),
      ['div.k-control', ['span.k-control__label', 'Budget presets'],
        ['div.k-btn-group', { role: 'group', 'aria-label': 'Budget presets', style: 'justify-self: start' }].concat([['3.15e23', 'GPT-3'], ['5.76e23', 'Gopher'], ['1e21', '10²¹']].map(function (p) {
          return ['button.k-btn.k-btn--sm', { type: 'button', 'data-preset': p[0], 'aria-pressed': 'false' }, p[1]];
        }))]]),
    ui2: V.ui.readouts([['nopt', 'Optimal N'], ['flat', 'Flat bottom (L̂ ≤ min + 0.01)']])
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var E = 1.69, A = 406.4, B = 410.7, AL = 0.34, BE = 0.28;
  var G = Math.pow((AL * A) / (BE * B), 1 / (AL + BE)), EA = BE / (AL + BE);
  var NMIN = 1e7, NMAX = 1e13, C0 = 5.76e23, CUR0 = 280e9;
  var MODELS = [
    { name: 'GPT-3', n: 175e9, d: 300e9 },
    { name: 'Gopher', n: 280e9, d: 300e9 },
    { name: 'Chinchilla', n: 70e9, d: 1.4e12 }
  ];
  MODELS.forEach(function (m) { m.c = 6 * m.n * m.d; });
  var st = { c: C0, cur: CUR0, models: true, zoom: true };

  function Lhat(n, d) { return E + A / Math.pow(n, AL) + B / Math.pow(d, BE); }
  function Liso(n, c) { return Lhat(n, c / (6 * n)); }
  function nOpt(c) { return G * Math.pow(c / 6, EA); }
  /* 5.76e23 → "5.76·10²³" */
  function fmtC(c) { var p = c.toExponential(2).split('e'); return p[0] + '·' + V.pow10(+p[1]); }
  function nearGopher() { return Math.abs(Math.log10(st.c) - Math.log10(C0)) < 0.015; }
  /* Khoảng N có L̂ ≤ min + 0.01 (đáy phẳng), dò trên lưới log. */
  function flatBand(c, lmin) {
    var lo = null, hi = null;
    for (var i = 0; i <= 3000; i++) {
      var n = Math.pow(10, 7 + 6 * i / 3000);
      if (Liso(n, c) <= lmin + 0.01) { if (lo === null) lo = n; hi = n; }
    }
    return [lo, hi];
  }

  function legendItems(models, paper) {
    return [
      { label: 'this budget', kind: 'line' },
      { label: 'other budgets (×10 apart)', kind: 'line', color: 'ink-4' },
      { label: 'their minima', kind: 'dotted', color: 'ink-3' },
      { label: 'flat bottom', kind: 'band' },
      { label: '(a) minimum', kind: 'dot' },
      { label: '(b) 20 tokens / parameter', kind: 'box', color: 'c3' },
      models && { label: 'real models', kind: 'diamond', color: 'c2' },
      paper && { label: "paper's optimum: ~40B (Approach 3), 67B (Table 3)", kind: 'dash', color: 'warn' }
    ];
  }
  var lg = V.legend(stage, []);

  var svg, x, y, fr, cur, labels, segs, boxes, narrow = false;
  function draw() {
    if (svg) svg.remove();
    var c = st.c, no = nOpt(c), lo = Liso(no, c), n20 = Math.sqrt(c / 120), l20 = Liso(n20, c), W = V.innerW(stage, 240, 900);
    narrow = W < 500;
    svg = V.svg(stage, { w: W, h: narrow ? 360 : 410, minFont: true, label: 'IsoFLOP curve: predicted loss versus model size at compute ' + fmtC(c) + ' FLOPs' });
    stage.insertBefore(svg, lg.el);
    lg.update(legendItems(st.models, nearGopher()));
    fr = V.frame(svg, { m: { t: narrow ? 20 : 12, r: 16, b: 46, l: narrow ? 46 : 56 } });
    x = V.log([NMIN, NMAX], [fr.x0, fr.x1]);
    y = V.linear(st.zoom ? [lo - 0.08, lo + 0.36] : [1.5, 4.0], [fr.y0, fr.y1]);

    var band = flatBand(c, lo);
    V.region(svg, band, { x: x, frame: fr });
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: narrow ? [1e7, 1e9, 1e11, 1e13] : [1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13], yTicks: narrow ? 5 : 6, fmtX: V.compact, xMinor: true,
      fmtY: function (v) { return V.fmt(v, st.zoom ? 2 : 1); }, grid: 'both',
      xLabel: narrow ? 'N (log scale); D = C / 6N' : 'N — parameters (log scale); D = C / 6N shrinks to the right', yLabel: 'Predicted loss L̂' });

    var plot = V.clip(svg, fr);
    segs = [];
    function curve(cc) {
      var pts = [];
      for (var i = 0; i <= 360; i++) { var n = Math.pow(10, 7 + 6 * i / 360); pts.push([n, Liso(n, cc)]); }
      return pts;
    }
    /* avoid: nhãn phải tránh đường này (đường mờ, đường chấm thì không: nhãn đã có viền nền) */
    function plotLine(pts, color, width, dash, label, avoid) {
      V.line(plot, pts, { x: x, y: y, color: color, width: width, dash: dash, label: label });
      if (avoid) segs = segs.concat(V.segs(pts, x, y, width));
    }
    /* Đường mờ: các ngân sách 1e18 … 1e26; đường chấm: quỹ tích đáy */
    for (var p = 18; p <= 26; p++) plotLine(curve(Math.pow(10, p)), 'var(--ink-4)', 1, null, 'isoFLOP 1e' + p);
    var front = [];
    for (var j = 0; j <= 100; j++) { var cc = Math.pow(10, 17.5 + 9 * j / 100), nn = nOpt(cc); front.push([nn, Liso(nn, cc)]); }
    plotLine(front, 'var(--ink-3)', 1.5, '2 4', 'compute-optimal frontier');
    plotLine(curve(c), 'var(--c1)', 3, null, 'isoFLOP at current budget', true);

    /* Mốc của bài báo ở ngân sách Gopher (tên ở chú giải); dừng ở đường cong để chừa chỗ cho nhãn bên dưới */
    if (nearGopher()) [40e9, 67e9].forEach(function (n) {
      var top = Object.assign({}, fr, { y0: y(Liso(n, c)) });
      segs.push(V.refLine(svg, n, { x: x, frame: top, color: 'var(--warn)' }).seg);
    });

    /* Con trỏ nằm dưới các chấm, để không che ◆ của mô hình thật */
    cur = V.cursor(svg, { x: x, frame: fr, color: 'var(--ink)', onMove: function (v) { st.cur = Kit.clamp(v, NMIN, NMAX); paintCursor(); } });

    /* (b) vẽ trước ◆, đủ rộng để ◆ Chinchilla (trùng chỗ) vẫn thấy bên trong */
    var bx = x(n20), by = y(l20), ax = x(no), ay = y(lo), items = [];
    V.marker(svg, 'box', bx, by, { r: 10, color: 'var(--c3)' });
    boxes = [{ x: bx, y: by, r: 11 }, { x: ax, y: ay, r: 7 }];
    if (st.models) MODELS.forEach(function (m) {
      var lm = Lhat(m.n, m.d), mx = x(m.n), my = y(lm);
      if (my < fr.y1 || my > fr.y0) return;
      var near = Math.abs(Math.log10(m.c) - Math.log10(c)) < 0.12;
      V.marker(svg, 'diamond', mx, my, { r: 5.5, color: 'var(--c2)', class: near ? null : 'is-dim' });
      boxes.push({ x: mx, y: my, r: 7 });
      if (near) items.push({ key: m.name, x: mx, y: my, r: Math.hypot(mx - bx, my - by) < 11 ? 11 : 7, text: m.name + ' ' + V.fmt(lm, 3), prefer: m.name === 'Chinchilla' ? ['s', 'se', 'sw'] : ['se', 'e', 's'] });
    });
    V.marker(svg, 'dot', ax, ay, { r: 6.5, color: 'var(--c1)' });
    items.unshift({ key: 'a', x: ax, y: ay, r: 7, text: '(a) min ' + V.fmt(lo, 3), prefer: ['sw', 's', 'nw'] }, { key: 'b', x: bx, y: by, r: 11, text: '(b)', prefer: ['n', 'ne', 'nw'] });
    labels = V.labels(svg, items, { box: { x0: fr.x0 + 2, x1: W - 2, y0: fr.y1, y1: fr.y0 - 2 }, boxes: boxes, segs: segs });

    q('[data-k=nopt]').textContent = V.compact(no) + ' (D/N ≈ ' + Math.round(c / 6 / no / no) + ')';
    q('[data-k=flat]').textContent = V.compact(band[0]) + ' – ' + V.compact(band[1]);
    paintCursor();
  }

  function row(name, n, cls) {
    var c = st.c, d = c / (6 * n);
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + name + '</td><td class="num">' + V.compact(n) + '</td><td class="num">' + V.compact(d) +
      '</td><td class="num">' + (d / n < 0.01 ? '&lt;&nbsp;0.01' : d / n < 10 ? V.fmt(d / n, 2) : Math.round(d / n)) + '</td><td class="num">' + V.fmt(Liso(n, c), 3) + '</td></tr>';
  }
  function paintCursor() {
    var c = st.c, n = st.cur, cy = y(Liso(n, c));
    cur.set(n, [{ y: cy, r: 5 }]);
    labels.update(null, { boxes: boxes.concat({ x: x(n), y: cy, r: 5 }), segs: segs.concat([cur.seg()]) });
    q('[data-k=table] tbody').innerHTML = row(narrow ? '(a)' : '(a) Minimum', nOpt(c), 'is-hl') + row(narrow ? '(b)' : '(b) 20 tokens / parameter', Math.sqrt(c / 120)) + row('Cursor', n);
  }

  var slider = q('[data-logc]');
  var out = slider.closest('.k-control').querySelector('output');
  var presets = Kit.$$('[data-preset]', fig);
  function setC(c, fromSlider) {
    st.c = c;
    if (!fromSlider) slider.value = Math.log10(c).toFixed(2);
    slider.style.setProperty('--k-fill', ((slider.value - slider.min) / (slider.max - slider.min) * 100) + '%');
    out.textContent = fmtC(c);
    slider.setAttribute('aria-valuetext', fmtC(c));
    presets.forEach(function (b) { b.setAttribute('aria-pressed', String(Math.abs(Math.log10(parseFloat(b.getAttribute('data-preset')) / c)) < 0.005)); });
    draw();
  }
  slider.addEventListener('input', function () { setC(Math.pow(10, parseFloat(slider.value)), true); });
  presets.forEach(function (b) {
    b.addEventListener('click', function () { setC(parseFloat(b.getAttribute('data-preset'))); });
  });
  function toggle(act, key) {
    var b = q('[data-act=' + act + ']');
    b.addEventListener('click', function () { st[key] = !st[key]; b.setAttribute('aria-pressed', String(st[key])); draw(); });
    return b;
  }
  var mb = toggle('models', 'models'), zb = toggle('zoom', 'zoom');
  q('[data-act=reset]').addEventListener('click', function () {
    st.models = true; st.zoom = true; st.cur = CUR0;
    mb.setAttribute('aria-pressed', 'true'); zb.setAttribute('aria-pressed', 'true');
    setC(C0);
  });
  lg.el.style.alignContent = 'flex-start';
  /* Chú giải và readout đổi theo ngân sách: giữ chỗ cho bản dài nhất, để kéo thanh trượt thì hình không nhảy. */
  function layout() {
    lg.el.style.minHeight = '';
    lg.update(legendItems(true, true));
    lg.el.style.minHeight = lg.el.offsetHeight + 'px';
    var ro = q('.k-readouts');
    ro.style.minHeight = '';
    q('[data-k=nopt]').textContent = '88.8M (D/N ≈ 8888)';
    q('[data-k=flat]').textContent = '88.8M – 88.8M';
    ro.style.minHeight = ro.offsetHeight + 'px';
    draw();
  }
  setC(C0);
  layout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  V.onResize(stage, layout);
});
