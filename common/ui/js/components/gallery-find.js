/* components/gallery-find.js — ô tìm cho các lưới gallery của trang (css/components/gallery.css).
   <div class="k-search" data-k-gallery-find data-k-slash><input class="k-input" type="search" …></div>
   So tên ô và data-keywords của template, bỏ dấu tiếng Việt; mọi từ gõ vào đều phải có mặt. Nhóm (.k-section--group) không còn ô nào thì ẩn.
   Enter mở ô khớp nhất. Phần tử data-k-find-hide ẩn khi đang tìm. Không có kết quả: khối .k-empty có nút xoá chữ. */
Kit.define('gallery-find', function (Kit) {
  'use strict';
  var fold, box, status, empty, best = null;
  function score(name, words, q) {   // 0: không khớp
    var hay = ' ' + name + ' ' + words;
    if (!q.split(' ').every(function (w) { return hay.indexOf(' ' + w) >= 0 || (w.length > 2 && hay.indexOf(w) >= 0); })) return 0;
    return name === q ? 5 : name.indexOf(q) === 0 ? 4 : (' ' + name).indexOf(' ' + q) >= 0 ? 3 : name.indexOf(q) >= 0 ? 2 : 1;
  }
  function find(value) {
    var q = fold(value), n = 0, top = 0, scope = box.closest('.k-article') || document.body;
    best = null;
    scope.classList.toggle('is-finding', !!q);
    Kit.$$('[data-k-find-hide]', scope).forEach(function (el) { el.hidden = !!q; });
    Kit.$$('.k-section--group', scope).forEach(function (g) {
      var hit = 0;
      Kit.$$('.k-gallery__item', g).forEach(function (b) {
        var s = q ? score(fold(Kit.$('.k-gallery__name', b).textContent), fold(b.getAttribute('data-keywords') || ''), q) : 1;
        b.hidden = !s;
        if (s) hit++;
        if (q && s > top) { top = s; best = b; }
      });
      g.hidden = !!q && !hit;
      Kit.$$(':scope .k-section', g).forEach(function (s) { s.hidden = !!q && !Kit.$('.k-gallery__item:not([hidden])', s); });
      n += hit;
    });
    status.textContent = !q ? '' : n + (n === 1 ? ' component' : ' components') + (best ? ' · Enter opens ' + Kit.$('.k-gallery__name', best).textContent : '');
    empty.hidden = !q || n > 0;
    if (!empty.hidden) Kit.$('.k-empty__title', empty).textContent = 'No component matches “' + value.trim() + '”';
  }
  return {
    init: function () {
      box = Kit.$('[data-k-gallery-find]');
      if (!box || status) return;
      fold = Kit.search.fold;
      status = Kit.h('p', { class: 'k-gallery-status', role: 'status', lang: 'en' });
      empty = Kit.h('div', { class: 'k-empty', lang: 'en', hidden: true }, [Kit.h('p', { class: 'k-empty__title' }), Kit.h('p', null, 'Try a shorter word, or a synonym.'),
        Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button' }, 'Clear search')]);
      Kit.$('button', empty).addEventListener('click', function () { Kit.search.clear(box); Kit.$('input', box).focus(); });
      box.after(status, empty);
      Kit.on('search', function (d) {
        if (d.el !== box) return;
        find(d.value);
        if (d.enter && best) best.click();
      });
      // Link tới một chỗ đang bị ẩn (mục lục, thanh trên): xoá chữ tìm trước khi trình duyệt cuộn.
      document.addEventListener('click', function (e) {
        var a = e.target.closest('a[href^="#"]'), t = a && document.getElementById(a.getAttribute('href').slice(1));
        if (t && t.closest('[hidden]') && Kit.$('input', box).value) Kit.search.clear(box);
      }, true);
      if (Kit.$('input', box).value) find(Kit.$('input', box).value);
    }
  };
});
