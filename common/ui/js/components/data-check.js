/* components/data-check.js — bảng dữ liệu có chỗ sai được bôi đỏ: bấm ô hay tiêu đề cột để xem vì sao, đổi giữa ba lớp Raw / Errors / Fixed. figure.k-viz.k-data-check (CSS cùng tên).
   JSON: { "columns": [ "Tên" | { "name", "mark"?, "why"?, "means"?, "drop"?: true, "fixed"?: "tên mới", "num"?: true, "group"? } ],
           "rows": [ [ "giá trị" | { "v", "mark"?, "why"?, "fix"?: "giá trị sửa" } ] ],
           "map"?: true (bản đồ cột phía trên, chia theo group; bấm ô thì bảng cuộn tới cột), "view"?: "raw" | "errors" | "fixed", "hint"?, "labels"?: { "bad": "…" } }
   mark: bad (sai) · warn (đáng ngờ) · miss (trống) · leak (biết trước tương lai) · ok (đã kiểm, đúng). Ô không tự ghi thì theo mark, why của cột và tô nhạt hơn.
   Raw: không tô gì. Errors: tô chỗ sai. Fixed: ô có "fix" hiện giá trị mới, cột "drop" gạch bỏ; chỉ có nút này khi dữ liệu có fix / drop / fixed.
   Khung: js/components/data-figure.js. */
