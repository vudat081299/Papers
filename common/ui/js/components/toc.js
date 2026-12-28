/* components/toc.js — mục lục "On this page" dựng từ h2/h3 (thiếu id thì tự đặt từ chữ), tô mục đang đọc, làm nhạt mục đã qua.
   Của trang: <aside class="k-toc" data-k-toc></aside> — tiêu đề của .k-article, thêm neo # cạnh tiêu đề; điện thoại: nút .k-fab mở cùng danh sách trong tấm đáy.
   Của một vùng (bao nhiêu cái cũng được, không ảnh hưởng mục lục của trang): thêm data-k-toc-for="id" trỏ tới vùng ấy.
     <div class="k-toc-layout k-toc-layout--framed"><div class="k-toc-layout__main" id="notes">…</div><aside class="k-toc" data-k-toc data-k-toc-for="notes"></aside></div>
     Vùng cuộn riêng thì đo và cuộn đúng vùng ấy, địa chỉ trang không đổi. Khung hẹp: vòng % ở góc khung mở tấm đáy.
   data-k-toc="h2": chỉ h2. Có sẵn <ol> trong aside: danh sách viết tay, link #id tới phần tử bất kỳ, <ol> lồng là mục con. data-title: đổi chữ "On this page".
   data-k-toc-fold: chỉ hiện h3 của h2 đang đọc (trang có nhiều mục con). Trang có .k-part: tên phần thành nhãn nhỏ giữa các mục.
   Có details.k-details thì thêm nút Expand all.
   Trong cột trái (aside.k-sidebar[data-k-page="toc"]): cùng tiêu đề, dựng thành nhóm gập được; ô của lưới gallery đứng dưới tiêu đề của nó.
   Xuất: Kit.toc.rebuild(vùng?), refresh(). vùng: phần tử hoặc id; bỏ trống là mục lục của trang. */
