/* Hình viz-vsepr: số nhóm electron và số cặp riêng → hình phân tử, vẽ phối cảnh song song từ hướng lý tưởng. Tên, góc đo, ví dụ: chemistry-data.json (vsepr). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-vsepr');
  if (!C) return;
  var V = C.V, s = C.s;
  var q = Math.sqrt(3) / 2, t = 1 / Math.sqrt(3), DIR = {   // hướng đứng cuối dãy là chỗ của cặp riêng đầu tiên
    2: [[1, 0, 0], [-1, 0, 0]], 3: [[-q, -.5, 0], [q, -.5, 0], [0, 1, 0]],
    4: [[t, -t, t], [-t, -t, -t], [t, t, -t], [-t, t, t]],
    5: [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-.5, 0, q], [-.5, 0, -q]],
    6: [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]] }, LONE = { 2: 0, 3: 1, 4: 2, 5: 3, 6: 2 };
  C.data().then(function (data) {
    var T = data.vsepr, tick = [2, 3, 4, 5, 6].map(function (n) { return [n, String(n)]; });
    C.mount({ choices: [{ key: 'n', label: 'Electron groups', value: 4, options: tick }, { key: 'l', label: 'Lone pairs', value: 0, options: [[0, '0'], [1, '1'], [2, '2'], [3, '3']] }],
      sliders: [{ key: 'a', label: 'Rotate', min: 0, max: 360, step: 1, value: 25, fmt: function (v) { return v + '°'; } }],
      readouts: [['shape', 'Shape'], ['angle', 'Measured angle'], ['ex', 'Examples']] });
    C.run(function () {
      var n = +s.n, max = LONE[n];
      if (+s.l > max) { C.set('l', max); return; }
      C.fig.querySelectorAll('[data-pick=l]').forEach(function (b) { b.disabled = +b.value > max; });
      var svg = C.svg(270), cx = svg.W / 2, cy = 135, a = s.a * Math.PI / 180, tilt = .32, R = 88, l = +s.l;
      var parts = DIR[n].map(function (d, i) {
        var x = d[0] * Math.cos(a) + d[2] * Math.sin(a), z = -d[0] * Math.sin(a) + d[2] * Math.cos(a), y = d[1] * Math.cos(tilt) - z * Math.sin(tilt);
        return { x: x, y: y, z: d[1] * Math.sin(tilt) + z * Math.cos(tilt), lone: i >= n - l };
      }).sort(function (p, k) { return p.z - k.z; });
      function centre() { V.el('circle', { cx: cx, cy: cy, r: 22, fill: V.tint('c1', 60), stroke: V.css('c1'), 'stroke-width': 1.5 }, svg); V.text(svg, cx, cy + 5, 'A', { 'text-anchor': 'middle', class: 'k-t-strong' }); }
      var done = false;
      parts.forEach(function (p) {
        if (!done && p.z > 0) { centre(); done = true; }
        var k = 1 + .16 * p.z, L = p.lone ? R * .56 : R, X = cx + p.x * L * k, Y = cy - p.y * L * k;
        if (p.lone) {
          var deg = Math.atan2(-p.y, p.x) * 180 / Math.PI, len = Math.max(.35, Math.hypot(p.x, p.y)), g = V.el('g', { transform: 'translate(' + X + ' ' + Y + ') rotate(' + deg + ')' }, svg);
          V.el('ellipse', { rx: 30 * len, ry: 21, fill: V.tint('c2', 24), stroke: V.css('c2'), 'fill-opacity': .85, 'stroke-dasharray': '4 3' }, g);
          [-6, 6].forEach(function (dy) { V.marker(g, 'dot', 6 * len, dy, { r: 3.5, color: 'c2' }); });
        } else {
          var h = Math.hypot(p.x, p.y) || 1;
          V.el('line', { x1: cx + p.x / h * Math.min(22, h * R * .7), y1: cy - p.y / h * Math.min(22, h * R * .7), x2: X, y2: Y, stroke: V.css('viz-ink'), 'stroke-width': 4 + 1.5 * p.z, 'stroke-opacity': .55 + .4 * (p.z + 1) / 2, 'stroke-linecap': 'round' }, svg);
          V.el('circle', { cx: X, cy: Y, r: 15 * k, fill: V.tint('c3', 45), stroke: V.css('c3'), 'stroke-width': 1.5 }, svg);
          V.text(svg, X, Y + 4, 'X', { 'text-anchor': 'middle', class: 'k-t-mono' });
        }
      });
      if (!done) centre();
      var row = T['' + n + l];
      C.put('shape', row.shape); C.put('angle', row.angle); C.put('ex', row.examples);
    }, { shape: 'Trigonal bipyramidal', angle: '≈ 87°, 102°', ex: 'CO₂, HCN, BeCl₂ (khí)' });
  });
});
