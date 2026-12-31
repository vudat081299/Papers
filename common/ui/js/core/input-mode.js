/* core/input-mode.js — vòng focus chỉ hiện khi dùng bàn phím. html.k-pointer = trang vừa mở, hoặc lần thao tác gần nhất là chuột / chạm / bút:
   css/base/reset.css tắt vòng focus khi có class này, kể cả khi JS vẽ lại hình rồi focus() lại bằng code.
   Về chế độ bàn phím khi: Tab; Enter / Space; phím mũi tên… mà component có xử lý (preventDefault) hoặc ô tự xử lý
   (thanh trượt, select, radio). Gõ chữ trong ô nhập, phím tắt một chữ, phím bổ trợ, Esc (chỉ đóng, không phải đi tới đâu), cuộn trang bằng phím không bật vòng.
   Xuất: Kit.byKeyboard() → bool. */
(function (Kit) {
  'use strict';
  var root = document.documentElement;
  function set(pointer) { root.classList.toggle('k-pointer', pointer); }
  set(true);
  addEventListener('pointerdown', function () { set(true); }, true);
  addEventListener('keydown', function (e) {
    if (e.key === 'Tab') { set(false); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1 && !/^(Enter|Arrow|Home|End|Page)/.test(e.key) || e.key.length === 1 && e.key !== ' ') return;
    var t = e.target, typing = t.matches && t.matches('textarea, [contenteditable], input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button])');
    if (typing) return;
    var own = t.matches && t.matches('select, input') || /^(Enter| )$/.test(e.key) && t !== document.body;
    if (own) set(false);
    else setTimeout(function () { if (e.defaultPrevented) set(false); }, 0);   // mũi tên: chỉ khi component đã dùng phím ấy
  }, true);
  Kit.byKeyboard = function () { return !root.classList.contains('k-pointer'); };
})(window.Kit);
