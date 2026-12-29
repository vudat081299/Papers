/* core/print.js — in ra giấy: khối gập mở sẵn, hình đúng màu sáng; in xong trả lại đúng như cũ. Trang đang mở giữ nguyên theme.
   Bản in sáng nhờ css/tokens/colors.css (màu tối chỉ khai cho màn hình). Riêng hình có màu tính sẵn bằng JS không tự theo CSS:
   vẽ lại một lượt ở theme sáng, giữ bản sao .k-print-copy chỉ hiện khi in, rồi vẽ lại theme tối; xong hết trước khi màn hình kịp vẽ.
   Hình canvas; bước, tab đang ẩn; bảng cuộn; nút bấm: css/utilities/print.css. */
(function (Kit) {
  'use strict';
  var root = document.documentElement, back = null;
  function theme(dark) {
    root.classList.toggle('dark', dark); root.classList.toggle('light', !dark);
    Kit.emit('theme', { dark: dark });
  }
  function paper() {   // → các bản sao đã chèn
    var figs = Kit.$$('.k-viz').filter(function (f) { return !f.querySelector('canvas') && !f.parentNode.closest('.k-viz'); });
    theme(false);
    var light = figs.map(function (f) { return f.cloneNode(true); });
    theme(true);
    return light.filter(function (c, i) {
      if (c.outerHTML === figs[i].outerHTML) return false;
      Kit.$$('[name]', c).forEach(function (e) { e.removeAttribute('name'); });   // radio trùng tên sẽ bỏ chọn bản gốc
      c.classList.add('k-print-copy');
      figs[i].after(c);
      return true;
    });
  }
  addEventListener('beforeprint', function () {
    if (back) return;
    var dark = root.classList.contains('dark'), shut = Kit.$$('details:not([open])');
    var names = shut.map(function (d) { return d.getAttribute('name'); });
    shut.forEach(function (d) { d.removeAttribute('name'); d.open = true; });   // name: cả nhóm chỉ mở được một khối
    dispatchEvent(new Event('resize'));                                          // hình trong khối vừa mở tự đo
    var copies = dark ? paper() : [];
    back = function () {
      copies.forEach(function (c) { c.remove(); });
      shut.forEach(function (d, i) { d.open = false; if (names[i] != null) d.setAttribute('name', names[i]); });
      if (dark) Kit.emit('theme', { dark: true });                               // hình nào vẽ lại giữa lúc in thì về màu tối
    };
  });
  addEventListener('afterprint', function () { if (back) back(); back = null; });
})(window.Kit);
