/* Sơ đồ năm loại vốn: bấm một loại để sáng các phép đổi đi ra từ nó. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var H = window.HC(Kit, 'viz-capitals');
  if (!H) return;
  var V = H.V, now = 'eco';
  V.ui(H.fig, { ui: [H.note()] });
  var E = [['eco', 'cul'], ['cul', 'soc'], ['soc', 'hum'], ['hum', 'eco'], ['eco', 'buf'], ['buf', 'hum']];
  var P = { eco: [0.2, 0.2], cul: [0.8, 0.2], soc: [0.8, 0.82], hum: [0.2, 0.82], buf: [0.5, 0.51] };
  var draw = H.chart(function (W, box) {
    var h = 300, bw = Math.min(150, W * 0.33), bh = 44, svg = H.svg(box, W, h), y0 = 10, ih = h - 20;
    function at(k) { return [P[k][0] * W, y0 + P[k][1] * ih]; }
    /* Điểm mút của mũi tên nằm trên viền hộp, cách 6px. */
    function edge(a, b) {
      var dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(dx ? (bw / 2 + 7) / Math.abs(dx) : 9, dy ? (bh / 2 + 7) / Math.abs(dy) : 9);
      return [a[0] + dx * t, a[1] + dy * t];
    }
    E.forEach(function (e) {
      var a = at(e[0]), b = at(e[1]), p = edge(a, b), q = edge(b, a), on = e[0] === now;
      V.vector(svg, p[0], p[1], q[0], q[1], { color: on ? 'c2' : 'viz-axis' });
    });
    Object.keys(P).forEach(function (k) {
      var c = at(k), on = k === now;
      var g = V.el('g', { tabindex: 0, role: 'button', 'aria-pressed': String(on), 'aria-label': H.say(k), style: 'cursor: pointer', 'data-n': k }, svg);
      V.el('rect', { x: c[0] - bw / 2, y: c[1] - bh / 2, width: bw, height: bh, rx: 10, fill: on ? V.tint('c1', 24) : 'var(--viz-card)', stroke: on ? 'var(--c1)' : 'var(--viz-axis)', 'stroke-width': on ? 1.8 : 1 }, g);
      V.text(g, c[0], c[1] + 4, H.say(k), { 'text-anchor': 'middle', class: 'k-t-strong' });
      function pick() { now = k; H.put('note', H.say('s-' + k)); draw(); var n = H.stage.querySelector('[data-n=' + k + ']'); if (n) n.focus({ preventScroll: true }); }
      g.addEventListener('click', pick);
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); } });
    });
  });
  H.put('note', H.say('s-eco'));
});
