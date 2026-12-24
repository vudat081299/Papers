/* components/nav.js — thanh trên. Link đúng trang hiện tại có aria-current. Thanh trên chưa có <nav> thì .k-nav__in nhận role=navigation, aria-label="Primary".
   Trang không có cột trái: nút [data-k-nav-toggle] (Menu) mở bảng .k-nav__panel; Esc, bấm ra ngoài thì đóng; trang có mục lục ([data-k-toc])
   thì bảng có thêm nút "On this page". Trang có cột trái (js/core/sidenav.js): không cần nút Menu, bảng này. */
Kit.define('nav', function (Kit) {
  'use strict';
  return {
    init: function () {
      Kit.$$('.k-nav a[href]').forEach(function (a) {
        if (!a.classList.contains('k-brand') && !a.hash && Kit.isCurrent(a.href)) a.setAttribute('aria-current', 'page');
      });
      var nav = Kit.$('.k-nav'), panel = nav && Kit.$('.k-nav__panel', nav);
      var bar = nav && Kit.$('.k-nav__in', nav);
      if (bar && !Kit.$('nav', nav) && bar.tagName !== 'NAV') { bar.setAttribute('role', 'navigation'); bar.setAttribute('aria-label', 'Primary'); }
      if (!panel) return;
      var quick = Kit.$('.k-nav__panel-links', panel);
      if (quick && Kit.$('[data-k-toc]') && !Kit.$('[data-k-toc-open]', quick)) {
        quick.insertBefore(Kit.h('li', null, Kit.h('button', { class: 'k-nav__link k-nav__link--toc', type: 'button', 'data-k-toc-open': '' }, 'On this page')), quick.firstChild);
      }
      if (!panel.id) panel.id = Kit.uid('k-nav-panel');
      var btns = Kit.$$('[data-k-nav-toggle]', nav);
      function set(open, from) {
        panel.hidden = !open;
        btns.forEach(function (b) { b.setAttribute('aria-expanded', String(open)); });
        if (open) { var cur = Kit.$('[aria-current=page]', panel) || Kit.$('a', panel); if (cur && from) cur.focus({ preventScroll: true }); }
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
