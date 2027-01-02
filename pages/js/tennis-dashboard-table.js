/* pages/js/tennis-dashboard-table.js — mọi cú đang lọc thành bảng: sắp theo cột, 100 cú mỗi trang, lọc riêng các cú đã đánh dấu, tải CSV. TD.views.table() → {el, update(st), draw()}. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, SIZE = 100, BPM = 8;                                   // BPM: cột chỉ hiện khi có cú đo được nhịp tim

  TD.views.table = function () {
    var h = U.h, T = U.T, st = null, rows = [], kept = 0, sort = { col: 0, dir: -1 }, page = 0, beats = false, only = false,
      box = h('div', { class: 'td-table td-table--tall', tabindex: '0', role: 'region', 'aria-label': 'Strokes' }), pager = h('div', { class: 'td-pager' }),
      said = h('span', { class: 'td-mute', role: 'status' });
    var save = U.btn('Download CSV', download), marked = U.btn('', function () { only = !only; page = 0; order(); draw(); }, { cls: 'k-btn--pill' });
    var COLS = [['Session', function (s) { return s.s.start + s.t / 1e3; }], ['Time', function (s) { return s.t; }, 1],
      ['Stroke', function (s) { return TD.KINDS.indexOf(s.kind); }], ['Result', function (s) { return s.outcome === 'missing' ? null : TD.OUTCOMES.indexOf(s.outcome); }],
      ['Swing, °/s', function (s) { return s.swing; }, 1],
      ['Acceleration, g', TD.wrist.pull, 1],
      ['Running, m/s', function (s) { return s.run; }, 1], ['Behind baseline, m', function (s) { return s.depth; }, 1],
      ['Heart, bpm', function (s) { return s.bpm; }, 1], ['Model sure', function (s) { return s.conf; }, 1], ['Marks', function (s) { return s.marked ? 0 : s.corrected ? 1 : null; }]];
    var el = h('div', { class: 'td-view' }, [
      h('div', { class: 'td-head' }, [
        h('div', null, [h('h2', { lang: 'en' }, 'Strokes'), h('p', { class: 'td-sub' }, T.tableNote)]), h('div', { class: 'td-head__pick' }, [said, marked, save])
      ]),
      box, pager
    ]);

    box.addEventListener('scroll', function () { if (box.isConnected) kept = box.scrollTop; }, { passive: true });
    function order() {                                                                       // ô trống luôn đứng cuối
      var get = COLS[sort.col][1], keyed = st.strokes.filter(function (s) { return !only || s.marked; }).map(function (s, i) { return [get(s), i, s]; });
      keyed.sort(function (a, b) { return a[0] == null || b[0] == null ? (a[0] == null) - (b[0] == null) || a[1] - b[1] : sort.dir * (a[0] - b[0]) || a[1] - b[1]; });
      rows = keyed.map(function (k) { return k[2]; });
      marked.setAttribute('aria-pressed', String(only));
    }
    function draw(focus) {
      var from = page * SIZE, pages = Math.max(1, Math.ceil(rows.length / SIZE)), sel = TD.app.sel, y = box.scrollTop, x = box.scrollLeft;
      if (!rows.length) {
        box.replaceChildren(h('p', { class: 'td-none' }, TD.app.empty(st.rows.map(function (r) { return r.session; })))); pager.replaceChildren(); save.disabled = true;
        return;
      }
      save.disabled = false;
      box.replaceChildren(h('table', { class: 'k-table k-table--compact k-table--nowrap', lang: 'en' }, [
        h('thead', null, h('tr', null, COLS.map(function (c, i) {
          if (i === BPM && !beats) return null; var on = sort.col === i;
          return h('th', { scope: 'col', class: c[2] ? 'num' : null, 'aria-sort': on ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none' }, h(
            'button',
            {
              class: 'k-sort', type: 'button', 'data-i': i, 'data-dir': on ? (sort.dir > 0 ? 'asc' : 'desc') : null,
              onclick: function () { sort = { col: i, dir: on ? -sort.dir : 1 }; page = 0; order(); draw(i); }
            },
            c[0]
          ));
        }))),
        h('tbody', null, rows.slice(from, from + SIZE).map(function (s) {
          function n(v, d) { return h('td', { class: 'num' }, v == null ? '—' : d == null ? U.int(v) : U.V.fmt(v, d)); }
          return h('tr', { class: s === sel ? 'is-hl' : null, onclick: function (e) { if (!e.target.closest('button') && !String(getSelection())) TD.app.open(s.s.id, s); } }, [
            h('td', null, [h('span', { class: 'td-wide' }, U.full(s.s.start)), h('span', { class: 'td-narrow' }, U.day(s.s.start))]),
            h('td', { class: 'num' }, U.btn(U.clock(s.t), function () { TD.app.open(s.s.id, s); }, { cls: 'k-btn--ghost td-link', attrs: { 'aria-label': 'Open the stroke at ' + U.clock(s.t) } })),
            h('td', null, [U.dot(U.KIND[s.kind].color), ' ', U.KIND[s.kind].label]),
            h('td', { class: s.outcome === 'missing' ? 'td-mute' : null }, U.OUT[s.outcome]),
            n(s.swing), n(TD.wrist.pull(s)), n(s.run, 1), n(s.depth, 1), beats ? n(s.bpm) : null, h('td', { class: 'num' }, s.conf == null ? '—' : U.pct(s.conf)),
            h('td', null, [s.marked ? 'marked' : null, !s.model ? 'added by you' : s.corrected ? 'type set by you' : null].filter(Boolean).join(', '))]);
        }))]));
      box.scrollTop = focus == null ? y : 0; box.scrollLeft = x;
      if (focus != null) { var b = U.Kit.$('[data-i="' + focus + '"]', box); if (b) b.focus({ preventScroll: true }); }
      function go(label, to, off) {
        return U.btn(
          label, function () { page = to; box.scrollTop = 0; draw(); var q = U.Kit.$('[data-go="' + label + '"]', pager); if (q && !q.disabled) q.focus(); },
          { attrs: { disabled: off, 'data-go': label } }
        );
      }
      pager.replaceChildren(h(
        'span', { class: 'td-mute', lang: 'en' }, U.int(from + 1) + '–' + U.int(Math.min(rows.length, from + SIZE)) + ' of ' + U.count(rows.length, 'stroke')
      ));
      if (pages > 1) pager.append(h('div', { class: 'k-btns' }, [
        go('First', 0, !page), go('Previous', page - 1, !page), go('Next', page + 1, page === pages - 1), go('Last', pages - 1, page === pages - 1)
      ]));
    }
    function download() {
      var d = new Date(), name = 'tennis-strokes-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.csv';
      var url = URL.createObjectURL(new Blob(['\ufeff' + S.csv(rows)], { type: 'text/csv;charset=utf-8' })), a = h('a', { href: url, download: name });
      document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      said.textContent = U.say(T.saved, { name: name, n: rows.length });
    }
    return {
      el: el,
      update: function (state) {
        var n = state.strokes.filter(function (s) { return s.marked; }).length; if (st === state) { draw(); box.scrollTop = kept; return; }                            // quay lại từ trang khác: vẫn trang ấy, chỗ ấy
        st = state; page = 0; marked.hidden = !n;
        marked.textContent = 'Marked (' + U.int(n) + ')'; only = only && n > 0; beats = st.strokes.some(function (s) { return s.bpm != null; });
        if (sort.col === BPM && !beats) sort = { col: 0, dir: -1 }; said.textContent = ''; order(); draw();
      },
      draw: function () { draw(); }
    };
  };
})();
