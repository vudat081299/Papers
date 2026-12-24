/* components/search.js — ô tìm .k-search (css/components/search.css).
   <div class="k-search"><input class="k-input" type="search" placeholder="Search…" aria-label="Search"></div>
   Kit thêm: kính lúp, nút xoá. data-k-slash trên .k-search: phím / đưa con trỏ vào ô. Esc xoá chữ.
   Phát k:search {el, input, value} mỗi lần gõ hoặc xoá; {…, enter: true} khi bấm Enter. Trang tự lọc theo sự kiện ấy.
   Xuất: Kit.search.fold(chữ) → chữ thường, bỏ dấu, để so; Kit.search.clear(el). */
Kit.define('search', function (Kit) {
  'use strict';
  var bound = false;
  function fold(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function typing(t) { return t.closest && t.closest('input, textarea, select, [contenteditable]'); }
  function setup(box) {
    var input = Kit.$('input', box);
    if (!input || Kit.$('.k-search__ico', box)) return;
    var clear = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-search__clear', type: 'button', 'aria-label': Kit.t('Clear search'), hidden: true, html: Kit.icon('close') });
    function tell(enter) { clear.hidden = !input.value; Kit.emit('search', { el: box, input: input, value: input.value, enter: !!enter }); }
    box._kClear = function () { input.value = ''; tell(); };
    box.insertBefore(Kit.h('span', { class: 'k-search__ico', 'aria-hidden': 'true', html: Kit.icon('search') }), input);
    box.appendChild(clear);
    if (box.hasAttribute('data-k-slash')) { box.appendChild(Kit.h('kbd', { class: 'k-kbd', 'aria-hidden': 'true' }, '/')); input.setAttribute('aria-keyshortcuts', '/'); }
    input.addEventListener('input', function () { tell(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); box._kClear(); }
      if (e.key === 'Enter') { e.preventDefault(); tell(true); }
    });
    clear.addEventListener('click', function () { box._kClear(); input.focus(); });
    if (input.value) tell();
  }
  function all(root) {
    Kit.$$('.k-search', root).forEach(setup);
    if (bound) return;
    bound = true;
    document.addEventListener('keydown', function (e) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || Kit.$('dialog[open]')) return;
      var i = Kit.$('.k-search[data-k-slash] > input');
      if (i) { e.preventDefault(); i.focus(); i.select(); }
    });
  }
  return { fold: fold, clear: function (el) { if (el && el._kClear) el._kClear(); }, init: function () { all(); }, mount: all };
});
