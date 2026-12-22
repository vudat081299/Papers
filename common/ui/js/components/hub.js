/* components/hub.js — trang chủ: danh mục page theo mục, tìm kiếm, phím tắt. Dựng hết từ window.HUB (data/collection.js).
   <div data-k-hub></div>                       → ô tìm, thanh nhảy tới mục (số page tự đếm), các mục, bảng phím tắt.
   <div data-k-hub data-k-hub-keys="off"></div> → như trên, không bắt phím (bản mẫu ở kit.html).
   Page có `course`: nạp file course.js đó; chương tìm được nhưng chỉ hiện khi đang tìm.
   Section lạ hoặc thiếu: page vào mục "Other" ở cuối và báo ở console. Phím trùng / sai: bỏ phím, báo ở console.
   Khuôn dữ liệu: common/ui/README.md, mục Hub data. */
Kit.define('hub', function (Kit) {
  'use strict';
  var OTHER = { id: 'other-pages', title: 'Other' };
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');

  /* ---------- tìm kiếm: bỏ dấu, không phân biệt hoa thường ---------- */
  function words(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').split(/[^a-z0-9]+/).filter(Boolean);
  }
  function hay(parts) {
    return ' ' + words([].concat.apply([], parts).filter(Boolean).join(' ')).join(' ') + ' ';
  }
  /* Từ ≥ 3 chữ cái: khớp cả giữa từ ("sql" trong "NoSQL"). Từ ngắn: phải là nguyên một từ, vì "do", "an" nằm trong gần như mọi câu;
     không page nào khớp kiểu ấy thì nới thành đầu từ (đang gõ dở "tr…"). */
  function matcher(ws, loose) {
    return function (e) {
      return ws.every(function (w) { return e.hay.indexOf(w.length >= 3 ? w : ' ' + w + (loose ? '' : ' ')) >= 0; });
    };
  }
  function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }

  /* ---------- dữ liệu ---------- */
  /** Page theo mục, đúng thứ tự trong data; phím đã kiểm. */
  function read(H) {
    var secs = (H.sections || []).map(function (s) { return { meta: s, pages: [] }; });
    var other = { meta: OTHER, pages: [] }, used = {};
    H.pages.forEach(function (p) {
      var id = p.section || 'main';
      var sec = secs.filter(function (s) { return s.meta.id === id; })[0];
      if (!sec) { sec = other; console.warn('Kit.hub: "' + p.title + '" has ' + (p.section ? 'an unknown section "' + p.section + '"' : 'no section') + '; listed under Other.'); }
      var key = p.key == null ? '' : String(p.key).toLowerCase();
      if (key && !/^[a-z0-9]$/.test(key)) { console.warn('Kit.hub: key "' + key + '" of "' + p.title + '" must be one letter or digit; ignored.'); key = ''; }
      if (key && used[key]) { console.warn('Kit.hub: key "' + key + '" is used by both "' + used[key] + '" and "' + p.title + '"; the second is ignored.'); key = ''; }
      if (p.ready === false) key = '';
      if (key) used[key] = p.title;
      sec.pages.push({ page: p, key: key, href: p.ready === false ? null : new URL(p.href, H.root).href });
    });
    return secs.concat(other).filter(function (s) { return s.pages.length; });
  }

  /* ---------- dựng ---------- */
  function row(o) {
    var kids = [
      Kit.h('span', { class: 'k-hub__icon', 'aria-hidden': 'true', html: Kit.icon(o.icon || 'page') }),
      Kit.h('b', { class: 'k-hub__title', lang: 'en' }, o.title),
      Kit.h('span', { class: 'k-hub__kind', lang: 'en' }, o.kind),
      o.desc ? Kit.h('span', { class: 'k-hub__desc' }, o.desc) : null,
      o.tags && o.tags.length ? Kit.h('span', { class: 'k-hub__tags', lang: 'en' }, o.tags.map(function (t) { return Kit.h('span', { class: 'k-chip' }, t); })) : null,
      o.key ? Kit.h('kbd', { class: 'k-kbd k-hub__key', 'aria-hidden': 'true' }, o.key.toUpperCase()) : null
    ];
    var cls = 'k-hub__row' + (o.feature ? ' k-hub__row--feature' : '') + (o.href ? '' : ' is-soon');
    var el = o.href
      ? Kit.h('a', { class: cls, href: o.href, 'aria-keyshortcuts': o.key || null }, kids)
      : Kit.h('div', { class: cls, 'aria-disabled': 'true' }, kids);
    return { li: Kit.h('li', null, el), el: el };
  }

  function build(root) {
    var H = window.HUB;
    if (!H || !H.pages) { root.textContent = 'Hub data (window.HUB) not found.'; return; }
    var secs = read(H), entries = [], keys = {}, chapters = [], help = null;
    var keysOn = root.getAttribute('data-k-hub-keys') !== 'off';
    root.textContent = '';
    root.classList.add('k-hub');

    /* thanh công cụ: ô tìm, nhảy tới mục, bảng phím tắt */
    var statusId = Kit.uid('k-hub-status');
    var input = Kit.h('input', { class: 'k-input', type: 'search', placeholder: 'Search pages', 'aria-label': 'Search pages', 'aria-describedby': statusId, 'aria-keyshortcuts': keysOn ? '/ Control+K Meta+K' : null, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    var clearBtn = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-hub__clear', type: 'button', 'aria-label': 'Clear search', hidden: true, html: Kit.icon('close') });
    var helpBtn = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-hub__help', type: 'button', 'aria-label': 'Keyboard shortcuts', title: 'Keyboard shortcuts (?)', 'aria-haspopup': 'dialog', html: Kit.icon('keyboard') });
    var jumpList = Kit.h('ul', { class: 'k-hub__tabs' });
    var jump = Kit.h('nav', { class: 'k-hub__jump', 'aria-label': 'Sections', lang: 'en' }, jumpList);
    var status = Kit.h('p', { class: 'k-hub__status', id: statusId, role: 'status', 'aria-live': 'polite', lang: 'en' });
    root.appendChild(Kit.h('div', { class: 'k-hub__bar' }, [
      Kit.h('div', { class: 'k-hub__search', role: 'search', lang: 'en' }, [
        Kit.h('span', { class: 'k-hub__glass', 'aria-hidden': 'true', html: Kit.icon('search') }), input, clearBtn,
        keysOn ? Kit.h('kbd', { class: 'k-kbd k-hub__slash', 'aria-hidden': 'true' }, '/') : null
      ]), jump, helpBtn
    ]));
    root.appendChild(status);

    secs.forEach(function (s) {
      var m = s.meta, titleId = m.id + '-title';
      s.count = Kit.h('span', { class: 'k-hub__n' });
      s.tab = Kit.h('a', { class: 'k-hub__tab', href: '#' + m.id }, [m.title, ' ', s.count]);
      jumpList.appendChild(s.item = Kit.h('li', null, s.tab));
      s.body = Kit.h('div', { class: 'k-hub__body' });
      s.el = Kit.h('section', { class: 'k-hub__sec' + (m.quiet ? ' k-hub__sec--quiet' : ''), id: m.id, 'aria-labelledby': titleId }, [
        Kit.h('div', { class: 'k-hub__side' }, Kit.h('div', { class: 'k-hub__sidein' }, [
          Kit.h('h2', { class: 'k-hub__h', id: titleId, lang: 'en' }, m.title), m.desc ? Kit.h('p', { class: 'k-hub__lead' }, m.desc) : null])),
        s.body
      ]);
      s.groups = [];
      s.pages.forEach(function (x) {
        var p = x.page, name = p.subject || '';
        var g = s.groups.filter(function (o) { return o.name === name; })[0];
        if (!g) {
          g = { name: name, ul: Kit.h('ul', { class: 'k-hub__list' }) };
          g.el = Kit.h('div', { class: 'k-hub__group' + (name ? ' k-hub__group--subject' : '') }, [name ? Kit.h('h3', { class: 'k-hub__subject', lang: 'en' }, name) : null, g.ul]);
          s.body.appendChild(g.el); s.groups.push(g);
        }
        var r = row({ title: p.title, kind: p.kind || 'Page', desc: p.desc, icon: p.icon, tags: p.feature && p.tags, feature: p.feature, key: x.key, href: x.href });
        g.ul.appendChild(r.li);
        var e = { li: r.li, el: r.el, sec: s, group: g, title: p.title, key: x.key, href: x.href,
          hay: hay([p.title, p.desc, p.tags, p.kind, p.keywords, m.title, m.keywords, p.subject]) };
        entries.push(e);
        if (x.key) keys[x.key] = e;
        if (p.course) loadCourse(new URL(p.course, H.root).href, p, e);
      });
      if (s.groups.some(function (g) { return g.name; })) s.el.classList.add('k-hub__sec--ledger');
      s.groups.forEach(function (g) {      // hai cột: page dẫn đầu và page lẻ cuối cùng rộng hết hàng, không để ô trống
        var small = Kit.$$('li', g.ul).filter(function (li) { var f = !!Kit.$('.k-hub__row--feature', li); li.classList.toggle('is-wide', f); return !f; });
        if (small.length % 2) small[small.length - 1].classList.add('is-wide');
      });
      root.appendChild(s.el);
    });
    var emptyText = Kit.h('p', null), emptyBtn = Kit.h('button', { class: 'k-btn', type: 'button' }, 'Clear search');
    var empty = Kit.h('div', { class: 'k-hub__empty', hidden: true, lang: 'en' }, [emptyText, emptyBtn]);
    root.appendChild(empty);

    /* chương của khoá: dòng ẩn ngay dưới page của khoá */
    function loadCourse(url, page, parent) {
      Kit.loadScript(url).then(function () {
        var C = window.COURSE, at = parent.li;
        if (!C || !C.chapters) throw new Error('Kit.hub: no window.COURSE in ' + url);
        C.chapters.forEach(function (c) {
          if (c.ready === false) return;
          var part = (C.parts || []).filter(function (p) { return p.id === c.part; })[0];
          var href = new URL(c.href, C.root).href;
          var r = row({ title: c.title, kind: 'Chapter ' + c.num, icon: 'page', desc: c.blurb || c.vi, href: href });
          r.li.hidden = true;
          at.after(r.li); at = r.li;
          chapters.push({ li: r.li, el: r.el, sec: parent.sec, group: parent.group, title: c.title, href: href, num: parseInt(c.num, 10),
            hay: hay([c.title, c.vi, c.blurb, c.slug, c.tags, c.keywords, part && part.title, 'chapter chương', c.num]) });
        });
        if (input.value.trim()) filter();
      }).catch(function (e) { console.error(e); });
    }

    /* ---------- lọc ---------- */
    var first = null;
    function filter() {
      var q = input.value.trim(), ws = words(q), hits = q ? [] : entries;
      /* đúng thứ tự trên trang: chương đứng ngay sau page của khoá */
      var list = entries.concat(chapters).sort(function (a, b) { return a.li.compareDocumentPosition(b.li) & 4 ? -1 : 1; });
      if (ws.length) {
        /* "chapter 3", "chương 03": đúng chương ấy, không phải trang nào có số 3 */
        var no = /^(?:chapter|chuong) 0*(\d+)$/.exec(ws.join(' '));
        hits = no ? chapters.filter(function (c) { return c.num === +no[1]; }) : [];
        if (!hits.length) hits = list.filter(matcher(ws, false));
        if (!hits.length) hits = list.filter(matcher(ws, true));
      }
      first = q ? hits.filter(function (e) { return e.href; })[0] || null : null;
      list.forEach(function (e) { e.li.hidden = hits.indexOf(e) < 0; e.el.classList.toggle('is-first', e === first); });
      var top = false;      // mục đầu tiên đang hiện: không có vạch ngăn phía trên
      secs.forEach(function (s) {
        var n = hits.filter(function (e) { return e.sec === s; }).length;
        s.el.hidden = s.item.hidden = !n;
        s.el.classList.toggle('is-top', !!n && !top);
        if (n) top = true;
        s.count.textContent = n;
        s.groups.forEach(function (g) {
          g.el.hidden = !hits.some(function (e) { return e.group === g; });
          g.el.classList.toggle('is-cards', !q && !g.name);
        });
      });
      clearBtn.hidden = !input.value;
      empty.hidden = !q || !!hits.length;
      emptyText.textContent = empty.hidden ? '' : 'No page matches “' + q + '”.';
      status.textContent = !q ? plural(entries.length, 'page') + ' in ' + plural(secs.length, 'section')
        : hits.length ? plural(hits.length, 'result') : 'No results';
      var hint = !q ? (keysOn ? 'Press a page’s key to open it' : '') : first ? 'Enter opens ' + first.title : '';
      if (hint) status.appendChild(Kit.h('span', { class: 'k-hub__hint' }, ' · ' + hint));
      later();
    }
    function clear() { input.value = ''; filter(); input.focus(); }
    input.addEventListener('input', function () {
      filter();
      /* đang cuộn sâu mà gõ tìm: đưa kết quả đầu về ngay dưới thanh dính */
      var top = root.getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop || 0);
      if (top < 0) window.scrollTo({ top: scrollY + top, behavior: 'instant' });
    });
    clearBtn.addEventListener('click', clear);
    emptyBtn.addEventListener('click', clear);
    input.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;      // bộ gõ đang ghép chữ (Telex): phím thuộc về bộ gõ
      if (e.key === 'Escape') {
        e.preventDefault();
        if (input.value) clear(); else input.blur();
      } else if (e.key === 'Enter' && !e.repeat && first) { e.preventDefault(); location.assign(first.href); }
    });

    /* ---------- thanh nhảy: tô mục đang xem ---------- */
    var pinned = null, moved = 0, raf = 0;      // pinned: mục vừa bấm; mục cuối trang không cuộn lên tới đỉnh được nên không đo bằng vị trí
    function mark(s) {
      secs.forEach(function (o) { if (o === s) o.tab.setAttribute('aria-current', 'true'); else o.tab.removeAttribute('aria-current'); });
      if (s) reveal(s.tab);
    }
    function reveal(tab) {
      if (jump.scrollWidth <= jump.clientWidth) return;
      var c = tab.getBoundingClientRect(), j = jump.getBoundingClientRect();
      if (c.left < j.left + 24 || c.right > j.right - 24) jump.scrollLeft += c.left - j.left - (j.width - c.width) / 2;
    }
    function spy() {
      raf = 0;
      var vis = secs.filter(function (s) { return !s.el.hidden; });
      if (pinned && vis.indexOf(pinned) >= 0) return mark(pinned);
      var line = jump.getBoundingClientRect().bottom + 64, cur = vis[0];
      vis.forEach(function (s) { if (s.el.getBoundingClientRect().top <= line) cur = s; });
      if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) cur = vis[vis.length - 1];
      mark(cur);
    }
    function later() { if (!raf) raf = requestAnimationFrame(spy); }
    function hold(s, wait) { pinned = s; moved = performance.now() + (wait || 0); later(); }
    function pin(wait) { hold(secs.filter(function (s) { return '#' + s.meta.id === location.hash; })[0] || null, wait); }
    secs.forEach(function (s) {
      s.tab.addEventListener('click', function () { hold(s); });
      s.tab.addEventListener('focus', function () { reveal(s.tab); });
    });
    ['wheel', 'touchmove', 'keydown'].forEach(function (t) { addEventListener(t, function (e) { if (t !== 'keydown' || e.key !== 'Enter') pinned = null; }, { passive: true }); });
    /* Cuộn tới mục vừa bấm là một chuỗi sự kiện liền nhau; cuộn lại sau một quãng nghỉ (kéo thanh cuộn) là của người đọc: thôi ghim. */
    addEventListener('scroll', function () {
      var now = performance.now();
      if (now - moved > 300) pinned = null;
      moved = Math.max(moved, now);
      later();
    }, { passive: true });
    addEventListener('resize', later);
    addEventListener('hashchange', function () { pin(); });

    /* ---------- bảng phím tắt: sinh từ chính data ---------- */
    function openHelp() {
      if (!help) {
        var item = function (combo, what) {
          return Kit.h('li', null, [Kit.h('span', { class: 'k-hub__combo' }, combo.map(function (k) { return Kit.h('kbd', { class: 'k-kbd' }, k); })), what]);
        };
        var block = function (title, items) { return Kit.h('section', null, [Kit.h('h3', null, title), Kit.h('ul', null, items)]); };
        var body = Kit.h('div', { class: 'k-hub__keys' }, block('Search', [
          item(['/'], 'Search pages'), item([MAC ? '⌘' : 'Ctrl', 'K'], 'Search pages'), item(['Enter'], 'Open the first result'),
          item(['Esc'], 'Clear, then leave the search box'), item(['?'], 'Show this list')
        ]));
        secs.forEach(function (s) {
          var own = entries.filter(function (e) { return e.sec === s && e.key; });
          if (own.length) body.appendChild(block(s.meta.title, own.map(function (e) { return item([e.key.toUpperCase()], Kit.h('a', { href: e.href }, e.title)); })));
        });
        help = Kit.modal.create({ title: 'Keyboard shortcuts', center: true, body: body });
        help.lang = 'en';
      }
      Kit.modal.open(help);
    }
    helpBtn.addEventListener('click', openHelp);

    /* ---------- phím toàn trang ---------- */
    function typing(t) {
      return !!(t && t.closest && (t.isContentEditable || t.closest('input, textarea, select, [role=combobox], [role=listbox], [role=menu], [role=textbox]')));
    }
    if (keysOn) document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.keyCode === 229 || Kit.$('dialog[open]')) return;
      var k = e.key.toLowerCase();
      var find = k === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)
        || k === 'k' && e.ctrlKey !== e.metaKey && !e.altKey && !e.shiftKey && (e.target === input || !typing(e.target));
      if (find) { e.preventDefault(); input.focus(); input.select(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (k === '?') { e.preventDefault(); openHelp(); return; }
      if (Object.prototype.hasOwnProperty.call(keys, k)) { e.preventDefault(); location.assign(keys[k].href); }
    });

    filter();
    pin(4000);      // Kit.anchor còn cuộn lại trong lúc trang dựng xong
    /* Nội dung dựng sau khi trình duyệt đã thử cuộn tới #neo: cuộn lại. Tải lại trang mà vị trí cũ đã khôi phục thì thôi. */
    if (location.hash && scrollY < 2 && Kit.anchor) Kit.anchor.start(4000);
  }
  return { init: function () { Kit.$$('[data-k-hub]').forEach(build); } };
});
