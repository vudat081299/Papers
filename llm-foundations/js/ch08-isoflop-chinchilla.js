/* ch08-isoflop-chinchilla.js — "Cùng ngân sách compute: mô hình to hay dữ liệu nhiều?" (chương 08, mục #rule-of-20).
   Chinchilla Eq. 10 (Approach 3): L̂(N, D) = 1.69 + 406.4 / N^0.34 + 410.7 / D^0.28, với D = C / (6N) (đường isoFLOP).
   Cực tiểu dạng đóng: N_opt = G·(C/6)^a, G = ((αA)/(βB))^(1/(α+β)), a = β/(α+β) = 0.4516 (kiểm lại bằng lưới — khớp).
   Kiểm (content/verify/chinchilla.md) tại C = 5.76e23: N_opt ≈ 32.2B, D ≈ 2.98T, L̂ ≈ 1.931; 20 tok/param: 69.3B, 1.39T, 1.937;
   trên đường: 10B 1.947 · 40B 1.931 · 70B 1.938 · 175B 1.963 · 280B 1.984 · 530B 2.021. C = 1e21: N_opt ≈ 1.8B (D/N ≈ 50), 20 tok/param 2.9B, 2.335.
   Bài báo ghi ~40B (Approach 3, Figure 4) và 67B (Table 3, Approach 1) ở ngân sách Gopher — vẽ mốc khi C ≈ 5.76e23, xem chú thích hình.
   Thang log, vạch phụ, số gọn (32.2B), vùng cắt, viền chữ, vẽ lại theo bề rộng: Kit.viz (log, compact, clip, k-t-halo, onResize). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-isoflop-chinchilla');
  if (!fig) return;
  var V = Kit.viz;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/08-scaling-laws.json
    head: V.ui.btns([{ label: 'Real models', act: 'models', pressed: true }, { label: 'Zoom to minimum', act: 'zoom', pressed: true }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: V.ui.controls([
      V.ui.range({ label: 'Compute budget C (FLOPs)', output: '5.76e23', min: 18, max: 26, step: 0.01, value: 23.76, attrs: { 'data-logc': '' } }),
      ['div.k-btns', { role: 'group', 'aria-label': 'Budget presets' },
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-preset': '3.15e23' }, 'GPT-3 budget'],
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-preset': '5.76e23' }, 'Gopher budget'],
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-preset': '1e21' }, '10²¹']]]),
    ui2: V.ui.readouts([['c', 'C'], ['nopt', 'Optimal N'], ['flat', 'Flat bottom (L̂ ≤ min + 0.01)'], ['cur', 'Cursor']])
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var E = 1.69, A = 406.4, B = 410.7, AL = 0.34, BE = 0.28;
  var G = Math.pow((AL * A) / (BE * B), 1 / (AL + BE)), EA = BE / (AL + BE);
  var NMIN = 1e7, NMAX = 1e13, C0 = 5.76e23, CUR0 = 280e9;
  var MODELS = [
    { name: 'GPT-3', n: 175e9, d: 300e9, dx: 8, dy: -8, anchor: 'start' },
    { name: 'Gopher', n: 280e9, d: 300e9, dx: 8, dy: 4, anchor: 'start' },
    { name: 'Chinchilla', n: 70e9, d: 1.4e12, dx: 9, dy: 20, anchor: 'start' }
  ];
  MODELS.forEach(function (m) { m.c = 6 * m.n * m.d; });
  var st = { c: C0, cur: CUR0, models: true, zoom: true };

  function Lhat(n, d) { return E + A / Math.pow(n, AL) + B / Math.pow(d, BE); }
  function Liso(n, c) { return Lhat(n, c / (6 * n)); }
  function nOpt(c) { return G * Math.pow(c / 6, EA); }
  var fmtN = V.compact;
  function fmtC(c) { return c.toExponential(2).replace('e+', 'e'); }
  function innerW() { var cs = getComputedStyle(stage); return Math.max(280, Math.round(stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight))); }
  function halo(o) { o.class = (o.class ? o.class + ' ' : '') + 'k-t-halo'; return o; }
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

  function legend(col) {
    function it(sw, txt) { return Kit.h('li', null, [sw, txt]); }
    function sw(cls, c) { return Kit.h('span', { class: 'k-swatch' + (cls ? ' ' + cls : ''), style: '--c: ' + c }); }
    var items = [
      it(sw('k-swatch--line', col.c1), 'this budget'),
      it(sw('k-swatch--line', col.ink4), 'other budgets (×10)'),
      it(sw('k-swatch--dot', col.c1), '(a) minimum'),
      it(Kit.h('span', { class: 'k-swatch', style: 'width: 11px; height: 11px; border-radius: 0; background: none; border: 2.5px solid ' + col.c3 }), '(b) 20 tok/param')
    ];
    if (st.models) items.push(it(Kit.h('span', { class: 'k-swatch', style: 'width: 9px; height: 9px; border-radius: 0; transform: rotate(45deg); --c: ' + col.c2 }), 'real models'));
    if (nearGopher()) items.push(it(sw('k-swatch--line', col.warn), "paper's optimum"));
    return Kit.h('ul', { class: 'k-legend', style: 'margin-top: var(--s2)' }, items);
  }

  var svg, x, y, fr, curG, narrow = false;
  function draw() {
    V.clear(stage);
    var col = V.colors(), c = st.c;
    var no = nOpt(c), lo = Liso(no, c), n20 = Math.sqrt(c / 120), l20 = Liso(n20, c);
    narrow = stage.clientWidth < 520;
    /* Hẹp: viewBox = bề rộng thật của stage để chữ SVG giữ ~11px trên điện thoại. */
    svg = V.svg(stage, { w: narrow ? innerW() : 640, h: narrow ? 360 : 380, label: 'IsoFLOP curve: predicted loss versus model size at compute ' + fmtC(c) + ' FLOPs' });
    fr = V.frame(svg, { m: { t: 26, r: 14, b: 46, l: narrow ? 46 : 52 } });
    x = V.log([NMIN, NMAX], [fr.x0, fr.x1]);
    var yd = st.zoom ? [lo - 0.04, lo + 0.4] : [1.7, 4.0];
    y = V.linear(yd, [fr.y0, fr.y1]);

    /* Đáy phẳng: dải dọc */
    var band = flatBand(c, lo);
    V.el('rect', { x: x(band[0]), y: fr.y1, width: Math.max(1, x(band[1]) - x(band[0])), height: fr.h, fill: col.c1, 'fill-opacity': 0.1 }, svg);

    V.axes(svg, { x: x, y: y, frame: fr, xTicks: narrow ? [1e7, 1e9, 1e11, 1e13] : [1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13], yTicks: narrow ? 5 : 6, fmtX: fmtN, xMinor: true,
      fmtY: function (v) { return V.fmt(v, st.zoom ? 2 : 1); }, grid: 'both',
      xLabel: narrow ? 'N (log); D = C / 6N' : 'N — parameters (log scale); D = C / 6N shrinks to the right', yLabel: 'Predicted loss L̂' });

    var plot = V.clip(svg, fr);
    function curve(cc) {
      var pts = [];
      for (var i = 0; i <= 360; i++) { var n = Math.pow(10, 7 + 6 * i / 360); pts.push([n, Liso(n, cc)]); }
      return pts;
    }
    /* Đường mờ: các ngân sách 1e18 … 1e26; đường chấm: quỹ tích đáy */
    for (var p = 18; p <= 26; p++) V.line(plot, curve(Math.pow(10, p)), { x: x, y: y, color: col.ink4, width: 1, dash: null, label: 'isoFLOP 1e' + p });
    var front = [];
    for (var j = 0; j <= 100; j++) { var cc = Math.pow(10, 17.5 + 9 * j / 100), nn = nOpt(cc); front.push([nn, Liso(nn, cc)]); }
    V.line(plot, front, { x: x, y: y, color: col.ink3, width: 1.5, dash: '2 4', label: 'compute-optimal frontier' });
    V.line(plot, curve(c), { x: x, y: y, color: col.c1, width: 3, label: 'isoFLOP at current budget' });

    /* Mốc của bài báo ở ngân sách Gopher */
    if (nearGopher()) {
      [40e9, 67e9].forEach(function (n) {
        V.el('line', { x1: x(n), x2: x(n), y1: fr.y1 + 14, y2: fr.y0, stroke: col.warn, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, svg);
      });
      V.text(svg, x(67e9) + 5, fr.y1 + 11, narrow ? 'paper: 40B · 67B' : 'paper: ~40B (Approach 3) · 67B (Table 3)', halo({ class: 'k-t-muted' }));
    }

    /* (b) 20 tok/param: vẽ trước các mô hình thật */
    var bx = x(n20), by = y(l20);
    V.el('rect', { x: bx - 9, y: by - 9, width: 18, height: 18, fill: col.surface, stroke: col.c3, 'stroke-width': 2.5 }, svg);   // đủ rộng để chấm ◆ Chinchilla (trùng chỗ) vẫn thấy bên trong
    V.text(svg, bx, by - 14, '(b)', halo({ class: 'k-t-strong', 'text-anchor': 'middle' }));

    /* Mô hình thật */
    if (st.models) MODELS.forEach(function (m) {
      var lm = Lhat(m.n, m.d), mx = x(m.n), my = y(lm);
      if (my < fr.y1 || my > fr.y0) return;
      var near = Math.abs(Math.log10(m.c) - Math.log10(c)) < 0.12;
      var g = V.el('g', { opacity: near ? 1 : 0.35 }, svg);
      V.el('rect', { x: mx - 5, y: my - 5, width: 10, height: 10, transform: 'rotate(45 ' + mx + ' ' + my + ')', fill: col.c2, stroke: col.surface, 'stroke-width': 1.5 }, g);
      if (near) V.text(g, mx + m.dx, my + m.dy, m.name + ' ' + V.fmt(lm, 3), halo({ class: 'k-t-strong', 'text-anchor': m.anchor }));
    });

    /* (a) cực tiểu */
    var ax = x(no), ay = y(lo);
    V.circle(svg, ax, ay, { r: 6.5, color: col.c1 });
    V.text(svg, ax - 9, ay - 10, '(a) min ' + V.fmt(lo, 3), halo({ class: 'k-t-strong', 'text-anchor': 'end' }));
    /* Chú giải bằng HTML dưới hình thay cho nhãn chữ trong SVG (nhãn cũ đè lên nhau ở màn hẹp). */
    stage.appendChild(legend(col));

    curG = V.el('g', null, svg);
    svg.addEventListener('pointermove', pick);
    svg.addEventListener('pointerdown', pick);

    q('[data-k=c]').textContent = fmtC(c);
    q('[data-k=nopt]').textContent = fmtN(no) + ' (D/N ≈ ' + Math.round(c / 6 / no / no) + ')';
    q('[data-k=flat]').textContent = fmtN(band[0]) + ' – ' + fmtN(band[1]);
    paintCursor();
  }

  function pick(e) {
    var pt = V.point(svg, e);
    if (pt.x < fr.x0 || pt.x > fr.x1) return;
    st.cur = Kit.clamp(x.invert(pt.x), NMIN, NMAX);
    paintCursor();
  }

  function row(name, n, cls) {
    var c = st.c, d = c / (6 * n);
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + name + '</td><td class="num">' + fmtN(n) + '</td><td class="num">' + fmtN(d) +
      '</td><td class="num">' + (d / n < 0.01 ? '< 0.01' : d / n < 10 ? V.fmt(d / n, 2) : Math.round(d / n)) + '</td><td class="num">' + V.fmt(Liso(n, c), 3) + '</td></tr>';
  }
  function paintCursor() {
    var col = V.colors(), c = st.c, n = st.cur, l = Liso(n, c);
    V.clear(curG);
    var cx = x(n), cy = y(l);
    V.el('line', { x1: cx, x2: cx, y1: fr.y0, y2: fr.y1, stroke: col.ink3, 'stroke-dasharray': '2 3' }, curG);
    if (cy >= fr.y1 && cy <= fr.y0) V.circle(curG, cx, cy, { r: 4.5, color: col.ink });
    q('[data-k=cur]').textContent = 'N ' + fmtN(n) + ' · D ' + fmtN(c / 6 / n) + ' · L̂ ' + V.fmt(l, 3);
    var no = nOpt(c);
    q('[data-k=table] tbody').innerHTML = row(narrow ? '(a)' : '(a) Minimum', no, 'is-hl') + row(narrow ? '(b)' : '(b) 20 tok/param', Math.sqrt(c / 120)) + row('Cursor', n);
  }

  var slider = q('[data-logc]');
  var out = slider.closest('.k-control').querySelector('output');
  function setC(c, fromSlider) {
    st.c = c;
    if (!fromSlider) slider.value = Math.log10(c).toFixed(2);
    slider.style.setProperty('--k-fill', ((slider.value - slider.min) / (slider.max - slider.min) * 100) + '%');
    out.textContent = fmtC(c);
    draw();
  }
  slider.addEventListener('input', function () { setC(Math.pow(10, parseFloat(slider.value)), true); });
  Kit.$$('[data-preset]', fig).forEach(function (b) {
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
  V.onTheme(draw);
  V.onResize(stage, draw, { key: function (w) { return w < 520; } });
});
