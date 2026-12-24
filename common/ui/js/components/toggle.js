/* components/toggle.js — nút bật / tắt và nhóm chọn một, giữ aria-pressed đúng.
   button[data-k-toggle]: bấm đổi true ↔ false. .k-btn-group[data-k-toggle]: bấm một nút thì nút ấy true, các nút kia false.
   Phát k:toggle {el, value, pressed}. Hình tự quản aria-pressed bằng JS riêng thì đừng gắn data-k-toggle. */
Kit.define('toggle', function (Kit) {
  'use strict';
  return {
    init: function () {
      document.addEventListener('click', function (e) {
        var b = e.target.closest('button'), group = b && b.closest('[data-k-toggle]');
        if (!group || b.disabled) return;
        var on = group === b ? b.getAttribute('aria-pressed') !== 'true' : true;
        if (group !== b) Kit.$$('button', group).forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', String(on));
        Kit.emit('toggle', { el: b, value: b.value || b.textContent.trim(), pressed: on });
      });
    }
  };
});
