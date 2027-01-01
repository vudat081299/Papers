/* components/nav.js — thanh trên: nút [data-k-nav-toggle] (Chapters / Menu) mở bảng .k-nav__panel; Esc, bấm ra ngoài thì đóng.
   [data-k-chapters] trong bảng được điền từ window.COURSE (xem README, mục Course data). Link đúng trang hiện tại có aria-current.
   Thanh trên chưa có <nav> thì .k-nav__in nhận role=navigation, aria-label="Primary". Trang có mục lục ([data-k-toc]): bảng Menu
   (điện thoại) có thêm nút "On this page" mở mục lục. Nút Menu để trống thì kit tự vẽ biểu tượng.
   <header class="k-nav" data-k-nav-spy>: link #id tới mục đang đọc mang aria-current="location", ở cả thanh lẫn bảng. */
Kit.define('nav', function (Kit) {
  'use strict';
  function fillChapters(list) {
    var C = window.COURSE;
    if (!C || !C.chapters || list.children.length) return;
    C.chapters.forEach(function (ch) {
      var href = new URL(ch.href, C.root).href;
      var a = Kit.h('a', { href: href }, [Kit.h('span', null, ch.num), Kit.h('span', null, [Kit.h('b', null, ch.title)])]);
      if (Kit.isCurrent(href)) a.setAttribute('aria-current', 'page');
      list.appendChild(Kit.h('li', null, a));
    });
  }
  /** Mục đang đọc: mục cuối cùng có mép trên đã qua một phần ba màn hình; tới đáy trang thì mục cuối. */
  function spy(nav) {
    var links = Kit.$$('a[href^="#"]', nav).filter(function (a) { return a.hash.length > 1 && !a.classList.contains('k-brand'); }), raf = 0;
    function look() {
      raf = 0;
      var now = '', low = -Infinity, last = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      links.forEach(function (a) {
        var id = decodeURIComponent(a.hash.slice(1)), t = document.getElementById(id), y = t && t.getClientRects().length ? t.getBoundingClientRect().top : Infinity;
        if (y < (last ? innerHeight : innerHeight / 3) && y > low) { low = y; now = a.hash; }
      });
      links.forEach(function (a) { if (a.hash === now) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }
    function later() { if (!raf) raf = requestAnimationFrame(look); }
    addEventListener('scroll', later, { passive: true }); new ResizeObserver(later).observe(document.body);
  }
  return {
    init: function () {
      Kit.$$('[data-k-chapters]').forEach(fillChapters);
      Kit.$$('.k-nav a[href]').forEach(function (a) {
        if (!a.closest('.k-nav__chapters') && !a.classList.contains('k-brand') && !a.hash && Kit.isCurrent(a.href)) a.setAttribute('aria-current', 'page');
      });
      var nav = Kit.$('.k-nav'), panel = nav && Kit.$('.k-nav__panel', nav);
      var bar = nav && Kit.$('.k-nav__in', nav);
      if (nav && nav.hasAttribute('data-k-nav-spy')) spy(nav);
      if (bar && !Kit.$('nav', nav) && bar.tagName !== 'NAV') { bar.setAttribute('role', 'navigation'); bar.setAttribute('aria-label', 'Primary'); }
      Kit.$$('.k-nav__menu-btn, .k-nav [data-k-nav-toggle]').forEach(function (b) {
        if (b.innerHTML.trim()) return;
        b.innerHTML = Kit.icon('menu');
        if (!b.hasAttribute('aria-label')) b.setAttribute('aria-label', Kit.t('Menu'));
      });
      if (!panel) return;
      var quick = Kit.$('.k-nav__panel-links', panel);
      if (quick && Kit.$('[data-k-toc]:not([data-k-toc-for])') && !Kit.$('[data-k-toc-open]', quick)) {
        quick.insertBefore(Kit.h('li', null, Kit.h('button', { class: 'k-nav__link k-nav__link--toc', type: 'button', 'data-k-toc-open': '' }, Kit.t('On this page'))), quick.firstChild);
      }
      if (!panel.id) panel.id = Kit.uid('k-nav-panel');
      var btns = Kit.$$('[data-k-nav-toggle]', nav);
      function set(open, from) {
        panel.hidden = !open;
        btns.forEach(function (b) { b.setAttribute('aria-expanded', String(open)); });
        if (open) { var cur = Kit.$('[aria-current]', panel) || Kit.$('a', panel); if (cur && from) cur.focus({ preventScroll: true }); }
      }
      btns.forEach(function (b) {
        b.setAttribute('aria-controls', panel.id);
        b.addEventListener('click', function (e) { set(panel.hidden, e.detail === 0); });
      });
      set(false);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { set(false); btns[0] && btns.filter(function (b) { return b.offsetParent; })[0].focus(); } });
      document.addEventListener('click', function (e) { if (!panel.hidden && !nav.contains(e.target)) set(false); });
      panel.addEventListener('click', function (e) { if (e.target.closest('a, [data-k-toc-open]')) set(false); });
    }
  };
});
