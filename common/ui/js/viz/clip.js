/* viz/clip.js — cắt hình trong vùng vẽ (đường, vùng tô không tràn qua trục).
   V.clip(svg, rect, parent) → <g clip-path> mới, gắn vào parent (mặc định svg) ngay lúc gọi — gọi đúng chỗ muốn lớp hình nằm.
   rect: frame của V.frame ({x0, y1, w, h}) hoặc {x, y, width, height}. <clipPath> id riêng nằm trong <defs> của svg. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.clip = function (svg, rect, parent) {
    var r = rect.width != null ? rect : { x: rect.x0, y: rect.y1, width: rect.w, height: rect.h };
    var id = Kit.uid('k-clip');
    V.el('rect', { x: r.x, y: r.y, width: r.width, height: r.height }, V.el('clipPath', { id: id }, V.defs(svg)));
    return V.el('g', { 'clip-path': 'url(#' + id + ')' }, parent || svg);
  };
})(window.Kit);
