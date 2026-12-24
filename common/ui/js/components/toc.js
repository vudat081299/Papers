/* components/toc.js — mục lục "On this page" dựng từ h2/h3 của .k-article (thiếu id thì tự đặt từ chữ), neo # cạnh tiêu đề,
   tô mục đang đọc, làm nhạt mục đã qua. Trên điện thoại: nút .k-fab mở cùng danh sách trong tấm đáy.
   Trong cột trái (aside.k-sidebar[data-k-page="toc"]): cùng tiêu đề, dựng thành nhóm gập được; ô của lưới gallery đứng dưới tiêu đề của nó.
   Markup: <aside class="k-toc" data-k-toc></aside>  (data-k-toc="h2" để chỉ lấy h2). Trang có details.k-details thì thêm nút Expand all. */
Kit.define('toc', function (Kit) {
  'use strict';
  var links = [], heads = [], marks = [], sheet, side = null, seen = null;   // side: hộp trong cột trái; seen: link của ô gallery vừa mở
  function label(h) { return h.getAttribute('data-toc') || h.textContent.replace(/#$/, '').trim(); }
  function build(box) {
    var article = Kit.$('.k-article') || Kit.$('main');
    if (!article) return;
    var sel = box.getAttribute('data-k-toc') === 'h2' ? 'h2' : 'h2, h3';
    heads = Kit.$$(sel, article).filter(function (h) { // Bỏ tiêu đề nằm trong component (thẻ bài báo, viz, popup…) và tiêu đề có class riêng; data-k-toc-skip để bỏ tay.
      if (h.hasAttribute('data-k-toc-skip') || (h.className && !h.closest('.k-section__head'))) return false;
      return !h.closest('.k-modal, .k-viz, .k-quiz, .k-stepper, .k-details, .k-paper, .k-card, .k-tldr, .k-callout, [data-k-toc-skip]'); });
    var used = {};
    heads.forEach(function (h) {
      // Tiêu đề đầu của section.k-section có id: dùng luôn id của section (link gọn, không đẻ id-2).
      var sec = h.closest('.k-section[id]');
      if (!h.id && sec && Kit.$('h2, h3', sec) === h) { h.dataset.kTarget = sec.id; }
      else if (!h.id) { var id = Kit.slug(h.textContent), i = 2; while (document.getElementById(id) || used[id]) id = Kit.slug(h.textContent) + '-' + i++; h.id = id; }
      var target = h.id || h.dataset.kTarget;
      used[target] = 1;
      if (!Kit.$('.k-anchor', h)) h.appendChild(Kit.h('a', { class: 'k-anchor', href: '#' + target, 'aria-label': 'Link to this section' }, '#'));
    });
    // Scroll-spy đo đúng phần tử link nhảy tới: section (khi link trỏ id của section) hoặc chính tiêu đề.
    marks = heads.map(function (h) { return (h.dataset.kTarget && document.getElementById(h.dataset.kTarget)) || h; });
    side = box.closest('.k-sidebar') ? box : null;
    if (side) return column(article);
    var list = Kit.h('ol', { class: 'k-toc__list' });
    heads.forEach(function (h) {
      var a = Kit.h('a', { href: '#' + (h.id || h.dataset.kTarget), class: h.tagName === 'H3' ? 'is-sub' : null }, label(h));
      list.appendChild(Kit.h('li', null, a));
    });
    box.innerHTML = '';
    box.setAttribute('aria-label', 'On this page');
    if (box.tagName !== 'NAV') box.setAttribute('role', 'navigation');
    box.appendChild(Kit.h('p', { class: 'k-toc__title' }, 'On this page'));
    box.appendChild(list);
    var foot = Kit.h('div', { class: 'k-toc__foot' });
    if (Kit.$('details.k-details', article)) foot.appendChild(Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-k-expand-all': '' }, 'Expand all'));
    foot.appendChild(Kit.h('a', { class: 'k-btn k-btn--sm k-btn--ghost', href: '#top' }, '↑ Back to top'));
    box.appendChild(foot);
    links = Kit.$$('a', list);
    return list;
  }
  /* Cột trái: h2 → h3 → ô gallery (template chưa dựng, hoặc ô đã dựng) của mục ấy. */
  function column(article) {
    var items = [], top = null, open = side.closest('.k-sidebar').hasAttribute('data-k-open-groups');
    var stops = Kit.$$('h2, h3, [data-k-gallery] > template[id], .k-gallery__item', article), at = null;
    stops.forEach(function (n) {
      if (heads.indexOf(n) >= 0) {
        at = { title: label(n), href: '#' + (n.id || n.dataset.kTarget), children: [], sec: n.closest('.k-section') };
        if (n.tagName === 'H2' || !top) { at.open = open; items.push(at); if (n.tagName === 'H2') top = at; } else top.children.push(at);
      } else if (at && n.id && !/^H/.test(n.tagName)) (at.sec && at.sec.contains(n) ? at : top || at).children.push({ title: n.getAttribute('data-title') || Kit.$('.k-gallery__name', n).textContent, href: '#' + n.id });
    });
    Kit.sidenav.fill(side, items);
    links = marks.map(function (m, i) { return find('#' + (heads[i].id || heads[i].dataset.kTarget)); });
    seen = null;
    return side;
  }
  function find(href) { return Kit.$$('a[href]', side).filter(function (a) { return a.getAttribute('href') === href; })[0] || null; }
  function spy() {
    var y = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 72) + 8;
    var cur = -1;
    marks.forEach(function (m, i) { if (m.getBoundingClientRect().top <= y) cur = i; });
    var bottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    if (bottom && marks.length) cur = marks.length - 1;
    if (side) {
      var on = links[cur] || null;
      if (seen && !(on && on.closest('li').contains(seen)) && !Kit.$('dialog.k-gallery-sheet[open]')) seen = null;
      Kit.sidenav.current(side, seen || on);
      return;
    }
    [links, sheet ? Kit.$$('a', sheet) : []].forEach(function (set) {
      set.forEach(function (a, i) {
        a.classList.toggle('is-active', i === cur);
        a.classList.toggle('is-read', i < cur);
        if (i === cur) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
    });
    // Mục lục dài hơn màn: cuộn nó theo để mục đang đọc luôn thấy được.
    var a = links[cur], box = a && a.closest('.k-toc');
    if (box && box.scrollHeight > box.clientHeight) {
      var r = a.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (r.top < b.top + 24 || r.bottom > b.bottom - 24) box.scrollTop += r.top - b.top - box.clientHeight / 3;
    }
  }
  /* Dựng lại sau khi tiêu đề thêm, bớt, ẩn (nội dung nạp muộn, đổi tab, ô tìm). */
  function rebuild() {
    var box = Kit.$('[data-k-toc]');
    if (!box) return;
    if (sheet) { Kit.modal.close(sheet); sheet.remove(); sheet = null; }
    if (build(box)) spy();
  }
  return {
    refresh: spy,
    rebuild: rebuild,
    init: function () {
      var box = Kit.$('[data-k-toc]');
      if (!box) return;
      if (!document.getElementById('top')) document.body.id = document.body.id || 'top';
      if (!build(box)) return;
      var raf = 0;
      addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; spy(); }); }, { passive: true });
      spy();
      Kit.on('gallery', function (d) { if (side && d.open) { seen = find('#' + d.id); spy(); } });
      document.addEventListener('click', function (e) {
        if (!e.target.closest('[data-k-toc-open]')) return;
        if (!sheet) {
          var copy = Kit.$('.k-toc__list', box).cloneNode(true);
          sheet = Kit.modal.create({ title: 'On this page', body: copy, sheet: true });
          copy.addEventListener('click', function (ev) { if (ev.target.closest('a')) Kit.modal.close(sheet); });
        }
        spy();
        Kit.modal.open(sheet);
      });
    }
  };
});
