/* A và B đi cùng nhau: năm cách nối mũi tên. Khung đầu là điều người ta nói (xám), bốn khung sau là điều phải thử. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-causes');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, R = 17;
  /* Nút: vị trí theo phần của khung vẽ 150 × 92; mũi tên: [từ, tới]. */
  var AB = { A: [27, 66], B: [123, 66] }, C = [75, 20];
  var CASES = [{ e: ['AB'], plain: true }, { c: true, e: ['CB'] }, { c: true, e: ['CA', 'CB'] }, { e: ['BA'] }, { e: [] }];
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), row = W < 640, gap = 10, ph = row ? 104 : 166, cols = 6, unit = (W - gap * (cols - 1)) / cols;
    /* Rộng: 2 khung trên, 3 khung dưới; hẹp: mỗi khung một hàng, hình trái, chữ phải. */
    var svg = V.svg(stage, { w: W, h: row ? 5 * (ph + gap) - gap : 2 * ph + gap, minFont: true, label: [1, 2, 3, 4, 5].map(function (i) { return S('t' + i); }).join('. ') });
    CASES.forEach(function (q, i) {
      var span = i < 2 ? 3 : 2, w = row ? W : unit * span + gap * (span - 1), x = row ? 0 : (i < 2 ? i : i - 2) * (w + gap), y = row ? i * (ph + gap) : i < 2 ? 0 : ph + gap;
      var ox = row ? 4 : x + w / 2 - 75, oy = y + (row ? (q.c ? 9 : -14) : 6), P = { A: AB.A, B: AB.B, C: C };
      V.card(svg, x + 1, y + 1, w - 2, ph - 2);
      q.e.forEach(function (e) {
        var a = P[e[0]], b = P[e[1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
        V.vector(svg, ox + a[0] + ux * (R + 4), oy + a[1] + uy * (R + 4), ox + b[0] - ux * (R + 4), oy + b[1] - uy * (R + 4), { color: q.plain ? 'viz-axis' : 'c2', width: 2 });
      });
      (q.c ? ['A', 'B', 'C'] : ['A', 'B']).forEach(function (k) {
        var hot = k === 'C';
        V.el('circle', { cx: ox + P[k][0], cy: oy + P[k][1], r: R, fill: V.tint(hot ? 'c2' : 'viz-4', 16), stroke: 'var(--' + (hot ? 'c2' : 'viz-4') + ')', 'stroke-width': 1.5 }, svg);
        V.text(svg, ox + P[k][0], oy + P[k][1] + 4.5, k, { class: 'k-t-strong', 'text-anchor': 'middle' });
      });
      var tx = row ? 164 : x + w / 2, at = row ? {} : { 'text-anchor': 'middle' }, words = S('s' + (i + 1)).split(' '), probe = V.text(svg, 0, 0, '', { class: 'k-t-muted' }), lines = [''], max = row ? W - 164 - 10 : w - 16;
      words.forEach(function (t) { var n = lines.length - 1, s = lines[n] ? lines[n] + ' ' + t : t; probe.textContent = s; if (lines[n] && probe.getComputedTextLength() > max) lines.push(t); else lines[n] = s; });
      probe.remove();
      var ty = row ? y + 52 - lines.length * 7 : y + 120;
      V.text(svg, tx, ty, (i + 1) + ' · ' + S('t' + (i + 1)), Object.assign({ class: 'k-t-strong' }, at));
      lines.forEach(function (s, j) { V.text(svg, tx, ty + 20 + j * 16, s, Object.assign({ class: 'k-t-muted' }, at)); });
    });
  });
});
