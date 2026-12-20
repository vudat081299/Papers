/* viz/plot-line.js — đường và điểm. V.path(points, x, y) → chuỗi d ("M…L…"; điểm NaN làm đứt đường);
   V.line(parent, points, {x, y, color, width, dash, area, y0, label}) → <path>; points là [[x, y], …] hoặc [{x, y}, …];
   area: tô vùng dưới đường tới y0; V.circle(parent, cx, cy, {r, color, ring}) → <circle> (chấm tròn; V.dot là tích vô hướng ở numeric.js);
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
    var c = o.color || V.colors().c1;
    if (o.area) {
      var base = o.y0 == null ? o.y.domain[0] : o.y0;
      var a = V.path(pts, o.x, o.y);
      var first = xy(pts[0]), last = xy(pts[pts.length - 1]);
      V.el('path', { d: a + 'L' + o.x(last[0]) + ',' + o.y(base) + 'L' + o.x(first[0]) + ',' + o.y(base) + 'Z', fill: c, 'fill-opacity': o.area === true ? 0.12 : o.area, stroke: 'none' }, parent);
    }
    return V.el('path', { d: V.path(pts, o.x, o.y), fill: 'none', stroke: c, 'stroke-width': o.width || 2, 'stroke-dasharray': o.dash || null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-label': o.label || null }, parent);
  };
  V.circle = function (parent, cx, cy, o) {
    o = o || {};
    return V.el('circle', { cx: cx, cy: cy, r: o.r || 5, fill: o.color || V.colors().c1, stroke: o.ring || V.colors().surface, 'stroke-width': o.ring === false ? 0 : 2 }, parent);
  };
  V.fn = function (f, ab, n) {
    n = n || 120;
    var out = [];
    for (var i = 0; i <= n; i++) { var x = ab[0] + (ab[1] - ab[0]) * i / n; out.push([x, f(x)]); }
    return out;
  };
})(window.Kit);
