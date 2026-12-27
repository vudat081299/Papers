/* components/hub.js — trang chủ: danh mục page xếp hàng dọc theo khu và mục, tìm kiếm, phím tắt. Dựng hết từ window.HUB (data/collection.js).
   <div data-k-hub>…</div>                      → đầu trang (con có sẵn, class k-hub__hero) + mục lục + các khu + kết quả tìm + bảng phím tắt.
   <div data-k-hub-search></div>                → chỗ đặt ô tìm (thanh trên); không có thì ô tìm nằm đầu khối.
   <div data-k-hub data-k-hub-keys="off"></div> → như trên, không bắt phím (bản mẫu ở kit.html).
   Hai chế độ xem, nhớ ở localStorage['papers-view']: simple (phím + tên + hint một dòng, mô tả hiện khi rê / focus) và detailed (mô tả nằm dưới tên).
   Mục có `subject`: hai cột, chia theo môn. Page có `art`: hình nằm dưới hàng của nó.
   Mục có `shelf`: mỗi page một bìa sách đứng trên kệ (`cover`), chạy hết bề ngang khu. Mục có `wide`: cũng chạy hết bề ngang, hàng xếp thành cột.
   Page có `course`: nạp file course.js đó; chương chỉ hiện trong kết quả tìm.
   Section lạ hoặc thiếu: page vào mục "Other" ở cuối và báo ở console. Phím trùng / sai: bỏ phím, báo ở console.
   Danh sách ẩn (`hold`): không vào danh mục, tìm kiếm, ô đếm; chỉ hiện ở cuối bảng phím tắt khi mở bằng phím ? hoặc gõ đúng ? vào ô tìm.
   Khuôn dữ liệu: common/ui/README.md, mục Hub data. */
