/* components/footnotes.js — chú thích và danh mục nguồn: tự đánh số, link hai chiều, xem nhanh (css/components/footnotes.css).
   Trong câu: <a class="k-cite" href="#ref-darwin"></a>. Danh sách cuối bài: <ol class="k-refs"><li id="ref-darwin">…</li></ol> (nguồn: [1], [2])
   hoặc <ol class="k-notes"><li id="…">…</li></ol> (chú thích: a, b). Số theo thứ tự xuất hiện trong bài; danh sách tự xếp lại theo số ấy,
   mục chưa được nhắc đứng cuối. Mỗi mục có link về từng chỗ đã nhắc.
   Chuột rê, focus: hiện nội dung; bấm: tới mục. Chạm: hiện nội dung kèm link tới mục. Dùng tooltip của kit (el._kTipOf). */
Kit.define('footnotes', function (Kit) {
  'use strict';
  function alpha(n) { var s = ''; while (n > 0) { n--; s = String.fromCharCode(97 + n % 26) + s; n = Math.floor(n / 26); } return s; }
  function target(a) { return document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); }
  /* Trong popup, đổi #hash sẽ đóng tấm đang mở: tự cuộn tới đích. Ngoài popup để trình duyệt đi, nút Back quay lại được. */
  function go(e, el) {
    if (!el.closest('dialog')) return;
    e.preventDefault(); e.stopPropagation();
    jump(el);
  }
  function jump(el) {
    Kit.tooltip.hide(true);
    Kit.$$('.k-cite.is-on, .k-refs > .is-on, .k-notes > .is-on').forEach(function (x) { x.classList.remove('is-on'); });
    el.classList.add('is-on');
    if (!el.matches('a')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function preview(li, label) {
    var box = Kit.h('div', { class: 'k-cite-tip' }), c = li.cloneNode(true);
    Kit.$$('.k-refs__back', c).forEach(function (x) { x.remove(); });
    Kit.$$('[id]', c).forEach(function (x) { x.removeAttribute('id'); });
    var text = Kit.h('div', { class: 'k-tip__body' });
    while (c.firstChild) text.appendChild(c.firstChild);
    var to = Kit.h('a', { class: 'k-tip__link', href: '#' + li.id }, Kit.t(label) + ' ↓');
    to.addEventListener('click', function (e) { if (li.closest('dialog')) go(e, li); else Kit.tooltip.hide(true); });
    box.appendChild(text); box.appendChild(to);
    return box;
  }
  function build(ol) {
    var notes = ol.classList.contains('k-notes'), items = Kit.$$(':scope > li', ol), order = [], by = new Map();
    Kit.$$('.k-cite').forEach(function (a) {
      var li = target(a);
      if (!li || li.parentNode !== ol) return;
      if (!by.has(li)) { by.set(li, []); order.push(li); }
      by.get(li).push(a);
    });
    items.forEach(function (li) { if (!by.has(li)) order.push(li); });
    order.forEach(function (li, i) {
      var key = notes ? alpha(i + 1) : String(i + 1), cites = by.get(li) || [], old = Kit.$(':scope > .k-refs__back', li);
      ol.appendChild(li);
      if (old) old.remove();
      cites.forEach(function (a) {
        a.textContent = notes ? key : '[' + key + ']';
        a.classList.toggle('k-cite--note', notes);
        a.setAttribute('aria-label', Kit.t(notes ? 'Note {n}' : 'Source {n}', { n: key }));
        a.setAttribute('role', 'doc-noteref');
        a._kTipOf = function () { return { node: preview(li, notes ? 'Go to note' : 'Go to source') }; };
        if (a._kCite) return;
        a._kCite = true;
        a.addEventListener('pointerdown', function (e) { a._kTouch = e.pointerType !== 'mouse'; });
        a.addEventListener('keydown', function () { a._kTouch = false; });
        a.addEventListener('click', function (e) {
          if (a._kTouch) { e.preventDefault(); e.stopPropagation(); Kit.tooltip.show(a, true); return; }
          go(e, target(a));
        });
      });
      if (!cites.length) return;
      li.appendChild(Kit.h('span', { class: 'k-refs__back' }, cites.map(function (a, k) {
        a.id = a.id || Kit.uid('k-cite');
        return Kit.h('a', { href: '#' + a.id, 'aria-label': Kit.t('Back to text') + (cites.length > 1 ? ' ' + (k + 1) : ''), onclick: function (e) { go(e, a); } }, cites.length > 1 ? ['↑', Kit.h('small', null, String(k + 1))] : '↑');
      })));
    });
  }
  function mount(root) {
    Kit.$$('.k-refs, .k-notes', root).forEach(build);
    Kit.$$('.k-cite', root).forEach(function (a) { if (target(a)) return; if (!a.textContent) a.textContent = '[?]'; console.warn('Kit.footnotes: no entry ' + a.getAttribute('href')); });
  }
  return { init: function () { mount(document); }, mount: mount };
});
