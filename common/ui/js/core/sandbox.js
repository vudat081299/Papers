/* core/sandbox.js — trang mẫu nằm trong khung xem thử (<html data-k-sandbox>, ví dụ common/ui/demo/shell.html); kit.js chỉ nạp file này khi có thuộc tính ấy.
   Trang mẫu chạy như trang thật nhưng không để lại gì cho người đọc:
   - Kit.store ghi vào bộ nhớ tạm, không vào localStorage. Riêng theme: đọc lựa chọn thật và theo trang ngoài khi nó đổi.
   - Link #id cuộn trong trang mẫu: không thêm vào lịch sử trình duyệt, không kéo trang ngoài cuộn theo. Link sang trang khác không chạy (trang ấy không có thật). */
(function (Kit) {
  'use strict';
  var mem = {}, real = Kit.store, THEME = 'hub-theme';
  Kit.store = {
    get: function (k) { return k in mem ? mem[k] : k === THEME ? real.get(k) : null; },
    set: function (k, v) { mem[k] = String(v); },
    remove: function (k) { mem[k] = null; }
  };
  addEventListener('storage', function (e) { if (e.key === THEME || e.key === null) delete mem[THEME]; }, true);   // trang ngoài vừa đổi theme: theo nó
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]'), raw = a && a.getAttribute('href');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    if (raw[0] !== '#') return;
    var id = decodeURIComponent(raw.slice(1)), el = document.getElementById(id), top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    if (el) scrollTo({ top: el === document.body ? 0 : el.getBoundingClientRect().top + scrollY - top });
  });
})(window.Kit);
