/* components/nav.js — thanh trên: nút [data-k-nav-toggle] (Chapters / Menu) mở bảng .k-nav__panel; Esc, bấm ra ngoài thì đóng.
   [data-k-chapters] trong bảng được điền từ window.COURSE (xem README, mục Course data). Link đúng trang hiện tại có aria-current. */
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
  return {
    init: function () {
      Kit.$$('[data-k-chapters]').forEach(fillChapters);
      Kit.$$('.k-nav a[href]').forEach(function (a) {
        if (!a.closest('.k-nav__chapters') && !a.classList.contains('k-brand') && !a.hash && Kit.isCurrent(a.href)) a.setAttribute('aria-current', 'page');
      });
      var nav = Kit.$('.k-nav'), panel = nav && Kit.$('.k-nav__panel', nav);
      if (!panel) return;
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
      panel.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    }
  };
});