Kit.define('toc', function (Kit) {
  'use strict';
  var MAIN = '[data-k-toc]:not([data-k-toc-for])', PAD = 16, all = [], main = null, seen = null;   // seen: link của ô gallery vừa mở (cột trái)
  function label(h) { return h.getAttribute('data-toc') || h.textContent.replace(/#$/, '').trim(); }
  function href(h) { return '#' + (h.id || h.dataset.kTarget); }
  function still() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }

  /* ---------- tiêu đề ---------- */
  function headings(t, root) {
    var others = Kit.$$('[data-k-toc-for]').map(function (b) { return document.getElementById(b.getAttribute('data-k-toc-for')); }).filter(function (r) { return r && r !== root && !r.contains(root); });
    return Kit.$$(t.box.getAttribute('data-k-toc') === 'h2' ? 'h2' : 'h2, h3', root).filter(function (h) { // Bỏ tiêu đề nằm trong component (thẻ bài báo, viz, popup…) và tiêu đề có class riêng; data-k-toc-skip để bỏ tay.
      if (h.hasAttribute('data-k-toc-skip') || (h.className && !h.closest('.k-section__head'))) return false;
      if (others.some(function (r) { return r.contains(h); })) return false;                         // tiêu đề của vùng có mục lục riêng
      var c = h.closest('.k-modal, .k-viz, .k-quiz, .k-stepper, .k-details, .k-paper, .k-card, .k-tldr, .k-callout, [data-k-toc-skip]');
      return !c || !!t.region && !root.contains(c);
    });
  }
  function name(heads, anchors) {
    var used = {};
    heads.forEach(function (h) {
      // Tiêu đề đầu của section.k-section có id: dùng luôn id của section (link gọn, không đẻ id-2).
      var sec = h.closest('.k-section[id]');
      if (!h.id && sec && Kit.$('h2, h3', sec) === h) { h.dataset.kTarget = sec.id; }
      else if (!h.id) { var id = Kit.slug(h.textContent), i = 2; while (document.getElementById(id) || used[id]) id = Kit.slug(h.textContent) + '-' + i++; h.id = id; }
      used[h.id || h.dataset.kTarget] = 1;
      if (anchors && !Kit.$('.k-anchor', h)) h.appendChild(Kit.h('a', { class: 'k-anchor', href: href(h), 'aria-label': Kit.t('Link to this section') }, '#'));
    });
  }

  /* ---------- dựng ---------- */
  function build(t) {
    var box = t.box, root = t.region || Kit.$('.k-article') || Kit.$('main'), items;
    if (!root) return false;
    if (t.own) {
      items = t.own;
      t.marks = items.map(function (x) { return document.getElementById(decodeURIComponent(x.href.slice(1))); });
    } else {
      t.heads = headings(t, root);
      name(t.heads, !t.region);
      // Scroll-spy đo đúng phần tử link nhảy tới: section (khi link trỏ id của section) hoặc chính tiêu đề.
      // Section đầu của một phần (.k-part) tính từ dải nhãn của phần: nhảy tới phần thì section ấy sáng.
      t.marks = t.heads.map(function (h) { var m = (h.dataset.kTarget && document.getElementById(h.dataset.kTarget)) || h; return m.matches('.k-part > .k-part__head + .k-section') ? m.parentNode : m; });
      if (t.side) { column(t, root); return true; }
      items = t.heads.map(function (h) { var p = h.closest('.k-part'); return { href: href(h), text: label(h), sub: h.tagName === 'H3', part: p && p.getAttribute('data-title') }; });
    }
    var list = Kit.h('ol', { class: 'k-toc__list' }), title = box.getAttribute('data-title') || Kit.t('On this page'), part = null;
    items.forEach(function (x) {
      if (x.part && x.part !== part) list.appendChild(Kit.h('li', { class: 'k-toc__part', lang: Kit.langs ? null : 'en' }, x.part));
      part = x.part;
      list.appendChild(Kit.h('li', null, Kit.h('a', { href: x.href, class: x.sub ? 'is-sub' : null }, x.text)));
    });
    box.innerHTML = '';
    box.setAttribute('aria-label', title);
    if (box.tagName !== 'NAV') box.setAttribute('role', 'navigation');
    box.appendChild(Kit.h('p', { class: 'k-toc__title' }, title));
    box.appendChild(list);
    var foot = Kit.h('div', { class: 'k-toc__foot' });
    if (Kit.$('details.k-details', root)) foot.appendChild(Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-k-expand-all': t.region ? t.region.id : '' }, Kit.t('Expand all')));
    foot.appendChild(t.view ? Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', onclick: function () { t.pin = -1; to(t, 0); } }, Kit.t('↑ Back to top')) : Kit.h('a', { class: 'k-btn k-btn--sm k-btn--ghost', href: t.region ? '#' + t.region.id : '#top' }, Kit.t('↑ Back to top')));
    box.appendChild(foot);
    t.links = Kit.$$('a', list);
    if (t.view) list.addEventListener('click', function (e) { jump(t, e, t.links); });
    return true;
  }
  /* Cột trái: h2 → h3 → ô gallery (template chưa dựng, hoặc ô đã dựng) của mục ấy. */
  function column(t, article) {
    var items = [], top = null, open = t.box.closest('.k-sidebar').hasAttribute('data-k-open-groups');
    var stops = Kit.$$('h2, h3, [data-k-gallery] > template[id], .k-gallery__item', article), at = null;
    stops.forEach(function (n) {
      if (t.heads.indexOf(n) >= 0) {
        at = { title: label(n), href: href(n), children: [], sec: n.closest('.k-section') };
        if (n.tagName === 'H2' || !top) { at.open = open; items.push(at); if (n.tagName === 'H2') top = at; } else top.children.push(at);
      } else if (at && n.id && !/^H/.test(n.tagName)) (at.sec && at.sec.contains(n) ? at : top || at).children.push({ title: n.getAttribute('data-title') || Kit.$('.k-gallery__name', n).textContent, href: '#' + n.id });
    });
    Kit.sidenav.fill(t.box, items);
    t.links = t.heads.map(function (h) { return find(t, href(h)); });
    seen = null;
  }
  function find(t, to) { return Kit.$$('a[href]', t.box).filter(function (a) { return a.getAttribute('href') === to; })[0] || null; }

  /* ---------- vùng cuộn riêng ---------- */
  /** Phần tử cuộn chứa vùng: chính nó hoặc tổ tiên gần nhất; null là cả trang. */
  function scroller(el) {
    for (; el && el !== document.body; el = el.parentElement) if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
    return null;
  }
  function to(t, top) { t.view.scrollTo({ top: Math.max(0, top), behavior: still() ? 'instant' : 'smooth' }); }
  function jump(t, e, set) {
    var a = e.target.closest('a'), i = set.indexOf(a), m = t.marks[i];
    if (!m || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();                                   // địa chỉ trang giữ nguyên: #id của trang có thể đang giữ một popup mở
    t.pin = i;
    to(t, t.view.scrollTop + m.getBoundingClientRect().top - t.view.getBoundingClientRect().top - PAD);
    spy(t);
  }

  /* ---------- đang đọc tới đâu ---------- */
  function spy(t) {
    var y, end, cur = -1, v = t.view;
    if (v) {
      if (!v.clientHeight) return;
      y = v.getBoundingClientRect().top + PAD + 8;
      end = v.scrollHeight > v.clientHeight + 4 && v.scrollTop + v.clientHeight >= v.scrollHeight - 4;
      if (t.ring) t.ring.set(v.scrollHeight > v.clientHeight ? v.scrollTop / (v.scrollHeight - v.clientHeight) : 1);
    } else {
      y = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 72) + 8;
      end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      if (t.ring) t.ring.set(Kit.clamp((y - t.region.getBoundingClientRect().top) / t.region.offsetHeight, 0, 1));
    }
    t.marks.forEach(function (m, i) { if (m && m.getBoundingClientRect().top <= y) cur = i; });
    if (end && t.marks.length && (!t.region || v)) cur = t.pin >= 0 ? t.pin : t.marks.length - 1;   // vừa bấm một mục ở cuối vùng, không cuộn tới được nữa: vẫn tô mục ấy
    if (t.side) {
      var on = t.links[cur] || null;
      if (seen && !(on && on.closest('li').contains(seen)) && !Kit.$('dialog.k-gallery-sheet[open]')) seen = null;
      Kit.sidenav.current(t.box, seen || on);
      return;
    }
    [t.links, t.sheet ? Kit.$$('a', t.sheet) : []].forEach(function (set) {
      set.forEach(function (a, i) {
        a.classList.toggle('is-active', i === cur);
        a.classList.toggle('is-read', i < cur);
        if (i === cur) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
    });
    if (!t.region && t.box.hasAttribute('data-k-toc-fold')) fold(t.links, cur);
    more(t.box);
    // Mục lục dài hơn màn: cuộn nó theo để mục đang đọc luôn thấy được.
    var a = t.links[cur], box = a && a.closest('.k-toc');
    if (box && box.scrollHeight > box.clientHeight) {
      var r = a.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (r.top < b.top + 24 || r.bottom > b.bottom - 24) box.scrollTop += r.top - b.top - box.clientHeight / 3;
    }
  }
  /* data-k-toc-fold: h3 của h2 đang đọc thì hiện, h3 của h2 khác thì cất. */
  function fold(links, cur) {
    var h = cur, top = -1;
    while (h > 0 && links[h].classList.contains('is-sub')) h--;
    links.forEach(function (a, i) { var sub = a.classList.contains('is-sub'); if (!sub) top = i; a.parentNode.classList.toggle('is-folded', sub && top !== h); });
  }
  /* Còn mục bên dưới mép: mờ dần ở đáy (toc.css). */
  function more(box) { box.classList.toggle('is-more', box.scrollHeight - box.scrollTop - box.clientHeight > 8); }
  function later(t) { if (!t.raf) t.raf = requestAnimationFrame(function () { t.raf = 0; spy(t); }); }

  /* ---------- tấm đáy ---------- */
  function openSheet(t) {
    if (!t.sheet) {
      var copy = Kit.$('.k-toc__list', t.box).cloneNode(true), set = Kit.$$('a', copy);
      t.sheet = Kit.modal.create({ title: t.box.getAttribute('data-title') || Kit.t('On this page'), body: copy, sheet: true });
      copy.addEventListener('click', function (ev) {
        if (!ev.target.closest('a')) return;
        if (t.view) jump(t, ev, set);
        Kit.modal.close(t.sheet);
      });
    }
    spy(t);
    Kit.modal.open(t.sheet);
  }

  /** Dựng lại sau khi tiêu đề thêm, bớt, ẩn (nội dung nạp muộn, đổi tab, ô tìm). */
  function rebuild(x) {
    x = typeof x === 'string' ? document.getElementById(x) : x;
    var t = x ? all.filter(function (o) { return o.region === x || o.box === x; })[0] : main;
    if (!t) return;
    if (t.sheet) { Kit.modal.close(t.sheet); t.sheet.remove(); t.sheet = null; }
    if (build(t)) spy(t);
  }

  function make(box) {
    if (box._kToc) return null;
    var id = box.getAttribute('data-k-toc-for'), region = id ? document.getElementById(id) : null, own = Kit.$(':scope > :is(ol, ul)', box);
    if (id && !region) { console.warn('Kit.toc: no element #' + id); return null; }
    var t = box._kToc = { box: box, region: region, view: region && scroller(region), side: !region && !!box.closest('.k-sidebar'), links: [], heads: [], marks: [], sheet: null, pin: -1, raf: 0 };
    t.own = own && Kit.$$('a[href^="#"]', own).map(function (a) { return { href: a.getAttribute('href'), text: a.textContent.trim(), sub: a.closest('ol, ul') !== own }; });
    if (!build(t)) return null;
    all.push(t);
    return t;
  }
  /* Mục lục của một vùng. */
  function local(box) {
    var t = make(box), v = t && t.view, frame = box.closest('.k-toc-layout');
    if (!t) return;
    if (frame) {
      t.ring = Kit.scrollProgress.ring();
      t.ring.el.addEventListener('click', function () { openSheet(t); });
      frame.insertBefore(t.ring.el, box);
    }
    if (v) {
      if (v === t.region && !v.hasAttribute('tabindex')) v.tabIndex = 0;          // cuộn được bằng bàn phím
      if (v === t.region && !v.hasAttribute('role')) { v.setAttribute('role', 'region'); if (!v.hasAttribute('aria-label')) v.setAttribute('aria-label', 'Content'); }
      ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (n) { v.addEventListener(n, function () { t.pin = -1; }, { passive: true }); });
    }
    (v || window).addEventListener('scroll', function () { later(t); }, { passive: true });
    new ResizeObserver(function () { later(t); }).observe(t.region);
    spy(t);
  }
  function mount(root) { Kit.$$('[data-k-toc][data-k-toc-for]', root).forEach(local); }

  return {
    refresh: function () { all.forEach(spy); },
    rebuild: rebuild,
    mount: mount,
    init: function () {
      var box = Kit.$(MAIN);
      if (box) {
        if (!document.getElementById('top')) document.body.id = document.body.id || 'top';
        main = make(box);
        if (main) {
          addEventListener('scroll', function () { later(main); }, { passive: true });
          box.addEventListener('scroll', function () { more(box); }, { passive: true });
          addEventListener('resize', function () { later(main); });
          spy(main);
          Kit.on('gallery', function (d) { if (main.side && d.open) { seen = find(main, '#' + d.id); spy(main); } });
        }
      }
      mount(document);
      document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k-toc-open]'), id = b && b.getAttribute('data-k-toc-open');
        var t = b && (id ? all.filter(function (o) { return o.region && o.region.id === id; })[0] : main);
        if (t) openSheet(t);
      });
    }
  };
});
