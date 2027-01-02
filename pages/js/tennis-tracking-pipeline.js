/* pages/js/tennis-tracking-pipeline.js — hình viz-pipeline: một cú đánh đi qua 9 bước, theo stepper #one-stroke.
   Thật: hình dạng cú (trung vị của 1,000 cú thuận tay, phóng tới đỉnh ví dụ 1,480 °/s), góc máy, vị trí người, quãng đường.
   Ví dụ: giờ Watch, cú xoay vợt, xác suất từng loại, kết quả cú. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, T = window.TENNIS, M = window.TENNIS_MEASURED, fig = document.getElementById('viz-pipeline');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div'), note = Kit.h('p', { class: 'k-muted', style: 'margin: var(--s2) 0 0' });
  stage.appendChild(box); stage.appendChild(note);
  var H = 300, step = 0, HIT = 812.4, SPIN = 814.6, SHIFT = 3.21, A = [25.06, 10.56], B = [25.49, 9.45];
  var F = M.strokes.cls.Forehand.med, TT = M.strokes.t, PK = F.indexOf(Math.max.apply(null, F)), GAIN = 1480 / F[PK];

  function wrist(t) {
    var u = t - HIT + TT[PK], base = 130 + 45 * Math.sin(t * 5.1) + 30 * Math.sin(t * 12.7), spin = 640 * Math.exp(-Math.pow((t - SPIN) / 0.16, 2));
    if (u <= TT[0] || u >= TT[TT.length - 1]) return base + spin;
    var i = Math.min(TT.length - 2, Math.floor((u - TT[0]) / (TT[1] - TT[0]))), k = (u - TT[i]) / (TT[i + 1] - TT[i]);
    var v = (F[i] + (F[i + 1] - F[i]) * k) * GAIN, edge = Math.min(1, (u - TT[0]) / 0.25, (TT[TT.length - 1] - u) / 0.25);
    return base * (1 - edge) + v * edge + spin;
  }
  function curve(a, b) { var p = []; for (var t = a; t <= b + 1e-9; t += 0.02) p.push([t, wrist(t)]); return p; }
  function muted(svg, x, y, s, o) { return V.text(svg, x, y, s, Object.assign({ class: 'k-t-muted' }, o)); }
  function fx(v, d) { return v.toFixed(d == null ? 2 : d); }

  /* Biểu đồ tốc độ xoay cổ tay, dùng ở bước 1–4. */
  function signal(svg, k, o) {
    var f = V.frame(svg, { m: { t: 26, r: 12, b: o.b, l: 46 } }), x = V.linear([o.a || 811, o.z || 815.6], [f.x0, f.x1]), y = V.linear([0, 1600], [f.y0, f.y1]);
    if (o.before) o.before(f, x, y);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: o.ticks || [811, 812, 813, 814, 815], yTicks: [0, 400, 800, 1200, 1600], fmtX: function (v) { return v + ' s'; }, fmtY: function (v) { return v.toLocaleString('en-US'); } });
    muted(svg, 4, 14, 'Wrist rotation (°/s), Watch clock');
    V.line(svg, curve(811, 811 + 4.6 * k), { x: x, y: y, color: 'c1', width: 2 });
    return { f: f, x: x, y: y };
  }

  var DRAW = [
    function record(svg, k) {
      var g = signal(svg, k, { b: 116 }), w = svg.W, n = Math.floor((g.f.x1 - g.f.x0) / 34), i;
      muted(svg, 4, 226, 'Video frames, iPhone clock');
      for (i = 0; i < n; i++) if (i / n <= k) {
        var x = g.f.x0 + i * 34, act = 1 - Math.min(1, Math.abs(811 + 4.6 * (i + 0.5) / n - HIT) / 0.4);
        V.card(svg, x, 236, 30, 40, { r: 4 });
        person(svg, x + 15, 271, 28, act);
      }
      muted(svg, w - 12, 292, '60 frames / s', { 'text-anchor': 'end' });
    },
    function detect(svg, k) {
      var g = signal(svg, 1, { b: 34 });
      V.refLine(svg, 400, { y: g.y, frame: g.f, color: 'c2' });
      var items = [{ key: 't', x: g.x(811.25), y: g.y(400), r: 0, text: '400 °/s', prefer: 'n', class: 'k-t-muted' }];
      [[HIT, '812.40 s · 1,480 °/s'], [SPIN, svg.W < 420 ? '814.60 s' : '814.60 s · second peak']].forEach(function (p, i) {
        if (k < (i + 1) / 2.2) return;
        V.marker(svg, 'dot', g.x(p[0]), g.y(wrist(p[0])), { r: 6, color: 'c2', halo: true });
        items.push({ key: i, x: g.x(p[0]), y: g.y(wrist(p[0])), r: 9, text: p[1], prefer: i ? 'n' : 'e' });
      });
      V.labels(svg, items, { box: g.f });
    },
    function name(svg, k) {
      var g = signal(svg, 1, { b: 172, before: function (f, x) { [HIT, SPIN].forEach(function (t, i) { V.region(svg, [t - 0.75, t + 0.75], { x: x, frame: f, color: i ? 'c4' : 'c2' }); }); } });
      var w = svg.W, col = (w - 36) / 2;
      [[HIT, 'c2', [['Forehand', 0.97], ['Backhand', 0.02], ['Not a stroke', 0.01]], '812.40 s'], [SPIN, 'c4', [['Forehand', 0.05], ['Backhand', 0.03], ['Not a stroke', 0.92]], '814.60 s']].forEach(function (p, i) {
        var x0 = 8 + i * (col + 20);
        V.bez(svg, g.x(p[0]), g.f.y0 + 20, x0 + col / 2, 168, { vertical: true, color: p[1], flow: true, head: true });
        V.text(svg, x0, 186, p[3] + ' → 1D CNN', { class: 'k-t-strong' });
        p[2].forEach(function (r, j) {
          var y = 206 + j * 32;
          muted(svg, x0, y, r[0]); muted(svg, x0 + col, y, Math.round(r[1] * 100) + '%', { 'text-anchor': 'end' });
          V.meter(svg, x0, y + 6, col, 7, r[1] * k, { color: r[1] > 0.5 ? p[1] : 'viz-3' });
        });
      });
    },
    function sync(svg, k) {
      var f = V.frame(svg, { m: { t: 40, r: 12, b: 34, l: 12 } }), x = V.linear([811, 817.4], [f.x0, f.x1]), s = SHIFT * k, i;
      V.axes(svg, { x: x, y: null, frame: { x0: f.x0, x1: f.x1, y0: f.y0, y1: f.y0, w: f.w, h: 0 }, xTicks: [812, 814, 816], fmtX: function (v) { return v + ' s'; } });
      muted(svg, 12, 16, 'Watch signal, moved by b = ' + fx(s) + ' s');
      var y = V.linear([0, 1600], [130, 34]);
      V.line(svg, curve(811, 814).map(function (p) { return [p[0] + s, p[1]]; }), { x: x, y: y, color: 'c1', width: 2 });
      var X = x(HIT + s), Y = x(HIT + SHIFT);
      muted(svg, 12, 158, 'Video frames');
      var n = Math.max(12, Math.floor(f.w / 26)), bw = f.w / n;
      for (i = 0; i < n; i++) { var c = f.x0 + (i + 0.5) * bw, a = 1 - Math.min(1, Math.abs(x.invert ? x.invert(c) - HIT - SHIFT : 9) / 0.35); V.card(svg, c - bw / 2 + 1.5, 168, bw - 3, 44, { r: 3 }); person(svg, c, 207, 30, a); }
      V.el('line', { x1: X, x2: X, y1: 34, y2: 224, stroke: 'var(--c2)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, svg);
      V.marker(svg, 'dot', X, y(1480), { r: 6, color: 'c2', halo: true });
      V.text(svg, Kit.clamp(X, 60, svg.W - 60), 242, fx(HIT + s) + ' s', { class: 'k-t-strong', 'text-anchor': 'middle' });
      if (k > 0.98) V.halo(svg, Y, 190, { r: 14, color: 'c2' });
    },
    function find(svg, k) {
      var im = image(svg, 0, 0, svg.W, H - 4), p = im.at(A), q = im.at(B);
      body(svg, im, A, 0, false); if (k > 0.3) body(svg, im, B, 0.5, true);
      var items = [{ key: 'a', x: p[0], y: p[1], r: 5, text: '(778, 561)', prefer: ['s', 'se'] }];
      V.marker(svg, 'dot', p[0], p[1], { r: 4, color: 'viz-4' });
      if (k > 0.3) { V.marker(svg, 'dot', q[0], q[1], { r: 6, color: 'c2', halo: true }); items.push({ key: 'b', x: q[0], y: q[1], r: 8, text: '(469, 554)', prefer: ['s', 'sw'] }); }
      V.labels(svg, items);
    },
    function metres(svg, k) {
      var hw = svg.W > 520, w1 = hw ? svg.W * 0.52 : svg.W, h1 = hw ? H - 4 : 138, im = image(svg, 0, 0, w1 - (hw ? 8 : 0), h1);
      var c = court(svg, hw ? w1 + 14 : svg.W / 2 - 62, hw ? 26 : 160, hw ? svg.W - w1 - 20 : 200, hw ? H - 74 : 132);
      [[A, 'viz-4', '25.06, 10.56 m'], [B, 'c2', '25.49, 9.45 m']].forEach(function (p, i) {
        var a = im.at(p[0]), b = c.at(p[0]);
        V.marker(svg, 'dot', a[0], a[1], { r: 5, color: p[1] });
        V.bez(svg, a[0], a[1], a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, { color: p[1], flow: true, vertical: !hw });
        if (k < 0.97) return;
        V.marker(svg, 'dot', b[0], b[1], { r: 5, color: p[1], halo: i === 1 });
        var tx = hw ? c.x0 + 24 : 8, ty = hw ? H - 24 + i * 17 : 200 + i * 20;
        V.marker(svg, 'dot', tx, ty - 4, { r: 4, color: p[1] }); V.text(svg, tx + 10, ty, p[2], { class: 'k-t-strong' });
      });
    },
    function speed(svg, k) {
      var R = M.court.rows.filter(function (r) { return r[0] >= 19 && r[0] <= 21 && r.length === 5; }), t = R.map(function (r) { return r[0]; });
      var sx = T.kalman(t, R.map(function (r) { return r[3]; }), 0.15, 3), sy = T.kalman(t, R.map(function (r) { return r[4]; }), 0.15, 3);
      var s = Math.min((svg.W - 20) / 5.4, 190 / 2.8), ox = (svg.W - 5.4 * s) / 2, X = function (p) { return ox + (p[1] - 7.6) * s; }, Y = function (p) { return 6 + (p[0] - 23.3) * s; }, n = Math.max(1, Math.round(k * (R.length - 1)));
      V.el('line', { x1: ox, x2: ox + (T.W - 7.6) * s, y1: Y([T.L, 0]), y2: Y([T.L, 0]), stroke: 'var(--ink-3)', 'stroke-width': 2 }, svg);
      R.slice(0, n + 1).forEach(function (r) { V.marker(svg, 'ring', X([r[3], r[4]]), Y([r[3], r[4]]), { r: 3.5, color: 'viz-mute' }); });
      V.line(svg, sx.slice(0, n + 1).map(function (v, i) { return [X([v, sy[i]]), Y([v, sy[i]])]; }), { x: function (v) { return v; }, y: function (v) { return v; }, color: 'c1', width: 2.5 });
      var items = [{ key: 'l', x: ox + 4, y: Y([T.L, 0]), r: 2, text: 'Baseline', prefer: ['se', 'ne'], class: 'k-t-muted' }];
      if (k > 0.97) {
        V.vector(svg, X(A), Y(A), X(B), Y(B), { color: 'c2', width: 3 });
        items.push({ key: 'd', x: (X(A) + X(B)) / 2, y: (Y(A) + Y(B)) / 2, r: 10, text: '1.19 m in 0.5 s', prefer: ['se', 'e', 's'] });
      }
      V.labels(svg, items, { box: { x0: 4, x1: svg.W - 4, y0: 2, y1: 204 } });
      var g = V.linear([0, 4], [16, svg.W - 16]);
      [[0, 1, 'Standing', 'viz-2'], [1, 2, 'Between', 'viz-1'], [2, 4, 'Running', 'c2']].forEach(function (b, i) {
        V.el('rect', { x: g(b[0]) + 1, y: 238, width: g(b[1]) - g(b[0]) - 2, height: 14, rx: 3, fill: i === 2 ? V.tint('c2', 35) : 'var(--' + b[3] + ')' }, svg);
        muted(svg, (g(b[0]) + g(b[1])) / 2, 270, b[2], { 'text-anchor': 'middle' });
      });
      V.marker(svg, 'dot', g(2.4 * k), 245, { r: 7, color: 'c2', halo: true });
      V.text(svg, g(2.4 * k), 228, fx(2.4 * k, 1) + ' m/s', { class: 'k-t-strong', 'text-anchor': 'middle' });
    },
    function outcome(svg, k) {
      var w = Math.min(svg.W - 20, 420), x0 = (svg.W - w) / 2, im = image(svg, x0, 6, w, 196);
      body(svg, im, B, 0.5, true);
      var bw = (w - 24) / 4;
      ['Vào', 'Lưới', 'Ngoài', 'Không rõ'].forEach(function (s, i) {
        var on = i === 1 && k > 0.6, x = x0 + i * (bw + 8);
        V.card(svg, x, 222, bw, 44, { r: 8, fill: on ? V.tint('c2', 22) : undefined, stroke: on ? 'var(--c2)' : undefined, width: on ? 2 : 1 });
        V.text(svg, x + bw / 2, 249, s, { class: on ? 'k-t-strong' : '', 'text-anchor': 'middle' });
      });
    },
    function answer(svg, k) {
      var w = svg.W, narrow = w < 460, cols = narrow ? ['type', 'swing', 'speed', 'outcome'] : ['type', 'swing °/s', 'speed m/s', 'depth m', 'outcome'];
      var row = narrow ? ['forehand', '1,480', '2.4', 'net'] : ['forehand', '1,480', '2.4', '1.7', 'net'], cw = (w - 16) / cols.length;
      cols.forEach(function (c, i) { muted(svg, 14 + i * cw, 18, c); });
      [0.25, 1, 0.25].forEach(function (o, r) {
        var y = 28 + r * 30;
        V.card(svg, 8, y, w - 16, 24, { r: 5, fill: r === 1 ? V.tint('c2', 16) : undefined });
        cols.forEach(function (_, i) { if (r === 1) V.text(svg, 14 + i * cw, y + 17, row[i], { class: 'k-t-strong' }); else V.el('rect', { x: 14 + i * cw, y: y + 9, width: cw * 0.5, height: 6, rx: 3, fill: 'var(--viz-1)' }, svg); });
      });
      V.bez(svg, w / 2, 120, w / 2, 150, { vertical: true, color: 'c2', flow: true, head: true });
      V.text(svg, w / 2, 170, 'Compared within each session · 240 strokes', { class: 'k-t-strong', 'text-anchor': 'middle' });
      [['Running', 0.38, 'c2'], ['Standing', 0.18, 'c1']].forEach(function (b, i) {
        var y = 194 + i * 46;
        muted(svg, 14, y, b[0]); V.text(svg, w - 14, y, Math.round(b[1] * 100 * k) + '% missed', { class: 'k-t-strong', 'text-anchor': 'end' });
        V.meter(svg, 14, y + 8, w - 28, 12, b[1] * k, { color: b[2] });
      });
    }
  ];

  /* Người chơi vẽ bằng nét: (x, y) là chỗ chân chạm sân, h chiều cao, act 0…1 độ vung. */
  function person(svg, x, y, h, act, color) {
    var c = color || (act > 0.15 ? 'var(--c2)' : 'var(--viz-4)'), g = V.el('g', { fill: 'none', stroke: c, 'stroke-width': Math.max(1.4, h / 22), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    var hip = y - h * 0.48, neck = y - h * 0.8, a = -0.5 + act * 2.1, hx = x + Math.cos(a) * h * 0.3, hy = neck + h * 0.06 - Math.sin(a) * h * 0.22;
    V.el('path', { d: 'M' + (x - h * 0.13) + ',' + y + 'L' + x + ',' + hip + 'L' + (x + h * 0.13) + ',' + y + 'M' + x + ',' + hip + 'L' + x + ',' + neck + 'M' + (x - h * 0.17) + ',' + (neck + h * 0.2) + 'L' + x + ',' + (neck + h * 0.06) + 'L' + hx + ',' + hy }, g);
    V.el('circle', { cx: x, cy: neck - h * 0.09, r: h * 0.075, fill: c, stroke: 'none' }, g);
    V.el('ellipse', { cx: hx + Math.cos(a) * h * 0.14, cy: hy - Math.sin(a) * h * 0.14, rx: h * 0.1, ry: h * 0.07, transform: 'rotate(' + (-a * 57.3) + ' ' + (hx + Math.cos(a) * h * 0.14) + ' ' + (hy - Math.sin(a) * h * 0.14) + ')' }, g);
  }
  /* Khung hình của iPhone, vạch sân chiếu bằng góc máy thật. */
  function image(svg, x, y, w, h) {
    var s = Math.min(w / 1920, h / 1080), W = 1920 * s, HH = 1080 * s, ox = x + (w - W) / 2, oy = y + (h - HH) / 2;
    V.card(svg, ox, oy, W, HH, { r: 6 });
    var g = V.clip(svg, { x: ox, y: oy, width: W, height: HH }, svg, 6), P = T.CAMERA;
    function at(p) { var q = T.apply(P, p); return [ox + q[0] * s, oy + q[1] * s]; }
    T.LINES.forEach(function (l) {      // chia nhỏ để bỏ phần nằm sau máy
      var pts = [];
      for (var i = 0; i <= 60; i++) { var p = [l[0][0] + (l[1][0] - l[0][0]) * i / 60, l[0][1] + (l[1][1] - l[0][1]) * i / 60]; if (P[2][0] * p[0] + P[2][1] * p[1] + P[2][2] > 0.8) pts.push(at(p)); }
      if (pts.length > 1) V.el('polyline', { points: pts.join(' '), fill: 'none', stroke: 'var(--ink-4)', 'stroke-width': 1.6 }, g);
    });
    return { at: at, s: s, g: g, x: ox, y: oy, w: W, h: HH };
  }
  function body(svg, im, p, act, on) {
    var q = im.at(p), d = T.CAMERA[2][0] * p[0] + T.CAMERA[2][1] * p[1] + T.CAMERA[2][2], h = 1800 * 1.8 / d * im.s;
    person(im.g, q[0], q[1], h, act, on ? 'var(--c2)' : 'var(--viz-4)');
    V.el('rect', { x: q[0] - h * 0.27, y: q[1] - h, width: h * 0.62, height: h, rx: 4, fill: 'none', stroke: on ? 'var(--c2)' : 'var(--viz-4)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, im.g);
  }
  /* Nửa sân phía người chơi, nhìn từ trên, vạch cuối ở dưới. */
  function court(svg, x, y, w, h) {
    var s = Math.min(w / 11.4, h / 16), ox = x + (w - T.W * s) / 2, at = function (p) { return [ox + p[1] * s, y + (p[0] - T.L / 2) * s]; };
    V.el('rect', { x: ox, y: y, width: T.W * s, height: T.L / 2 * s, fill: 'var(--viz-card)' }, svg);
    T.LINES.forEach(function (l) {
      var a = [Math.max(l[0][0], T.L / 2), l[0][1]], b = [l[1][0], l[1][1]]; if (l[1][0] < T.L / 2) return;
      a = at(a); b = at(b); V.el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'var(--ink-4)', 'stroke-width': 1.5 }, svg);
    });
    V.el('line', { x1: ox - 5, x2: ox + T.W * s + 5, y1: y, y2: y, stroke: 'var(--ink-2)', 'stroke-width': 2.5 }, svg);
    V.text(svg, ox - 10, y + 4, 'Net', { class: 'k-t-muted', 'text-anchor': 'end' });
    return { at: at, x0: x };
  }

  var run = 0;
  function draw(k) {
    V.clear(box);
    var svg = V.svg(box, { w: V.innerW(stage, 280, 760), h: H, label: V.ui.text(fig, 'label').textContent });
    DRAW[step](svg, k);
  }
  function go(n) {
    step = n; var id = ++run;
    note.replaceChildren(V.ui.text(fig, 's' + (n + 1)));
    V.tween(0, 1, 900, function (k) { if (id === run) draw(k); });
  }
  Kit.on('step', function (d) { if (d.el.id === 'one-stroke') go(d.index); });
  V.onResize(stage, function () { run++; draw(1); });
  note.replaceChildren(V.ui.text(fig, 's1'));
  draw(1);
  V.hold(note, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return V.ui.text(fig, 's' + i).textContent; }));
});
