/* pages/js/paper-topics-list.js — danh sách đề tài của pages/paper-topics.html: tìm, lọc, xếp, mở từng đề tài, địa chỉ #<id>.
   Dữ liệu: pages/data/paper-topics-list.json (labels: chữ của giao diện; topics: đề tài). Chỗ gắn: khối el #pt-find trong pages/data/paper-topics.json. */
window.KIT_NEEDS = (window.KIT_NEEDS || []).concat('search', 'dropdown', 'expand');
(function () {
  'use strict';
  var data = fetch('data/paper-topics-list.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  data.catch(function () { /* báo ở dưới, khi kit đã sẵn sàng */ });
  var FIRST = 20, TONE = { go: 'ok', maybe: 'outline', rework: 'warn', drop: 'danger' };

  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var root = document.getElementById('pt-find');
    data.then(function (D) { list(Kit, D, root); }, function () {
      root.append(Kit.h('p', { class: 'k-notice' }, 'Topics failed to load. Reload the page to try again.'));
    });
  });

  function list(Kit, D, root) {
    var h = Kit.h, L = D.labels, f = {}, sort = 'rank', q = '', all = false, rows = {}, by = {};
    D.topics.forEach(function (t) { by[t.id] = t; });

    /* ---------- một đề tài ---------- */
    function out(url, text) { return h('a', { href: url, target: '_blank', rel: 'noopener' }, text); }
    function part(title, kids) { return h('div', { class: 'pt-part' }, [h('p', { class: 'k-label' }, title)].concat(kids)); }
    function level(t) { return [L.quick, L.deep, L.reviewed][t.deep]; }
    function text(title, s) { return s ? part(title, [h('p', null, s)]) : null; }
    function links(title, items, name, note) {
      if (!items || !items.length) return null;
      return part(title, [h('ul', { class: 'pt-links' }, items.map(function (x) {
        return h('li', null, [x.u ? out(x.u, x[name]) : h('span', null, x[name]), note(x) ? h('span', { class: 'pt-note' }, note(x)) : null]);
      }))]);
    }
    function body(t) {
      var views = L.views.filter(function (v) { return t.reviews && t.reviews[v[0]]; });
      return [
        h('div', { class: 'pt-main' }, [text(L.question, t.question), text(L.why, t.why), text(L.gap, t.gap), text(L.risk, t.risk),
          t.first ? part(L.first, [h('ol', { class: 'pt-steps' }, t.first.map(function (x) { return h('li', null, x); }))]) : null, text(L.stop, t.stop)].filter(Boolean)),
        views.length ? part(L.reviews, [t.revised ? h('p', { class: 'pt-note' }, L.revised) : null, h('dl', { class: 'pt-views' }, views.map(function (v) {
          var r = t.reviews[v[0]];
          return h('div', null, [h('dt', null, [v[1], r.s ? h('span', { class: 'pt-score' }, r.s + '/5') : null]), h('dd', null, r.t)]);
        }))]) : null,
        text(L.evidence, t.ev),
        t.with ? part(L.combines, [h('ul', { class: 'pt-links' }, t.with.map(function (id) { return h('li', null, h('a', { href: '#' + id }, id + ' \u00b7 ' + by[id].title)); }))]) : null,
        links(L.data, t.data, 'n', function (x) { return [x.s, x.l].filter(Boolean).join(' · '); }),
        links(L.near, t.near, 'c', function (x) { return x.r; })
      ].filter(Boolean);
    }
    function row(t) {
      if (rows[t.id]) return rows[t.id];
      var box = h('div', { class: 'k-details__body pt-body' });
      var d = h('details', { class: 'k-details pt-row', id: t.id, ontoggle: function () { if (d.open && !box.firstChild) { box.append.apply(box, body(t)); Kit.mount(box); } } }, [
        h('summary', null, [
          h('span', { class: 'pt-rank' }, String(t.rank)),
          h('span', { class: 'pt-head' }, [
            h('span', { class: 'k-details__title' }, t.title),
            h('span', { class: 'pt-meta' }, [
              h('span', { class: 'k-chip k-chip--' + TONE[t.verdict] }, L.verdicts[t.verdict]),
              h('span', null, [t.id, t.field, t.weeks + ' ' + L.weeks, level(t)].join(' · '))
            ])
          ])
        ]), box]);
      return (rows[t.id] = d);
    }

    /* ---------- tìm, lọc ---------- */
    D.topics.forEach(function (t) {
      t._a = ' ' + [t.id, t.title, t.field, t.question, t.why, t.gap, (t.data || []).map(function (x) { return x.n; }).join(' ')].join(' ').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
      t._b = ' ' + Kit.search.fold(t._a) + ' ';
    });
    var fields = Object.keys(D.topics.reduce(function (o, t) { o[t.field] = 1; return o; }, {})).sort(function (a, b) { return a.localeCompare(b, 'vi'); });
    var FIELDS = [
      ['field', 'Field', fields.map(function (x) { return [x, x]; }), function (t, v) { return t.field === v; }],
      ['verdict', 'Verdict', Object.keys(L.verdicts).map(function (k) { return [k, L.verdicts[k]]; }), function (t, v) { return t.verdict === v; }],
      ['skill', 'Uses', L.skills.filter(function (s) { return D.topics.some(function (t) { return (t.skills || []).indexOf(s[0]) >= 0; }); }), function (t, v) { return (t.skills || []).indexOf(v) >= 0; }],
      ['deep', 'Checked', [['2', L.reviewed], ['1', L.deep], ['0', L.quick]], function (t, v) { return String(t.deep) === v; }]
    ];
    /* Gõ có dấu thì so có dấu; gõ không dấu thì so không dấu. Mỗi từ phải là đầu của một từ trong đề tài. */
    function match(t) {
      return q.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).every(function (w) {
        return Kit.search.fold(w) === w ? t._b.indexOf(' ' + w) >= 0 : t._a.indexOf(' ' + w) >= 0;
      }) && FIELDS.every(function (x) { return !f[x[0]] || x[3](t, f[x[0]]); });
    }
    function select(id, label, opts, on) {
      var s = h('select', { class: 'k-select', 'data-id': id, onchange: function () { on(s.value); draw(); } }, opts.map(function (o) { return h('option', { value: o[0] }, o[1]); }));
      return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, label), s]);
    }
    var box = h('div', { class: 'k-search', 'data-k-slash': '' }, h('input', { class: 'k-input', type: 'search', 'aria-label': 'Search topics', placeholder: 'Search topics, datasets…' }));
    var sorter = select('sort', 'Sort by', [['rank', 'Rank'], ['weeks', 'Fewest weeks']], function (v) { sort = v; });
    var filters = h('div', { class: 'k-controls k-controls--bare pt-filters' }, FIELDS.map(function (x) {
      return select(x[0], x[1], [['', 'All']].concat(x[2]), function (v) { f[x[0]] = v; });
    }));
    var count = h('p', { class: 'pt-found', 'aria-live': 'polite' });
    var reset = h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', onclick: clear }, 'Reset');
    var grid = h('div', { class: 'pt-list' });
    var none = h('div', { class: 'k-empty', hidden: true }, [h('p', { class: 'k-empty__title' }, 'No topics found'), h('p', null, L.empty), h('button', { class: 'k-btn', type: 'button', onclick: clear }, 'Reset filters')]);
    var more = h('button', { class: 'k-btn k-btn--block', type: 'button', onclick: function () { all = true; draw(); } });
    function clear() {
      f = {}; all = false;
      Kit.$$('select[data-id]', filters).forEach(function (s) { s.value = ''; });
      Kit.search.clear(box); q = ''; draw();
    }
    Kit.on('search', function (e) { if (e.el === box) { q = e.value; draw(); } });
    function draw() {
      var on = q.trim() || FIELDS.some(function (x) { return f[x[0]]; });
      var hit = D.topics.filter(match).sort(function (a, b) { return (sort === 'weeks' ? a.weeks - b.weeks : 0) || a.rank - b.rank; });
      var shown = all || on ? hit : hit.slice(0, FIRST);
      grid.replaceChildren.apply(grid, shown.map(row));
      count.textContent = hit.length + ' / ' + D.topics.length + ' ' + L.item;
      reset.style.visibility = on ? '' : 'hidden';
      none.hidden = hit.length > 0; grid.hidden = !hit.length;
      more.hidden = shown.length === hit.length; more.textContent = 'Show all ' + hit.length;
    }

    /* ---------- địa chỉ #<id>: mở đúng đề tài, kể cả khi đang bị lọc ---------- */
    function sync() {
      var id = location.hash.slice(1), t = by[id];
      if (!t) return false;
      if (!row(t).isConnected) { all = true; clear(); all = true; draw(); }
      row(t).open = true; row(t).scrollIntoView({ block: 'start' });
      return true;
    }
    addEventListener('hashchange', sync);

    root.append(h('div', { class: 'pt-bar' }, [box, sorter]), filters, h('div', { class: 'pt-count' }, [count, reset]), grid, more, none);
    draw(); Kit.mount(root);
    root.style.minHeight = '80vh';                     // hết việc giữ chỗ lúc tải; vẫn đủ cao để lọc còn ít đề tài thì trang không nhảy
    if (!sync()) Kit.anchor.settle();
  }
})();
