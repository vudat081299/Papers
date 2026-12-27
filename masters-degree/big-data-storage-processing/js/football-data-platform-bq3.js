/* masters-degree/big-data-storage-processing/js/football-data-platform-bq3.js — hình viz-bq3: Man City 1–3 Leicester phát lại theo phút, nhìn từ City. Dương = Leicester lấn sân hơn mức thường của cặp đấu.
   Cột: 5 phút qua. Đường: 15 phút qua. Vàng: cột ≥ 10. Đỏ: cột ≥ 10 và đường ≥ 20 (docs/bq.md, BQ3). */
FDP.figure('viz-bq3', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, M = D.match.minutes, at = 90, run = null;
  var EVENTS = [3, 20, 48, 60, 73, 81, 87], goals = [], a = 0, b = 0;
  M.forEach(function (r) { a += r[7]; b += r[8]; if (r[7] || r[8]) goals.push({ m: r[1], s: a + '–' + b, them: r[8] > 0 }); });
  var red = M.filter(function (r) { return r[6] === 2; })[0][1], box = h('div'), note = h('p', { class: 'fdp-note', 'aria-live': 'polite' });
  var score = h('span', { class: 'fdp-score__n' }), light = h('span', { class: 'fdp-light' });
  ctx.stage.append(h('div', { class: 'fdp-score' }, [score, light]), box, note);
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Play', act: 'play' }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Phút', output: '90', min: 1, max: 90, step: 1, value: 90 })]),
      V.ui.btns(goals.filter(function (g) { return g.them; }).map(function (g) { return { label: g.m + "' · bàn " + g.s, attrs: { 'data-go': g.m } }; }).concat([{ label: red + "' · đỏ", attrs: { 'data-go': red } }, { label: 'Xem ' + D.match.red.length + ' đường chuyền trước lúc đỏ', act: 'drill', ghost: true }]))]
  });
  var W = 0, X, Y, live = null;
  function draw() {
    var w = V.innerW(box, 280, 720), H = w < 480 ? 300 : 330, gap = 12, x0 = 22, bw = (w - x0 - gap - 4) / 90;
    W = w; V.clear(box);
    X = function (m) { return x0 + (m - 1) * bw + (m > 45 ? gap : 0); };
    Y = V.linear([-38, 30], [H - 24, 44]);
    var svg = V.svg(box, { w: w, h: H, minFont: true, label: 'Đỏ ở phút ' + red + '; bàn thua: ' + goals.filter(function (g) { return g.them; }).map(function (g) { return g.m; }).join(', ') });
    [1, 46].forEach(function (m) { V.region(svg, [m, m + 14], { x: V.linear([m, m + 14], [X(m), X(m) + 14 * bw]), frame: { x0: x0, x1: w, y0: H - 24, y1: 44, w: w, h: H - 68 }, hatch: true, opacity: .4 }); });
    [[10, 'cột chạm đây: vàng', 'cột tới đây: vàng'], [20, 'đường chạm đây nữa: đỏ', 'đường tới đây: đỏ']].forEach(function (t) {
      V.el('line', { x1: x0, x2: w - 4, y1: Y(t[0]), y2: Y(t[0]), stroke: t[0] === 10 ? 'var(--c4)' : 'var(--c2)', 'stroke-width': 1.25, 'stroke-dasharray': '5 4' }, svg);
      V.text(svg, X(16), Y(t[0]) - 5, w < 480 ? t[2] : t[1], { class: 'k-t-muted k-t-halo' });
    });
    V.el('line', { x1: x0, x2: w - 4, y1: Y(0), y2: Y(0), stroke: 'var(--ink-3)', 'stroke-width': 1.25 }, svg);
    [[(Y(0) + 44) / 2, 'Leicester lấn sân →'], [(Y(0) + H - 24) / 2, '← City lấn sân']].forEach(function (t) { V.text(svg, 0, 0, t[1], { class: 'k-t-strong', 'text-anchor': 'middle', transform: 'translate(13 ' + t[0] + ') rotate(-90)' }); });
    [1, 15, 30, 45, 60, 75, 90].forEach(function (m) { V.text(svg, X(m) + bw / 2, H - 7, m + "'", { class: 'k-t-muted', 'text-anchor': m === 90 ? 'end' : 'middle' }); });
    var g = V.el('g', null, svg), line = [];
    live = M.map(function (r) {
      var o = [], m = r[1];
      if (r[4] != null) {
        var y1 = Y(Math.max(0, r[4])), y2 = Y(Math.min(0, r[4]));
        o.push(V.el('rect', { x: X(m) + bw * .12, y: y1, width: bw * .76, height: Math.max(1, y2 - y1), fill: r[6] === 2 ? 'var(--c2)' : r[6] ? null : 'var(--viz-mute)', class: r[6] === 1 ? 'fdp-yellow' : null }, g));
      }
      if (r[5] != null) line.push([m, r[5]]);
      return o;
    });
    [1, 2].forEach(function (p) {
      var pts = line.filter(function (q) { return p === 1 ? q[0] <= 45 : q[0] > 45; });
      for (var i = 1; i < pts.length; i++) live[pts[i][0] - 1].push(V.el('line', { x1: X(pts[i - 1][0]) + bw / 2, y1: Y(pts[i - 1][1]), x2: X(pts[i][0]) + bw / 2, y2: Y(pts[i][1]), stroke: 'var(--ink)', 'stroke-width': 2.25, 'stroke-linecap': 'round' }, svg));
    });
    goals.forEach(function (q) {
      var x = X(q.m) + bw / 2, o = V.el('g', null, svg);
      V.el('line', { x1: x, x2: x, y1: 34, y2: Y(0), stroke: q.them ? 'var(--ink)' : 'var(--viz-axis)', 'stroke-width': 1.25, 'stroke-dasharray': '2 3' }, o);
      V.marker(o, q.them ? 'ring' : 'dot', x, 30, { r: 6, color: q.them ? 'ink' : 'viz-axis' });
      V.text(o, Kit.clamp(x, 14, w - 14), 16, q.s, { class: q.them ? 'k-t-strong' : 'k-t-muted', 'text-anchor': 'middle' });
      live[q.m - 1].push(o);
    });
    var rx = X(red) + bw / 2, ro = V.el('g', null, svg), ry = Y(M[red - 1][4]);
    V.halo(ro, rx, ry, { r: 6, color: 'c2' });
    V.text(ro, rx - 12, Y(26.5), 'Phút ' + red + ': đỏ', { class: 'k-t-strong k-t-halo', 'text-anchor': 'end' });
    live[red - 1].push(ro);
    live.now = V.el('line', { y1: 40, y2: H - 24, stroke: 'var(--c3)', 'stroke-width': 1.5 }, svg);
    show();
  }
  function show() {
    live.forEach(function (o, i) { o.forEach(function (e) { e.style.display = i < at ? '' : 'none'; }); });
    var x = X(at) + (W - 38) / 180; live.now.setAttribute('x1', x); live.now.setAttribute('x2', x);
    live.now.style.display = at === 90 && !run ? 'none' : '';
  }
  function words() {
    var r = M[at - 1], s = '0–0', last = null, y = [], g = goals.filter(function (q) { return q.m <= at; }).pop();
    if (g) s = g.s;
    score.textContent = 'Man City ' + s + ' Leicester';
    M.forEach(function (q) { if (q[1] <= at && q[6]) last = q; if (q[6] === 1) y.push(q[1]); });
    light.setAttribute('data-s', r[6]);
    light.textContent = r[6] === 2 ? 'Đỏ: báo huấn luyện viên' : r[6] ? 'Vàng: theo dõi, chưa đổi' : r[5] == null ? 'Chưa đủ 15 phút để kết luận' : 'Giữ nguyên, không báo';
    var key = at === 90 ? 'end' : goals.some(function (q) { return q.m === at; }) ? 'g' + at : r[6] === 2 ? 'red' : r[6] ? 'yellow' : r[5] == null ? 'blind' : r[4] >= 0 ? 'mild' : 'city';
    ctx.say(note, key, { m: at });
  }
  var input = fig.querySelector('input'), bound = V.bind(input, function (v) { at = v; if (live) { show(); words(); } }, { fmt: function (v) { return v + "'"; } });
  var play = fig.querySelector('[data-act=play]'), wait = 0;
  var loop = V.loop(function (dt) {
    wait -= dt;
    if (wait > 0) return;
    if (at >= 90) { stop(); return false; }
    var m = at + 1; bound.set(m);
    wait = EVENTS.indexOf(m) >= 0 ? 2.4 : .13;
  }, box);
  function stop() { loop.stop(); run = null; play.textContent = 'Play'; if (live) show(); }
  play.addEventListener('click', function () {
    if (run) { stop(); return; }
    if (at >= 90) bound.set(1);
    run = true; wait = .3; play.textContent = 'Pause'; loop.start(); show();
  });
  input.addEventListener('pointerdown', stop);
  Kit.$$('[data-go]', fig).forEach(function (q) { q.addEventListener('click', function () { stop(); bound.set(+q.getAttribute('data-go')); }); });
  ctx.act('drill', function () {
    stop();
    var ours = D.match.red.filter(function (e) { return !e[0]; }).length;
    FDP.drill({ title: 'Phút ' + (red - 14) + '–' + red, intro: FDP.text(fig, 'drill', { them: D.match.red.length - ours, us: ours }),
      rows: D.match.red.map(function (e) { return { hot: e[0] === 1, other: !e[0], flip: !e[0], t: e[1], who: e[2], x: e[3], y: e[4], ex: e[5], ey: e[6], tag: (e[0] ? 'Leicester' : 'City') + (e[7] ? '' : ' · hỏng') }; }) });
  });
  draw(); words(); V.onResize(box, draw);
  V.legend(ctx.stage, [{ label: '5 phút qua', color: 'viz-mute' }, { label: '15 phút qua', kind: 'line', color: 'ink' }, { label: 'Bàn thua, không được báo trước', kind: 'ring', color: 'ink' }, { label: 'Chưa đủ 15 phút', kind: 'hatch', color: 'viz-axis' }]);
  V.hold(note, function (snap) { var k = at; for (at = 1; at <= 90; at++) { words(); snap(); } at = k; words(); });
});
