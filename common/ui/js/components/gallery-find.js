/* components/gallery-find.js — ô tìm cho các lưới gallery của trang (css/components/gallery.css).
   <div class="k-search" data-k-gallery-find data-k-slash><input class="k-input" type="search" …></div>
   So tên ô và data-keywords của template, bỏ dấu tiếng Việt; mọi từ gõ vào đều phải có mặt. Nhóm (.k-section--group) không còn ô nào thì ẩn.
   Enter mở ô khớp nhất. Phần tử data-k-find-hide ẩn khi đang tìm. Không có kết quả: khối .k-empty có nút xoá chữ.
   Trang của kit (có trong Kit.fieldSwitch.list): ít kết quả, hoặc bộ khác khớp hơn hẳn, thì chỉ sang ô khớp ở các bộ khác. Dữ liệu: kits/index.json (tools/kit-catalog.cjs sinh), tải khi gõ lần đầu. */
Kit.define('gallery-find', function (Kit) {
  'use strict';
  var FEW = 3, MORE = 6;                          // còn từ FEW ô trở xuống thì gợi ý, nhiều nhất MORE ô
  var fold, box, status, empty, more, index, best = null;
  /* Điểm của một ô = trung bình điểm các từ: đúng từ trong tên 6, đúng từ khoá 5 (từ khoá đứng trước hơn một chút), đầu từ trong tên 4,
     đầu từ khoá 3, giữa từ 1. Thiếu một từ: 0. Từ khoá có nguyên cụm nhiều từ: thêm 1. Tên trùng cả câu: 9. */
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
    return mid ? 1 : sum / Q.length + (name.indexOf(q) === 0 ? .1 : 0) + (Q.length > 1 && (' ' + words + ' ').indexOf(' ' + q + ' ') >= 0 ? 1 : 0);
  }
  /* Ô khớp ở bộ khác: [[bộ, id, tên, từ khoá]] → link, khớp nhất trước. */
  function others(q) {
    var fields = Kit.fieldSwitch ? Kit.fieldSwitch.list : [], now = Kit.fieldSwitch && Kit.fieldSwitch.current();
    return !now || !index || !index.length ? [] : index.map(function (r) { return { r: r, s: r[0] === now ? 0 : score(fold(r[2]), r[3], q), f: fields.filter(function (f) { return f.id === r[0]; })[0] }; })
      .filter(function (o) { return o.s > 1 && o.f; }).sort(function (a, b) { return b.s - a.s; }).slice(0, MORE);
  }
  function load() {
    if (index || !Kit.fieldSwitch || !Kit.fieldSwitch.current()) return;
    index = [];
    fetch(Kit.base + 'kits/index.json').then(function (r) { return r.json(); }).then(function (d) { index = d; find(Kit.$('input', box).value); }, function () { /* không tải được: chỉ tìm trong trang */ });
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
    if (q) load();
    var far = q ? others(q) : [], beat = far.length && far[0].s > top + .5;   // bộ khác khớp hơn hẳn thì chỉ sang, Enter cũng mở ô ấy
    if (beat) best = null; else if (n > FEW) far = [];
    more.replaceChildren.apply(more, far.length ? [Kit.h('p', { class: 'k-gallery-more__t' }, 'In other kits'), Kit.h('ul', null, far.map(function (o) {
      return Kit.h('li', null, [Kit.h('a', { href: Kit.base + o.f.page + '#' + o.r[1] }, o.r[2]), Kit.h('span', null, o.f.title)]);
    }))] : []);
    status.textContent = !q ? '' : n + (n === 1 ? ' component' : ' components') + (best ? ' · Enter opens ' + Kit.$('.k-gallery__name', best).textContent : far.length ? ' here · Enter opens ' + far[0].r[2] + ' in ' + far[0].f.title : '');
    empty.hidden = !q || n > 0 || far.length > 0;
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
      more = Kit.h('div', { class: 'k-gallery-more', lang: 'en' });
      box.after(status, more, empty);
      Kit.on('search', function (d) {
        if (d.el !== box) return;
        find(d.value);
        var a = d.enter && Kit.$('a', more);
        if (d.enter && best) best.click(); else if (a) a.click();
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
