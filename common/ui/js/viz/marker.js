/* viz/marker.js — đầu mũi tên SVG. V.arrow(svg, {color, size, orient}) → chuỗi 'url(#id)' để gắn vào 'marker-end' / 'marker-start'.
   color: màu đầu mũi tên (mặc định ink-3); size: markerWidth = markerHeight (mặc định 6);
   orient: 'auto' (mặc định) hoặc 'auto-start-reverse' (marker-start quay ngược). Mỗi lần gọi tạo một <marker> id riêng trong <defs>. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.arrow = function (svg, o) {
    o = o || {};
    var id = Kit.uid('k-arrow'), s = o.size || 6;
    var mk = V.el('marker', { id: id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: s, markerHeight: s, orient: o.orient || 'auto' }, V.defs(svg));
    V.el('path', { d: 'M0,0 L10,5 L0,10 z', fill: o.color || V.colors().ink3 }, mk);
    return 'url(#' + id + ')';
  };
})(window.Kit);
