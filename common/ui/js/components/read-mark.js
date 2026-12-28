/* components/read-mark.js — đánh dấu đã đọc từng mục của một trang dài, nhớ trên máy người đọc.
   <div data-k-read-mark></div> ở cuối section.k-section[id] → nút "Mark as read" và số mục đã đọc. Mục đã đọc: link tới nó trong mục lục có dấu ✓.
   data-store="khoá": tên khoá localStorage (mặc định "k-read:" + đường dẫn trang); giá trị là mảng id dạng JSON. */
Kit.define('read-mark', function (Kit) {
  'use strict';
  var lists = {};
  function load(key) {
    var v = null;
    try { v = JSON.parse(Kit.store.get(key)); } catch (e) { /* dữ liệu cũ hỏng: bắt đầu lại */ }
    return Array.isArray(v) ? v : [];
  }
  function sync(l) {
    var n = l.items.filter(function (x) { return l.done.indexOf(x.id) >= 0; }).length, links = Kit.$$('.k-toc__list a, [data-k-index] a');
    l.items.forEach(function (x) {
      var on = l.done.indexOf(x.id) >= 0;
      x.btn.setAttribute('aria-pressed', String(on));
      x.count.textContent = Kit.t('{n} of {total} read', { n: n, total: l.items.length });
      links.forEach(function (a) { if (a.getAttribute('href') === '#' + x.id) a.classList.toggle('is-done-reading', on); });
    });
  }
  function build(box) {
    if (box.__kRead) return;
    var sec = box.closest('.k-section[id]'), key = box.getAttribute('data-store') || 'k-read:' + location.pathname;
    if (!sec) { console.warn('Kit.readMark: put [data-k-read-mark] inside a section.k-section with an id'); return; }
    var l = lists[key] || (lists[key] = { done: load(key), items: [] }), id = sec.id;
    var btn = Kit.h('button', { class: 'k-btn k-btn--sm k-readmark__btn', type: 'button', 'aria-pressed': 'false', html: Kit.icon('check'), onclick: function () {
      var i = l.done.indexOf(id);
      if (i >= 0) l.done.splice(i, 1); else l.done.push(id);
      Kit.store.set(key, JSON.stringify(l.done));
      sync(l);
    } });
    btn.appendChild(document.createTextNode(Kit.t('Mark as read')));
    var count = Kit.h('span', { class: 'k-readmark__count' });
    box.textContent = '';
    box.append(btn, count);
    box.__kRead = true;
    l.items = l.items.filter(function (x) { return x.id !== id && x.btn.isConnected; });   // tấm đáy mở lại: bản của lần trước thôi đếm
    l.items.push({ id: id, btn: btn, count: count });
  }
  function all(root) {
    Kit.$$('[data-k-read-mark]', root).forEach(build);
    Object.keys(lists).forEach(function (k) { sync(lists[k]); });
  }
  return { init: function () { all(); }, mount: all };
});
