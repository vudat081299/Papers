/* viz/resize.js — vẽ lại theo bề rộng thật của khung (SVG viewBox đổi theo màn hình để chữ không bé tí trên điện thoại).
   V.onResize(el, fn(w), {min, measure, key}) → ResizeObserver.
   - Mặc định: gọi fn khi bề rộng (el.clientWidth) đổi quá `min` px (mặc định 4); lần đo đầu luôn gọi.
   - measure(): thay cách đo (ví dụ bề rộng đã kẹp). key(w): chỉ gọi khi giá trị key đổi (ví dụ w < 520 → bố cục hẹp);
     key được tính ngay lúc đăng ký, nên đăng ký sau lần vẽ đầu.
   V.innerW(el, min, max) → bề rộng thật bên trong lề của khung (px, đã làm tròn, kẹp trong [min, max]; mặc định 280–680) để làm bề rộng viewBox. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.onResize = function (el, fn, o) {
    o = o || {};
    var min = o.min == null ? 4 : o.min;
    var measure = o.measure || function () { return el.clientWidth; };
    var last = o.key ? o.key(measure()) : 0;
    var ro = new ResizeObserver(function () {
      if (!el.getClientRects().length) return;   // đang ẩn (tab, popup đóng): không vẽ ở bề rộng 0; hiện lại thì so với lần vẽ trước
      var w = measure();
      if (o.key) { var k = o.key(w); if (k === last) return; last = k; }
      else { if (min === 0 ? w === last : Math.abs(w - last) <= min) return; last = w; }
      fn(w);
    });
    ro.observe(el);
    return ro;
  };
  V.innerW = function (el, min, max) {
    var cs = getComputedStyle(el), w = el.clientWidth ? el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : max || 680;
    return Math.round(Kit.clamp(w, min == null ? 280 : min, max || 680));
  };
})(window.Kit);
