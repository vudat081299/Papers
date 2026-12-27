/* Hình lab-herit — hệ số di truyền là tỉ lệ phương sai: h² = V_gen / (V_gen + V_môi trường). Mỗi chấm: biểu hiện = gen + môi trường. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var r = Kit.viz.rng(4242), G = window.PSY_NORMALS(140, r), E = window.PSY_NORMALS(140, r);
  function f1(v) { return v.toFixed(1); }
  window.PSY_LAB(Kit, 'lab-herit', {
    ranges: [['g', 'Đa dạng gen (độ lệch chuẩn)', 0.1, 2, 0.1, 1, f1], ['e', 'Bất bình đẳng môi trường (độ lệch chuẩn)', 0, 2, 0.1, 1.6, f1]],
    reads: [['h', 'h²', '0.00'], ['vg', 'Phương sai do gen', '0.00'], ['ve', 'Phương sai do môi trường', '0.00']],
    notes: ['high', 'mid', 'low'],
    legend: [{ label: 'phần gen', kind: 'fill', color: 'c2' }, { label: 'phần môi trường', kind: 'fill', color: 'viz-2' }],
    draw: function (k, w) {
      var V = k.V, g = k.v.g, e = k.v.e, vg = g * g, ve = e * e, h2 = vg / (vg + ve);
      var s = k.svg(w, 330), f = V.frame(s, { m: { l: 46, r: 14, t: 62, b: 42 } }), W = f.x1 - f.x0;
      V.text(s, f.x0, 14, k.T('bar'), { class: 'k-t-muted' });
      V.el('rect', { x: f.x0, y: 22, width: W, height: 22, rx: 4, fill: V.css('viz-2') }, s);
      V.el('rect', { x: f.x0, y: 22, width: Math.max(2, W * h2), height: 22, rx: 4, fill: V.css('c2') }, s);
      var x = V.linear([-5, 5], [f.x0, f.x1]), y = V.linear([-7, 7], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xLabel: k.T('x'), yLabel: k.T('y') });
      V.line(s, [[-5, -5], [5, 5]], { x: x, y: y, color: 'viz-axis', width: 1.5, dash: '4 4' });
      G.forEach(function (a, i) { V.el('circle', { cx: x(a * g), cy: y(a * g + E[i] * e), r: 3.2, fill: V.css('viz-4'), opacity: 0.6 }, s); });
      k.out('h', h2.toFixed(2)); k.out('vg', vg.toFixed(2)); k.out('ve', ve.toFixed(2));
      k.say(h2 > 0.75 ? 'high' : h2 < 0.3 ? 'low' : 'mid');
    }
  });
});
