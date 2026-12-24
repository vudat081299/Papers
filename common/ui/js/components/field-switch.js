/* components/field-switch.js — nút chuyển giữa bộ chung và các bộ theo ngành (css/components/field-switch.css).
   Viết: <nav data-k-fields></nav>, phần tử đầu tiên của .k-article, trước .k-hero. data-k-fields="reference": link sang tài liệu của ngành.
   FIELDS dưới đây là danh sách duy nhất: thêm ngành thì thêm một dòng. page, doc: tính từ gốc repo. soon: trang chưa có, hiện mờ, không bấm được.
   Xuất: Kit.fieldSwitch.list, current() (id ngành của trang đang mở). */
Kit.define('field-switch', function (Kit) {
  'use strict';
  var FIELDS = [
    { id: 'general', title: 'General', page: 'kit.html', icon: '<rect x="4" y="4" width="6.6" height="6.6" rx="1.8"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.8"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="1.8"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.8"/>' },
    { id: 'biology', title: 'Biology', icon: '<path d="M6 18C4 10 9.5 4.5 20 4c-.5 10.5-6 16-14 14ZM4 20 13.5 10.5"/>' },
    { id: 'chemistry', title: 'Chemistry', icon: '<path d="M9 3.5h6M10.2 3.5v6L5 18.2a1.6 1.6 0 0 0 1.4 2.3h11.2a1.6 1.6 0 0 0 1.4-2.3L13.8 9.5v-6M7.6 14.5h8.8"/>' },
    { id: 'physics', soon: true, title: 'Physics', icon: '<ellipse cx="12" cy="12" rx="9.5" ry="3.9" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.9" transform="rotate(-45 12 12)"/><path d="M12 12h.01" stroke-width="3"/>' },
    { id: 'calculus', soon: true, title: 'Calculus', icon: '<path d="M8 20.5c2 0 2.6-1.4 3-4l1.8-9c.4-2.6 1-4 3.2-4"/>' },
    { id: 'statistics', soon: true, title: 'Statistics', icon: '<path d="M3.5 19.5h17M4 17c4.5 0 4.5-11.5 8-11.5S15.5 17 20 17M12 9v7"/>' },
    { id: 'cryptography', soon: true, title: 'Cryptography', icon: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.2 10.5V7.6a3.8 3.8 0 0 1 7.6 0v2.9M12 14.5v2.2"/>' },
    { id: 'history', title: 'History', icon: '<path d="M4 20h16M4.5 9.5h15L12 4ZM7 17V9.5M12 17V9.5M17 17V9.5M5.5 17h13"/>' },
    { id: 'economics', soon: true, title: 'Economics', icon: '<path d="M4 4v16h16M7.5 15.5l4-4.5 3 2.5 5-6.5"/>' },
    { id: 'languages', title: 'Languages', icon: '<path d="M5.5 5h13A1.5 1.5 0 0 1 20 6.5v8a1.5 1.5 0 0 1-1.5 1.5H12l-4.5 4v-4h-2A1.5 1.5 0 0 1 4 14.5v-8A1.5 1.5 0 0 1 5.5 5ZM8 9h8M8 12h5"/>' }
  ];
  FIELDS.forEach(function (f) { f.page = f.page || 'kits/' + f.id + '.html'; f.doc = 'kit-reference.html' + (f.id === 'general' ? '' : '?field=' + f.id); });

  function current() {
    var q = new URLSearchParams(location.search).get('field');
    if (Kit.isCurrent(Kit.root + 'kit-reference.html')) return FIELDS.some(function (f) { return f.id === q; }) ? q : 'general';
    return (FIELDS.filter(function (f) { return Kit.isCurrent(Kit.root + f.page); })[0] || {}).id;
  }
  function build(nav) {
    if (nav.children.length) return;
    var key = nav.getAttribute('data-k-fields') === 'reference' ? 'doc' : 'page', now = current(), on;
    nav.classList.add('k-fields');
    if (!nav.hasAttribute('aria-label')) nav.setAttribute('aria-label', 'Field kits');
    nav.lang = 'en';
    var list = Kit.h('div', { class: 'k-tabs__list k-fields__list', 'data-k-scroll-x': '' }, FIELDS.map(function (f) {
      var off = f.soon && f.id !== now;
      var a = Kit.h(off ? 'span' : 'a', { class: 'k-tabs__tab' + (off ? ' is-soon' : ''), href: off ? null : Kit.root + f[key], title: off ? 'Coming soon' : null, 'aria-disabled': off ? 'true' : null, 'aria-current': f.id === now ? 'page' : null }, [
        Kit.h('span', { class: 'k-fields__ico', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + f.icon + '</svg>' }), f.title]);
      if (f.id === now) on = a;
      return a;
    }));
    nav.appendChild(list);
    if (on) list.scrollLeft = on.offsetLeft - (list.clientWidth - on.offsetWidth) / 2;   // điện thoại: ngành đang mở nằm giữa dải
  }
  return { list: FIELDS, current: current, init: function () { Kit.$$('[data-k-fields]').forEach(build); }, mount: function (root) { Kit.$$('[data-k-fields]', root).forEach(build); } };
});
