/* viz-water — đun 1 kg nước từ −20 °C: nhiệt độ theo nhiệt đã cấp, hai bước nhảy (tan, sôi), điểm sôi dời theo độ cao.
   Số: nhiệt dung 2.11 / 4.18 / 2.00 kJ/(kg·K), nhiệt nóng chảy 334, nhiệt hoá hơi L kJ/kg. Tính lại ở pages/tools/verify-philosophy-political-economy.py. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-water');
  if (!fig) return;
  var V = Kit.viz, P = window.PoliticalFigures(Kit);
  var T = P.vi ? {
    heat: 'Nhiệt đã cấp', where: 'Ở đâu', temp: 'Nhiệt độ', state: 'Trạng thái', law: 'Theo ngôn ngữ của quy luật', play: 'Phát', pause: 'Dừng',
    places: ['Mặt biển', 'Đà Lạt', 'Fansipan'], heights: ['0 m', 'khoảng 1,500 m', '3,143 m'], phases: ['Rắn', 'Lỏng', 'Khí'], measure: 'Độ', node: 'Điểm nút', leap: 'Bước nhảy',
    x: 'nhiệt đã cấp (kJ)', y: 'nhiệt độ (°C)', within: 'Trong độ', leaping: 'Bước nhảy', fresh: 'Chất mới'
  } : {
    heat: 'Heat added', where: 'Where', temp: 'Temperature', state: 'State', law: 'In the words of the law', play: 'Play', pause: 'Pause',
    places: ['Sea level', 'Đà Lạt', 'Fansipan'], heights: ['0 m', 'about 1,500 m', '3,143 m'], phases: ['Solid', 'Liquid', 'Gas'], measure: 'Measure (độ)', node: 'Node', leap: 'Leap',
    x: 'heat added (kJ)', y: 'temperature (°C)', within: 'Within the measure', leaping: 'Leap', fresh: 'New quality'
  };
  var ICE = 2.11, WATER = 4.18, STEAM = 2, MELT = 334, MAX = 3090;
  var places = [[100, 2256], [95, 2269], [89.6, 2283]].map(function (p) {
    var e1 = 20 * ICE, e2 = e1 + MELT, e3 = e2 + p[0] * WATER, e4 = e3 + p[1];
    return { tb: p[0], L: p[1], e: [e1, e2, e3, e4, e4 + (120 - p[0]) * STEAM] };
  });
  var at = 0, q = 500, dyn, x, y, F;
  function state(Q) {      // {t, share: [rắn, lỏng, khí], leap}
    var p = places[at], e = p.e;
    if (Q <= e[0]) return { t: -20 + Q / ICE, share: [1, 0, 0] };
    if (Q < e[1]) { var m = (Q - e[0]) / MELT; return { t: 0, share: [1 - m, m, 0], leap: true }; }
    if (Q <= e[2]) return { t: (Q - e[1]) / WATER, share: [0, 1, 0] };
    if (Q < e[3]) { var b = (Q - e[2]) / p.L; return { t: p.tb, share: [0, 1 - b, b], leap: true }; }
    return { t: p.tb + (Q - e[3]) / STEAM, share: [0, 0, 1] };
  }
  function pct(v) { return v > 0 && v < .01 ? '<1%' : v > .99 && v < 1 ? '>99%' : Math.round(v * 100) + '%'; }

  var where = P.group(T.where, T.places.map(function (n, i) { return [i, n]; }), function (i) { at = i; where.set(i); where.out(T.heights[i]); draw(); });
  var note = P.note(fig, ['in-measure', 'in-leap', 'new-quality']);
  var reads = V.ui.readouts([['t', T.temp], ['state', T.state], ['law', T.law]]);
  V.ui(fig, {
    head: V.reduced ? [] : V.ui.btns([{ label: T.play, act: 'play' }]),
    ui: [V.ui.controls([V.ui.range({ label: T.heat, output: '500 kJ', min: 0, max: MAX, step: 10, value: q, attrs: { 'data-q': '' } }), where.el]), reads, note.el]
  });
  var stage = fig.querySelector('[data-stage]'), play = fig.querySelector('[data-act=play]');
  where.set(0); where.out(T.heights[0]);

  function draw() {
    V.clear(stage);
    var w = V.innerW(stage, 260, 860), svg = V.svg(stage, { w: w, h: 312, label: V.ui.text(fig, 'chart').textContent }), p = places[at], e = p.e;
    F = V.frame(svg, { m: { l: 46, r: 12, t: 10, b: 42 } });
    x = V.linear([0, 3100], [F.x0, F.x1]); y = V.linear([-20, 120], [F.y0, F.y1]);
    [[-20, 0, 'viz-5'], [0, p.tb, 'viz-3'], [p.tb, 120, 'viz-axis']].forEach(function (b) { V.region(svg, [b[0], b[1]], { y: y, frame: F, color: b[2], opacity: .16 }); });
    V.axes(svg, { x: x, y: y, frame: F, xLabel: T.x, yLabel: T.y, xTicks: [0, 500, 1000, 1500, 2000, 2500, 3000].filter(function (v) { return w > 480 || v % 1000 === 0; }), yTicks: [-20, 0, 20, 40, 60, 80, 100, 120] });
    var pts = [[0, -20], [e[0], 0], [e[1], 0], [e[2], p.tb], [e[3], p.tb], [Math.min(e[4], 3100), p.tb + (Math.min(e[4], 3100) - e[3]) / STEAM]];
    V.line(svg, pts, { x: x, y: y, color: 'c1', width: 2 });
    [[1, 2], [3, 4]].forEach(function (s) { V.line(svg, [pts[s[0]], pts[s[1]]], { x: x, y: y, color: 'c1', width: 5 }); });
    [1, 3].forEach(function (i) { V.marker(svg, 'dot', x(pts[i][0]), y(pts[i][1]), { r: 5, color: 'viz-5' }); });
    /* "Độ" của nước lỏng: ngoặc dọc suốt dải nhiệt độ mà nó còn là nước lỏng. */
    var bx = F.x0 + F.w * .58, y0 = y(0) - 5, y1 = y(p.tb) + 8, my = (y0 + y1) / 2;
    V.el('path', { d: 'M' + (bx + 6) + ',' + y1 + 'H' + bx + 'V' + y0 + 'H' + (bx + 6), fill: 'none', style: { stroke: V.css('viz-ink') }, 'stroke-width': 1.4 }, svg);
    V.text(svg, bx + 10, my + 4, T.measure, { class: 'k-t-strong' });
    T.phases.forEach(function (n, i) { V.text(svg, F.x1 - 22, i === 0 ? y(-10) + 4 : i === 1 ? my + 34 : y((p.tb + 120) / 2) + 4, n, { 'text-anchor': 'end' }); });
    var narrow = w < 560;      // hẹp: hai nhãn của lần tan không đủ chỗ cạnh nhau, ghép làm một
    if (narrow) V.text(svg, F.x0 + 10, y(-10) + 6, T.node + ', ' + T.leap.toLowerCase(), { class: 'k-t-strong k-t-halo' });
    else {
      V.text(svg, F.x0 + 2, y(0) - 13, T.node, { class: 'k-t-strong k-t-halo' });
      V.text(svg, x((e[0] + e[1]) / 2), y(-10) + 6, T.leap, { class: 'k-t-strong k-t-halo', 'text-anchor': 'middle' });
    }
    V.labels(svg, [
      { key: 'n2', x: x(e[2]), y: y(p.tb), r: 6, text: T.node, prefer: ['nw', 'n'] },
      { key: 'l2', x: x((e[2] + e[3]) / 2) - 20, y: y(p.tb), r: 5, text: T.leap, prefer: ['n', 's'] }
    ], { box: F, segs: V.segs(pts, x, y, 8), boxes: [{ x0: bx - 4, x1: F.x1, y0: my - 14, y1: my + 44 }] });
    dyn = V.el('g', null, svg);
    var bar = V.svg(stage, { w: w, h: 58, label: V.ui.text(fig, 'shares').textContent });
    draw.bar = bar;
    point();
  }
  function point() {
    var s = state(q), w = draw.bar.W;
    V.clear(dyn); V.clear(draw.bar);
    V.marker(dyn, 'dot', x(q), y(s.t), { r: 6.5, color: 'c2', halo: true });
    var cols = ['viz-5', 'viz-3', 'viz-axis'];
    P.bar(draw.bar, { x: F.x0, y: 6, h: 18, k: F.w, segs: s.share.map(function (v, i) { return { v: v, color: cols[i] }; }) });
    s.share.forEach(function (v, i) {
      var cx = w < 330 ? i * w / 3 + 1 : F.x0 + i * F.w / 3;
      V.el('rect', { x: cx, y: 37, width: 10, height: 10, rx: 2.5, style: { fill: V.tint(cols[i], 34), stroke: V.css(cols[i]), strokeWidth: 1.5 } }, draw.bar);
      V.text(draw.bar, cx + 16, 46, T.phases[i] + ' ' + pct(v), { class: v ? 'k-t-strong' : 'k-t-muted' });
    });
    var last = s.share[0] ? 0 : s.share[1] ? 1 : 2;
    var set = function (k, t) { reads.querySelector('[data-k=' + k + ']').textContent = t; };
    set('t', V.fmt(s.t, 1) + ' °C');
    set('state', s.leap ? T.phases[last] + ' ' + pct(s.share[last]) + ', ' + T.phases[last + 1].toLowerCase() + ' ' + pct(s.share[last + 1]) : T.phases[last]);
    set('law', s.leap ? T.leaping : last === 2 ? T.fresh : T.within);
    note.show(s.leap ? 'in-leap' : last === 2 ? 'new-quality' : 'in-measure');
  }
  draw();
  var slider = V.bind(fig.querySelector('[data-q]'), function (v) { q = v; point(); }, { fmt: function (v) { return V.fmt(v) + ' kJ'; } });
  V.onResize(stage, draw);
  V.hold(reads, { t: '100.0 °C', state: T.phases[1] + ' >99%, ' + T.phases[2].toLowerCase() + ' <1%', law: T.within });
  note.hold();

  if (play) {
    var pos = 0, loop = V.loop(function (dt) {
      pos = Math.min(MAX, pos + dt * MAX / 8);
      slider.set(Math.round(pos / 10) * 10);
      if (pos >= MAX) { stop(); return false; }
    }, fig);
    var stop = function () { loop.stop(); play.textContent = T.play; };
    play.addEventListener('click', function () {
      if (loop.running) return stop();
      pos = q >= MAX ? 0 : q; play.textContent = T.pause; loop.start();
    });
    fig.querySelector('[data-q]').addEventListener('pointerdown', stop);
    fig.querySelector('[data-q]').addEventListener('keydown', stop);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
  }
});
