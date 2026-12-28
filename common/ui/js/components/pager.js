/* components/pager.js — <nav class="k-pager" data-k-pager></nav> ở cuối chương → Previous / Next theo thứ tự window.COURSE.chapters.
   Chương đầu: Previous trỏ về trang khoá (COURSE.home, mặc định index.html); chương cuối: Finish trỏ về trang khoá. Chương chưa sẵn (ready: false) bị bỏ qua.
   Nav đã có link viết tay thì giữ nguyên. */
Kit.define('pager', function (Kit) {
  'use strict';
  function link(cls, label, href, title) {
    return Kit.h('a', { class: cls, href: href }, [Kit.h('span', null, label), Kit.h('b', { lang: 'en' }, title)]);
  }
  return {
    init: function () { this.mount(document); },
    mount: function (root) {
      var C = window.COURSE;
      Kit.$$('[data-k-pager]', root).forEach(function (nav) {
        if (nav.children.length || !C || !C.chapters) return;
        nav.setAttribute('aria-label', Kit.t('Chapter navigation'));
        var list = C.chapters.filter(function (c) { return c.ready !== false; });
        var i = -1;
        list.forEach(function (c, j) { if (Kit.isCurrent(new URL(c.href, C.root).href)) i = j; });
        var home = new URL(C.home || 'index.html', C.root).href;
        var prev = i > 0 ? list[i - 1] : null, next = i >= 0 && i < list.length - 1 ? list[i + 1] : (i < 0 ? list[0] : null);
        nav.appendChild(prev ? link('k-pager__prev', Kit.t('← Previous'), new URL(prev.href, C.root).href, prev.num + ' · ' + prev.title)
          : link('k-pager__prev', Kit.t('← Course'), home, C.title || 'Home'));
        if (next) nav.appendChild(link('k-pager__next', Kit.t('Next →'), new URL(next.href, C.root).href, next.num + ' · ' + next.title));
        else if (i >= 0) nav.appendChild(link('k-pager__next', Kit.t('Finish →'), home, C.title || 'Home'));
      });
    }
  };
});
