/* pages/js/tennis-tracking-homography.js — hình viz-homography: đặt giao điểm vạch trên ảnh, xem mặt sân tính ra lệch bao nhiêu.
   Góc máy thật (T.CAMERA), 12 giao điểm nằm trong hình và không bị lưới che; chỉ độ lệch của tay là mô phỏng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, T = window.TENNIS, fig = document.getElementById('viz-homography');
  if (!fig) return;
  var PTS = T.POINTS.filter(function (p) { var q = T.apply(T.CAMERA, [p[1], p[2]]); return p[0] !== 'Net' && T.CAMERA[2][0] * p[1] + T.CAMERA[2][1] * p[2] + T.CAMERA[2][2] > 0 && q[0] > 0 && q[0] < 1920 && q[1] > 0 && q[1] < 1080; });
  /* Thứ tự đặt: bốn điểm đầu dồn về phía xa, đúng kiểu người mới hay làm (hai vạch, để bốn điểm không thẳng hàng hẳn). */
  var RANK = PTS.map(function (p, i) { return (p[1] < 1 ? (p[2] < 1 || p[2] > 10 ? 0 : 2) : p[1] < 6 ? (p[2] > 5 && p[2] < 6 ? 3 : 1) : 4) * 100 + p[2]; });
  var ORDER = PTS.map(function (_, i) { return i; }).sort(function (a, b) { return RANK[a] - RANK[b]; });
  var SPREAD = [], used = {}; (function () {        // chọn dần điểm xa các điểm đã chọn nhất trên ảnh
    var P = PTS.map(function (p) { return T.apply(T.CAMERA, [p[1], p[2]]); }), cur = ORDER[ORDER.length - 1];
    while (SPREAD.length < PTS.length) { SPREAD.push(cur); used[cur] = 1; var best = -1, bd = -1; P.forEach(function (p, i) { if (used[i]) return; var d = Math.min.apply(null, SPREAD.map(function (j) { return Math.hypot(p[0] - P[j][0], p[1] - P[j][1]); })); if (d > bd) { bd = d; best = i; } }); cur = best; }
  })();
  var PLAYER = [25.49, 9.45], IMG = T.apply(T.CAMERA, PLAYER), st = { n: 4, px: 2, spread: false, off: {}, seed: 5 };
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Spread the points', act: 'spread', pressed: false }, { label: 'Place again', act: 'again' }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Points placed', output: '4', min: 4, max: PTS.length, step: 1, value: 4, attrs: { 'data-n': '' } }),
      V.ui.range({ label: 'Points off by about', output: '2 px', min: 0, max: 10, step: 1, value: 2, attrs: { 'data-px': '' } })]),
      V.ui.readouts([['now', 'Player position off by'], ['med', 'Typical, 300 tries'], ['p95', 'Bad case (p95)']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div'), note = Kit.h('p', { class: 'k-muted', style: 'margin: var(--s2) 0 0' }), scat = null, view;
  stage.appendChild(box);
  V.legend(stage, [{ label: 'True lines', kind: 'line', color: 'ink-4' }, { label: 'Lines from your points', kind: 'line', color: 'c2' }, { label: 'Your points', kind: 'dot', color: 'c1' }]);
  stage.appendChild(note);
  function sel() { return (st.spread ? SPREAD : ORDER).slice(0, st.n); }
  function jitter(r, s) { return [s * T.gauss(r), s * T.gauss(r)]; }
  function shake() { var r = T.rng(st.seed); st.off = {}; PTS.forEach(function (_, i) { st.off[i] = jitter(r, 1); }); st.drag = {}; }
  function tap(i) { if (st.drag[i]) return st.drag[i]; var p = T.apply(T.CAMERA, [PTS[i][1], PTS[i][2]]); return [p[0] + st.off[i][0] * st.px, p[1] + st.off[i][1] * st.px]; }
  function fit(taps, ids) { return T.homography(taps, ids.map(function (i) { return [PTS[i][1], PTS[i][2]]; })); }
  function err(H) { if (!H) return 1e6; var q = T.apply(H, IMG), e = Math.hypot(q[0] - PLAYER[0], q[1] - PLAYER[1]); return e < 1e6 ? e : 1e6; }
  function m(v) { return v > 99 ? '> 99 m' : v.toFixed(2) + ' m'; }

  function live() {        // phần đổi khi kéo một điểm
    var ids = sel(), H = fit(ids.map(tap), ids);
    V.clear(view.warp);
    if (H) {
      var back = T.inv(H);
      T.LINES.forEach(function (l) {
        var a = [], b = [], i, k, p, q;
        for (i = 0; i <= 30; i++) {
          k = i / 30; p = [l[0][0] + (l[1][0] - l[0][0]) * k, l[0][1] + (l[1][1] - l[0][1]) * k];
          if (T.CAMERA[2][0] * p[0] + T.CAMERA[2][1] * p[1] + T.CAMERA[2][2] > 0.8) { q = T.apply(H, T.apply(T.CAMERA, p)); if (isFinite(q[0])) b.push(view.court(q)); }
          if (back) { q = T.apply(back, p); var side = back[2][0] * p[0] + back[2][1] * p[1] + back[2][2], ref = back[2][0] * PLAYER[0] + back[2][1] * PLAYER[1] + back[2][2]; if (side / ref > 0.1) a.push(view.img(q)); }
        }
        [a, b].forEach(function (pts, j) { if (pts.length > 1) V.el('polyline', { points: pts.map(function (v) { return Kit.clamp(v[0], -4000, 4000).toFixed(1) + ',' + Kit.clamp(v[1], -4000, 4000).toFixed(1); }).join(' '), fill: 'none', stroke: 'var(--c2)', 'stroke-width': 1.6 }, j ? view.gc : view.gi); });
      });
      var at = view.court(T.apply(H, IMG));
      V.marker(view.gc, 'dot', at[0], at[1], { r: 5, color: 'c2' });
    }
    fig.querySelector('[data-k=now]').textContent = m(err(H));
    return H;
  }
  function stats() {
    var r = T.rng(77), ids = sel(), E = [];
    for (var i = 0; i < 300; i++) E.push(err(fit(ids.map(function (j) { var p = T.apply(T.CAMERA, [PTS[j][1], PTS[j][2]]), e = jitter(r, st.px); return [p[0] + e[0], p[1] + e[1]]; }), ids)));
    var p95 = T.quantile(E, 0.95);
    fig.querySelector('[data-k=med]').textContent = m(T.quantile(E, 0.5)); fig.querySelector('[data-k=p95]').textContent = m(p95);
    note.replaceChildren(V.ui.text(fig, p95 > 0.5 ? 'bad' : 'good'));
  }
  function points() { return sel().map(function (i) { var p = tap(i); return { id: String(i), x: p[0], y: p[1], color: 'c1', r: 6, drag: true, aria: PTS[i][0] + ' point' }; }); }
  function draw() {
    var w = V.innerW(stage, 280, 760), wide = w > 560, iw = wide ? w * 0.68 : w, s = iw / 1920, ih = 1080 * s, cw = wide ? w - iw - 18 : w, cs = wide ? Math.min(cw / 13.4, ih / 28.5) : Math.min(w / 28.5, 150 / 13.4);
    var H = wide ? ih : ih + 28 + 13.4 * cs;
    V.clear(box);
    var svg = V.svg(box, { w: w, h: Math.round(H), label: V.ui.text(fig, 'label').textContent });
    V.card(svg, 0.5, 0.5, iw - 1, ih - 1, { r: 6 });
    var gi = V.clip(svg, { x: 0, y: 0, width: iw, height: ih }, svg, 6), cy = wide ? 0 : ih + 20, cx = wide ? iw + 18 : 0;
    var gc = V.clip(svg, { x: cx, y: cy, width: cw, height: H - cy }, svg);
    /* rộng: sân đứng, vạch cuối ở dưới; hẹp: sân nằm ngang */
    var ox = cx + (wide ? (cw - T.W * cs) / 2 : (w - 26 * cs) / 2), oy = wide ? 6 : cy + 1.2 * cs;
    view = { img: function (p) { return [p[0] * s, p[1] * s]; }, court: function (p) { return wide ? [ox + p[1] * cs, oy + p[0] * cs] : [ox + p[0] * cs, oy + p[1] * cs]; } };
    T.LINES.forEach(function (l) {
      var a = view.court(l[0]), b = view.court(l[1]); V.el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'var(--ink-4)', 'stroke-width': 1.4 }, gc);
      var pts = []; for (var i = 0; i <= 60; i++) { var p = [l[0][0] + (l[1][0] - l[0][0]) * i / 60, l[0][1] + (l[1][1] - l[0][1]) * i / 60]; if (T.CAMERA[2][0] * p[0] + T.CAMERA[2][1] * p[1] + T.CAMERA[2][2] > 0.8) pts.push(view.img(T.apply(T.CAMERA, p))); }
      if (pts.length > 1) V.el('polyline', { points: pts.join(' '), fill: 'none', stroke: 'var(--ink-4)', 'stroke-width': 1.4 }, gi);
    });
    view.gi = V.el('g', {}, gi); view.gc = V.el('g', {}, gc); view.warp = { all: [view.gi, view.gc] };
    var pi = view.img(IMG), pc = view.court(PLAYER);
    V.marker(gi, 'ring', pi[0], pi[1], { r: 7, color: 'ink' }); V.marker(gc, 'ring', pc[0], pc[1], { r: 8, color: 'ink' });
    V.labels(svg, [{ key: 'p', x: pi[0], y: pi[1], r: 9, text: 'Player', prefer: ['s', 'w'] }], { box: { x0: 4, y0: 4, x1: iw - 4, y1: ih - 4 } });
    scat = V.scatter(svg, points(), { x: V.linear([0, 1920], [0, iw]), y: V.linear([0, 1080], [0, ih]), step: 1, bounds: [[0, 1920], [0, 1080]],
      onMove: function (id, x, y) { st.drag[id] = [x, y]; scat.update(points()); live(); } });
    live();
  }
  var clear = V.clear; V = Object.assign({}, V, { clear: function (n) { return n && n.all ? n.all.forEach(clear) : clear(n); } });
  shake();
  V.bind(fig.querySelector('[data-n]'), function (v) { st.n = v; if (view) { draw(); stats(); } }, { fmt: String });
  V.bind(fig.querySelector('[data-px]'), function (v) { st.px = v; st.drag = {}; if (view) { draw(); stats(); } }, { fmt: function (v) { return v + ' px'; } });
  fig.querySelector('[data-act=again]').addEventListener('click', function () { st.seed++; shake(); draw(); });
  fig.querySelector('[data-act=spread]').addEventListener('click', function (e) { st.spread = !st.spread; e.currentTarget.setAttribute('aria-pressed', String(st.spread)); st.drag = {}; draw(); stats(); });
  V.onResize(stage, draw);
  if (!view) draw();
  stats();
  V.hold(note, ['bad', 'good'].map(function (k) { return V.ui.text(fig, k).textContent; }));
});
