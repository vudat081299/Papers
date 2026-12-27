/* components/badge.js — <span class="k-stars" data-stars="4"></span> → ★★★★☆ (đọc màn hình: "Priority 4 of 5");
   <span data-k-readtime></span> → "~12 min read" tính từ chữ trong .k-article (200 từ / phút; không đếm hình, điều khiển, khối đang gập).
   data-k-readtime="<selector>": đếm khối tổ tiên gần nhất khớp selector (ví dụ ".k-hero" cho bản mẫu trong kit.html).
   Xuất: Kit.badge.stars(el, n), Kit.badge.readTime(root). */
Kit.define('badge', function (Kit) {
  'use strict';
  function stars(el, n) {
    n = Kit.clamp(Math.round(n), 0, 5);
    var max = parseInt(el.getAttribute('data-max'), 10) || 5;
    el.textContent = '';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', (el.getAttribute('data-label') || 'Priority') + ' ' + n + ' of ' + max);
    for (var i = 0; i < max; i++) el.appendChild(Kit.h('span', { class: i < n ? 'k-stars__on' : 'k-stars__off', 'aria-hidden': 'true' }, '★'));
  }
  /* Đếm chữ của bài: bỏ phần JS vẽ (svg, stage, điều khiển, readout) và bản MathML trùng của KaTeX; chèn khoảng trắng ở ranh giới
     khối, vì nội dung dựng từ JSON không có khoảng trắng giữa các thẻ (textContent sẽ dính "từ</p><p>từ" thành một từ). */
  /* Phần đang gập không tính: đó là chữ đọc thêm, ghi chú "phút đọc" nói về phần hiện ra. */
  var SKIP = 'details:not([open]) > :not(summary), svg, .k-viz__stage, .k-controls, .k-readouts, .katex-mathml, script, noscript, style, template';
  var BLOCK = 'p, li, h1, h2, h3, h4, h5, h6, dt, dd, td, th, tr, div, section, article, header, aside, figure, figcaption, caption, ' +
    'summary, details, dialog, pre, blockquote, button, nav, ul, ol, dl, table, br';
  function readTime(root) {
    var a = root || Kit.$('.k-article') || Kit.$('main');
    if (!a) return 1;
    var c = a.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll(SKIP), function (n) { n.remove(); });
    Array.prototype.forEach.call(c.querySelectorAll(BLOCK), function (n) { n.appendChild(document.createTextNode(' ')); });
    var t = c.textContent.trim();
    return Math.max(1, Math.round((t ? t.split(/\s+/).length : 0) / 200));
  }
  return {
    stars: stars,
    readTime: readTime,
    mount: function (root) {
      Kit.$$('.k-stars[data-stars]', root).forEach(function (el) { stars(el, parseFloat(el.getAttribute('data-stars'))); });
      var m = null;
      Kit.$$('[data-k-readtime]', root).forEach(function (el) {
        var sel = el.getAttribute('data-k-readtime'), box = sel && el.closest(sel);
        if (!box && m == null) m = readTime();
        el.textContent = Kit.t('~{n} min read', { n: box ? readTime(box) : m });
      });
    },
    init: function () { this.mount(document); }
  };
});
