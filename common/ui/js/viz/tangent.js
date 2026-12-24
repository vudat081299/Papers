/* viz/tangent.js — tiếp tuyến của một đường cong, luôn được cắt trong vùng vẽ.
   V.tangent(parent, f, a, {x, y, frame, slope, len, color, width, dash, point}) → {slope, el}
     f: hàm; a: hoành độ tiếp điểm; slope: đạo hàm tại a (bỏ trống thì tính số bằng sai phân giữa); len: dài trên hình, đơn vị viewBox (mặc định 110, độ
     dốc nào cũng dài như nhau). Màu khác hẳn đường cong: mặc định c2, nét liền 2. point: màu chấm tiếp điểm (false = không vẽ); chấm có quầng. rise: true — vẽ tam giác độ dốc (Δx, Δy) nhạt dưới tiếp tuyến. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.tangent = function (parent, f, a, o) {
    var h = Math.abs(o.x.domain[1] - o.x.domain[0]) * 1e-5, y0 = f(a), m = o.slope == null ? (f(a + h) - f(a - h)) / (2 * h) : o.slope;
    var px = o.x(a), py = o.y(y0), dx = o.x(a + 1) - px, dy = o.y(y0 + m) - py, k = (o.len || 110) / 2 / Math.hypot(dx, dy), F = o.frame;
    var g = V.el('g', { class: 'k-tangent' }, parent), c = V.clipSeg([px - dx * k, py - dy * k, px + dx * k, py + dy * k], F);
    if (c && o.rise) {
      var q = V.clipSeg([px, py, px + dx * k * .62, py + dy * k * .62], F);
      if (q) V.el('path', { class: 'k-rise', d: 'M' + q[0].toFixed(2) + ',' + q[1].toFixed(2) + (q[3] > q[1] ? 'V' + q[3].toFixed(2) + 'H' + q[2].toFixed(2) : 'H' + q[2].toFixed(2) + 'V' + q[3].toFixed(2)) + 'Z', style: '--c: ' + V.css(o.color || 'c2') }, g);
    }
    if (c) V.el('line', { x1: c[0].toFixed(2), y1: c[1].toFixed(2), x2: c[2].toFixed(2), y2: c[3].toFixed(2), stroke: V.css(o.color || 'c2'), 'stroke-width': o.width || 2.25, 'stroke-dasharray': o.dash || null, 'stroke-linecap': 'round' }, g);
    if (o.point !== false && py >= F.y1 - 1 && py <= F.y0 + 1) V.marker(g, 'dot', px, py, { r: 6, halo: true, color: o.point || o.color || 'c2' });
    return { slope: m, el: g };
  };
})(window.Kit);
