/* fields/languages/js/paradigm.js — bảng chia động từ, biến cách: tô đuôi, chỗ bất quy tắc, các ô trùng dạng. figure.k-viz.k-lang-paradigm.
   JSON: { "lang": "es", "tables": [{ "label": "Present", "corner"?: "", "cols": ["hablar", …], "rows": [["yo", "habl|o", …], …], "note"? }], "headLang"?: tiếng của tên hàng, tên cột (mặc định như lang) }
   Dạng từ: | đứng trước đuôi, *…* bọc chỗ bất quy tắc: "d*ue*rm|o". Ô trống: "". Chữ trong bảng bôi đen, chép được. */
Kit.define('lang-paradigm', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.langParse, B = Kit.langBase;
  return Kit.dataFigure.module('k-lang-paradigm', function (f) {
    var d = f.data, list = d.tables || [d], now = 0, cur = null, test = false, facts = [], at = {}, cells = [], hl = d.headLang || d.lang || null;
    f.need(list.every(function (t) { return t && Array.isArray(t.cols) && Array.isArray(t.rows); }), 'Mỗi bảng cần "cols" và "rows".');
    list.forEach(function (t, i) { t.rows.forEach(function (r) { f.need(r.length === t.cols.length + 1, 'Bảng ' + (t.label || i + 1) + ', hàng "' + r[0] + '": cần tên hàng và ' + t.cols.length + ' ô.'); }); });
    var marked = JSON.stringify(list).indexOf('|') >= 0;
    var where = new Map(), many = list.length > 1;      // gom dạng qua mọi bảng: trùng ở bảng khác (hablamos) cũng phải nói ra
    list.forEach(function (t, n) { t.rows.forEach(function (r) { r.slice(1).forEach(function (s, c) { var w = plain(s); if (w) where.set(w, (where.get(w) || []).concat({ n: n, at: r[0] + ' · ' + t.cols[c] })); }); }); });
    where.forEach(function (q, w) {
      var by = list.map(function (t, n) { var in1 = q.filter(function (x) { return x.n === n; }).map(function (x) { return x.at; }).join('; '); return in1 && (many ? (t.label || 'Table ' + (n + 1)) + ': ' : '') + in1; }).filter(Boolean);
      at[w] = facts.length; facts.push({ title: w, tag: q.length > 1 ? q.length + ' cells' : q[0].at, text: q.length > 1 ? 'Cùng một dạng. ' + by.join('. ') + '.' : 'Dạng này chỉ có ở một ô' + (many ? ', tính cả các bảng khác.' : '.') });
    });
    var pages = list.map(function (t, n) {
      return Kit.h('div', { class: 'k-lang-paradigm__page' + (n ? '' : ' is-on') }, [
        Kit.h('div', { class: 'k-lang-paradigm__scroll', 'data-k-scroll-x': '' }, Kit.h('table', { 'aria-label': t.label || 'Paradigm' }, [
          Kit.h('thead', null, Kit.h('tr', null, [Kit.h('td', null, t.corner || '')].concat(t.cols.map(function (c) { return Kit.h('th', { scope: 'col', lang: hl }, c); })))),
          Kit.h('tbody', null, t.rows.map(function (r) {
            return Kit.h('tr', null, [Kit.h('th', { scope: 'row', lang: hl }, r[0])].concat(r.slice(1).map(function (s, c) {
              var w = plain(s);
              if (!w) return Kit.h('td', { class: 'is-none' }, '–');
              var b = Kit.h('span', { class: 'k-lang-paradigm__c', lang: d.lang || null, 'aria-pressed': 'false' }, P.form(s).map(function (p) { return p.odd || p.end ? Kit.h('span', { class: (p.end ? 'is-end' : '') + (p.odd ? ' is-odd' : '') }, p.t) : p.t; }));
              b.__w = w; b.__n = n; b.__at = r[0] + ', ' + t.cols[c]; cells.push(b);
              return Kit.h('td', null, B.press(b, function () { pick(b); }));
            })));
          }))])),
        t.note ? Kit.h('p', { class: 'k-lang-paradigm__note' }, t.note) : null]);
    });
    function plain(s) { return P.form(s || '').map(function (p) { return p.t; }).join(''); }
    function pick(b) {
      if (test && !b.classList.contains('is-seen')) { b.classList.add('is-seen'); b.removeAttribute('aria-label'); cur = b; }
      else cur = cur === b ? null : b;
      mark();
    }
    function mark() {
      cells.forEach(function (c) {
        c.setAttribute('aria-pressed', String(c === cur));
        c.classList.toggle('is-same', !!cur && c !== cur && c.__n === cur.__n && c.__w === cur.__w && (!test || c.classList.contains('is-seen')));
      });
      info.show(cur && !test ? at[cur.__w] : null);
    }
    var wrap = Kit.h('div', { class: 'k-lang-paradigm__pages is-marked' }, pages), info = f.info(facts, 'Bấm một ô để thấy các ô khác có cùng dạng.');
    f.stage.appendChild(wrap);
    if (marked) V.legend(f.stage, [{ label: 'ending', kind: 'area', color: 'viz-3' }].concat(/\*/.test(JSON.stringify(list)) ? [{ label: 'irregular', kind: 'area', color: 'viz-hot' }] : []));
    V.ui(f.fig, { head: [list.length > 1 ? f.choice({ label: 'Table', options: list.map(function (t, i) { return [i, t.label || String(i + 1)]; }), value: 0, onChange: function (v) { now = v; cur = null; pages.forEach(function (p, i) { p.classList.toggle('is-on', i === v); }); mark(); } }) : null,
      f.toggle({ label: 'Self-test', on: false, onChange: function (v) {
        test = v; cur = null; wrap.classList.toggle('is-test', v);
        cells.forEach(function (c) { c.classList.remove('is-seen'); if (v) c.setAttribute('aria-label', c.__at + ', hidden'); else c.removeAttribute('aria-label'); }); mark();
      } })], ui: info });
  });
});
