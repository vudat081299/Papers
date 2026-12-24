/* components/section-index.js — điền nav[data-k-index] từ các section.k-section--group của trang (css/components/section-index.css). */
Kit.define('section-index', function (Kit) {
  'use strict';
  function head(sec, tag) { var h = Kit.$(tag, sec); return h ? h.getAttribute('data-toc') || h.textContent.trim() : ''; }
  return {
    init: function () {
      Kit.$$('[data-k-index]').forEach(function (nav) {
        if (nav.children.length) return;
        nav.classList.add('k-index');
        Kit.$$('.k-section--group').forEach(function (g) {
          nav.appendChild(Kit.h('div', { class: 'k-index__row' }, [
            Kit.h('a', { class: 'k-index__name', href: '#' + g.id, lang: 'en' }, head(g, 'h2')),
            Kit.h('ul', { class: 'k-index__list', lang: 'en' }, Kit.$$(':scope section[id]', g).map(function (s) { return Kit.h('li', null, Kit.h('a', { href: '#' + s.id }, head(s, 'h3'))); }))]));
        });
      });
    }
  };
});
