/* components/scroll-hint.js — dấu hiệu "còn nữa, kéo ngang" cho khối cuộn ngang: bảng (.k-sheet__scroll), công thức (.k-formula__tex,
   .katex-display), bảng trong viz (.k-viz__panel), và mọi [data-k-scroll-x]. Khi khối rộng hơn khung: thêm .k-scrollx và
   data-k-at="start|mid|end"; CSS làm mờ mép còn nội dung (mask, không che ô). Tự quét lại khi trang chèn nội dung mới (KaTeX, viz).
   Xuất: Kit.scrollHint.scan(root). */
Kit.define('scroll-hint', function (Kit) {
  'use strict';
  var SEL = '.k-sheet__scroll, .k-formula__tex, .katex-display, .k-viz__panel, [data-k-scroll-x]';
  var ro = new ResizeObserver(function (es) { es.forEach(function (e) { check(e.target); }); });
  function check(el) {
    var over = el.scrollWidth > el.clientWidth + 1;
    el.classList.toggle('k-scrollx', over);
    if (!over) { el.removeAttribute('data-k-at'); return; }
    var x = Math.abs(el.scrollLeft), max = el.scrollWidth - el.clientWidth;
    el.setAttribute('data-k-at', x <= 1 ? 'start' : x >= max - 1 ? 'end' : 'mid');
  }
  function wire(el) {
    if (el.__kHint) return;
    el.__kHint = 1;
    el.addEventListener('scroll', function () { check(el); }, { passive: true });
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    check(el);
  }
  function scan(root) { Kit.$$(SEL, root || document).forEach(wire); }
  return {
    scan: scan,
    init: function () {
      scan();
      var t = 0;
      new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; scan(); }, 300); })
        .observe(document.body, { childList: true, subtree: true });
    }
  };
});
