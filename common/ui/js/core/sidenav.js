/* core/sidenav.js — danh sách link của cột bên (css/components/sidenav.css) và cột trái của cả trang.
   Nằm ở core vì cột phải có đủ nội dung ngay lần vẽ đầu: kit.js nạp file này rất sớm (chặn vẽ khi kit đã ở bộ nhớ đệm),
   và cột dựng xong khi thẻ của nó vừa được đọc tới.
   Danh sách: <ul class="k-sidenav"><li><a href="a.html">A</a></li><li>Group<ul><li data-n="01"><a href="b.html">B</a></li></ul></li></ul>
     li có <ul> là nhóm; data-n: số đứng trước; data-sep: vạch ngăn phía trên. data-k-fold trên ul ngoài cùng: nhóm gập được (li[data-open]: mở sẵn).
   Cột của cả trang: <aside class="k-sidebar" data-k-page="course | toc"></aside>, con trực tiếp của body, ngay sau thanh trên.
     course: dựng từ window.COURSE. toc: mục lục của trang, toc.js điền. Bỏ trống: danh sách viết tay ở trong.
   Đóng mở, tấm trượt, phím: js/components/sidebar.js. Chỗ cuộn và nhóm đang mở nhớ ở sessionStorage, nên sang trang khác cột đứng yên.
   Xuất: Kit.sidenav.list(items) → ul, build(ul), fill(hộp, items), current(hộp, a | null), reveal(cột).
   items: {title, href, n, open, sep, off, find, key, children}. find: từ khoá thêm cho ô lọc; key: mục trọng tâm, có chấm và lọc riêng được (sidebar.js). */
