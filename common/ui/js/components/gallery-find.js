/* components/gallery-find.js — ô tìm cho các lưới gallery của trang (css/components/gallery.css).
   <div class="k-search" data-k-gallery-find data-k-slash><input class="k-input" type="search" …></div>
   So tên ô và data-keywords của template, bỏ dấu tiếng Việt; mọi từ gõ vào đều phải có mặt. Nhóm (.k-section--group) không còn ô nào thì ẩn.
   Enter mở ô khớp nhất. Phần tử data-k-find-hide ẩn khi đang tìm. Không có kết quả: khối .k-empty có nút xoá chữ. */
Kit.define('gallery-find', function (Kit) {
  'use strict';
  var fold, box, status, empty, best = null;
  /* Điểm của một ô = trung bình điểm các từ: đúng từ trong tên 6, đúng từ khoá 5 (từ khoá đứng trước hơn một chút), đầu từ trong tên 4,
     đầu từ khoá 3, giữa từ 1. Thiếu một từ: 0. Tên trùng cả câu: 9. */
  function score(name, words, q) {
    var N = name.split(' '), K = words.split(' '), Q = q.split(' '), sum = 0, mid = false;
    function head(list, w) { return list.some(function (t) { return t.indexOf(w) === 0; }); }
    if (name === q) return 9;
    for (var i = 0; i < Q.length; i++) {
      var w = Q[i], k = K.indexOf(w);
      var s = N.indexOf(w) >= 0 ? 6 : k >= 0 ? 5 - k * .01 : head(N, w) ? 4 : head(K, w) ? 3 : w.length > 2 && (name + ' ' + words).indexOf(w) >= 0 ? 1 : 0;
      if (!s) return 0;
      if (s === 1) mid = true;
      sum += s;
    }
    return mid ? 1 : sum / Q.length + (name.indexOf(q) === 0 ? .1 : 0);
  }
  function find(value) {
    var q = fold(value), n = 0, top = 0, scope = box.closest('.k-article') || document.body;
    best = null;
    scope.classList.toggle('is-finding', !!q);
    Kit.$$('[data-k-find-hide]', scope).forEach(function (el) { el.hidden = !!q; });
    var all = Kit.$$('.k-section--group .k-gallery__item', scope).map(function (b) {
      var s = q ? score(fold(Kit.$('.k-gallery__name', b).textContent), fold(b.getAttribute('data-keywords') || ''), q) : 1;
      if (q && s > top) { top = s; best = b; }
      return [b, s];
    });
    all.forEach(function (o) { o[0].hidden = !o[1] || (top > 1 && o[1] <= 1); });   // khớp giữa từ chỉ dùng khi không ô nào khớp từ đầu từ
    Kit.$$('.k-section--group', scope).forEach(function (g) {
      var hit = Kit.$$('.k-gallery__item:not([hidden])', g).length;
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
