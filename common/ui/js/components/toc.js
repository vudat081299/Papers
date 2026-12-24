/* components/toc.js — mục lục "On this page" dựng từ h2/h3 của .k-article (thiếu id thì tự đặt từ chữ), neo # cạnh tiêu đề,
   tô mục đang đọc, làm nhạt mục đã qua. Trên điện thoại: nút .k-fab mở cùng danh sách trong tấm đáy.
   Markup: <aside class="k-toc" data-k-toc></aside>  (data-k-toc="h2" để chỉ lấy h2). Trang có details.k-details thì thêm nút Expand all. */
Kit.define('toc', function (Kit) {
  'use strict';
  var links = [], heads = [], marks = [], sheet;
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
    var list = Kit.h('ol', { class: 'k-toc__list' });
    heads.forEach(function (h) {
      var label = h.getAttribute('data-toc') || h.textContent.replace(/#$/, '').trim();
      var a = Kit.h('a', { href: '#' + (h.id || h.dataset.kTarget), class: h.tagName === 'H3' ? 'is-sub' : null }, label);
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
    // Scroll-spy đo đúng phần tử link nhảy tới: section (khi link trỏ id của section) hoặc chính tiêu đề.
    marks = heads.map(function (h) { return (h.dataset.kTarget && document.getElementById(h.dataset.kTarget)) || h; });
    return list;
  }
  function spy() {
    var y = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 72) + 8;
    var cur = -1;
    marks.forEach(function (m, i) { if (m.getBoundingClientRect().top <= y) cur = i; });
    var bottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    if (bottom && marks.length) cur = marks.length - 1;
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
