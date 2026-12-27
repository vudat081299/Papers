/* components/glossary-list.js — trang Glossary: <div data-k-glossary-list></div> dựng bảng mọi thuật ngữ (chung + của page; ="page": chỉ của page),
   lọc và sắp xếp được. Cột: Term · Vietnamese · Meaning. Dùng table-sheet: bảng cao theo trang (.k-sheet--flow, không khung cuộn lồng),
   ≤ 640px mỗi thuật ngữ thành một thẻ (.k-table--stack). */
Kit.define('glossary-list', function (Kit) {
  'use strict';
  return {
    init: function () { this.mount(document); },
    mount: function (root) {
      Kit.$$('[data-k-glossary-list]', root).forEach(function (box) {
        if (Kit.$('table', box)) return;
        var rows = Kit.glossary.all(box.getAttribute('data-k-glossary-list')).map(function (e) {
          var href = Kit.glossary.href(e);
          return Kit.h('tr', { id: 'term-' + e.key }, [
            Kit.h('td', null, href ? Kit.h('a', { href: href, lang: 'en' }, Kit.h('b', null, e.en || e.key)) : Kit.h('b', { lang: 'en' }, e.en || e.key)),
            Kit.h('td', { class: 'k-muted' }, e.vi || ''),
            Kit.h('td', null, e.short || '')
          ]);
        });
        var table = Kit.h('table', { class: 'k-table k-table--sticky-col k-table--stack', 'data-k-sort': '', 'data-k-filter': 'Filter terms…' }, [
          Kit.h('thead', null, Kit.h('tr', null, [Kit.h('th', null, Kit.t('Term')), Kit.h('th', null, Kit.t('Vietnamese')), Kit.h('th', { 'data-sort': 'none' }, Kit.t('Meaning'))])),
          Kit.h('tbody', null, rows)
        ]);
        box.innerHTML = '';
        box.appendChild(table);
        Kit.tableSheet.enhance(table);
        var sheet = table.closest('.k-sheet'); if (sheet) sheet.classList.add('k-sheet--flow');
        if (Kit.math && Kit.math.render) Kit.math.render(box);
      });
    }
  };
});
