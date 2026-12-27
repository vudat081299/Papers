/* Trò chơi lặp lại: sáu chiến lược, vòng tròn 40 lần lặp (hạt giống cố định), rồi 50 thế hệ sinh sôi theo điểm. C–C 3/3, D–D 1/1, D–C 5/0. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'lab-ipd');
  if (!H) return;
  var V = H.V, PAY = { CC: [3, 3], CD: [0, 5], DC: [5, 0], DD: [1, 1] }, REPS = 40, GENS = 50;
  function last(a) { return a[a.length - 1]; }
  var S = [
    ['ALLC', function () { return 'C'; }], ['ALLD', function () { return 'D'; }],
    ['TFT', function (me, op) { return op.length ? last(op) : 'C'; }],
    ['TF2T', function (me, op) { var n = op.length; return n >= 2 && op[n - 1] === 'D' && op[n - 2] === 'D' ? 'D' : 'C'; }],
    ['GRIM', function (me, op) { return op.indexOf('D') >= 0 ? 'D' : 'C'; }],
    ['JOSS', function (me, op, rnd) { var b = op.length ? last(op) : 'C'; return rnd() < 0.1 ? 'D' : b; }]
  ], COL = ['c5', 'c2', 'c1', 'viz-2', 'c3', 'c4'], NAME = S.map(function (s) { return H.say(s[0]); });
  function flip(m) { return m === 'C' ? 'D' : 'C'; }
  function match(a, b, n, noise, rnd) {
    var ha = [], hb = [], sa = 0, sb = 0;
    for (var i = 0; i < n; i++) {
      var x = a(ha, hb, rnd), y = b(hb, ha, rnd);
      if (noise && rnd() < noise) x = flip(x);
      if (noise && rnd() < noise) y = flip(y);
      sa += PAY[x + y][0]; sb += PAY[x + y][1]; ha.push(x); hb.push(y);
    }
    return [sa / n, sb / n];
  }
  function matrix(n, noise) {
    var s = 12345, M = S.map(function () { return S.map(function () { return 0; }); });
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    for (var rep = 0; rep < REPS; rep++) for (var i = 0; i < S.length; i++) for (var j = i; j < S.length; j++) {
      var r = match(S[i][1], S[j][1], n, noise, rnd);
      M[i][j] += r[0] / REPS;
      if (i !== j) M[j][i] += r[1] / REPS;
    }
    return M;
  }
  function fit(M, x) { return M.map(function (row) { return V.dot(row, x); }); }
  function ecology(M) {
    var x = S.map(function () { return 1 / S.length; }), hist = [x];
    for (var g = 0; g < GENS; g++) { var f = fit(M, x), avg = V.dot(x, f); x = x.map(function (v, i) { return v * f[i] / avg; }); hist.push(x); }
    return hist;
  }
  var rounds = H.choice('Rounds together', 'rounds', [[1, '1'], [3, '3'], [10, '10'], [50, '50'], [200, '200']], 200, all);
  var noise = H.choice('Mistakes', 'noise', [[0, '0%'], [2, '2%'], [5, '5%'], [10, '10%']], 0, all), cache = {}, now;
  V.ui(H.fig, { ui: [V.ui.controls([rounds.el, noise.el]), H.note()] });
  var rank = H.chart(function (W, box) {
    if (!now) return;
    var rh = 26, svg = H.svg(box, W, 26 + rh * S.length, H.say('rank')), L = 142, x = V.linear([0, 5], [L, W - 48]);
    V.text(svg, 4, 14, H.say('rank'), { class: 'k-t-muted' });
    now.order.forEach(function (i, k) {
      var y = 24 + k * rh;
      V.text(svg, L - 8, y + 14, NAME[i], { 'text-anchor': 'end' });
      V.el('rect', { x: L, y: y + 2, width: x(5) - L, height: 16, rx: 4, class: 'k-track' }, svg);
      V.el('rect', { x: L, y: y + 2, width: Math.max(1, x(now.score[i]) - L), height: 16, rx: 4, fill: V.css(COL[i]) }, svg);
      V.text(svg, x(5) + 8, y + 14, H.num(now.score[i], 2), { class: 'k-t-mono' });
    });
  });
  var eco = H.chart(function (W, box) {
    if (!now) return;
    var svg = H.svg(box, W, 260, H.say('y')), fr = V.frame(svg, { m: { l: 48, r: 10, t: 26, b: 38 } }), x = V.linear([0, GENS], [fr.x0, fr.x1]), y = V.linear([0, 1], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xTicks: [0, 10, 20, 30, 40, 50], yTicks: [0, .25, .5, .75, 1], fmtY: function (v) { return H.num(v * 100) + '%'; }, xLabel: H.say('x') });
    V.text(svg, fr.x0, 14, H.say('y'), { class: 'k-t-muted' });
    var base = now.hist.map(function () { return 0; });
    S.forEach(function (s, i) {
      var top = now.hist.map(function (h, g) { return [g, base[g] + h[i]]; }), bot = base.map(function (b, g) { return [g, b]; }).reverse();
      V.el('path', { d: V.path(top.concat(bot), x, y) + 'Z', fill: V.css(COL[i]), opacity: .88, stroke: 'var(--viz-bg)', 'stroke-width': .8 }, svg);
      base = top.map(function (p) { return p[1]; });
    });
  });
  V.legend(H.stage, S.map(function (s, i) { return { label: NAME[i], kind: 'square', color: COL[i] }; }));
  function all() {
    var key = rounds.get() + '/' + noise.get();
    if (!cache[key]) {
      var M = matrix(rounds.get(), noise.get() / 100), score = fit(M, S.map(function () { return 1 / S.length; }));
      cache[key] = { score: score, hist: ecology(M), order: H.seq(0, S.length - 1).sort(function (a, b) { return score[b] - score[a]; }) };
    }
    now = cache[key];
    var end = last(now.hist), d = V.argmax(end);
    H.put('note', H.say('note', { w: NAME[now.order[0]], d: NAME[d], p: H.pct(end[d], 0), l: H.pct(end[1], 1) }));
    rank(); eco();
  }
  all();
});
