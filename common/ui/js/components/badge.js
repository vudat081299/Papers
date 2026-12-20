/* components/badge.js — <span class="k-stars" data-stars="4"></span> → ★★★★☆ (đọc màn hình: "Priority 4 of 5");
   <span data-k-readtime></span> → "~12 min read" tính từ chữ trong .k-article (200 từ / phút).
   Xuất: Kit.badge.stars(el, n), Kit.badge.readTime(). */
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
  function readTime() {
    var a = Kit.$('.k-article') || Kit.$('main');
    var words = a ? a.textContent.trim().split(/\s+/).length : 0;
    return Math.max(1, Math.round(words / 200));
  }
  return {
    stars: stars,
    readTime: readTime,
    init: function () {
      Kit.$$('.k-stars[data-stars]').forEach(function (el) { stars(el, parseFloat(el.getAttribute('data-stars'))); });
      var rt = Kit.$$('[data-k-readtime]');
      if (rt.length) {
        var m = readTime();
        rt.forEach(function (el) { el.textContent = '~' + m + ' min read'; });
      }
    }
  };
});