Kit.define('data-check', function (Kit) {
  'use strict';
  var V = Kit.viz, MARKS = ['bad', 'leak', 'warn', 'miss', 'ok'];
  var NAMES = { bad: 'Wrong', leak: 'From the future', warn: 'Suspicious', miss: 'Empty', ok: 'Checked' };
  return Kit.dataFigure.module('k-data-check', function (f) {
    var d = f.data, view = d.view || 'errors', facts = [], used = {}, active = null;
    f.need(Array.isArray(d.columns) && d.columns.length && Array.isArray(d.rows), '"columns" và "rows" là hai mảng bắt buộc.');
    var cols = d.columns.map(function (c) { return typeof c === 'string' ? { name: c } : c; });
    d.rows.forEach(function (r, i) { f.need(r.length === cols.length, 'Hàng ' + (i + 1) + ' có ' + r.length + ' ô, bảng có ' + cols.length + ' cột.'); });
    function known(m, at) { f.need(!m || MARKS.indexOf(m) >= 0, 'mark "' + m + '" ở ' + at + ' không có. Dùng: ' + MARKS.join(', ') + '.'); if (m) used[m] = true; }
    function name(m) { return (d.labels && d.labels[m]) || Kit.t(NAMES[m]); }
    function plain(v) { return v == null || v === '' ? '∅' : String(v); }
    function fact(o) { facts.push(o); return facts.length - 1; }

    /* Một chỗ bấm được: nút phủ kín ô, chữ đọc màn hình nói luôn loại lỗi. */
    function hot(text, mark, i) {
      return Kit.h('button', { class: 'k-dc__hit', type: 'button', 'aria-pressed': 'false', onclick: function (e) { pick(i, e.currentTarget); } },
        [Kit.h('span', { class: 'k-dc__v' }, text), mark ? Kit.h('span', { class: 'k-sr' }, ' (' + name(mark) + ')') : null]);
    }
    var hasFix = false;
    var head = cols.map(function (c, j) {
      known(c.mark, 'cột ' + c.name);
      if (c.drop || c.fixed) hasFix = true;
      c.i = c.why || c.means ? fact({ title: c.name, tag: c.mark ? name(c.mark) : '', text: [c.means, c.why].filter(Boolean).join(' ') }) : null;
      var th = Kit.h('th', { scope: 'col', class: c.num ? 'num' : null, 'data-mark': c.mark || null }, c.i == null ? Kit.h('span', { class: 'k-dc__v' }, c.name) : hot(c.name, c.mark, c.i));
      if (c.drop) th.setAttribute('data-drop', '');
      if (c.fixed) { th.setAttribute('data-fixed', ''); c.alt = c.fixed; }
      c.th = th;
      return th;
    });
    var swaps = [];
    cols.forEach(function (c) { if (c.fixed) swaps.push([Kit.$('.k-dc__v', c.th), c.name, c.fixed]); });
    var body = d.rows.map(function (r, n) {
      return Kit.h('tr', null, r.map(function (x, j) {
        var c = cols[j], o = x && typeof x === 'object' ? x : { v: x }, own = o.mark, mark = own === undefined ? c.mark : own;
        known(own, 'hàng ' + (n + 1) + ', cột ' + c.name);
        if (mark === undefined && (o.v == null || o.v === '')) mark = 'miss', used.miss = true;
        if (o.fix !== undefined) hasFix = true;
        var text = plain(o.v), why = o.why || (mark && mark === c.mark ? c.why : ''), kid;
        if (o.why) kid = hot(text, mark, fact({ title: c.name + ': ' + text, tag: mark ? name(mark) : '', text: o.why }));
        else if (mark && why && c.i != null) kid = hot(text, mark, c.i);
        else kid = Kit.h('span', { class: 'k-dc__v' }, text);
        var td = Kit.h('td', { class: c.num ? 'num' : null, 'data-mark': mark || null }, kid);
        if (mark && own === undefined && mark === c.mark) td.setAttribute('data-soft', '');   // theo cột: tô nhạt, để ô sai riêng nổi hơn
        if (c.drop) td.setAttribute('data-drop', '');
        if (o.fix !== undefined) { td.setAttribute('data-fixed', ''); swaps.push([Kit.$('.k-dc__v', td), text, plain(o.fix)]); }
        return td;
      }));
    });
    var table = Kit.h('table', { class: 'k-table k-table--compact k-table--nowrap k-dc__table' }, [Kit.h('thead', null, Kit.h('tr', null, head)), Kit.h('tbody', null, body)]);
    var wrap = Kit.h('div', { class: 'k-dc__scroll', 'data-k-scroll-x': '', tabindex: '0', role: 'region', 'aria-label': Kit.t('Data table') }, table);

    /* Bản đồ cột: mỗi cột một ô nhỏ, xếp theo nhóm. */
    var tiles = [], map = null;
    if (d.map) {
      var groups = [];
      cols.forEach(function (c, j) {
        var g = groups[groups.length - 1];
        if (!g || g.name !== (c.group || '')) groups.push(g = { name: c.group || '', kids: [] });
        var b = Kit.h('button', { class: 'k-dc__tile', type: 'button', 'data-mark': c.mark || null, 'aria-pressed': 'false', 'aria-label': (j + 1) + ' ' + c.name + (c.mark ? ' (' + name(c.mark) + ')' : ''),
          onclick: function (e) { if (c.i != null) pick(c.i, e.currentTarget); else pick(null); to(c.th); } }, String(j + 1));
        tiles.push(b); g.kids.push(b);
      });
      map = Kit.h('div', { class: 'k-dc__map' }, groups.map(function (g) {
        return Kit.h('div', { class: 'k-dc__grp', role: 'group', 'aria-label': g.name || null }, [g.name ? Kit.h('p', { class: 'k-dc__grp-t' }, g.name) : null, Kit.h('div', { class: 'k-dc__tiles' }, g.kids)]);
      }));
    }
    function to(th) {
      var x = th.offsetLeft - (wrap.clientWidth - th.offsetWidth) / 2;
      wrap.scrollTo({ left: Math.max(0, x), behavior: V.reduced && V.reduced() ? 'auto' : 'smooth' });
    }

    f.stage.classList.add('k-viz__stage--flush');
    if (map) f.stage.appendChild(map);
    f.stage.appendChild(wrap);
    var info = f.info(facts, d.hint || '');
    function pick(i, el) {
      if (active) active.setAttribute('aria-pressed', 'false');
      if (el && el === active) { i = null; el = null; }
      active = el || null;
      if (active) active.setAttribute('aria-pressed', 'true');
      Kit.$$('[data-on]', f.stage).forEach(function (n) { n.removeAttribute('data-on'); });
      cols.forEach(function (c, j) {
        if (i == null || c.i !== i) return;
        c.th.setAttribute('data-on', '');
        if (tiles[j]) tiles[j].setAttribute('data-on', '');
      });
      info.show(i);
    }
    function show(v) {
      view = v;
      f.stage.setAttribute('data-view', v);
      swaps.forEach(function (s) { s[0].textContent = v === 'fixed' ? s[2] : s[1]; });
      if (Kit.scrollHint && Kit.scrollHint.scan) Kit.scrollHint.scan(f.fig);
    }
    var legend = Kit.h('ul', { class: 'k-dc__legend' }, MARKS.filter(function (m) { return used[m]; }).map(function (m) { return Kit.h('li', null, [Kit.h('i', { 'data-mark': m, 'aria-hidden': 'true' }), name(m)]); }));
    var opts = [['raw', Kit.t('Raw')], ['errors', Kit.t('Errors')]].concat(hasFix ? [['fixed', Kit.t('Fixed')]] : []);
    var bar = f.choice({ label: Kit.t('Layer'), options: opts, value: view, onChange: show });
    f.stage.before(Kit.h('div', { class: 'k-dc__bar' }, [bar, legend]));
    f.stage.after(info);
    show(view);
  });
});
