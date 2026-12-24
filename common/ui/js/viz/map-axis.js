/* viz/map-axis.js — trục số đơn và ánh xạ từ trục này sang trục kia (z → x = G(z)).
   V.numberLine(parent, {x, y, ticks, minor, fmt, name}) → <g> trục ngang tại độ cao y; name: tên trục đặt bên trái; ticks: mảng, số mốc, hoặc false;
     minor: mảng giá trị có vạch ngắn không nhãn (ví dụ các mức lượng tử).
   V.mapArrows(parent, values, f, {x, x2, y0, y1, color, dot}) — mỗi giá trị v: chấm tại (x(v), y0) và mũi tên tới (x2(f(v)), y1); x2 bỏ trống = x.
     Điểm rơi ra ngoài miền của x2 thì mũi tên mờ và dừng ở mép. dot: màu chấm ở gốc (mặc định c2). Trả <g>. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.numberLine = function (parent, o) {
    var x = o.x, a = x.range[0], b = x.range[1], y = o.y, g = V.el('g', { class: 'k-axis' }, parent);
    V.el('line', { x1: a, x2: b, y1: y, y2: y }, g);
    (o.minor || []).forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: y - 5, y2: y + 5, 'stroke-opacity': 0.6 }, g); });
    (o.ticks === false ? [] : Array.isArray(o.ticks) ? o.ticks : x.ticks(o.ticks || 6)).forEach(function (v) {
      V.el('line', { x1: x(v), x2: x(v), y1: y, y2: y + 4 }, g);
      V.text(g, x(v), y + 16, V.minus((o.fmt || V.fmt)(v)), { 'text-anchor': 'middle' });
    });
    if (o.name) V.text(g, a - 10, y + 4, o.name, { 'text-anchor': 'end', class: 'k-t-strong' });
    return g;
  };
  V.mapArrows = function (parent, values, f, o) {
    var x = o.x, x2 = o.x2 || x, c = V.css(o.color || 'c1'), lo = Math.min(x2.domain[0], x2.domain[1]), hi = Math.max(x2.domain[0], x2.domain[1]), g = V.el('g', { class: 'k-map' }, parent);
    values.forEach(function (v) {
      var u = f(v), ok = u >= lo && u <= hi;
      V.vector(g, x(v), o.y0, x2(Kit.clamp(u, lo, hi)), o.y1, { color: c, width: 1.25, head: 6, from: 4, opacity: ok ? 0.75 : 0.3 });
      V.circle(g, x(v), o.y0, { r: 3.2, color: o.dot || 'c2' });
    });
    return g;
  };
})(window.Kit);
