/* viz/region.js — vùng và vạch tham chiếu trên biểu đồ.
   V.region(parent, [a, b], {x | y, frame, color, hatch, opacity}) → <rect> dải giữa hai giá trị trên trục x (hoặc y). hatch: true = gạch chéo
     (vùng ngoại suy, chưa đo) thay cho nền nhạt. Gọi trước V.axes để lưới nằm trên. Chú giải: kind 'band' / 'hatch'.
   V.refLine(parent, v, {x | y, frame, label, color, dash, width, end}) → {el, seg} — vạch tại giá trị v. label nằm ở đầu vạch, tự lật khi sát mép khung;
     end: 'top' (mặc định) | 'bottom' cho vạch dọc, 'right' | 'left' cho vạch ngang. Nhiều nhãn gần nhau: bỏ label, đưa hết vào một V.labels cùng seg.
   V.boundary(parent, [a, b, c], {x, y, frame, color, width, dash}) → <line> của a·x + b·y + c = 0 trong khung; null khi không cắt khung. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.region = function (parent, ab, o) {
    var f = o.frame, s = o.x || o.y, lo = o.x ? f.x0 : f.y1, hi = o.x ? f.x1 : f.y0, svg = parent.ownerSVGElement || parent;
    var p = ab.map(function (v) { return Kit.clamp(s(v), lo, hi); }), a = Math.min(p[0], p[1]), d = Math.max(1, Math.abs(p[1] - p[0])), c = V.css(o.color || 'c1'), fill = o.hatch ? c : V.fade(parent, c, (o.opacity || .12) * 1.9, (o.opacity || .12) * .5);
    if (o.hatch) {
      var id = Kit.uid('k-hatch'), pat = V.el('pattern', { id: id, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, V.defs(svg));
      V.el('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: V.css(o.color || 'viz-axis'), 'stroke-width': 1.2, 'stroke-opacity': o.opacity || 0.55 }, pat);
      fill = 'url(#' + id + ')';
    }
    return V.el('rect', { class: 'k-region', x: o.x ? a : f.x0, y: o.x ? f.y1 : a, width: o.x ? d : f.w, height: o.x ? f.h : d, fill: fill }, parent);
  };
  V.refLine = function (parent, v, o) {
    var f = o.frame, p = (o.x || o.y)(v), c = V.css(o.color || 'viz-ink'), s = o.x ? [p, f.y1, p, f.y0] : [f.x0, p, f.x1, p], g = V.el('g', { class: 'k-refline' }, parent);
    if (p < (o.x ? f.x0 : f.y1) - 0.5 || p > (o.x ? f.x1 : f.y0) + 0.5) return { el: g, seg: null };
    V.el('line', { x1: s[0], y1: s[1], x2: s[2], y2: s[3], stroke: c, 'stroke-width': o.width || 1.25, 'stroke-dasharray': o.dash === false ? null : o.dash || '4 3', 'stroke-linecap': 'round' }, g);
    s.push(o.width || 1.5);
    if (o.label) {
      var e = o.end || (o.x ? 'top' : 'right'), xx = o.x ? p : e === 'left' ? f.x0 : f.x1, yy = o.x ? (e === 'bottom' ? f.y0 - 10 : f.y1 + 10) : p;
      V.label(g, xx, yy, o.label, { r: 3, prefer: o.x ? ['e', 'w'] : e === 'left' ? ['ne', 'se'] : ['nw', 'sw'], class: 'k-t-muted', box: f, segs: [s] });
    }
    return { el: g, seg: s };
  };
  V.boundary = function (parent, w, o) {
    var X = o.x.domain, Y = o.y.domain, s;
    if (Math.abs(w[1]) >= Math.abs(w[0])) { if (!w[1]) return null; s = [o.x(X[0]), o.y(-(w[0] * X[0] + w[2]) / w[1]), o.x(X[1]), o.y(-(w[0] * X[1] + w[2]) / w[1])]; }
    else s = [o.x(-(w[1] * Y[0] + w[2]) / w[0]), o.y(Y[0]), o.x(-(w[1] * Y[1] + w[2]) / w[0]), o.y(Y[1])];
    var c = V.clipSeg(s, o.frame);
    if (c && !o.dash) V.el('line', { class: 'k-under', x1: c[0].toFixed(2), y1: c[1].toFixed(2), x2: c[2].toFixed(2), y2: c[3].toFixed(2), 'stroke-width': (o.width || 2) + 4 }, parent);
    return c && V.el('line', { x1: c[0].toFixed(2), y1: c[1].toFixed(2), x2: c[2].toFixed(2), y2: c[3].toFixed(2), stroke: V.css(o.color || 'viz-ink'), 'stroke-width': o.width || 2, 'stroke-linecap': 'round', 'stroke-dasharray': o.dash || null }, parent);
  };
})(window.Kit);
