/* pages/js/excel-to-table-grid.js — bảng xem được: tiêu đề bấm để sắp xếp, lọc theo chữ, từng trang SIZE hàng.
   Xuất: ET.grid(box, pager, {notCalc, wide, noMatch, noRows}) → {set(table), header(bật?), looks(bật?), find(chữ) → số hàng khớp, view() → {head, rows}, count()}. */
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {}, SIZE = 200, WIDE = 200;
  function fold(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase(); }

  ET.grid = function (box, pager, T) {
    var Kit = root.Kit, h = Kit.h, t = null, first = true, looks = true, q = '', sort = null, page = 0, all = [], rows = [], collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });
    function show(c) { return !c ? '' : looks ? c.w : c.raw; }
    function heads() {
      return Array.from({ length: t.cols }, function (_, i) { var c = first && t.rows[0] && t.rows[0].c[i]; return c && show(c).trim() ? show(c).trim() : ET.colName(t.first + i); });
    }
    /* Trống luôn đứng cuối; số trước chữ; ngày so như số. */
    function rank(c) { return !c || c.w === '' ? 3 : c.t === 'n' || c.t === 'd' ? 0 : c.t === 's' ? 1 : 2; }
    function compute() {
      all = t ? t.rows.slice(first ? 1 : 0) : [];
      rows = !q ? all : all.filter(function (r) { return r.c.some(function (c) { return c && fold(c.w + (c.raw !== c.w ? '\n' + c.raw : '')).indexOf(q) >= 0; }); });
      if (sort) {
        var k = sort.col, d = sort.dir === 'asc' ? 1 : -1;
        rows = rows.slice().sort(function (a, b) {
          var x = a.c[k], y = b.c[k], p = rank(x), r = rank(y);
          if (p === 3 || r === 3) return p - r || a.n - b.n;
          return d * (p - r || (p === 0 ? x.v - y.v : collator.compare(x.v, y.v))) || a.n - b.n;
        });
      }
      page = 0;
    }
    function cell(c) {
      var s = show(c), kids = [s];
      if (!c) return h('td');
      if (c.t === 'f') kids = [h('span', { class: 'et-none' }, T.notCalc)];
      if (c.f) kids.push(h('span', { class: 'et-f', 'data-tip': c.f }, 'ƒ'));
      return h('td', { class: [c.t === 'n' || c.t === 'd' ? 'num' : '', q && c.t !== 'f' && fold(c.w + '\n' + c.raw).indexOf(q) >= 0 ? 'is-hit' : '', c.t === 'e' ? 'et-err' : ''].join(' ').trim() || null }, s.length > 48 || s.indexOf('\n') >= 0 ? h('div', { class: 'et-long' }, kids) : kids);
    }
    function draw(focus) {
      if (!t || !t.rows.length) { box.replaceChildren(); pager.replaceChildren(); return; }
      var names = heads(), n = Math.min(t.cols, WIDE), some = rows.slice(0, 50), pages = Math.max(1, Math.ceil(rows.length / SIZE)), from = page * SIZE;
      var ths = names.slice(0, n).map(function (name, i) {
        var dir = sort && sort.col === i ? sort.dir : null, num = some.length && some.every(function (r) { var c = r.c[i]; return !c || c.t === 'n' || c.t === 'd'; }) && some.some(function (r) { return r.c[i]; });
        return h('th', { class: num ? 'num' : null, scope: 'col', 'aria-sort': dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none' }, h('button', { class: 'k-sort', type: 'button', 'data-col': i, 'data-dir': dir, title: 'Column ' + ET.colName(t.first + i) }, h('span', null, name.length > 60 ? name.slice(0, 60) + '…' : name)));
      });
      var body = rows.slice(from, from + SIZE).map(function (r) { return h('tr', null, [h('th', { class: 'et-n', scope: 'row' }, r.n)].concat(r.c.slice(0, n).map(cell))); });
      if (!body.length) body = [h('tr', { class: 'k-sheet__empty' }, h('td', { colspan: n + 1 }, q ? T.noMatch : T.noRows))];
      var top = focus ? box.scrollTop : 0, left = box.scrollLeft;
      box.replaceChildren(h('table', { class: 'k-table k-table--compact k-table--nowrap et-table' }, [h('thead', null, h('tr', null, [h('th', { class: 'et-n', title: 'Row number in the file' }, '#')].concat(ths))), h('tbody', null, body)]));
      box.scrollTop = top; box.scrollLeft = left;
      if (focus != null && focus.col != null) { var b = Kit.$('[data-col="' + focus.col + '"]', box); if (b) b.focus({ preventScroll: true }); }
      function step(label, to, off) { return h('button', { class: 'k-btn k-btn--sm', type: 'button', disabled: off, 'data-to': label, onclick: function () { page = to; draw(); box.scrollTop = 0; var x = Kit.$('[data-to="' + label + '"]', pager); if (x && !x.disabled) x.focus(); } }, label); }
      pager.replaceChildren(h('span', { class: 'et-count' }, rows.length ? 'Rows ' + (from + 1).toLocaleString('en-US') + '–' + Math.min(rows.length, from + SIZE).toLocaleString('en-US') + ' of ' + rows.length.toLocaleString('en-US') : '0 rows'));
      if (pages > 1) pager.prepend(h('div', { class: 'k-btns' }, [step('First', 0, page === 0), step('Previous', page - 1, page === 0), step('Next', page + 1, page === pages - 1), step('Last', pages - 1, page === pages - 1)]));
      if (t.cols > WIDE) pager.append(h('span', { class: 'et-count' }, T.wide.replace('{n}', WIDE).replace('{all}', t.cols.toLocaleString('en-US'))));
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.k-sort'), i;
      if (!b) return;
      i = +b.dataset.col;                                               // tăng → giảm → như trong file
      sort = !sort || sort.col !== i ? { col: i, dir: 'asc' } : sort.dir === 'asc' ? { col: i, dir: 'desc' } : null;
      compute(); draw({ col: i });
    });
    return {
      set: function (table) { t = table; sort = null; q = ''; compute(); draw(); },
      header: function (on) { first = on; compute(); draw(); },
      looks: function (on) { looks = on; draw({}); },
      find: function (s) { q = fold(s.trim()); compute(); draw(); return rows.length; },
      count: function () { return { rows: all.length, shown: rows.length, cols: t ? t.cols : 0 }; },
      view: function () { return { head: heads(), rows: rows.map(function (r) { return r.c; }) }; }
    };
  };
})(window);
