/* components/section-index.js — điền nav[data-k-index] từ các nhóm của trang: section.k-section--group, hoặc div.k-part[id][data-title] (khối part của JSON; mục là các section h2 bên trong). CSS: css/components/section-index.css.
   data-k-index="tiles": mỗi nhóm một ô có hình; tên hình ở data-thumb của section.k-section--group.
   Mục của nhóm: section[id] con không chứa lưới, và từng ô của lưới gallery. */
Kit.define('section-index', function (Kit) {
  'use strict';
  /* Tên của tiêu đề, không kèm dấu # mà toc.js gắn ở cuối. */
  function head(sec, tag) { var h = Kit.$(tag, sec); return h ? h.getAttribute('data-toc') || h.textContent.replace(/#\s*$/, '').trim() : ''; }
  function items(g) {
    var part = g.matches('.k-part');
    return Kit.$$(':scope section[id], :scope [data-k-gallery] > template[id], :scope .k-gallery__item', g)
      .filter(function (s) { return !Kit.$('[data-k-gallery]', s); })
      .map(function (s) { return { id: s.id, name: s.getAttribute('data-title') || (s.matches('section') ? head(s, part ? 'h2' : 'h3') : Kit.$('.k-gallery__name', s).textContent) }; });
  }
  function name(g) { return g.getAttribute('data-title') || head(g, 'h2'); }
  /* Ô: hình, tên, số mục, tên vài mục đầu. */
  function tile(g) {
    var list = items(g), pic = g.getAttribute('data-thumb');
    return Kit.h('a', { class: 'k-index__tile', href: '#' + g.id, lang: 'en' }, [
      Kit.h('span', { class: 'k-index__pic', 'aria-hidden': 'true', html: Kit.uiThumbs.svg(pic) || Kit.thumbs.svg(pic) }),
      Kit.h('span', { class: 'k-index__text' }, [
        Kit.h('span', { class: 'k-index__name' }, [name(g), Kit.h('span', { class: 'k-index__n' }, String(list.length))]),
        Kit.h('span', { class: 'k-index__items' }, list.map(function (s) { return s.name; }).join(', '))])]);
  }
  function row(g) {
    return Kit.h('div', { class: 'k-index__row' }, [
      Kit.h('a', { class: 'k-index__name', href: '#' + g.id, lang: 'en' }, name(g)),
      Kit.h('ul', { class: 'k-index__list', lang: 'en' }, items(g).map(function (s) { return Kit.h('li', null, Kit.h('a', { href: '#' + s.id }, s.name)); }))]);
  }
  return {
    init: function () { this.mount(document); },
    mount: function (root) {
      Kit.$$('[data-k-index]', root).forEach(function (nav) {
        if (nav.children.length) return;
        var tiles = nav.getAttribute('data-k-index') === 'tiles';
        nav.classList.add('k-index');
        nav.classList.toggle('k-index--tiles', tiles);
        Kit.$$('.k-section--group, .k-part[id]').forEach(function (g) { nav.appendChild((tiles ? tile : row)(g)); });
      });
    }
  };
});
