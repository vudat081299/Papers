/* core/base-url.js — đường dẫn tương đối theo vị trí kit, nạp script / CSS.
   Xuất: Kit.url(rel) (tính từ common/ui/), Kit.root (gốc repo = common/ui/../../), Kit.loadScript(url), Kit.loadCss(url). */
(function (Kit) {
  'use strict';
  Kit.url = function (rel) { return new URL(rel, Kit.base).href; };
  Kit.root = new URL('../../', Kit.base).href;
  var cache = {};
  /** Nạp một script thường một lần; trả Promise. */
  Kit.loadScript = function (url) {
    if (cache[url]) return cache[url];
    cache[url] = new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = url; s.async = false;
      s.onload = function () { ok(); };
      s.onerror = function () { fail(new Error('Kit: cannot load ' + url)); };
      document.head.appendChild(s);
    });
    return cache[url];
  };
  Kit.loadCss = function (url) {
    if (cache[url]) return cache[url];
    cache[url] = new Promise(function (ok) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = url;
      l.onload = l.onerror = function () { ok(); };
      document.head.appendChild(l);
    });
    return cache[url];
  };
  /** href của một trang (tương đối với thư mục gốc rel) có phải trang đang mở không. */
  Kit.isCurrent = function (absHref) {
    var a = new URL(absHref, location.href), b = location;
    var norm = function (p) { return p.replace(/index\.html$/, '').replace(/\/$/, ''); };
    return a.protocol === b.protocol && norm(a.pathname) === norm(b.pathname);
  };
})(window.Kit);