(function (Kit) {
  'use strict';
  var col = null, memo = {}, key = '';

  function list(items) {
    return Kit.h('ul', { class: 'k-sidenav' }, items.map(function li(x) {
      return Kit.h('li', { 'data-n': x.n, 'data-find': x.find, 'data-key': !!x.key, 'data-sep': !!x.sep, 'data-open': !!x.open, 'data-off': !!x.off }, [
        x.href && !x.off ? Kit.h('a', { href: x.href }, x.title) : x.title, x.children && x.children.length ? Kit.h('ul', null, x.children.map(li)) : null]);
    }));
  }

  /* ---------- li → hàng ---------- */
  function build(ul) {
    if (ul._kNav) return ul;
    ul._kNav = true;
    var fold = ul.hasAttribute('data-k-fold');
    (function read(box) {
      Array.prototype.forEach.call(box.children, function (li) {
        var sub = Kit.$(':scope > ul', li), own = Kit.$(':scope > a', li), text = Array.prototype.filter.call(li.childNodes, function (c) { return c !== sub; });
        var name = Kit.h('span', { class: 'k-sidenav__name' });
        (own ? Array.prototype.slice.call(own.childNodes) : text).forEach(function (c) { name.appendChild(c); });
        var row = own || Kit.h(sub && fold ? 'button' : 'span', sub && fold ? { type: 'button' } : null);
        if (li.dataset.n) row.appendChild(Kit.h('span', { class: 'k-sidenav__n' }, li.dataset.n));
        row.appendChild(name);
        row.className = sub && !fold ? 'k-sidenav__label' : 'k-sidenav__row';
        li.insertBefore(row, li.firstChild);
        if (own && !own.hash && Kit.isCurrent(own.href)) own.setAttribute('aria-current', 'page');
        if (!sub) return;
        if (fold) folder(li, row, sub);
        read(sub);
      });
    })(ul);
    return ul;
  }
  function id(li) { var a = Kit.$(':scope > .k-sidenav__row', li); return a.getAttribute('href') || a.textContent.trim(); }
  function folder(li, row, sub) {
    var b = row;
    sub.id = sub.id || Kit.uid('k-nav-group');
    li.classList.add('is-group');
    if (row.nodeName === 'A') {                                  // tên là link: mũi tên thành nút riêng
      b = Kit.h('button', { class: 'k-sidenav__chev', type: 'button', 'aria-label': 'Expand ' + row.textContent.trim(), html: Kit.icon('chev') });
      li.insertBefore(b, sub);
      row.addEventListener('click', function () { set(li, true, true); });
    } else row.appendChild(Kit.h('span', { class: 'k-sidenav__chev', 'aria-hidden': 'true', html: Kit.icon('chev') }));
    b.setAttribute('aria-controls', sub.id);
    li._kFold = { btn: b, sub: sub };
    b.addEventListener('click', function () { var o = sub.hidden; memo.open[id(li)] = o; set(li, o, true); });
    var m = memo.open && memo.open[id(li)];
    set(li, m == null ? li.hasAttribute('data-open') : m);
  }
  function set(li, open, move) {
    var f = li._kFold;
    if (f.btn.getAttribute('aria-expanded') === String(open)) return;
    f.btn.setAttribute('aria-expanded', String(open));
    f.sub.hidden = !open;
    li._kAuto = false;
    if (!move || !f.sub.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    f.sub.hidden = false;
    var h = f.sub.offsetHeight, a = { height: '0px', opacity: 0 }, b = { height: h + 'px', opacity: 1 };
    f.sub.style.overflow = 'clip';
    if (f.anim) f.anim.cancel();
    f.anim = f.sub.animate(open ? [a, b] : [b, a], { duration: Math.min(220, 110 + h / 4), easing: 'cubic-bezier(.2,.7,.2,1)' });
    f.anim.onfinish = f.anim.oncancel = function () { f.anim = null; f.sub.style.overflow = ''; f.sub.hidden = f.btn.getAttribute('aria-expanded') !== 'true'; };
  }

  /* ---------- mục đang xem của mục lục ---------- */
  function groups(li) { var out = []; while ((li = li.parentElement && li.parentElement.closest('li.is-group'))) out.push(li); return out; }
  /** Tô mục đang xem. Nhóm chứa nó tự mở, và tự gập khi đi khỏi; nhóm người đọc tự mở hay gập thì giữ nguyên (đang gập: tô tên nhóm). */
  function current(box, a) {
    if (box._kCur === a && (!a || Kit.$('.is-cur', box))) return;
    box._kCur = a;
    var li = a && a.closest('li'), up = li ? groups(li) : [], at = a && a.getClientRects().length ? a.getBoundingClientRect().top : null, body = scroller(box);
    Kit.$$('li.is-group', box).forEach(function (g) {
      var inside = up.indexOf(g) >= 0 || g === li;
      if (g._kAuto && !inside) set(g, false);
      else if (inside && Kit.$(':scope > ul', g).hidden && memo.open[id(g)] !== false) { set(g, true); g._kAuto = true; }
    });
    up.reverse().some(function (g) { if (!Kit.$(':scope > ul', g).hidden) return false; a = Kit.$(':scope > .k-sidenav__row', g); return true; });
    Kit.$$('.is-cur', box).forEach(function (r) { r.classList.remove('is-cur'); r.removeAttribute('aria-current'); });
    if (!a) return;
    a.classList.add('is-cur');
    a.setAttribute('aria-current', 'location');
    if (body && at !== null && a === box._kCur) body.scrollTop += a.getBoundingClientRect().top - at;     // nhóm phía trên gập lại: hàng này đứng yên
    show(body, a);
  }
  function scroller(box) { return box.closest('.k-sidebar__body') || box; }
  function show(body, a) {
    if (!body || !a || !body.clientHeight) return;
    var r = a.getBoundingClientRect(), b = body.getBoundingClientRect(), pad = 40;
    if (r.top < b.top + pad || r.bottom > b.bottom - pad) body.scrollTop += r.top - b.top - body.clientHeight / 2.5;
  }
  function reveal(el) { var b = Kit.$('.k-sidebar__body', el); show(b, b && Kit.$('.is-cur, [aria-current]', b)); }
  function fill(box, items) {
    var ul = list(items), body = scroller(box), top = body.scrollTop || memo.top || 0;
    ul.setAttribute('data-k-fold', '');
    box.textContent = '';
    box._kCur = null;
    box.appendChild(build(ul));
    body.scrollTop = top;
  }

  /* ---------- cột của cả trang ---------- */
  function course(C) {
    function href(h) { return new URL(h, C.root).href; }
    function item(ch) { return { n: ch.num, title: ch.title, href: href(ch.href), off: ch.ready === false }; }
    var parts = (C.parts || []).map(function (p) { return { title: p.title, children: C.chapters.filter(function (ch) { return ch.part === p.id; }).map(item) }; }).filter(function (p) { return p.children.length; });
    return [{ title: C.homeTitle || 'Roadmap', href: href(C.home) }].concat(parts.length ? parts : C.chapters.map(item),
      (C.links || []).map(function (l, i) { return { title: l.title, href: href(l.href), sep: !i }; }));
  }
  function column(el) {
    var kind = el.getAttribute('data-k-page'), C = window.COURSE, ul = Kit.$(':scope > ul', el);
    col = el;
    key = 'k-side:' + (kind === 'course' && C ? C.root : ul ? '' : location.pathname);
    try { memo = !Kit.sandbox && JSON.parse(sessionStorage.getItem(key)) || {}; } catch (e) { /* bộ nhớ bị chặn, dữ liệu hỏng: bắt đầu lại */ }
    memo.open = memo.open || {};
    el.id = el.id || 'k-side';
    if (!el.hasAttribute('role')) el.setAttribute('role', 'navigation');
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', kind === 'course' && C ? C.title : kind === 'toc' ? 'On this page' : 'Pages');
    var body = Kit.$('.k-sidebar__body', el);
    if (!body) { body = Kit.h('div', { class: 'k-sidebar__body' }); el.appendChild(body); }
    if (kind === 'course' && C && C.chapters) ul = list(course(C));
    if (ul) { ul.classList.add('k-sidenav'); body.appendChild(ul); }
    if (kind === 'toc') body.appendChild(Kit.h('div', { 'data-k-toc': '' }));
    Kit.$$('.k-sidenav', body).forEach(build);
    bar(el);
    if (body.clientHeight && memo.top) body.scrollTop = memo.top;
    reveal(el);
    if (!Kit.sandbox) addEventListener('pagehide', function () {
      if (body.clientHeight) memo.top = body.scrollTop;
      try { sessionStorage.setItem(key, JSON.stringify(memo)); } catch (e) { /* bỏ qua */ }
    });
  }
  /* Thanh trên: nút ẩn / hiện ở đầu; link nào đã có trong cột thì ẩn khi cột đang hiện; link còn lại vào chân tấm trượt (điện thoại). */
  function bar(el) {
    var top = Kit.$('.k-nav__in');
    if (!top) return;
    if (!Kit.$('[data-k-sidebar-toggle]', top)) top.insertBefore(Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-nav__side', type: 'button', 'data-k-sidebar-toggle': el.id, 'aria-controls': el.id, html: Kit.icon('sidebar') }), top.firstChild);
    var have = {}, home = Kit.$('.k-brand', top), rest = [];
    Kit.$$('a[href]', el).forEach(function (a) { have[a.href] = true; });
    Kit.$$('.k-nav__links a[href]', top).forEach(function (a) {
      if (have[a.href]) a.parentNode.classList.add('is-in-side');
      else rest.push([a.href, a.textContent.trim()]);
    });
    if (home && !rest.some(function (r) { return r[0] === home.href; })) rest.unshift([home.href, 'All pages']);
    el.appendChild(Kit.h('div', { class: 'k-sidebar__foot k-sidebar__site' }, rest.map(function (r) { var a = Kit.h('a', { href: r[0] }, r[1]); if (Kit.isCurrent(r[0])) a.setAttribute('aria-current', 'page'); return a; })));
  }

  Kit.sidenav = { list: list, build: build, fill: fill, current: current, reveal: reveal };
  memo.open = {};

  /* Dựng ngay khi thẻ aside đã đọc xong, không đợi cả trang. */
  function look() {
    var el = document.querySelector('body > .k-sidebar[data-k-page]'), done = document.readyState !== 'loading';
    if (!el || !(el.nextSibling || done) || (el.getAttribute('data-k-page') === 'course' && !window.COURSE && !done)) return done;
    column(el);
    return true;
  }
  if (!look()) {
    var mo = new MutationObserver(function () { if (look()) mo.disconnect(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', function () { mo.disconnect(); if (!col) look(); });
  }
})(window.Kit);
