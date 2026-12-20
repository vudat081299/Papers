/* components/expand.js — khối gập. Nút [data-k-expand-all] mở / đóng mọi details.k-details trong trang ("Expand all" ⇄ "Collapse all").
   Link #id trỏ vào bên trong một khối gập thì tự mở khối ấy. Viz bên trong khối vừa mở nhận sự kiện resize để vẽ lại.
   Xuất: Kit.expand.all(open). */
Kit.define('expand', function (Kit) {
  'use strict';
  function list() { return Kit.$$('details.k-details'); }
  function sync() {
    var open = list().length && list().every(function (d) { return d.open; });
    Kit.$$('[data-k-expand-all]').forEach(function (b) {
      b.textContent = open ? 'Collapse all' : 'Expand all';
      b.setAttribute('aria-pressed', String(open));
    });
  }
  function all(open) { list().forEach(function (d) { d.open = open; }); sync(); }
  function reveal() {
    var id = decodeURIComponent(location.hash.slice(1));
    var t = id && document.getElementById(id);
    if (!t) return;
    var d = t.closest('details'), changed = false;
    while (d) { if (!d.open) { d.open = true; changed = true; } d = d.parentElement.closest('details'); }
    if (changed) t.scrollIntoView();
  }
  return {
    all: all,
    init: function () {
      document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k-expand-all]');
        if (!b) return;
        all(!list().every(function (d) { return d.open; }));
      });
      document.addEventListener('toggle', function (e) {
        if (!e.target.matches || !e.target.matches('details')) return;
        sync();
        if (e.target.open) dispatchEvent(new Event('resize'));
      }, true);
      addEventListener('hashchange', reveal);
      reveal();
      sync();
    }
  };
});
