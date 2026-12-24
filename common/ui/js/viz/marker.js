/* viz/marker.js — đầu mũi tên SVG. V.arrow(svg, {color, size, orient}) → chuỗi 'url(#id)' để gắn vào 'marker-end' / 'marker-start'.
   color: màu đầu mũi tên (mặc định ink-3); size: markerWidth = markerHeight (mặc định 6);
   orient: 'auto' (mặc định) hoặc 'auto-start-reverse' (marker-start quay ngược). Mỗi lần gọi tạo một <marker> id riêng trong <defs>.
   V.vector(parent, x1, y1, x2, y2, {color, width, dash, from, to, head}) → <g> đoạn thẳng có đầu mũi tên (toạ độ viewBox), không cần <defs>.
     from / to: lùi hai đầu bấy nhiêu đơn vị (để không đè lên chấm); head: dài đầu mũi tên (mặc định 9, 0 = không có).
     Trả null khi đoạn còn lại ngắn hơn đầu mũi tên.
   V.marker(parent, kind, cx, cy, {r, color, class, halo}) → chấm dữ liệu có viền nền; halo: true — quầng nhạt, cho điểm đang nói tới. kind: 'dot' | 'ring' | 'square' | 'box' | 'diamond' | 'star'
     ('ring', 'box' rỗng ruột). CSS: .k-mark ở viz-marks.css; màu ở --c nên tự đổi theo theme. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.arrow = function (svg, o) {
    o = o || {};
    var id = Kit.uid('k-arrow'), s = o.size || 6;
    var mk = V.el('marker', { id: id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: s, markerHeight: s, orient: o.orient || 'auto' }, V.defs(svg));
    V.el('path', { d: 'M0,0 L10,5 L0,10 z', fill: V.css(o.color || 'viz-axis') }, mk);
    return 'url(#' + id + ')';
  };
  V.vector = function (parent, x1, y1, x2, y2, o) {
    o = o || {};
    var L = Math.hypot(x2 - x1, y2 - y1), a = o.from || 0, b = o.to || 0, w = o.width || 2, h = o.head == null ? 9 : o.head;
    if (L - a - b <= h) return null;
    var ux = (x2 - x1) / L, uy = (y2 - y1) / L, c = V.css(o.color || 'c2'), hw = h * 0.42 + w * 0.25;
    var ex = x2 - ux * b, ey = y2 - uy * b, n = function (v) { return +v.toFixed(2); };
    var g = V.el('g', { class: o.class || null }, parent);
    V.el('line', { x1: n(x1 + ux * a), y1: n(y1 + uy * a), x2: n(ex - ux * h * 0.8), y2: n(ey - uy * h * 0.8), stroke: c, 'stroke-width': w, class: o.dash ? 'k-dash-flow' : null, 'stroke-dasharray': o.dash || null, 'stroke-linecap': o.dash ? 'butt' : 'round', 'stroke-opacity': o.opacity == null ? null : o.opacity }, g);
    if (h) V.el('polygon', { points: [ex, ey, ex - ux * h - uy * hw, ey - uy * h + ux * hw, ex - ux * h + uy * hw, ey - uy * h - ux * hw].map(n).join(' '), fill: c, stroke: c, 'stroke-width': 1, 'stroke-linejoin': 'round', opacity: o.opacity == null ? null : o.opacity }, g);
    return g;
  };
  var STAR = V_star();
  function V_star() {
    for (var p = [], i = 0; i < 10; i++) { var r = i % 2 ? 0.6 : 1.4, a = -Math.PI / 2 + i * Math.PI / 5; p.push([r * Math.cos(a), r * Math.sin(a)]); }
    return p;
  }
  V.marker = function (parent, kind, cx, cy, o) {
    o = o || {};
    var r = o.r || 5.5, a = { class: 'k-mark' + (kind === 'ring' || kind === 'box' ? ' k-mark--open' : '') + (o.class ? ' ' + o.class : ''), style: '--c: ' + V.css(o.color || 'c1') };
    if (o.halo) V.halo(parent, cx, cy, { r: r, color: o.color || 'c1' });
    if (kind === 'square' || kind === 'box') return V.el('rect', Object.assign(a, { x: cx - r * 0.9, y: cy - r * 0.9, width: r * 1.8, height: r * 1.8, rx: r * .4 }), parent);
    if (kind === 'diamond' || kind === 'star') return V.el('polygon', Object.assign(a, { points: (kind === 'star' ? STAR : [[0, -1.25], [1.25, 0], [0, 1.25], [-1.25, 0]]).map(function (q) { return (cx + q[0] * r).toFixed(2) + ',' + (cy + q[1] * r).toFixed(2); }).join(' ') }), parent);
    return V.el('circle', Object.assign(a, { cx: cx, cy: cy, r: r }), parent);
  };
})(window.Kit);
