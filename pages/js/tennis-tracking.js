/* js/tennis-tracking.js — sáu hình của pages/tennis-tracking.html. Số đo thật: tennis-tracking-measured.js (window.TENNIS_MEASURED).
   Riêng hình khớp giờ (viz-sync) dùng chuỗi cú dựng sẵn.
   Lời giải thích của hình ở ../data/tennis-tracking.json; ở đây chỉ có nhãn, trục, readout. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, M = window.TENNIS_MEASURED;
  /* Bề rộng thật của stage: viewBox = px màn hình nên chữ SVG luôn đúng cỡ. */
  function inner(stage) { var c = getComputedStyle(stage); return Math.max(240, Math.round(stage.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight))); }
  function item(cls, color, text) { return h('li', null, [h('span', { class: 'k-swatch k-swatch--' + cls, style: '--c: ' + color }), text]); }
  function legend(items) { return h('ul', { class: 'k-legend', style: 'margin-top: var(--s2)' }, items); }
  function pct(v) { return (v * 100).toFixed(1) + '%'; }

  /* 1. Ngưỡng tìm cú: recall / precision ở 5 ngưỡng đã đo; nút bật kết quả sau model lọc. */
  (function (fig) {
    if (!fig) return;
    var N = 465, TH = M.threshold, st = { i: 1, filter: false };
    V.ui(fig, {
      head: V.ui.btns([{ label: 'Add model filter', act: 'filter', pressed: false }]),
      ui: [V.ui.controls([V.ui.range({ label: 'Threshold', output: '400 °/s', min: 0, max: TH.length - 1, step: 1, value: 1, attrs: { 'data-th': '' } })]),
        V.ui.readouts([['found', 'Strokes found'], ['alerts', 'Alerts'], ['prec', 'Alerts that are strokes']])]
    });
    var stage = fig.querySelector('[data-stage]'), btn = fig.querySelector('[data-act=filter]'), ctl;
    function k(name, v) { fig.querySelector('[data-k=' + name + ']').textContent = v; }
    function draw() {
      var c = V.colors(), w = inner(stage), cur = st.filter ? M.filtered : TH[st.i];
      V.clear(stage);
      var svg = V.svg(stage, { w: w, h: 280, label: 'Strokes found and share of correct alerts versus detection threshold' });
      var f = V.frame(svg, { m: { t: 16, r: 18, b: 44, l: 50 } });
      var x = V.linear([250, 850], [f.x0, f.x1]), y = V.linear([0, 100], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xTicks: [300, 400, 500, 600, 800], yTicks: [0, 25, 50, 75, 100], fmtY: function (v) { return v + '%'; }, xLabel: 'Wrist rotation threshold (°/s)' });
      V.el('line', { x1: x(cur[0]), x2: x(cur[0]), y1: f.y0, y2: f.y1, stroke: c.ink3, 'stroke-dasharray': '4 4' }, svg);
      var rec = TH.map(function (r) { return [r[0], r[1] / N * 100]; }), pre = TH.map(function (r) { return [r[0], r[1] / r[2] * 100]; });
      V.line(svg, rec, { x: x, y: y, color: c.c1 });
      V.line(svg, pre, { x: x, y: y, color: c.c2 });
      [[rec, c.c1], [pre, c.c2]].forEach(function (s) { s[0].forEach(function (p, i) { V.circle(svg, x(p[0]), y(p[1]), { r: !st.filter && i === st.i ? 7 : 4, color: s[1] }); }); });
      if (st.filter) {
        [[cur[1] / N, c.c1], [cur[1] / cur[2], c.c2]].forEach(function (s) {
          var X = x(cur[0]), Y = y(s[0] * 100);
          V.el('path', { d: 'M' + X + ',' + (Y - 9) + 'l9,9l-9,9l-9,-9Z', fill: s[1], stroke: c.surface, 'stroke-width': 2 }, svg);
        });
      }
      var items = [item('line', c.c1, 'Strokes found'), item('line', c.c2, 'Alerts that are strokes')];
      if (st.filter) items.push(h('li', null, '◆ with model filter'));
      stage.appendChild(legend(items));
      k('found', cur[1] + ' / ' + N + ' (' + pct(cur[1] / N) + ')'); k('alerts', cur[2].toLocaleString('en-US')); k('prec', pct(cur[1] / cur[2]));
    }
    function setFilter(on) { st.filter = on; btn.setAttribute('aria-pressed', String(on)); }
    ctl = V.bind(fig.querySelector('[data-th]'), function (v) { st.i = v; if (st.filter && v !== 1) setFilter(false); draw(); }, { fmt: function (v) { return TH[v][0] + ' °/s'; } });
    btn.addEventListener('click', function () { setFilter(!st.filter); if (st.filter) ctl.set(1); else draw(); });
    V.onResize(stage, draw);
    V.onTheme(draw);
  })(document.getElementById('viz-threshold'));

  /* 2. Ba máy, bảy bước: stepper #system-steps tô khối đang làm việc. */
  (function (fig) {
    if (!fig) return;
    var COLS = [
      ['Apple Watch', '--c2', [['Session start', '1'], ['Motion sensor', '100 Hz', '2 3'], ['Local file', '3'], ['Send queue', '3 4']]],
      ['iPhone', '--c1', [['Session setup', '1'], ['Camera', '1080p60', '2 3'], ['Session folder', '3 4'], ['Clock sync + models', '5'], ['Review screen', 'web if signed in', '6']]],
      ['Mac', '--c4', [['Labels + EDA', '7'], ['Training', 'Python', '7'], ['Core ML file', '7']]]
    ];
    var root = h('div', { class: 'k-arch k-arch--cols', style: 'align-items: start' }, COLS.map(function (c) {
      var kids = [h('p', { class: 'k-arch__title' }, c[0])];
      c[2].forEach(function (b, i) {
        if (i) kids.push(h('span', { class: 'k-arch__arrow', 'aria-hidden': 'true' }));
        kids.push(h('div', { class: 'k-arch__box', 'data-step': b[b.length - 1], style: '--c: var(' + c[1] + ')' }, [h('b', null, b[0]), b.length > 2 ? h('span', { class: 'k-arch__shape' }, b[1]) : null]));
      });
      return h('div', { class: 'k-arch__col' }, kids);
    }));
    fig.querySelector('[data-stage]').appendChild(root);
    function paint(n) { Kit.$$('[data-step]', root).forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-step').split(' ').indexOf(String(n)) >= 0); }); }
    Kit.on('step', function (d) { if (d.el.id === 'system-steps') paint(d.index + 1); });
    paint(1);
  })(document.getElementById('viz-system'));

  /* 3. Vị trí trên sân: chuẩn (hai camera) và một iPhone, mỗi 0.2 giây. Gốc toạ độ ở góc sân, x dọc sân, y ngang sân. */
  (function (fig) {
    if (!fig) return;
    var D = M.court, R = D.rows, L = 23.77, W = 10.97, i = 0;
    V.ui(fig, {
      ui: [V.ui.controls([V.ui.range({ label: 'Time', output: '0.0 s', min: 0, max: R.length - 1, step: 1, value: 0, attrs: { 'data-time': '' } })]),
        V.ui.readouts([['err', 'Error now'], ['med', 'Median error'], ['seen', 'Player in view']])]
    });
    var stage = fig.querySelector('[data-stage]'), box = h('div'), note = h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' });
    stage.appendChild(box); stage.appendChild(note);
    function err(r) { return Math.hypot(r[1] - r[3], r[2] - r[4]); }
    function k(name, v) { fig.querySelector('[data-k=' + name + ']').textContent = v; }
    var both = R.filter(function (r) { return r.length === 5; });
    var e = both.map(err).sort(function (a, b) { return a - b; });
    k('med', e[Math.floor(e.length / 2)].toFixed(2) + ' m'); k('seen', Math.round(D.seen * 100) + '%');
    function draw() {
      var c = V.colors(), w = Math.min(inner(stage), 640), X0 = 11, X1 = 31.5, Y0 = -2.5, Y1 = 15.6, s = w / (X1 - X0);
      V.clear(box);
      var svg = V.svg(box, { w: w, h: Math.round((Y1 - Y0) * s), label: 'Half a tennis court from above: reference position and position from one iPhone' });
      svg.style.maxWidth = '640px';
      function px(x) { return (x - X0) * s; } function py(y) { return (y - Y0) * s; }
      function seg(a, b, o, to) { V.el('line', Object.assign({ x1: px(a[0]), y1: py(a[1]), x2: px(b[0]), y2: py(b[1]), stroke: c.ink4, 'stroke-width': 1.5 }, o || {}), to || svg); }
      V.el('rect', { x: px(L / 2), y: py(0), width: (L / 2) * s, height: W * s, fill: c.surface2 }, svg);
      [0, 1.372, W - 1.372, W].forEach(function (y) { seg([L / 2, y], [L, y]); });
      seg([L, 0], [L, W]); seg([L / 2 + 6.4, 1.372], [L / 2 + 6.4, W - 1.372]); seg([L / 2, W / 2], [L / 2 + 6.4, W / 2]);
      seg([L / 2, -0.9], [L / 2, W + 0.9], { stroke: c.ink2, 'stroke-width': 3 });
      V.text(svg, px(L / 2) + 6, py(-1), 'Net', { class: 'k-t-muted' });
      V.text(svg, px(L) - 6, py(W) + 15, 'Baseline', { class: 'k-t-muted', 'text-anchor': 'end' });
      var view = V.clip(svg, { x0: 0, x1: svg.W, y0: svg.H, y1: 0, w: svg.W, h: svg.H });
      D.fov.forEach(function (a) { seg(D.camera, [D.camera[0] + 30 * Math.cos(a), D.camera[1] + 30 * Math.sin(a)], { stroke: c.c1, 'stroke-dasharray': '5 5', 'stroke-width': 1 }, view); });
      V.el('rect', { x: px(D.camera[0]) - 6, y: py(D.camera[1]) - 6, width: 12, height: 12, rx: 3, fill: c.c1 }, svg);
      V.text(svg, Math.min(px(D.camera[0]) + 10, svg.W - 24), py(D.camera[1]) + 22, 'iPhone', { 'text-anchor': 'middle' });
      var r = R[i];
      [[1, c.ink3, '3 3'], [3, c.c1, null]].forEach(function (t) {     // vệt 2 giây gần nhất
        V.line(svg, R.slice(Math.max(0, i - 10), i + 1).map(function (q) { return q.length > t[0] ? [q[t[0]], q[t[0] + 1]] : [NaN, NaN]; }), { x: px, y: py, color: t[1], width: 1.5, dash: t[2] });
      });
      if (r.length > 1) V.el('circle', { cx: px(r[1]), cy: py(r[2]), r: 9, fill: 'none', stroke: c.ink, 'stroke-width': 2 }, svg);
      if (r.length === 5) V.circle(svg, px(r[3]), py(r[4]), { r: 5, color: c.c1 });
      k('err', r.length === 5 ? err(r).toFixed(2) + ' m' : '—');
      note.textContent = ''; note.appendChild(V.ui.text(fig, r.length === 5 ? 'in' : r.length > 1 ? 'out' : 'noref'));
    }
    V.bind(fig.querySelector('[data-time]'), function (v) { i = v; draw(); }, { fmt: function (v) { return R[v][0].toFixed(1) + ' s'; } });
    V.onResize(stage, draw);
    V.onTheme(draw);
  })(document.getElementById('viz-court'));

  /* 4. Tốc độ xoay cổ tay theo thời gian, 6 loại cú: trung vị; một loại thì thêm vùng 25–75%. */
  (function (fig) {
    if (!fig) return;
    var S = M.strokes, names = Object.keys(S.cls), ORDER = [0, 5, 1, 3, 4, 2], on = { 'Forehand': true, 'Forehand volley': true, 'Smash': true, 'Serve': true };
    V.ui(fig, { ui: V.ui.controls([V.ui.btns(names.map(function (n) { return { label: n, pressed: !!on[n], attrs: { 'data-cls': n } }; }))]) });
    var stage = fig.querySelector('[data-stage]');
    function color(n) { return V.series(ORDER[names.indexOf(n)]); }   // các loại bật sẵn mang màu khác hẳn nhau
    function draw() {
      var list = names.filter(function (n) { return on[n]; });
      V.clear(stage);
      var svg = V.svg(stage, { w: inner(stage), h: 300, label: 'Median wrist rotation speed over time for ' + (list.join(', ') || 'no stroke') });
      var f = V.frame(svg, { m: { t: 26, r: 14, b: 44, l: 50 } });
      var x = V.linear([-0.75, 0.75], [f.x0, f.x1]), y = V.linear([0, 2000], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xTicks: [-0.5, 0, 0.5], yTicks: [0, 500, 1000, 1500, 2000], fmtY: function (v) { return v.toLocaleString('en-US'); }, xLabel: 'Time from window centre (s)' });
      V.text(svg, 4, 14, 'Wrist rotation (°/s)', { class: 'k-t-muted' });
      var pts = function (a) { return a.map(function (v, i) { return [S.t[i], v]; }); };
      if (list.length === 1) {
        var q = S.cls[list[0]];
        V.el('path', { d: V.path(pts(q.q3), x, y) + V.path(pts(q.q1).reverse(), x, y).replace('M', 'L') + 'Z', fill: color(list[0]), 'fill-opacity': 0.18 }, svg);
      }
      list.forEach(function (n) { V.line(svg, pts(S.cls[n].med), { x: x, y: y, color: color(n), width: 2.5, label: n }); });
      stage.appendChild(legend(list.map(function (n) { return item('line', color(n), n); })));
    }
    Kit.$$('[data-cls]', fig).forEach(function (b) {
      b.addEventListener('click', function () { var n = b.getAttribute('data-cls'); on[n] = !on[n]; b.setAttribute('aria-pressed', String(on[n])); draw(); });
    });
    draw();
    V.onResize(stage, draw);
    V.onTheme(draw);
  })(document.getElementById('viz-strokes'));

  /* 5. Giảm khung hình: vạch là khung được xem trong 10 giây có hai cú; số khung tính cho hai giờ, 60 hình/giây. */
  (function (fig) {
    if (!fig) return;
    var S = M.sampling.slice().reverse(), SH = M.strokeShare, PF = [10, 30, 60], TOTAL = 7200 * 60, HITS = [3.1, 7.4], st = { pos: 2, win: 0, pf: 1 };
    function group(name, label, vals, cur, unit) {
      return ['div.k-btns', { role: 'group', 'aria-label': label }].concat(vals.map(function (v, i) {
        return ['button.k-btn.k-btn--sm', { type: 'button', 'data-set': name, 'data-i': i, 'aria-pressed': String(i === cur) }, v + unit];
      }));
    }
    V.ui(fig, {
      ui: [V.ui.controls([V.ui.range({ label: 'Position', output: '2 fps', min: 0, max: S.length - 1, step: 1, value: 2, attrs: { 'data-pos': '' } }),
        group('pf', 'Stroke frame rate', PF, 1, ' fps'), group('win', 'Window around each stroke', SH.map(function (r) { return '±' + r[0]; }), 0, ' s')]),
        V.ui.readouts([['n', 'Frames in 2 hours'], ['share', 'Share of all frames'], ['med', 'Position error, median'], ['p95', 'Position error, p95']])]
    });
    var stage = fig.querySelector('[data-stage]');
    function k(name, v) { fig.querySelector('[data-k=' + name + ']').textContent = v; }
    function draw() {
      var c = V.colors(), w = inner(stage), fps = S[st.pos][0], win = SH[st.win][0], pf = PF[st.pf];
      var nPos = 7200 * fps, nHit = Math.round(7200 * SH[st.win][1] * pf), n = nPos + nHit;
      V.clear(stage);
      var svg = V.svg(stage, { w: w, h: 214, label: 'Frames analysed in a 10 second example, and share of all frames over two hours' });
      var x = V.linear([0, 10], [10, w - 10]), t;
      HITS.forEach(function (h) { V.el('rect', { x: x(h - win), y: 24, width: x(h + win) - x(h - win), height: 116, fill: c.c2, 'fill-opacity': 0.14 }, svg); });
      function row(y, label, times, color, wd) {
        V.text(svg, 10, y - 5, label, { class: 'k-t-muted' });
        times.forEach(function (a) { V.el('line', { x1: x(a), x2: x(a), y1: y, y2: y + 24, stroke: color, 'stroke-width': wd }, svg); });
      }
      var a = [], b = [];
      for (t = 0; t <= 10 + 1e-6; t += 1 / fps) a.push(t);
      HITS.forEach(function (h) { for (var u = h - win; u <= h + win + 1e-6; u += 1 / pf) b.push(u); });
      row(46, 'Position frames, 10 s example', a, c.c1, 2);
      row(100, 'Stroke frames', b, c.c2, 1);
      V.text(svg, 10, 170, 'Two hours: ' + TOTAL.toLocaleString('en-US') + ' recorded frames', { class: 'k-t-muted' });
      var W = w - 20;
      V.el('rect', { x: 10, y: 180, width: W, height: 24, rx: 4, fill: c.surface2, stroke: c.line }, svg);
      V.el('rect', { x: 10, y: 180, width: Math.max(1, W * nPos / TOTAL), height: 24, fill: c.c1 }, svg);
      V.el('rect', { x: 10 + W * nPos / TOTAL, y: 180, width: Math.max(1, W * nHit / TOTAL), height: 24, fill: c.c2 }, svg);
      stage.appendChild(legend([item('line', c.c1, 'Position'), item('line', c.c2, 'Strokes')]));
      k('n', n.toLocaleString('en-US')); k('share', pct(n / TOTAL)); k('med', S[st.pos][1].toFixed(2) + ' m'); k('p95', S[st.pos][2].toFixed(2) + ' m');
    }
    Kit.$$('[data-set]', fig).forEach(function (b) {
      b.addEventListener('click', function () {
        var g = b.getAttribute('data-set'); st[g] = +b.getAttribute('data-i');
        Kit.$$('[data-set=' + g + ']', fig).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        draw();
      });
    });
    V.bind(fig.querySelector('[data-pos]'), function (v) { st.pos = v; draw(); }, { fmt: function (v) { return S[v][0] + ' fps'; } });
    V.onResize(stage, draw);
    V.onTheme(draw);
  })(document.getElementById('viz-frames'));

  /* 6. Khớp giờ bằng chuỗi cú: chuỗi dựng sẵn, lệch 3.2 s; đếm số cú trùng (< 0.15 s) ở mọi độ trượt. */
  (function (fig) {
    if (!fig) return;
    var OFF = 3.2, TOL = 0.15, MAX = 8;
    var VID = [4, 9.3, 12.1, 18.6, 21.2, 27.9, 33.5, 36, 42.7, 45.4, 51.8, 57.1];
    var JIT = [0.03, -0.02, 0.05, 0.01, -0.04, 0.02, -0.03, 0.06, 0, -0.05, 0.04, 0.02];
    var WATCH = VID.map(function (v, i) { return v - OFF + JIT[i]; }).concat([3.4, 13.1, 26.3, 37.9, 50.6]);
    function pairs(s) { return VID.map(function (v) { var m = WATCH.filter(function (a) { return Math.abs(a + s - v) < TOL; }); return m.length ? [v, m[0] + s] : null; }).filter(Boolean); }
    var CURVE = []; for (var q = 0; q <= MAX * 20; q++) CURVE.push([q / 20, pairs(q / 20).length]);
    V.ui(fig, {
      head: V.ui.btns([{ label: 'Find best shift', act: 'best' }]),
      ui: [V.ui.controls([V.ui.range({ label: 'Shift Watch data by', output: '0.00 s', min: 0, max: MAX, step: 0.05, value: 0, attrs: { 'data-shift': '' } })]),
        V.ui.readouts([['match', 'Strokes lined up'], ['best', 'Best so far']])]
    });
    var stage = fig.querySelector('[data-stage]'), cur = 0, best = 0;
    function draw() {
      var c = V.colors(), w = inner(stage), P = pairs(cur);
      best = Math.max(best, P.length);
      V.clear(stage);
      var svg = V.svg(stage, { w: w, h: 290, label: 'Video strokes and Watch peaks on one timeline, and number of matches for every shift' });
      var x = V.linear([0, 62], [10, w - 10]);
      V.text(svg, 10, 14, 'Strokes seen in video', { class: 'k-t-muted' });
      V.text(svg, 10, 112, 'Peaks on Watch, shifted', { class: 'k-t-muted' });
      [[34, c.c1], [88, c.c2]].forEach(function (r) { V.el('line', { x1: 10, x2: w - 10, y1: r[0], y2: r[0], stroke: c.line }, svg); });
      P.forEach(function (p) { V.el('line', { x1: x(p[0]), y1: 34, x2: x(p[1]), y2: 88, stroke: c.ink3, 'stroke-width': 1.5 }, svg); });
      VID.forEach(function (v) { V.circle(svg, x(v), 34, { r: 5, color: c.c1 }); });
      WATCH.forEach(function (a) { if (a + cur <= 62) V.circle(svg, x(a + cur), 88, { r: 5, color: c.c2 }); });
      var f = { x0: 34, x1: w - 14, y0: 250, y1: 146, w: w - 48, h: 104 }, fx = V.linear([0, MAX], [f.x0, f.x1]), fy = V.linear([0, 12], [f.y0, f.y1]);
      V.axes(svg, { x: fx, y: fy, frame: f, xTicks: [0, 2, 4, 6, 8], yTicks: [0, 6, 12], xLabel: 'Shift (s)' });
      V.text(svg, f.x0, 138, 'Strokes lined up at each shift', { class: 'k-t-muted' });
      V.line(svg, CURVE.filter(function (p) { return p[0] <= cur + 1e-9; }), { x: fx, y: fy, color: c.c1 });
      V.circle(svg, fx(cur), fy(P.length), { r: 5, color: c.c1 });
      fig.querySelector('[data-k=match]').textContent = P.length + ' / ' + VID.length;
      fig.querySelector('[data-k=best]').textContent = best + ' / ' + VID.length;
    }
    var ctl = V.bind(fig.querySelector('[data-shift]'), function (v) { cur = v; draw(); }, { fmt: function (v) { return v.toFixed(2) + ' s'; } });
    fig.querySelector('[data-act=best]').addEventListener('click', function () {
      var top = Math.max.apply(null, CURVE.map(function (p) { return p[1]; })), hit = CURVE.filter(function (p) { return p[1] === top; });
      ctl.set(hit[Math.floor(hit.length / 2)][0]);
    });
    V.onResize(stage, draw);
    V.onTheme(draw);
  })(document.getElementById('viz-sync'));
});
