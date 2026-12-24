/* core/print.js — in ra giấy luôn bằng theme sáng, khối gập mở sẵn; in xong trả lại đúng như cũ.
   Phần còn lại (bước, tab đang ẩn; bảng cuộn; nút bấm) ở css/utilities/print.css. */
(function (Kit) {
  'use strict';
  var root = document.documentElement, back = null;
  addEventListener('beforeprint', function () {
    if (back) return;
    var dark = root.classList.contains('dark'), shut = Array.prototype.slice.call(document.querySelectorAll('details:not([open])'));
    var names = shut.map(function (d) { return d.getAttribute('name'); });
    if (dark) { root.classList.remove('dark'); root.classList.add('light'); }
    shut.forEach(function (d) { d.removeAttribute('name'); d.open = true; });   // name: cả nhóm chỉ mở được một khối
    if (dark) Kit.emit('theme', { dark: false });                                // hình vẽ bằng màu đã tính (canvas) vẽ lại
    dispatchEvent(new Event('resize'));                                          // hình trong khối vừa mở tự đo
    back = function () {
      if (dark) { root.classList.remove('light'); root.classList.add('dark'); }
      shut.forEach(function (d, i) { d.open = false; if (names[i] != null) d.setAttribute('name', names[i]); });
      if (dark) Kit.emit('theme', { dark: true });
    };
  });
  addEventListener('afterprint', function () { if (back) back(); back = null; });
})(window.Kit);