Kit.define('hub', function (Kit) {
  'use strict';
  var OTHER = { id: 'other-pages', title: 'Other' };
  var VIEW = 'papers-view', VIEW_KEY = 'v';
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
  /** Xếp hạng: từ nằm trong title nặng nhất, rồi tới tags / kind / môn / tên và từ khoá của mục, rồi từ khoá của page, rồi mô tả; cả cụm liền nhau thì cộng thêm. */
  function score(e, ws) {
    var phrase = ' ' + ws.join(' ');
    return ws.reduce(function (n, w) {
      return n + (e.top.indexOf(' ' + w + ' ') >= 0 ? 6 : e.top.indexOf(' ' + w) >= 0 ? 4 : e.mid.indexOf(' ' + w) >= 0 ? 3 : e.words.indexOf(' ' + w) >= 0 ? 2 : e.low.indexOf(' ' + w) >= 0 ? 1 : 0);
    }, e.top.indexOf(phrase) >= 0 ? 4 : e.hay.indexOf(phrase + ' ') >= 0 ? 3 : e.hay.indexOf(phrase) >= 0 ? 1 : 0);
  }
  function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function two(n) { return (n < 10 ? '0' : '') + n; }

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
      if (key === VIEW_KEY) { console.warn('Kit.hub: key "' + key + '" of "' + p.title + '" is taken by the view switch; ignored.'); key = ''; }
      if (key && used[key]) { console.warn('Kit.hub: key "' + key + '" is used by both "' + used[key] + '" and "' + p.title + '"; the second is ignored.'); key = ''; }
      if (p.ready === false) key = '';
      if (key) used[key] = p.title;
      sec.pages.push({ page: p, key: key, href: p.ready === false ? null : new URL(p.href, H.root).href });
    });
    return secs.concat(other).filter(function (s) { return s.pages.length; });
  }
  /** Mục theo khu, đúng thứ tự trong data; mục không khai zone (hoặc zone lạ) theo khu cuối. Số thứ tự mục chạy theo thứ tự đọc. */
  function group(H, secs) {
    var zones = (H.zones && H.zones.length ? H.zones : [{}]).map(function (z) { return { meta: z, secs: [] }; }), n = 0;
    secs.forEach(function (s) { (zones.filter(function (z) { return z.meta.id === s.meta.zone; })[0] || zones[zones.length - 1]).secs.push(s); });
    zones = zones.filter(function (z) { return z.secs.length; });
    zones.forEach(function (z) { z.secs.forEach(function (s) { s.num = two(++n); s.zone = z.meta; }); });
    return zones;
  }

  /* ---------- hình dưới hàng của một page (page.art) ---------- */
  var ART = {
    /* Self-attention: một token nhìn vào các token khác; cung càng dày là chú ý càng nhiều, cung dày nhất mang màu nhấn. art: { kind: 'attention', tokens, from, weights } */
    attention: function (a) {
      var W = 360, H = 212, base = 172, n = a.tokens.length - 1, full = W - 7, even = (full - 41) / n, max = Math.max.apply(null, a.weights), last;
      /* step: bước giữa hai thẻ. Thẻ đầu sát mép trái, thẻ cuối sát mép phải: bề rộng thẻ là phần còn lại. */
      function draw(svg, step) {
        var card = full - n * step, x = function (i) { return +(3.5 + card / 2 + i * step).toFixed(2); }, at = x(a.from), arcs = ['', ''], cards = '';   // arcs[1]: cung dày nhất, vẽ sau cùng
        a.tokens.forEach(function (t, i) {
          var w = a.weights[i], main = w === max ? ' is-main' : i === a.from ? ' is-from' : '';
          if (i !== a.from) {
            var top = base - Math.min(152, 26 + Math.abs(i - a.from) * step * .56) * 4 / 3;
            var d = 'M' + at + ' ' + base + 'C' + at + ' ' + top.toFixed(1) + ' ' + x(i) + ' ' + top.toFixed(1) + ' ' + x(i) + ' ' + base;
            /* Cung hiện dần qua mask: cung giữ non-scaling-stroke nên dash đặt thẳng lên nó tính theo pixel màn hình, lặp lại khi svg phóng to. */
            var pen = Kit.uid('k-hub-pen');
            arcs[main ? 1 : 0] += '<mask id="' + pen + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><path class="k-hub__pen' + main + '" pathLength="1" d="' + d + '"/></mask>'
              + '<path class="k-hub__arc' + main + '" mask="url(#' + pen + ')" d="' + d + '" stroke-width="' + (1.4 + w * 6.5).toFixed(2) + '" style="--w: ' + (w / max).toFixed(2) + '"/>';
          }
          cards += '<rect class="k-hub__card' + main + '" x="' + (3.5 + i * step) + '" y="' + base + '" width="' + card + '" height="28" rx="7"/>';
        });
        svg.innerHTML = '<g class="k-hub__arcs">' + arcs.join('') + '</g>' + cards;
        a.tokens.forEach(function (t, i) {
          var s = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          s.setAttribute('class', 'k-hub__tok' + (i === a.from ? ' is-from' : a.weights[i] === max ? ' is-main' : ''));
          s.setAttribute('x', x(i)); s.setAttribute('y', base + 14); s.setAttribute('dy', '.35em'); s.setAttribute('text-anchor', 'middle');
          s.textContent = t; svg.appendChild(s);
        });
      }
      var svg = Kit.h('div', { html: '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true"></svg>' }).firstChild;
      /* Bước tròn điểm ảnh thật, để khe giữa các thẻ bằng nhau (chạy trước lần vẽ đầu). */
      new ResizeObserver(function () {
        var w = svg.getBoundingClientRect().width, d = window.devicePixelRatio || 1, step = w ? Math.ceil(even * w / W * d - .02) / d * W / w : even;
        if (full - n * step < (w < 340 ? 40 : 37)) step = even;   // thẻ không hẹp hơn chữ
        if (step !== last) draw(svg, last = step);
      }).observe(svg);
      draw(svg, last = even);
      return svg;
    }
  };

  /* ---------- dựng ---------- */
  /** Chip bên trái hàng: phím, hoặc số chương; không có thì chừa chỗ để chữ mọi hàng thẳng cột. */
  function chip(tag, s) { return Kit.h(tag, { class: 'k-hub__key' + (s ? '' : ' is-none'), 'aria-hidden': 'true' }, s ? String(s).toUpperCase() : ''); }
  function count(n) { return Kit.h('span', { class: 'k-hub__count', lang: 'en' }, [String(n), Kit.h('span', { class: 'k-sr' }, n === 1 ? ' page' : ' pages')]); }

  /** Một hàng. Tên đọc được là title đầy đủ; mô tả luôn nối bằng aria-describedby, kể cả khi đang ẩn. */
  function row(e) {
    var p = e.page, descId = p.desc ? Kit.uid('k-hub-desc') : null;
    var kids = [
      chip('kbd', e.key),
      Kit.h('span', { class: 'k-hub__name' }, [Kit.h('b', { class: 'k-hub__title', lang: 'en' }, p.short || p.title), p.hint ? Kit.h('span', { class: 'k-hub__hint' }, p.hint) : null]),
      p.desc ? Kit.h('span', { class: 'k-hub__desc', id: descId }, p.desc) : null
    ];
    var at = { class: 'k-hub__row' + (p.art ? ' k-hub__row--art' : '') + (e.href ? '' : ' is-soon'), 'aria-describedby': descId };
    if (e.href) { at.href = e.href; at['aria-label'] = p.title; at['aria-keyshortcuts'] = e.key || null; } else at['aria-disabled'] = 'true';
    e.el = Kit.h(e.href ? 'a' : 'div', at, kids);
    e.descId = descId;
    return e.el;
  }
  /** Kệ sách (mục có shelf): mỗi page một bìa (page.cover), dưới bìa là hint, hoặc tên và mô tả ở chế độ Detailed. */
  function book(e) {
    var p = e.page, c = p.cover || {}, descId = Kit.uid('k-hub-desc');
    var at = { class: 'k-hub__book' + (e.href ? '' : ' is-soon'), 'aria-describedby': descId };
    if (e.href) { at.href = e.href; at['aria-label'] = p.title; at['aria-keyshortcuts'] = e.key || null; } else at['aria-disabled'] = 'true';
    e.descId = descId;
    return e.el = Kit.h(e.href ? 'a' : 'div', at, [
      Kit.h('span', { class: 'k-shelf__stand', 'aria-hidden': 'true' }, Kit.cover.el({ title: p.short || p.title, by: c.by, tone: c.tone, art: c.art })),
      Kit.h('span', { class: 'k-hub__label' }, [
        Kit.h('b', { class: 'k-hub__title', lang: 'en' }, p.short || p.title), c.by ? Kit.h('span', { class: 'k-hub__by', lang: 'en' }, c.by) : null, p.hint ? Kit.h('span', { class: 'k-hub__hint' }, p.hint) : null,
        Kit.h('span', { class: 'k-hub__desc', id: descId }, p.desc || '')])]);
  }
  function shelf(list) { return Kit.h('ul', { class: 'k-shelf k-hub__shelf' }, list.map(function (e) { return Kit.h('li', null, book(e)); })); }
  function rows(list) { return Kit.h('ul', { class: 'k-hub__list' }, list.map(function (e) { return Kit.h('li', null, row(e)); })); }
  /** Hình của một page: bấm cũng mở page ấy. Bàn phím và trình đọc màn hình chỉ gặp hàng, không gặp link lặp. */
  function figure(e) {
    var a = e.page.art, svg = ART[a.kind](a);
    return Kit.h('figure', { class: 'k-hub__art' }, [
      e.href ? Kit.h('a', { href: e.href, tabindex: '-1', 'aria-hidden': 'true' }, svg) : svg,
      a.caption ? Kit.h('figcaption', { class: 'k-hub__cap' }, a.caption) : null]);
  }
  function section(s, level) {
    var m = s.meta, groups = [], arts = s.pages.filter(function (e) { return e.page.art && ART[e.page.art.kind]; });
    s.pages.forEach(function (e) {
      var g = groups.filter(function (o) { return o.name === (e.page.subject || ''); })[0];
      if (!g) groups.push(g = { name: e.page.subject || '', list: [] });
      g.list.push(e);
    });
    s.panel = groups.some(function (g) { return g.name; });
    var titleId = m.id + '-title';
    return s.el = Kit.h('section', { class: 'k-hub__sec' + (s.panel ? ' k-hub__sec--panel' : '') + (arts.length ? ' k-hub__sec--art' : '') + (m.shelf ? ' k-hub__sec--shelf' : m.wide ? ' k-hub__sec--wide' : ''), id: m.id, 'aria-labelledby': titleId }, [
      Kit.h('div', { class: 'k-hub__head' }, [Kit.h('span', { class: 'k-hub__num', 'aria-hidden': 'true' }, s.num), Kit.h('h' + level, { class: 'k-hub__h', id: titleId, lang: 'en' }, m.title), count(s.pages.length)]),
      m.desc ? Kit.h('p', { class: 'k-hub__lead' }, m.desc) : null,
      m.shelf ? shelf(s.pages) : s.panel ? Kit.h('div', { class: 'k-hub__groups' }, groups.map(function (g) {
        return Kit.h('div', { class: 'k-hub__group' }, [g.name ? Kit.h('h' + (level + 1), { class: 'k-hub__subject', lang: 'en' }, g.name) : null, rows(g.list)]);
      })) : rows(s.pages)
    ].concat(arts.map(figure)));
  }
  function zone(z) {
    var m = z.meta, secs = z.secs.map(function (s) { return section(s, m.title ? 3 : 2); });
    var cols = z.secs.reduce(function (n, s) { return n + (s.panel ? 2 : 1); }, 0);
    return Kit.h('div', { class: 'k-hub__zone' + (z.secs.some(function (s) { return s.panel; }) ? ' k-hub__zone--panel' : ''), style: '--cols:' + Math.min(cols, 3) }, [
      m.title ? Kit.h('div', { class: 'k-hub__zhead' }, [Kit.h('h2', { class: 'k-hub__ztitle', lang: 'en' }, m.title), m.desc ? Kit.h('p', { class: 'k-hub__zdesc' }, m.desc) : null]) : null,
      Kit.h('div', { class: 'k-hub__secs' }, secs)]);
  }
  /** Mục lục: cột theo khu ở màn rộng, thanh viên dính dưới thanh trên ở màn hẹp. */
  function contents(zones) {
    return Kit.h('nav', { class: 'k-hub__toc', 'aria-label': 'Sections', lang: 'en' }, zones.map(function (z) {
      return Kit.h('div', { class: 'k-hub__tz' }, [z.meta.title ? Kit.h('p', { class: 'k-hub__tl' }, z.meta.title) : null].concat(z.secs.map(function (s) {
        return s.link = Kit.h('a', { href: '#' + s.meta.id }, [Kit.h('span', { class: 'k-hub__num', 'aria-hidden': 'true' }, s.num), Kit.h('span', { class: 'k-hub__tn' }, s.meta.title), count(s.pages.length)]);
      })));
    }));
  }

  function build(root) {
    var H = window.HUB;
    if (!H || !H.pages) { root.textContent = 'Hub data (window.HUB) not found.'; return; }
    var secs = read(H), entries = [], keys = {}, chapters = [], help = null;
    var keysOn = root.getAttribute('data-k-hub-keys') !== 'off';
    var hero = Kit.$('.k-hub__hero', root) || root.insertBefore(Kit.h('div', { class: 'k-hub__hero' }), root.firstChild);
    var slot = Kit.$('[data-k-hub-search]') || root.insertBefore(Kit.h('div', { class: 'k-hub__search' }), root.firstChild);

    /* ô tìm (combobox: ↑ ↓ chọn, Enter mở) */
    var listId = Kit.uid('k-hub-results');
    var input = Kit.h('input', { class: 'k-hub__input', type: 'search', role: 'combobox', placeholder: 'Search pages', 'aria-label': 'Search pages and chapters', 'aria-autocomplete': 'list',
      'aria-controls': listId, 'aria-expanded': 'false', 'aria-keyshortcuts': keysOn ? '/ Control+K Meta+K' : null, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    var clearBtn = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-hub__clear', type: 'button', 'aria-label': 'Clear search', hidden: true, html: Kit.icon('close') });
    slot.setAttribute('role', 'search'); slot.setAttribute('lang', 'en');
    slot.append(Kit.h('span', { class: 'k-hub__glass', 'aria-hidden': 'true', html: Kit.icon('search') }), input, clearBtn);
    if (keysOn) slot.appendChild(Kit.h('kbd', { class: 'k-hub__slash', 'aria-hidden': 'true' }, '/'));

    /* công tắc Simple | Detailed, nút bảng phím */
    var views = ['simple', 'detailed'].map(function (v) {
      return Kit.h('button', { class: 'k-btn k-hub__view', type: 'button', 'data-view': v, title: keysOn ? 'Switch view (V)' : null, onclick: function () { setView(v, true); } }, v[0].toUpperCase() + v.slice(1));
    });
    var helpBtn = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-hub__help', type: 'button', 'aria-label': 'Keyboard shortcuts', title: 'Keyboard shortcuts (?)', 'aria-haspopup': 'dialog', html: Kit.icon('keyboard'), onclick: openHelp });
    hero.appendChild(Kit.h('div', { class: 'k-hub__tools', lang: 'en' }, [Kit.h('div', { class: 'k-btn-group k-hub__views', role: 'group', 'aria-label': 'View' }, views), helpBtn]));
    function setView(v, save) {
      v = v === 'detailed' ? v : 'simple';
      hideTip(true);
      var keep = save && reading(), y = keep && keep.el.getBoundingClientRect().top;
      root.setAttribute('data-view', v);
      if (keep) window.scrollBy({ top: keep.el.getBoundingClientRect().top - y, behavior: 'instant' });
      views.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
      if (save) Kit.store.set(VIEW, v);
    }

    /** Hàng đang đọc: hàng đang rê / focus, không thì hàng gần mốc một phần ba màn. Đổi chế độ thì giữ hàng ấy ở chỗ cũ, dù các hàng phía trên đổi chiều cao.
        Còn thấy đầu trang (công tắc xem) thì không cần giữ. */
    function reading() {
      var top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, best = null, min = Infinity;
      if (scrollY <= 0 || views[0].getBoundingClientRect().bottom > top) return null;
      if (getComputedStyle(toc).position === 'sticky') top = toc.getBoundingClientRect().bottom;
      var line = top + (innerHeight - top) * .3;
      entries.forEach(function (e) {
        var r = e.el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - line);
        if (r.bottom <= top || r.top >= innerHeight) return;
        if (e.el.matches(':hover, :focus-visible')) d = -1;
        if (d < min) { min = d; best = e; }
      });
      return best;
    }

    /* đầu trang + mục lục + các khu */
    var zones = group(H, secs);
    secs.forEach(function (s) {
      s.pages = s.pages.map(function (x) {
        var p = x.page, e = { page: p, sec: s, title: p.title, kind: p.kind || 'Page', where: p.subject || s.meta.title, desc: p.desc, key: x.key, href: x.href,
          top: hay([p.title]), mid: hay([p.tags, p.kind, p.subject, s.meta.title, s.meta.keywords]), words: hay([p.keywords]), low: hay([p.desc, p.hint]), hay: hay([p.title, p.desc, p.hint, p.tags, p.kind, p.keywords, s.meta.title, s.meta.keywords, s.zone.title, p.subject]) };
        entries.push(e);
        if (x.key) keys[x.key] = e;
        return e;
      });
    });
    var toc = contents(zones), board = Kit.h('div', { class: 'k-hub__board' }, zones.map(zone));
    var page = Kit.h('div', { class: 'k-hub__page' }, [hero, toc, board]);
    var status = Kit.h('p', { class: 'k-hub__status', role: 'status', 'aria-live': 'polite', lang: 'en' });
    var results = Kit.h('div', { class: 'k-hub__results', id: listId, role: 'listbox', 'aria-label': 'Results' });
    var empty = Kit.h('button', { class: 'k-btn', type: 'button', hidden: true, onclick: clear }, 'Clear search');
    var found = Kit.h('div', { class: 'k-hub__found' }, [status, results, empty]);
    root.append(page, found);
    root.classList.add('k-hub');
    setView(Kit.store.get(VIEW));
    entries.forEach(function (e) { if (e.page.course) loadCourse(new URL(e.page.course, H.root).href, e); });

    /* chương của khoá: chỉ có mặt trong kết quả tìm, đứng sau page của khoá khi ngang điểm */
    function loadCourse(url, parent) {
      Kit.loadScript(url).then(function () {
        var C = window.COURSE;
        if (!C || !C.chapters) throw new Error('Kit.hub: no window.COURSE in ' + url);
        C.chapters.forEach(function (c) {
          if (c.ready === false) return;
          var part = (C.parts || []).filter(function (p) { return p.id === c.part; })[0];
          chapters.push({ title: c.title, kind: 'Chapter ' + c.num, where: parent.title, desc: c.blurb || c.vi, key: '', href: new URL(c.href, C.root).href, num: parseInt(c.num, 10),
            top: hay([c.title]), mid: hay([c.vi, c.tags, part && part.title]), words: hay([c.keywords]), low: hay([c.blurb]), hay: hay([c.title, c.vi, c.blurb, c.slug, c.tags, c.keywords, part && part.title, 'chapter chương', c.num]) });
        });
        if (input.value.trim()) filter();
      }).catch(function (e) { console.error(e); });
    }

    /* ---------- tìm ---------- */
    var hits = [], sel = -1;
    function search(q) {
      var ws = words(q), all = entries.concat(chapters), out;
      if (!ws.length) return [];
      /* "chapter 3", "chương 03": đúng chương ấy, không phải trang nào có số 3 */
      var no = /^(?:chapter|chuong) 0*(\d+)$/.exec(ws.join(' '));
      out = no ? chapters.filter(function (c) { return c.num === +no[1]; }) : [];
      if (!out.length) out = all.filter(matcher(ws, false));
      if (!out.length) out = all.filter(matcher(ws, true));
      return out.map(function (e, i) { return { e: e, i: i, s: score(e, ws) }; }).sort(function (a, b) { return b.s - a.s || a.i - b.i; }).map(function (o) { return o.e; });
    }
    function hit(e, i) {
      var at = { class: 'k-hub__hit' + (e.href ? '' : ' is-soon'), role: 'option', id: listId + '-' + i, 'aria-selected': 'false', tabindex: e.href ? '-1' : null, href: e.href, 'aria-disabled': e.href ? null : 'true' };
      return Kit.h(e.href ? 'a' : 'div', at, [e.num ? chip('span', two(e.num)) : chip('kbd', e.key), Kit.h('b', { class: 'k-hub__title', lang: 'en' }, e.title),
        Kit.h('span', { class: 'k-hub__meta', lang: 'en' }, e.kind + ' · ' + e.where), e.desc ? Kit.h('span', { class: 'k-hub__desc' }, e.desc) : null]);
    }
    function pick(i, scroll) {
      sel = i;
      Array.prototype.forEach.call(results.children, function (el, j) { el.setAttribute('aria-selected', String(j === i)); });
      var el = results.children[i];
      if (el) input.setAttribute('aria-activedescendant', el.id); else input.removeAttribute('aria-activedescendant');
      if (el && scroll) el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    function move(step) {
      if (!hits.some(function (e) { return e.href; })) return;
      var i = sel;
      do { i = (i + step + hits.length) % hits.length; } while (!hits[i].href);
      pick(i, true);
    }
    function filter() {
      var q = input.value.trim(), was = root.classList.contains('is-searching');
      hits = q ? search(q) : [];
      hideTip(true);
      root.classList.toggle('is-searching', !!q);
      if (q && !was) window.scrollTo({ top: 0, behavior: 'instant' });
      results.textContent = '';
      hits.forEach(function (e, i) { results.appendChild(hit(e, i)); });
      results.hidden = !hits.length;
      input.setAttribute('aria-expanded', String(!!hits.length));
      sel = -1; pick(-1); move(1);
      clearBtn.hidden = !input.value;
      empty.hidden = !q || !!hits.length;
      status.textContent = !q ? '' : hits.length ? plural(hits.length, 'result') : 'No page matches “' + q + '”.';
    }
    function clear() { input.value = ''; filter(); input.focus(); }
    input.addEventListener('input', function () {
      if (keysOn && input.value.trim() === '?') { input.value = ''; filter(); input.blur(); openHelp(null, true); return; }   // điện thoại không có phím ?
      filter();
    });
    clearBtn.addEventListener('click', clear);
    results.addEventListener('pointermove', function (e) {
      var i = Array.prototype.indexOf.call(results.children, e.target.closest('a.k-hub__hit'));
      if (i >= 0 && i !== sel) pick(i);
    });
    input.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;      // bộ gõ đang ghép chữ (Telex): phím thuộc về bộ gõ
      if (e.key === 'Escape') {
        e.preventDefault();
        if (input.value) clear(); else input.blur();
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === 'Enter' && !e.repeat && hits[sel]) { e.preventDefault(); location.assign(hits[sel].href); }
    });

    /* ---------- mô tả khi rê / focus (chế độ Simple). Rê lần đầu chờ một nhịp, sang hàng bên cạnh thì hiện ngay; rê được vào khung; Esc tắt. ---------- */
    var tip = null, cur = null, want = null, showT = 0, hideT = 0, warm = 0;
    var hover = matchMedia('(hover: hover) and (pointer: fine)');
    function showTip(e) {
      clearTimeout(showT); clearTimeout(hideT);
      if (cur === e || root.getAttribute('data-view') !== 'simple' || !e.desc) return;
      if (!tip) {
        document.body.appendChild(tip = Kit.h('div', { class: 'k-tip k-hub__tip', role: 'tooltip', id: Kit.uid('k-hub-tip'), hidden: true }));
        tip.addEventListener('pointerenter', function () { clearTimeout(hideT); });
        tip.addEventListener('pointerleave', function () { hideTip(); });
      }
      if (cur) link(cur, false);
      cur = e;
      tip.textContent = '';
      tip.append(Kit.h('div', { class: 'k-tip__head', lang: 'en' }, [Kit.h('span', { class: 'k-tip__en' }, e.title), e.key ? Kit.h('kbd', { class: 'k-kbd', 'aria-hidden': 'true' }, e.key.toUpperCase()) : null]),
        Kit.h('p', { class: 'k-tip__body' }, e.desc), Kit.h('p', { class: 'k-hub__meta', lang: 'en' }, e.kind));
      tip.hidden = false;
      place();
      tip.classList.add('is-on');
      link(e, true);
    }
    function link(e, on) { e.el.setAttribute('aria-describedby', on ? tip.id : e.descId); }
    /* Chỗ che ít nhất trong bốn phía còn đủ chỗ. Ưu tiên bên cạnh hàng (phạt trên / dưới 2 điểm): đặt trên, dưới thì chặn đường rê sang hàng kế. Kệ sách thì ngược lại: bìa kế nằm bên cạnh. */
    function place() {
      var r = cur.el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 14, m = 12, W = document.documentElement.clientWidth;
      var x = Kit.clamp(r.left, m, W - w - m), y = Kit.clamp(r.top - 8, m, innerHeight - h - m);
      var spots = (cur.sec.meta.shelf ? [[x, r.bottom + 6, 0], [x, r.top - gap - h, 0], [r.right + gap, y, 2], [r.left - gap - w, y, 2]] : [[r.right + gap, y, 0], [r.left - gap - w, y, 0], [x, r.bottom + gap, 2], [x, r.top - gap - h, 2]]).filter(function (p) {
        return p[0] >= m && p[0] + w <= W - m && p[1] >= m && p[1] + h <= innerHeight - m;
      }).map(function (p) { return { x: p[0], y: p[1], cost: p[2] + hides(p[0], p[1], w, h) }; }).sort(function (a, b) { return a.cost - b.cost; });
      var best = spots[0] || { x: x, y: r.bottom + gap };
      tip.style.left = Math.round(best.x) + 'px';
      tip.style.top = Math.round(best.y) + 'px';
    }
    /** Số hàng bị che; một hình tính bằng năm hàng, để rê vào hàng vẫn thấy cung vẽ lại. */
    function hides(x, y, w, h) {
      function hit(el) { var r = el.getBoundingClientRect(); return el !== cur.el && r.left < x + w && r.right > x && r.top < y + h && r.bottom > y; }
      return entries.filter(function (e) { return hit(e.el); }).length + 5 * Kit.$$('.k-hub__art', board).filter(hit).length;
    }
    function hideTip(now) {
      clearTimeout(showT);
      if (!cur) return;
      clearTimeout(hideT);
      if (now) off(); else hideT = setTimeout(off, 140);
    }
    function off() {
      link(cur, false); cur = null; warm = performance.now();
      tip.classList.remove('is-on');
      hideT = setTimeout(function () { tip.hidden = true; }, 160);
    }
    entries.forEach(function (e) {
      e.el.addEventListener('pointerenter', function (ev) {
        if (ev.pointerType === 'touch' || !hover.matches) return;
        clearTimeout(showT); clearTimeout(hideT);
        want = e;
        if (cur || performance.now() - warm < 300) showTip(e); else arm();
      });
      e.el.addEventListener('pointerleave', function () { want = null; clearTimeout(showT); if (cur) hideTip(); });
      e.el.addEventListener('focus', function () { if (hover.matches && e.el.matches(':focus-visible')) { want = e; showTip(e); } });
      e.el.addEventListener('blur', function () { want = null; hideTip(); });
    });
    function arm() { showT = setTimeout(function () { if (want && want.el.offsetParent) showTip(want); }, 350); }
    /* Đang cuộn thì ẩn; cuộn xong mà chuột (hoặc focus) còn ở trên một hàng thì hiện lại. */
    addEventListener('scroll', function () { hideTip(true); if (want) arm(); }, { passive: true });
    addEventListener('resize', function () { hideTip(true); });

    /* ---------- mục đang xem: tô viên trong thanh dính (màn hẹp) và kéo nó vào tầm mắt ---------- */
    var active = null, pinned = null, raf = 0;
    function spy() {
      raf = 0;
      var top = toc.getBoundingClientRect().bottom + 24, max = document.documentElement.scrollHeight - innerHeight, span = Math.min(innerHeight, max);
      /* Vạch đo nằm ngay dưới thanh dính; càng gần cuối trang càng hạ xuống, để mục ngắn ở cuối cũng tới lượt. */
      var line = span > 0 ? top + Math.max(0, 1 - (max - scrollY) / span) * (innerHeight - top) : top, now = secs[0];
      secs.forEach(function (s) { if (s.el.getBoundingClientRect().top <= line) now = s; });
      mark(pinned || now);
    }
    function mark(s) {
      if (s === active) return;
      if (active) active.link.removeAttribute('aria-current');
      active = s;
      s.link.setAttribute('aria-current', 'location');
      if (toc.scrollWidth > toc.clientWidth) toc.scrollLeft = s.link.offsetLeft - (toc.clientWidth - s.link.offsetWidth) / 2;
    }
    function later() { if (!raf) raf = requestAnimationFrame(spy); }
    /* Mục vừa bấm, hoặc có trong URL, giữ sáng tới khi người đọc tự cuộn: mục ở cuối trang có thể không cuộn lên tới vạch đo. */
    function pin(s) { pinned = s || null; if (s) mark(s); }
    function linked() { return secs.filter(function (s) { return '#' + s.meta.id === location.hash; })[0]; }
    secs.forEach(function (s) { s.link.addEventListener('click', function () { pin(s); }); });
    addEventListener('hashchange', function () { pin(linked()); });
    ['wheel', 'touchmove'].forEach(function (t) { addEventListener(t, function (e) { if (!toc.contains(e.target)) pinned = null; }, { passive: true }); });
    addEventListener('keydown', function (e) { if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End|Tab| )$/.test(e.key) && !typing(e.target)) pinned = null; });
    addEventListener('pointerdown', function (e) { if (e.target === document.documentElement) pinned = null; });   // kéo thanh cuộn
    addEventListener('scroll', later, { passive: true });
    addEventListener('resize', later);
    later();

    /* ---------- bảng phím tắt: sinh từ chính data ---------- */
    var held = null;
    function openHelp(e, peek) {      // peek: hiện cả danh sách ẩn; nút trên trang mở bảng thì không
      if (!help) {
        var item = function (combo, what) {
          return Kit.h('li', null, [Kit.h('span', { class: 'k-hub__combo' }, combo.map(function (k) { return Kit.h('kbd', { class: 'k-kbd' }, k); })), what]);
        };
        var block = function (title, items) { return Kit.h('section', null, [Kit.h('h3', null, title), Kit.h('ul', null, items)]); };
        var body = Kit.h('div', { class: 'k-hub__keys' }, block('Search', [
          item(['/'], 'Search pages'), item([MAC ? '⌘' : 'Ctrl', 'K'], 'Search pages'), item(['↑', '↓'], 'Move through the results'), item(['Enter'], 'Open the selected result'),
          item(['Esc'], 'Clear, then leave search'), item(['?'], 'Show this list')
        ]));
        body.firstChild.className = 'k-hub__find';
        if (H.hold && (H.hold.pages || []).length) {
          held = block(H.hold.title || 'Reserved', H.hold.pages.map(function (p) {
            var pic = Kit.h('span', { class: 'k-hub__pic', 'aria-hidden': 'true' });
            if (p.thumb) Kit.use('ui-thumbs').then(function () { pic.innerHTML = Kit.uiThumbs.svg(p.thumb) || Kit.thumbs.svg(p.thumb); }, function () {});
            return Kit.h('li', null, Kit.h('a', { class: 'k-hub__card', href: new URL(p.href, H.root).href }, [p.thumb ? pic : null,
              Kit.h('span', { class: 'k-hub__say' }, [Kit.h('b', null, p.title), p.hint ? Kit.h('span', { lang: 'vi' }, p.hint) : null]),
              Kit.h('span', { class: 'k-hub__go', 'aria-hidden': 'true' }, '→')]));
          }));
          held.className = 'k-hub__hold';
        }
        body.appendChild(block('View', [item([VIEW_KEY.toUpperCase()], 'Simple or Detailed view')]));
        secs.forEach(function (s) {
          var own = entries.filter(function (e) { return e.sec === s && e.key; });
          if (own.length) body.appendChild(block(s.meta.title, own.map(function (e) { return item([e.key.toUpperCase()], Kit.h('a', { href: e.href }, e.title)); })));
        });
        if (held) body.appendChild(held);
        help = Kit.modal.create({ title: 'Keyboard shortcuts', center: true, body: body });
        help.lang = 'en';
      }
      if (held) held.hidden = !peek;
      Kit.modal.open(help);
    }
    helpBtn.addEventListener('click', openHelp);

    /* ---------- phím toàn trang ---------- */
    function typing(t) {
      return !!(t && t.closest && (t.isContentEditable || t.closest('input, textarea, select, [role=combobox], [role=listbox], [role=menu], [role=textbox]')));
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { want = null; hideTip(true); } });
    if (keysOn) document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.keyCode === 229 || Kit.$('dialog[open]')) return;
      var k = e.key.toLowerCase();
      var find = k === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)
        || k === 'k' && e.ctrlKey !== e.metaKey && !e.altKey && !e.shiftKey && (e.target === input || !typing(e.target));
      if (find) { e.preventDefault(); input.focus(); input.select(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (k === '?') { e.preventDefault(); openHelp(e, true); return; }
      if (k === VIEW_KEY) { e.preventDefault(); setView(root.getAttribute('data-view') === 'simple' ? 'detailed' : 'simple', true); return; }
      if (Object.prototype.hasOwnProperty.call(keys, k)) { e.preventDefault(); location.assign(keys[k].href); }
    });

    if (input.value) filter();
    pin(linked());
    /* Các mục dựng sau khi trình duyệt đã thử cuộn (tới vị trí cũ hoặc #neo) lúc trang còn ngắn. Tải lại / quay lại: về vị trí cũ, ghi ở sessionStorage khi rời trang.
       Mở link có #neo: cuộn lại tới mục. */
    var nav = performance.getEntriesByType('navigation')[0], old = keysOn && nav && nav.type !== 'navigate' && spot(location.href);
    if (keysOn) addEventListener('pagehide', function () {
      if (!root.classList.contains('is-searching')) spot(location.href, { y: scrollY, pin: !!pinned });
    });
    if (old) { if (!old.pin) pinned = null; comeBack(old.y); later(); }
    else if (location.hash && scrollY < 2 && Kit.anchor) Kit.anchor.start(4000);
  }
  /** Đọc (hoặc ghi, khi có v) chỗ đang xem của một địa chỉ, trong phiên của thẻ này. */
  function spot(url, v) {
    try {
      if (v) sessionStorage.setItem('k-hub-place ' + url, JSON.stringify(v));
      return JSON.parse(sessionStorage.getItem('k-hub-place ' + url));
    } catch (e) { return null; }
  }
  /** Về vị trí y; canh lại khi font tới và khi trang tải xong, trừ khi người đọc đã tự cuộn. */
  function comeBack(y) {
    var on = true, stops = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    function go() { if (on) window.scrollTo({ top: y, behavior: 'instant' }); }
    function stop() { on = false; stops.forEach(function (t) { removeEventListener(t, stop, true); }); }
    stops.forEach(function (t) { addEventListener(t, stop, { capture: true, passive: true }); });
    go();
    if (document.fonts) document.fonts.ready.then(go);
    if (document.readyState !== 'complete') addEventListener('load', function () { go(); setTimeout(function () { go(); stop(); }, 100); });
    else setTimeout(function () { go(); stop(); }, 100);
  }
  function mount(root) { Kit.$$('[data-k-hub]', root).forEach(function (el) { if (!el.classList.contains('k-hub')) build(el); }); }
  return { init: function () { mount(); }, mount: mount };
});
