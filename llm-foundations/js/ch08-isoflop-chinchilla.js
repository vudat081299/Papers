/* ch08-isoflop-chinchilla.js — "Cùng ngân sách compute: mô hình to hay dữ liệu nhiều?" (chương 08, mục #rule-of-20).
   Chinchilla Eq. 10 (Approach 3): L̂(N, D) = 1.69 + 406.4 / N^0.34 + 410.7 / D^0.28, với D = C / (6N) (đường isoFLOP).
   Cực tiểu dạng đóng: N_opt = G·(C/6)^a, G = ((αA)/(βB))^(1/(α+β)), a = β/(α+β) = 0.4516 (kiểm lại bằng lưới — khớp).
   Kiểm (content/verify/chinchilla.md) tại C = 5.76e23: N_opt ≈ 32.2B, D ≈ 2.98T, L̂ ≈ 1.931; 20 tok/param: 69.3B, 1.39T, 1.937;
   trên đường: 10B 1.947 · 40B 1.931 · 70B 1.938 · 175B 1.963 · 280B 1.984 · 530B 2.021. C = 1e21: N_opt ≈ 1.8B (D/N ≈ 50), 20 tok/param 2.9B, 2.335.
   Bài báo ghi ~40B (Approach 3, Figure 4) và 67B (Table 3, Approach 1) ở ngân sách Gopher — vẽ mốc khi C ≈ 5.76e23, xem chú thích hình.
   Hình mini `curve-family`: họ đường ngọc (ngân sách càng gần càng đậm), dải san hô là đáy phẳng, đường đứt nét nối các đáy, quầng ở đáy đang xét.
   "Zoom to minimum" cắt N về [5e7, 2e12] và L̂ quanh đáy; trục N đứng yên nên kéo ngân sách thấy đáy chạy sang phải.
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
        ['div.k-btn-group', { role: 'group', 'aria-label': 'Budget presets' }].concat([['3.15e23', 'GPT-3'], ['5.76e23', 'Gopher'], ['1e21', '10²¹']].map(function (p) {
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
      { label: 'other budgets (×10 apart)', kind: 'line', color: 'viz-3' },
      { label: 'their minima', kind: 'ring', color: 'c2' },
      { label: 'flat bottom', kind: 'band', color: 'c2' },
      { label: '(a) minimum', kind: 'dot', color: 'c2' },
      { label: '(b) 20 tokens / parameter', kind: 'box' },
      models && { label: 'real models', kind: 'diamond', color: 'c3' },
      paper && { label: "paper's optimum: ~40B (Approach 3), 67B (Table 3)", kind: 'dotted', color: 'viz-ink' }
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
    x = V.log(st.zoom ? [5e7, 2e12] : [NMIN, NMAX], [fr.x0, fr.x1]);
    y = V.linear(st.zoom ? [lo - 0.11, lo + 0.52] : [1.5, 4.0], [fr.y0, fr.y1]);

    var band = flatBand(c, lo);
    V.region(svg, band, { x: x, frame: fr, color: 'c2', opacity: .11 });
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: (st.zoom ? [1e8, 1e9, 1e10, 1e11, 1e12] : narrow ? [1e7, 1e9, 1e11, 1e13] : [1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13]), yTicks: narrow ? 5 : 6, fmtX: V.compact, xMinor: true,
      fmtY: function (v) { return V.fmt(v, st.zoom ? 2 : 1); }, grid: true,
      xLabel: narrow ? 'N (log scale); D = C / 6N' : 'N — parameters (log scale); D = C / 6N shrinks to the right', yLabel: 'Predicted loss L̂' });

    var plot = V.clip(svg, fr);
    segs = [];
    function curve(cc) {
      var pts = [];
      for (var i = 0; i <= 360; i++) { var n = Math.pow(10, 7 + 6 * i / 360); pts.push([n, Liso(n, cc)]); }
      return pts;
    }
    /* Sàn 1.69: loss không thể thấp hơn dù N, D lớn tới đâu */
    if (y(E) < fr.y0 - 4) segs.push(V.refLine(svg, E, { y: y, frame: fr, color: 'viz-axis', dash: '4 4', label: 'floor 1.69', end: 'left' }).seg);
    function plotLine(pts, o) { return V.line(plot, pts, Object.assign({ x: x, y: y }, o)); }
    /* Các ngân sách 1e18 … 1e26, càng gần ngân sách đang chọn càng đậm; rồi đường nối đáy, đáy từng bậc, đường đang chọn */
    var lc = Math.log10(c), rings = [];
    for (var p = 18; p <= 26; p++) {
      var far = Math.abs(p - lc), cc = Math.pow(10, p), nn = nOpt(cc), rx = x(nn), ry = y(Liso(nn, cc));
      var line = curve(cc);
      if (far < 1.6) segs = segs.concat(V.segs(line, x, y, 1));   // nhãn tránh hai đường kề bên
      plotLine(line, { color: far < 1.6 ? 'viz-3' : 'viz-2', width: far < 1.6 ? 1.75 : 1.4, label: 'isoFLOP 1e' + p });
      if (far > 0.35 && rx > fr.x0 && rx < fr.x1 && ry > fr.y1 + 4 && ry < fr.y0 - 4) rings.push({ p: p, x: rx, y: ry });
    }
    var front = [], cur0 = curve(c);
    for (var j = 0; j <= 100; j++) { var cf = Math.pow(10, 17.5 + 9 * j / 100), nf = nOpt(cf); front.push([nf, Liso(nf, cf)]); }
    /* Vùng tô nhạt dần theo khung (không theo hình: đầu trái của đường cao hơn khung rất nhiều) */
    var top0 = Math.max(fr.y1, y(lo) - .45 * fr.h);
    V.el('path', { d: V.path(cur0, x, y) + 'V' + fr.y0 + 'H' + x(NMIN) + 'Z', fill: V.grad(plot, [[0, 'c1', .24], [1, 'c1', .03]], [0, top0, 0, fr.y0]) }, plot);
    plotLine(cur0, { width: 2.75, halo: true, label: 'isoFLOP at current budget' });
    segs = segs.concat(V.segs(cur0, x, y, 2.75));
    segs = segs.concat(V.segs(front, x, y, 1.5));
    plotLine(front, { color: 'c2', width: 1.5, dash: '4 3', flow: true, label: 'compute-optimal frontier' });

    /* Mốc của bài báo ở ngân sách Gopher (tên ở chú giải); vạch ngắn đứng trên đường cong, chừa chỗ cho nhãn bên dưới */
    if (nearGopher()) [40e9, 67e9].forEach(function (n) {
      var yc = y(Liso(n, c)), top = Object.assign({}, fr, { y0: yc, y1: yc - 32 });
      segs.push(V.refLine(svg, n, { x: x, frame: top, color: 'viz-ink', dash: '1 4', width: 1.75 }).seg);
    });

    /* Con trỏ nằm dưới các chấm, để không che ◆ của mô hình thật */
    cur = V.cursor(svg, { x: x, frame: fr, color: 'viz-ink', onMove: function (v) { st.cur = Kit.clamp(v, NMIN, NMAX); paintCursor(); } });

    /* (b) vẽ trước ◆, đủ rộng để ◆ Chinchilla (trùng chỗ) vẫn thấy bên trong */
    var bx = x(n20), by = y(l20), ax = x(no), ay = y(lo), items = [];
    rings.forEach(function (g) { V.marker(svg, 'ring', g.x, g.y, { r: 4.2, color: 'c2' }); });
    V.marker(svg, 'box', bx, by, { r: 10 });
    boxes = rings.map(function (g) { return { x: g.x, y: g.y, r: 5 }; }).concat([{ x: bx, y: by, r: 11 }, { x: ax, y: ay, r: 8 }]);
    /* Màn hẹp: tên Chinchilla ở góc phải dưới, để vạch dẫn không chạy qua chấm (a) ngay bên trái */
    function corner(it, w) { return [{ id: 'corner', far: true, cost: 0, x: fr.x1 + 8 - w / 2, y: fr.y0 - (st.zoom ? 40 : 11) }]; }
    if (st.models) MODELS.forEach(function (m) {
      var lm = Lhat(m.n, m.d), mx = x(m.n), my = y(lm);
      if (my < fr.y1 || my > fr.y0) return;
      var near = Math.abs(Math.log10(m.c) - Math.log10(c)) < 0.12;
      V.marker(svg, 'diamond', mx, my, { r: 5.5, color: 'c3', class: near ? null : 'is-dim' });
      boxes.push({ x: mx, y: my, r: 7 });
      var chin = m.name === 'Chinchilla';
      if (near) items.push({ key: m.name, x: mx, y: my, cands: chin && narrow ? corner : null, r: Math.hypot(mx - bx, my - by) < 11 ? 11 : 7, text: narrow ? m.name : m.name + ' ' + V.fmt(lm, 3), prefer: chin ? ['se', 's', 'e'] : narrow ? ['ne', 'n', 'e'] : ['se', 'e', 's'] });
    });
    V.marker(svg, 'dot', ax, ay, { r: 6.5, color: 'c2', halo: true });
    if (st.zoom && !narrow) items.unshift({ key: 'a', x: ax, y: ay, r: 7, text: '(a) ' + V.fmt(lo, 3), prefer: ['s', 'sw', 'nw'] }, { key: 'b', x: bx, y: by, r: 11, text: '(b)', prefer: ['n', 'ne', 'nw'] });   // chỗ chật: chấm đặc và ô vuông đã có tên ở chú giải
    rings.forEach(function (g) { if (!narrow || g.p < lc) items.push({ key: 'r' + g.p, x: g.x, y: g.y, r: 5, text: V.pow10(g.p), class: 'k-t-muted', prefer: ['ne', 'e', 'n'] }); });   // ngân sách của đường ấy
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
    V.put(out, fmtC(c));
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
  setC(C0);
  V.onResize(stage, function () { draw(); });
  /* Chú giải và readout đổi theo ngân sách: giữ chỗ cho bản dài nhất, để kéo thanh trượt thì hình không nhảy. */
  V.hold(lg.el, function (snap) { lg.update(legendItems(true, true)); snap(); draw(); });
  V.hold(q('.k-readouts'), { nopt: '88.8M (D/N ≈ 8888)', flat: '88.8M – 88.8M' });
});
