/* cooking/js/recipes.js — chung cho bốn trang công thức: tìm, lọc, xếp, danh sách thẻ, bảng sốt, mâm gợi ý, và địa chỉ #<id> của từng món.
   Trang có <article data-k-content="data/<trang>.json">; công thức ở data/<trang>-recipes.json. Chỗ gắn (khối el trong JSON của trang):
   #ck-find, #ck-sauces, #ck-menus. Popup: recipes-view.js. Hẹn giờ: recipes-timer.js. */
window.KIT_NEEDS = (window.KIT_NEEDS || []).concat('modal', 'search', 'code-block', 'dropdown');
(function () {
  'use strict';
  var C = window.Cooking = window.Cooking || {}, src = document.querySelector('[data-k-content]').getAttribute('data-k-content').replace(/\.json$/, '-recipes.json');
  var data = fetch(src).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  data.catch(function () { /* báo ở dưới, khi kit đã sẵn sàng */ });
  var FIRST = 12;

  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var find = document.getElementById('ck-find');
    data.then(function (D) { page(Kit, D, find); }, function () {
      find.append(Kit.h('p', { class: 'k-notice' }, 'Recipes failed to load. Reload the page to try again.'));
    });
  });

  function page(Kit, D, find) {
    var h = Kit.h, L = D.labels, V = C.view, f = {}, sort = 'level', q = '', all = false, by = {};
    D.recipes.forEach(function (r) { by[r.id] = r; });
    C.timer.init(Kit); V.init(Kit, D, go);

    /* ---------- địa chỉ ---------- */
    function here() { var id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* hỏng */ } return by[id] ? id : null; }
    function go(id) {
      if (id) { history.pushState({ ck: 1 }, '', '#' + id); V.open(id); }
      else history.replaceState(null, '', location.pathname + location.search);
    }
    function sync() { var id = here(); if (id && id !== V.id()) V.open(id); else if (!id) V.close(); }
    addEventListener('popstate', sync); addEventListener('hashchange', sync);
    function link(id, cls, kids) {
      return h('a', { class: cls, href: '#' + id, onclick: function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(id); } }, kids);
    }

    /* ---------- lọc ---------- */
    function hay(r) {
      return ' ' + [r.name, r.alt || '', V.label(D.cats, r.cat), V.label(D.regions, r.region), r.tags.join(' '), r.ing.filter(function (i) { return i.g !== 'season'; }).map(function (i) { return i.n; }).join(' ')]
        .join(' ').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
    }
    D.recipes.forEach(function (r, n) { r._n = n; r._a = hay(r); r._b = ' ' + Kit.search.fold(r._a) + ' '; r._m = V.sum(r, 'm'); });
    var tags = {};
    D.recipes.forEach(function (r) { r.tags.forEach(function (t) { tags[t] = (tags[t] || 0) + 1; }); });
    var FIELDS = [
      ['region', L.region, D.regions, function (r, v) { return r.region === v; }],
      ['cat', L.cat, D.cats, function (r, v) { return r.cat === v; }],
      ['role', L.role, D.roles, function (r, v) { return r.role === v; }],
      ['tag', L.tag, Object.keys(tags).filter(function (t) { return tags[t] > 1; }).sort(function (a, b) { return a.localeCompare(b, 'vi'); }).map(function (t) { return [t, t]; }), function (r, v) { return r.tags.indexOf(v) >= 0; }],
      ['level', L.level, D.levels, function (r, v) { return String(r.level) === v; }],
      ['time', L.time, D.times.map(function (t, n) { return [n, t[0]]; }), function (r, v) { return r._m <= D.times[v][1] && (v < 1 || r._m > D.times[v - 1][1]); }]
    ];
    /* Gõ có dấu thì so có dấu; gõ không dấu thì so không dấu. Mỗi từ phải là đầu của một từ trong công thức. */
    function match(r) {
      return q.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).every(function (w) {
        var bare = Kit.search.fold(w);
        return bare === w ? r._b.indexOf(' ' + w) >= 0 : r._a.indexOf(' ' + w) >= 0;
      }) && FIELDS.every(function (x) { return !f[x[0]] || x[3](r, f[x[0]]); });
    }
    var order = {}; D.regions.forEach(function (x, n) { order[x[0]] = n; });
    order[L.home] = -1;
    var BY = {
      level: function (a, b) { return a.level - b.level || order[a.region] - order[b.region]; },
      home: function (a, b) { return order[a.region] - order[b.region] || a.level - b.level; },
      time: function (a, b) { return a._m + V.sum(a, 'r') - b._m - V.sum(b, 'r'); },
      few: function (a, b) { return a.ing.length - b.ing.length; },
      az: function (a, b) { return a.name.localeCompare(b.name, 'vi'); }
    };
    function sauceLast(a, b) { return (a.cat === L.sauce) - (b.cat === L.sauce); }

    /* ---------- thanh tìm ---------- */
    function select(id, label, opts, on) {
      var s = h('select', { class: 'k-select', 'data-id': id, onchange: function () { on(s.value); draw(); } }, opts.map(function (o) { return h('option', { value: o[0] }, o[1]); }));
      return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, label), s]);
    }
    var box = h('div', { class: 'k-search', 'data-k-slash': '' }, h('input', { class: 'k-input', type: 'search', 'aria-label': 'Search recipes', placeholder: 'Search a dish or an ingredient…' }));
    var filters = h('div', { class: 'k-controls k-controls--bare ck-filters', id: 'ck-filters' }, FIELDS.map(function (x) {
      return select(x[0], x[1], [['', L.all]].concat(x[2]), function (v) { f[x[0]] = v; });
    }));
    var toggle = h('button', { class: 'k-btn', type: 'button', 'aria-controls': 'ck-filters', 'aria-expanded': 'true', onclick: function () { open(filters.hidden); } });
    function open(on) { filters.hidden = !on; toggle.setAttribute('aria-expanded', String(on)); label(); }
    function label() { var n = FIELDS.filter(function (x) { return f[x[0]]; }).length; toggle.textContent = 'Filters' + (n ? ' (' + n + ')' : ''); }
    var sorter = select('sort', L.sort, ['level', 'home', 'time', 'few', 'az'].map(function (k) { return [k, L.sorts[k]]; }), function (v) { sort = v; });
    var count = h('p', { class: 'ck-found', 'aria-live': 'polite' });
    var reset = h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', onclick: clear }, 'Reset');
    var grid = h('ul', { class: 'k-cards ck-grid' });
    var none = h('div', { class: 'k-empty', hidden: true }, [h('p', { class: 'k-empty__title' }, 'No recipes found'), h('p', null, L.empty), h('button', { class: 'k-btn', type: 'button', onclick: clear }, 'Reset filters')]);
    var more = h('button', { class: 'k-btn k-btn--block', type: 'button', onclick: function () { all = true; draw(); } });
    function clear() {
      f = {}; all = false;
      Kit.$$('select[data-id]', filters).forEach(function (s) { s.value = ''; });
      Kit.search.clear(box); q = ''; draw();
    }
    Kit.on('search', function (e) { if (e.el === box) { q = e.value; draw(); } });

    function card(r) {
      var dips = (r.dips || []).map(function (x) { return by[x[0]].name; }), n = (C.uses[r.id] || []).length;
      return h('li', null, link(r.id, 'k-card ck-card', [
        h('span', { class: 'k-card__top' }, [h('span', { class: 'k-card__num' }, V.time(r)), h('span', { class: 'ck-card__lv' }, V.label(D.levels, r.level))]),
        h('span', { class: 'k-card__title' }, r.name),
        h('span', { class: 'k-card__vi' }, [V.label(D.cats, r.cat), V.label(D.regions, r.region), r.ing.length + ' ' + L.tag.toLowerCase()].join(' \u00b7 ')),
        h('span', { class: 'ck-card__why' }, r.alt ? r.alt : r.why),
        h('span', { class: 'k-card__foot' }, r.cat === L.sauce ? h('span', { class: 'k-chip' }, L.uses + ' ' + n + ' ' + L.item) : dips.length ? h('span', { class: 'k-chip' }, L.dip + ': ' + dips[0] + (dips.length > 1 ? ' +' + (dips.length - 1) : '')) : null)
      ]));
    }
    function draw() {
      var on = q.trim() || FIELDS.some(function (x) { return f[x[0]]; });
      var list = D.recipes.filter(match).sort(function (a, b) { return (sort === 'az' ? 0 : sauceLast(a, b)) || BY[sort](a, b) || a._n - b._n; });
      var shown = all || on ? list : list.slice(0, FIRST);
      grid.replaceChildren.apply(grid, shown.map(card));
      count.textContent = list.length + ' / ' + D.recipes.length + ' ' + L.item;
      reset.style.visibility = on ? '' : 'hidden';
      none.hidden = list.length > 0; grid.hidden = !list.length;
      more.hidden = shown.length === list.length; more.textContent = 'Show all ' + list.length;
      label();
    }
    find.append(h('div', { class: 'ck-bar' }, [box, toggle, sorter]), filters, h('div', { class: 'ck-meta' }, [count, reset]), grid, more, none);
    open(matchMedia('(min-width: 721px)').matches);
    draw(); Kit.mount(find);
    find.style.minHeight = '80vh';                     // hết việc giữ chỗ lúc tải; vẫn đủ cao để lọc còn ít món thì trang không nhảy

    /* ---------- sốt, mâm ---------- */
    function fold(title, chip, kids) { return h('details', { class: 'k-details' }, [h('summary', null, [h('span', { class: 'k-details__title' }, title), chip ? h('span', { class: 'k-chip' }, chip) : null]), h('div', { class: 'k-details__body' }, kids)]); }
    var sauces = document.getElementById('ck-sauces'), menus = document.getElementById('ck-menus');
    D.recipes.filter(function (r) { return r.cat === L.sauce; }).forEach(function (r) {
      var u = C.uses[r.id] || [];
      sauces.append(fold(r.name, u.length ? u.length + ' ' + L.item : '', [h('p', null, [r.why + ' ', link(r.id, 'ck-link', 'Open recipe')]),
        u.length ? h('ul', { class: 'ck-uses' }, u.map(function (x) { return h('li', null, [link(x[0], 'ck-link', by[x[0]].name), h('span', null, x[1])]); })) : h('p', null, L.usesNone)]));
    });
    D.combos.forEach(function (c) {
      menus.append(fold(c.name, c.items.length + ' ' + L.item, [h('p', null, c.note), h('ol', { class: 'ck-uses' }, c.items.map(function (x) {
        return h('li', null, [link(x[0], 'ck-link', by[x[0]].name), h('span', null, x[1] + ' (' + V.time(by[x[0]]) + ')')]);
      }))]));
    });
    if (here()) V.open(here()); else Kit.anchor.settle();
  }
})();
