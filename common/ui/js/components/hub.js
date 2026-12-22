/* components/hub.js — trang chủ: bảng mở page (mỗi page một ô), tìm kiếm, phím tắt. Dựng hết từ window.HUB (data/collection.js).
   <div data-k-hub>…</div>                      → đầu trang (con có sẵn, class k-hub__hero) + bảng ô + kết quả tìm + bảng phím tắt.
   <div data-k-hub-search></div>                → chỗ đặt ô tìm (thanh trên); không có thì ô tìm nằm đầu khối.
   <div data-k-hub data-k-hub-keys="off"></div> → như trên, không bắt phím (bản mẫu ở kit.html).
   Hai chế độ xem, nhớ ở localStorage['papers-view']: simple (icon + tên ngắn + hint, mô tả hiện khi rê / focus) và detailed (mô tả nằm trong ô).
   Mục có `subject` thành tấm lớn; mục có page `feature` thành ô tối cạnh nó; các mục còn lại xếp chung một dải, rộng theo số page.
   Page có `course`: nạp file course.js đó; chương chỉ hiện trong kết quả tìm.
   Section lạ hoặc thiếu: page vào mục "Other" ở cuối và báo ở console. Phím trùng / sai: bỏ phím, báo ở console.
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
  /** Xếp hạng: từ nằm trong title nặng nhất, rồi tới tags / kind / môn / mục, rồi mô tả và từ khoá; cả cụm liền nhau thì cộng thêm. */
  function score(e, ws) {
    var phrase = ' ' + ws.join(' ');
    return ws.reduce(function (n, w) {
      return n + (e.top.indexOf(' ' + w + ' ') >= 0 ? 6 : e.top.indexOf(' ' + w) >= 0 ? 4 : e.mid.indexOf(' ' + w) >= 0 ? 2 : e.low.indexOf(' ' + w) >= 0 ? 1 : 0);
    }, e.top.indexOf(phrase) >= 0 ? 4 : e.hay.indexOf(phrase) >= 0 ? 1 : 0);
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
      if (key === VIEW_KEY) { console.warn('Kit.hub: key "' + key + '" of "' + p.title + '" is taken by the view switch; ignored.'); key = ''; }
      if (key && used[key]) { console.warn('Kit.hub: key "' + key + '" is used by both "' + used[key] + '" and "' + p.title + '"; the second is ignored.'); key = ''; }
      if (p.ready === false) key = '';
      if (key) used[key] = p.title;
      sec.pages.push({ page: p, key: key, href: p.ready === false ? null : new URL(p.href, H.root).href });
    });
    return secs.concat(other).filter(function (s) { return s.pages.length; });
  }

  /* ---------- hình của ô dẫn đầu (page.art) ---------- */
  var ART = {
    /* Self-attention: một token nhìn vào các token khác; cung càng dày là chú ý càng nhiều. art: { kind: 'attention', tokens, from, weights } */
    attention: function (a) {
      var W = 360, H = 212, base = 172, pad = 24, step = (W - 2 * pad) / (a.tokens.length - 1), max = Math.max.apply(null, a.weights);
      var x = function (i) { return +(pad + i * step).toFixed(1); }, at = x(a.from), arcs = '', dots = '';
      a.tokens.forEach(function (t, i) {
        var w = a.weights[i], main = w === max ? ' is-main' : i === a.from ? ' is-from' : '';
        if (i !== a.from) {
          var top = base - Math.min(152, 26 + Math.abs(i - a.from) * step * .56) * 4 / 3;
          var d = 'M' + at + ' ' + base + 'C' + at + ' ' + top.toFixed(1) + ' ' + x(i) + ' ' + top.toFixed(1) + ' ' + x(i) + ' ' + base;
          /* Cung hiện dần qua mask: cung giữ non-scaling-stroke nên dash đặt thẳng lên nó tính theo pixel màn hình, lặp lại khi svg phóng to. */
          var pen = Kit.uid('k-hub-pen');
          arcs += '<mask id="' + pen + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><path class="k-hub__pen' + main + '" pathLength="1" d="' + d + '"/></mask>'
            + '<path class="k-hub__arc' + main + '" mask="url(#' + pen + ')" d="' + d + '" stroke-width="' + (1 + w * 7).toFixed(2) + '"/>';
        }
        dots += '<circle class="k-hub__dot' + main + '" cx="' + x(i) + '" cy="' + base + '" r="' + (main ? 5.5 : 3.5) + '"/>';
      });
      var svg = Kit.h('div', { html: '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g class="k-hub__arcs">' + arcs + '</g>' + dots + '</svg>' }).firstChild;
      a.tokens.forEach(function (t, i) {
        var s = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        s.setAttribute('class', 'k-hub__tok' + (i === a.from || a.weights[i] === max ? ' is-main' : ''));
        s.setAttribute('x', x(i)); s.setAttribute('y', base + 28); s.setAttribute('text-anchor', 'middle');
        s.textContent = t; svg.appendChild(s);
      });
      return svg;
    }
  };

  /* ---------- dựng ---------- */
  function cap(key, cls) { return key ? Kit.h('kbd', { class: cls, 'aria-hidden': 'true' }, key.toUpperCase()) : null; }
  function icon(name, cls) { return Kit.h('span', { class: cls, 'aria-hidden': 'true', html: Kit.icon(name || 'page') }); }

  /** Một ô. Tên đọc được là title đầy đủ; mô tả luôn nối bằng aria-describedby, kể cả khi đang ẩn. */
  function tile(e, sec) {
    var p = e.page, lead = !!p.feature, art = lead && p.art && ART[p.art.kind], descId = Kit.uid('k-hub-desc');
    var kids = [
      lead ? Kit.h('h2', { class: 'k-hub__over', id: sec.titleId, lang: 'en' }, sec.meta.title) : icon(p.icon, 'k-hub__icon'),
      Kit.h('b', { class: 'k-hub__title', lang: 'en' }, p.short || p.title),
      p.hint ? Kit.h('span', { class: 'k-hub__hint' }, p.hint) : null,
      p.desc ? Kit.h('span', { class: 'k-hub__desc', id: descId }, p.desc) : null,
      lead && p.tags ? Kit.h('span', { class: 'k-hub__tags', lang: 'en' }, p.tags.map(function (t) { return Kit.h('span', null, t); })) : null,
      art ? Kit.h('span', { class: 'k-hub__art' }, art(p.art)) : null,
      cap(e.key, 'k-hub__key')
    ];
    var at = { class: 'k-hub__tile' + (lead ? ' k-hub__tile--lead' : '') + (e.href ? '' : ' is-soon'), 'aria-describedby': p.desc ? descId : null };
    if (e.href) { at.href = e.href; at['aria-label'] = p.title; at['aria-keyshortcuts'] = e.key || null; } else at['aria-disabled'] = 'true';
    e.el = Kit.h(e.href ? 'a' : 'div', at, kids);
    e.descId = p.desc ? descId : null;
    return e.el;
  }
  /** Danh sách ô của một nhóm; --n: số ô, để bề rộng nhóm tỉ lệ với số page. */
  function tiles(list, sec) {
    return Kit.h('ul', { class: 'k-hub__tiles', style: '--n:' + list.length }, list.map(function (e) { return Kit.h('li', null, tile(e, sec)); }));
  }
  function section(s) {
    var m = s.meta, lead = s.pages.filter(function (e) { return e.page.feature; })[0], rest = s.pages.filter(function (e) { return e !== lead; });
    var groups = [];
    rest.forEach(function (e) {
      var g = groups.filter(function (o) { return o.name === (e.page.subject || ''); })[0];
      if (!g) groups.push(g = { name: e.page.subject || '', list: [] });
      g.list.push(e);
    });
    s.titleId = m.id + '-title';
    s.type = lead ? 'lead' : groups.some(function (g) { return g.name; }) ? 'panel' : 'plain';
    var kids = lead ? [tile(lead, s)] : [Kit.h('div', { class: 'k-hub__head' }, [
      Kit.h('h2', { class: 'k-hub__h', id: s.titleId, lang: 'en' }, m.title), m.desc ? Kit.h('p', { class: 'k-hub__lead' }, m.desc) : null])];
    if (s.type === 'panel') {
      kids.push(Kit.h('div', { class: 'k-hub__groups' }, groups.map(function (g) {
        var short = (m.subjects || {})[g.name];
        return Kit.h('div', { class: 'k-hub__group', style: '--n:' + Math.min(g.list.length, 4) }, [
          g.name ? Kit.h('h3', { class: 'k-hub__subject', lang: 'en', 'aria-label': g.name }, short
            ? [Kit.h('span', { class: 'k-hub__short' }, short), Kit.h('span', { class: 'k-hub__full' }, g.name)] : g.name) : null,
          tiles(g.list, s)]);
      })));
    } else if (rest.length) kids.push(tiles(rest, s));
    return Kit.h('section', { class: 'k-hub__sec k-hub__sec--' + s.type, id: m.id, 'aria-labelledby': s.titleId, style: '--n:' + rest.length }, kids);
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
    slot.append(icon('search', 'k-hub__glass'), input, clearBtn);
    if (keysOn) slot.appendChild(cap('/', 'k-hub__slash'));

    /* công tắc Simple | Detailed, nút bảng phím */
    var views = ['simple', 'detailed'].map(function (v) {
      return Kit.h('button', { class: 'k-hub__view', type: 'button', 'data-view': v, title: keysOn ? 'Switch view (V)' : null, onclick: function () { setView(v, true); } }, v[0].toUpperCase() + v.slice(1));
    });
    var helpBtn = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-hub__help', type: 'button', 'aria-label': 'Keyboard shortcuts', title: 'Keyboard shortcuts (?)', 'aria-haspopup': 'dialog', html: Kit.icon('keyboard'), onclick: openHelp });
    hero.appendChild(Kit.h('div', { class: 'k-hub__tools', lang: 'en' }, [helpBtn, Kit.h('div', { class: 'k-hub__views', role: 'group', 'aria-label': 'View' }, views)]));
    function setView(v, save) {
      v = v === 'detailed' ? v : 'simple';
      hideTip(true);
      root.setAttribute('data-view', v);
      views.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
      if (save) Kit.store.set(VIEW, v);
    }

    /* bảng ô: mục dẫn đầu + tấm lớn chung một hàng; các mục thường liền nhau chung một dải */
    var board = Kit.h('div', { class: 'k-hub__board' }), band = null;
    secs.forEach(function (s) {
      s.pages = s.pages.map(function (x) {
        var p = x.page, e = { page: p, sec: s, title: p.title, kind: p.kind || 'Page', where: p.subject || s.meta.title, desc: p.desc, icon: p.icon, key: x.key, href: x.href,
          top: hay([p.title]), mid: hay([p.tags, p.kind, p.subject, s.meta.title]), low: hay([p.desc, p.hint]), hay: hay([p.title, p.desc, p.hint, p.tags, p.kind, p.keywords, s.meta.title, s.meta.keywords, p.subject]) };
        entries.push(e);
        if (x.key) keys[x.key] = e;
        return e;
      });
      var el = section(s), type = s.type === 'plain' ? 'strip' : 'stage';
      if (!band || band.type !== type) board.appendChild((band = { type: type, el: Kit.h('div', { class: 'k-hub__' + type }) }).el);
      band.el.appendChild(el);
    });
    var status = Kit.h('p', { class: 'k-hub__status', role: 'status', 'aria-live': 'polite', lang: 'en' });
    var results = Kit.h('div', { class: 'k-hub__results', id: listId, role: 'listbox', 'aria-label': 'Results' });
    var empty = Kit.h('button', { class: 'k-btn', type: 'button', hidden: true, onclick: clear }, 'Clear search');
    var found = Kit.h('div', { class: 'k-hub__found' }, [status, results, empty]);
    root.append(board, found);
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
          chapters.push({ title: c.title, kind: 'Chapter ' + c.num, where: parent.title, desc: c.blurb || c.vi, icon: 'page', key: '', href: new URL(c.href, C.root).href, num: parseInt(c.num, 10),
            top: hay([c.title]), mid: hay([c.vi, c.tags, part && part.title]), low: hay([c.blurb]), hay: hay([c.title, c.vi, c.blurb, c.slug, c.tags, c.keywords, part && part.title, 'chapter chương', c.num]) });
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
      return Kit.h(e.href ? 'a' : 'div', at, [icon(e.icon, 'k-hub__icon'), Kit.h('b', { class: 'k-hub__title', lang: 'en' }, e.title),
        Kit.h('span', { class: 'k-hub__meta', lang: 'en' }, e.kind + ' · ' + e.where), e.desc ? Kit.h('span', { class: 'k-hub__desc' }, e.desc) : null, cap(e.key, 'k-hub__key')]);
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
    input.addEventListener('input', filter);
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

    /* ---------- mô tả khi rê / focus (chế độ Simple). Rê lần đầu chờ một nhịp, sang ô bên cạnh thì hiện ngay; rê được vào khung; Esc tắt. ---------- */
    var tip = null, cur = null, showT = 0, hideT = 0, warm = 0;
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
      tip.append(Kit.h('div', { class: 'k-tip__head', lang: 'en' }, [Kit.h('span', { class: 'k-tip__en' }, e.title), cap(e.key, 'k-kbd')]),
        Kit.h('p', { class: 'k-tip__body' }, e.desc), Kit.h('p', { class: 'k-hub__meta', lang: 'en' }, e.kind));
      tip.hidden = false;
      place();
      tip.classList.add('is-on');
      link(e, true);
    }
    function link(e, on) { e.el.setAttribute('aria-describedby', on ? tip.id : e.descId); }
    function place() {
      var r = cur.el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 10, m = 12;
      var x = Math.round(Kit.clamp(r.left + r.width / 2 - w / 2, m, document.documentElement.clientWidth - w - m));
      var above = r.top - gap - h, below = r.bottom + gap;
      /* phía nào còn chỗ; còn cả hai thì phía che ít ô hơn */
      var up = above > m && (below + h > innerHeight - m || hides(x, above, w, h) < hides(x, below, w, h));
      tip.style.left = x + 'px';
      tip.style.top = Math.round(up ? above : below) + 'px';
      tip.classList.toggle('is-up', up);
    }
    function hides(x, y, w, h) {
      return entries.filter(function (e) { var r = e.el.getBoundingClientRect(); return e !== cur && r.left < x + w && r.right > x && r.top < y + h && r.bottom > y; }).length;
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
        if (cur || performance.now() - warm < 300) showTip(e); else showT = setTimeout(function () { showTip(e); }, 350);
      });
      e.el.addEventListener('pointerleave', function () { clearTimeout(showT); if (cur) hideTip(); });
      e.el.addEventListener('focus', function () { if (hover.matches && e.el.matches(':focus-visible')) showTip(e); });
      e.el.addEventListener('blur', function () { hideTip(); });
    });
    addEventListener('scroll', function () { hideTip(true); }, { passive: true });
    addEventListener('resize', function () { hideTip(true); });

    /* ---------- bảng phím tắt: sinh từ chính data ---------- */
    function openHelp() {
      if (!help) {
        var item = function (combo, what) {
          return Kit.h('li', null, [Kit.h('span', { class: 'k-hub__combo' }, combo.map(function (k) { return Kit.h('kbd', { class: 'k-kbd' }, k); })), what]);
        };
        var block = function (title, items) { return Kit.h('section', null, [Kit.h('h3', null, title), Kit.h('ul', null, items)]); };
        var body = Kit.h('div', { class: 'k-hub__keys' }, block('Search', [
          item(['/'], 'Search pages'), item([MAC ? '⌘' : 'Ctrl', 'K'], 'Search pages'), item(['↑', '↓'], 'Move through the results'), item(['Enter'], 'Open the selected result'),
          item(['Esc'], 'Clear, then leave the search box'), item(['?'], 'Show this list')
        ]));
        body.appendChild(block('View', [item([VIEW_KEY.toUpperCase()], 'Switch between Simple and Detailed')]));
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
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(true); });
    if (keysOn) document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.keyCode === 229 || Kit.$('dialog[open]')) return;
      var k = e.key.toLowerCase();
      var find = k === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)
        || k === 'k' && e.ctrlKey !== e.metaKey && !e.altKey && !e.shiftKey && (e.target === input || !typing(e.target));
      if (find) { e.preventDefault(); input.focus(); input.select(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (k === '?') { e.preventDefault(); openHelp(); return; }
      if (k === VIEW_KEY) { e.preventDefault(); setView(root.getAttribute('data-view') === 'simple' ? 'detailed' : 'simple', true); return; }
      if (Object.prototype.hasOwnProperty.call(keys, k)) { e.preventDefault(); location.assign(keys[k].href); }
    });

    if (input.value) filter();
    /* Bảng ô dựng sau khi trình duyệt đã thử cuộn tới #neo: cuộn lại. Tải lại trang mà vị trí cũ đã khôi phục thì thôi. */
    if (location.hash && scrollY < 2 && Kit.anchor) Kit.anchor.start(4000);
  }
  return { init: function () { Kit.$$('[data-k-hub]').forEach(build); } };
});
