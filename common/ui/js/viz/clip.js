/* viz/clip.js — cắt hình trong vùng vẽ (đường, vùng tô không tràn qua trục).
   V.clip(svg, rect, parent, rx) → <g clip-path> mới, gắn vào parent (mặc định svg) ngay lúc gọi — gọi đúng chỗ muốn lớp hình nằm. rx: bo góc vùng cắt.
   rect: frame của V.frame ({x0, y1, w, h}) hoặc {x, y, width, height}. <clipPath> id riêng nằm trong <defs> của svg.
   V.clipSeg([x1, y1, x2, y2], rect) → đoạn thẳng còn lại trong rect (tính bằng số, không cần <clipPath>), null khi nằm ngoài. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.clip = function (svg, rect, parent, rx) {
    var r = rect.width != null ? rect : { x: rect.x0, y: rect.y1, width: rect.w, height: rect.h };
    var id = Kit.uid('k-clip');
    V.el('rect', { x: r.x, y: r.y, width: r.width, height: r.height, rx: rx || null }, V.el('clipPath', { id: id }, V.defs(svg)));
    return V.el('g', { 'clip-path': 'url(#' + id + ')' }, parent || svg);
  };
  V.clipSeg = function (s, rect) {   // Liang–Barsky
    var r = rect.width != null ? rect : { x: rect.x0, y: rect.y1, width: rect.w, height: rect.h };
    var dx = s[2] - s[0], dy = s[3] - s[1], t0 = 0, t1 = 1;
    var P = [[-dx, s[0] - r.x], [dx, r.x + r.width - s[0]], [-dy, s[1] - r.y], [dy, r.y + r.height - s[1]]];
    for (var i = 0; i < 4; i++) {
      var p = P[i][0], q = P[i][1];
      if (p === 0) { if (q < 0) return null; continue; }
      if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p);
      if (t0 > t1) return null;
    }
    return [s[0] + dx * t0, s[1] + dy * t0, s[0] + dx * t1, s[1] + dy * t1];
  };
})(window.Kit);
