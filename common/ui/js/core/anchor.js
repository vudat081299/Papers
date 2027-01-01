/* core/anchor.js — mở trang bằng link có #neo: giữ tiêu đề đích ngay dưới thanh trên kể cả khi trang còn cao thêm sau khi tải
   (KaTeX, hình viz, font, khối gập mở ra). Trình duyệt chỉ cuộn một lần lúc đầu, nên nội dung phía trên lớn thêm làm người đọc
   rơi xuống quá đích. Ở đây: canh lại đích mỗi khi bố cục đổi, trong tối đa 4 giây, và dừng ngay khi người đọc tự cuộn / bấm.
   Kit.anchor.start(ms, gap): canh theo hàm gap() → số px còn phải cuộn (null: chưa biết) thay cho #neo; đang canh như vậy thì start(ms) thường bị bỏ qua (lang-switch.js).
   Không chạy khi tải lại / quay lại (trình duyệt tự khôi phục vị trí cũ). Kit.anchor.returned(): hash vừa đổi vì Back, Forward; nghe hashchange mà thấy true thì chỉ khôi phục lựa chọn, đừng cuộn. Độ lệch = scroll-padding-top của <html> + scroll-margin-top của đích. */
(function (Kit) {
  'use strict';
  var stopAt = 0, target = null, gap = null, ro = null;
  function find() {
    var id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* hash hỏng */ }
    return id ? document.getElementById(id) || document.getElementsByName(id)[0] || null : null;
  }
  function offset(el) {
    var cs = getComputedStyle(document.documentElement);
    return (parseFloat(cs.scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  }
  function settle() {
    if (!target || Date.now() > stopAt) return stop();
    if (!target.isConnected || target.getClientRects().length === 0) return;
    var d = gap ? gap() : target.getBoundingClientRect().top - offset(target);
    if (d == null) return;
    var max = document.documentElement.scrollHeight - innerHeight;
    if (Math.abs(d) > 2 && !(d > 0 && scrollY >= max - 1)) window.scrollTo({ top: scrollY + d, behavior: 'instant' });
  }
  var raf = 0;
  function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; settle(); }); }
  function stop() {
    target = gap = null;
    if (ro) { ro.disconnect(); ro = null; }
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) { removeEventListener(t, stop, true); });
  }
  function start(ms, fn) {
    if (gap && !fn && Date.now() < stopAt) return;
    stop();
    gap = fn || null;
    target = fn ? document.body : find();
    if (!target) return;
    stopAt = Date.now() + ms;
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) { addEventListener(t, stop, { capture: true, passive: true }); });
    ro = new ResizeObserver(later);
    ro.observe(document.body);
    later();
    setTimeout(settle, ms - 50);
  }
  /* Mỗi mục lịch sử mang một số kSeen; gặp lại số đã có là Back hoặc Forward. Nghe ở pha capture để chạy trước mọi component.
     Chỗ đọc của từng mục tự nhớ: mục từng bị replaceState đổi #neo thì Chromium cuộn về neo thay vì về chỗ cũ. */
  var back = false, was = {}, cur = 0;
  function seen() {
    var n = (history.state || {}).kSeen;
    if (!n) history.replaceState(Object.assign({}, history.state, { kSeen: n = Date.now() + Math.random() }), '');
    return n;
  }
  cur = seen();
  addEventListener('hashchange', function () {
    was[cur] = scrollY; back = !!(history.state || {}).kSeen; cur = seen();
    var y = was[cur]; if (back && y !== undefined) start(600, function () { return y - scrollY; });
  }, true);
  addEventListener('click', function () { back = false; }, true);
  Kit.anchor = { settle: settle, start: start, returned: function () { return back; } };
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (location.hash && !(nav && (nav.type === 'reload' || nav.type === 'back_forward'))) {
    var go = function () { start(4000); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    addEventListener('load', later);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  }
})(window.Kit);
