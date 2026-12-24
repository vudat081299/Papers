/* viz/plot-line.js — đường và điểm. V.path(points, x, y) → chuỗi d ("M…L…"; điểm NaN làm đứt đường);
   V.line(parent, points, {x, y, color, width, dash, flow, area, y0, label}) → <path>; flow: nét đứt chảy khi rê chuột vào hình; points là [[x, y], …] hoặc [{x, y}, …];
   area: tô vùng dưới đường tới y0, nhạt dần xuống đáy (true, hoặc độ đậm ở đỉnh); halo: true — viền nền quanh đường, khi nó cắt đường khác; V.circle(parent, cx, cy, {r, color, ring, halo}) → <circle> (chấm tròn; V.dot là tích vô hướng ở numeric.js);
   V.fn(f, [a, b], n) → n+1 điểm của hàm f trên [a, b]. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  function xy(p) { return Array.isArray(p) ? p : [p.x, p.y]; }
  V.path = function (pts, x, y) {
    var d = '', pen = false;
    pts.forEach(function (p) {
      var q = xy(p);
      if (!isFinite(q[0]) || !isFinite(q[1])) { pen = false; return; }
      d += (pen ? 'L' : 'M') + x(q[0]).toFixed(2) + ',' + y(q[1]).toFixed(2);
      pen = true;
    });
    return d;
  };
  V.line = function (parent, pts, o) {
    var c = V.css(o.color || 'c1'), d = V.path(pts, o.x, o.y);
    if (o.area) {
      var base = o.y0 == null ? o.y.domain[0] : o.y0;
      var first = xy(pts[0]), last = xy(pts[pts.length - 1]);
      V.el('path', { d: d + 'L' + o.x(last[0]) + ',' + o.y(base) + 'L' + o.x(first[0]) + ',' + o.y(base) + 'Z', fill: V.fade(parent, c, o.area === true ? .28 : o.area, .02), stroke: 'none' }, parent);
    }
    if (o.halo) V.el('path', { class: 'k-under', d: d, 'stroke-width': (o.width || 2.25) + 4 }, parent);
    return V.el('path', { class: o.flow ? 'k-dash-flow' : null, d: d, fill: 'none', stroke: c, 'stroke-width': o.width || 2.25, 'stroke-dasharray': o.dash || null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-label': o.label || null }, parent);
  };
  V.circle = function (parent, cx, cy, o) {
    o = o || {};
    if (o.halo) V.halo(parent, cx, cy, { r: o.r || 5, color: o.color });
    return V.el('circle', { cx: cx, cy: cy, r: o.r || 5, fill: V.css(o.color || 'c1'), stroke: V.css(o.ring || 'viz-card'), 'stroke-width': o.ring === false ? 0 : 2 }, parent);
  };
  V.fn = function (f, ab, n) {
    n = n || 120;
    var out = [];
    for (var i = 0; i <= n; i++) { var x = ab[0] + (ab[1] - ab[0]) * i / n; out.push([x, f(x)]); }
    return out;
  };
})(window.Kit);
