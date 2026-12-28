/* core/events.js — sự kiện chung qua document (CustomEvent tên "k:<tên>").
   Xuất: Kit.on(name, fn) → hàm huỷ, Kit.emit(name, detail).
   Sự kiện kit phát: k:theme {dark}, k:step {index, total, el}, k:ready, k:tabs {index, el}, k:modal {open, el}, k:toggle {el, value, pressed},
   k:lang {lang} (trang nhiều ngôn ngữ vừa chuyển tại chỗ),
   k:mount {root} (Kit.mount vừa dựng xong một khối chèn sau), k:gallery {open, id, view},
   k:exercise {el, score, max, done} (một bài tập vừa chấm: done true; vừa làm lại: done false). */
(function (Kit) {
  'use strict';
  Kit.on = function (name, fn) {
    var h = function (e) { fn(e.detail, e); };
    document.addEventListener('k:' + name, h);
    return function () { document.removeEventListener('k:' + name, h); };
  };
  Kit.emit = function (name, detail) {
    document.dispatchEvent(new CustomEvent('k:' + name, { detail: detail }));
  };
})(window.Kit);
