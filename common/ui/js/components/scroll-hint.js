/* components/scroll-hint.js — dấu hiệu "còn nữa, kéo ngang" cho khối cuộn ngang: bảng (.k-sheet__scroll), công thức (.k-formula__tex,
   .katex-display), code (pre), dãy tab (.k-tabs__list), bảng trong viz (.k-viz__panel), và mọi [data-k-scroll-x]. Khi khối rộng hơn
   khung: thêm .k-scrollx và data-k-at="start|mid|end"; CSS làm mờ mép còn nội dung (mask, không che ô).
   Bảng, code cao hơn khung: .k-scrolly + data-k-at-y, cùng cách. Bảng chỉ tràn dọc ít (≤ 120px) và không đặt --k-sheet-max:
   .is-fit, bỏ khung cuộn lồng. Bảng cao theo trang (.k-sheet--flow) vừa bề ngang: .is-narrow, tiêu đề dính theo trang. Tự quét lại khi trang chèn nội dung mới (KaTeX, viz) và khi font tải xong.
   Xuất: Kit.scrollHint.scan(root). */
Kit.define('scroll-hint', function (Kit) {
  'use strict';
  var SEL = '.k-sheet__scroll, .k-formula__tex, .katex-display, .k-article pre, .k-tabs__list, .k-viz__panel, [data-k-scroll-x]';
  /* Theo dõi cả khung lẫn con đầu (nội dung đổi cỡ mà khung không đổi). Con có thể đã bị hình vẽ lại gỡ khỏi trang. */
  var ro = new ResizeObserver(function (es) {
    es.forEach(function (e) { [e.target, e.target.parentElement].forEach(function (el) { if (el && el.__kHint) check(el); }); });
  });
  var FIT = 120;     // px tràn dọc còn chấp nhận cho bảng cao thêm thay vì cuộn lồng
  function mark(el, cls, attr, pos, max) {
    var over = max > 1;
    el.classList.toggle(cls, over);
    if (!over) el.removeAttribute(attr);
    else el.setAttribute(attr, pos <= 1 ? 'start' : pos >= max - 1 ? 'end' : 'mid');
  }
  /* Tràn dọc của bảng tính theo chiều cao <table>: scrollHeight gồm cả vùng chạm trong suốt của .term thò khỏi hàng cuối. */
  function overY(el) {
    var t = el.classList.contains('k-sheet__scroll') && el.firstElementChild;
    return t && t.tagName === 'TABLE' ? Math.ceil(t.getBoundingClientRect().height) - el.clientHeight : el.scrollHeight - el.clientHeight;
  }
  /* Đo lúc chưa có .is-fit rồi mới quyết, nên đổi bề rộng màn thì kết quả vẫn đúng. */
  function fit(el) {
    if (getComputedStyle(el).getPropertyValue('--k-sheet-max').trim()) return;
    el.classList.remove('is-fit');
    var d = overY(el);
    if (d > 1 && d <= FIT) el.classList.add('is-fit');
  }
  function narrow(el) { el.classList.toggle('is-narrow', el.clientWidth > 0 && el.scrollWidth - el.clientWidth <= 1); }   // bề rộng 0: đang gập, chưa biết
  function check(el, moved) {
    if (getComputedStyle(el).overflowX === 'visible') { el.classList.remove('k-scrollx'); el.removeAttribute('data-k-at'); return; }   // khung không cuộn (V.windowGrid): phần thò ra là chỗ của vòng focus
    var sheet = el.classList.contains('k-sheet__scroll');
    if (sheet && moved !== true) { fit(el); if (el.closest('.k-sheet--flow')) narrow(el); }
    mark(el, 'k-scrollx', 'data-k-at', Math.abs(el.scrollLeft), el.scrollWidth - el.clientWidth);
    if (sheet || el.tagName === 'PRE') mark(el, 'k-scrolly', 'data-k-at-y', el.scrollTop, overY(el));
  }
  function watchChild(el) {
    var c = el.firstElementChild;
    if (c === el.__kChild) return false;
    if (el.__kChild) ro.unobserve(el.__kChild);
    el.__kChild = c;
    if (c) ro.observe(c);
    return true;
  }
  function wire(el) {
    if (el.__kHint) { if (watchChild(el)) check(el); return; }
    el.__kHint = 1;
    el.addEventListener('scroll', function () { check(el, true); }, { passive: true });
    ro.observe(el);
    watchChild(el);
    check(el);
  }
  function scan(root) { Kit.$$(SEL, root || document).forEach(wire); }
  /* KaTeX đổi bề rộng khi font của nó tải xong mà khung không đổi cỡ, nên ResizeObserver không báo. */
  function recheck() { Kit.$$(SEL).forEach(function (el) { if (el.__kHint) check(el); }); }
  return {
    scan: scan,
    init: function () {
      scan();
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', recheck);
      window.addEventListener('load', recheck);
      var t = 0;
      new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; scan(); }, 300); })
        .observe(document.body, { childList: true, subtree: true });
    }
  };
});
