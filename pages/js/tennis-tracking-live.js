/* pages/js/tennis-tracking-live.js — viz-live: hai đường từ Watch sang iPhone, theo stepper #live-steps. Giờ trong hình là ví dụ.
   Đường trực tiếp chỉ để xem; dữ liệu của buổi chỉ lấy từ file (tennis-tracking/docs/SPEC.md, mục 3). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-live');
  if (!fig) return;
  var AT = [80, 125, 150, 180], LOST = [95, 130], PIECE = 60, RATE = 100, at = 0, now = AT[0], run = null;
  V.ui(fig, { ui: V.ui.readouts([['made', 'Recorded on the Watch'], ['live', 'Seen live'], ['kept', 'In the session on the iPhone']]) });
  var stage = fig.querySelector('[data-stage]');
  function k(name, v) { fig.querySelector('[data-k=' + name + ']').textContent = Math.round(v * RATE).toLocaleString('en-US') + ' samples'; }
  /* Phần n (từ 0): đang ghi, đợi trên Watch, hay đã tới. Đang có người xem trực tiếp thì Watch giữ mọi file tới lúc Stop (TransferQueue.swift). */
  function piece(n) { var end = (n + 1) * PIECE; if (now < end) return now > n * PIECE ? 'writing' : null; return now < AT[3] ? 'waiting' : 'arrived'; }

  function draw() {
    V.clear(stage);
    var w = V.innerW(stage), svg = V.svg(stage, { w: w, h: 292, label: V.ui.text(fig, 'label').textContent, minFont: true }), x = V.linear([0, 180], [6, w - 6]);
    function rect(a, b, y, fill, more) { if (b > a) V.el('rect', Object.assign({ x: x(a), y: y, width: x(b) - x(a), height: 26, rx: 4, fill: fill }, more), svg); }
    function name(y, s) { V.text(svg, 6, y, s, { class: 'k-t-strong' }); }
    function inBox(a, b, y, s) { V.text(svg, (x(a) + x(b)) / 2, y + 17, s, { 'text-anchor': 'middle', class: 'k-t-halo' }); }
    if (now > LOST[0]) {
      V.el('rect', { x: x(LOST[0]), y: 18, width: x(Math.min(now, LOST[1])) - x(LOST[0]), height: 246, fill: 'var(--viz-hot-soft)' }, svg);
      V.text(svg, x(LOST[0]), 12, 'No signal', { class: 'k-t-c', style: '--c: var(--c2)' });
    }
    name(34, 'Watch'); rect(0, now, 40, 'var(--viz-3)');
    name(96, 'Live packets'); rect(0, Math.min(now, LOST[0]), 102, 'var(--c1)'); rect(LOST[1], now, 102, 'var(--c1)');
    if (now > LOST[0]) rect(LOST[0], Math.min(now, LOST[1]), 102, 'none', { stroke: 'var(--c2)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' });
    name(158, 'Files'); name(220, 'Session on the iPhone');
    V.range(3).forEach(function (n) {
      var state = piece(n), a = n * PIECE + 0.5, b = (n + 1) * PIECE - 0.5, hot = state === 'waiting';
      if (!state) return;
      rect(a, Math.min(now, b), 164, state === 'arrived' ? 'var(--viz-2)' : 'none', { stroke: hot ? 'var(--c2)' : 'var(--viz-axis)', 'stroke-width': hot ? 2 : 1, 'stroke-dasharray': state === 'writing' ? '3 3' : null });
      if (Math.min(now, b) - a > 40) inBox(a, Math.min(now, b), 164, (n + 1) + (w < 420 ? '' : ' · ' + state));
      if (state === 'arrived') rect(a, b, 226, 'var(--viz-4)');
    });
    [0, 60, 120, 180].forEach(function (t) { V.text(svg, x(t), 284, t ? t / 60 + (t === 180 ? ' min' : '') : '0', { class: 'k-t-muted', 'text-anchor': t ? t === 180 ? 'end' : 'middle' : 'start' }); });
    V.el('line', { x1: x(now), x2: x(now), y1: 18, y2: 268, stroke: 'var(--ink)', 'stroke-width': 1.5 }, svg);
    k('made', now); k('live', Math.min(now, LOST[0]) + Math.max(0, now - LOST[1])); k('kept', PIECE * V.range(3).filter(function (n) { return piece(n) === 'arrived'; }).length);
  }
  function show(v) { now = v; draw(); }
  Kit.on('step', function (d) {
    if (d.el.id !== 'live-steps') return;
    if (run) run.cancel();
    at = d.index;
    if (d.initial) show(AT[at]); else run = V.tween(now, AT[at], 600, show);
  });
  V.onResize(stage, draw);
});
