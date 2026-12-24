/* fields/languages/js/annotated.js — đoạn thơ, đoạn văn có chú giải: chỗ chú giải gạch chân theo loại, lời giải ở cột bên; bấm bên nào sáng bên kia. figure.k-viz.k-lang-annotated.
   JSON: { "lang": "vi", "lines": ["Ngày xuân [con én đưa thoi](1),", …], "notes": [{ "kind": "Metaphor", "text": "…", "title"?: "…" }, …],
           "source"?: "Nguyễn Du, Truyện Kiều", "start"?: số của dòng đầu, "every"?: cứ mấy dòng ghi số một lần (mặc định 1; 0: không ghi), "prose"?: true (mỗi phần tử là một đoạn văn) }
   Dòng "" là khoảng cách giữa hai khổ. [chữ](n) gắn với chú giải thứ n; một chú giải gắn được nhiều chỗ. */
Kit.define('lang-annotated', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.langParse, B = Kit.langBase, COLOR = ['viz-4', 'c2', 'c3', 'c5'], LINE = ['solid', 'dashed', 'double', 'dotted'];
  return Kit.dataFigure.module('k-lang-annotated', function (f) {
    var d = f.data, notes = d.notes || [], spots = notes.map(function () { return []; }), items = [], cur = null, kinds = [], only = null;
    f.need(Array.isArray(d.lines) && d.lines.length, 'Cần "lines": mỗi dòng (đoạn) một chuỗi.');
    notes.forEach(function (n) { var k = n.kind || 'Note'; if (kinds.indexOf(k) < 0) kinds.push(k); });
    function look(n) { var i = kinds.indexOf(n.kind || 'Note'); return '--c: var(--' + COLOR[i % 4] + '); --l: ' + LINE[i % 4]; }
    function pick(i) { cur = cur === i ? null : i; paint(); }
    function paint() {
      notes.forEach(function (n, i) {
        var off = only != null && (n.kind || 'Note') !== only;
        spots[i].concat(items[i]).forEach(function (el) { el.classList.toggle('is-on', i === cur); el.classList.toggle('is-out', off); });
        spots[i].concat(items[i].firstChild).forEach(function (el) { el.setAttribute('aria-pressed', String(i === cur)); });
      });
    }
    var at = d.start || 1, every = d.every == null ? 1 : d.every;
    var text = Kit.h('div', { class: 'k-lang-annotated__text' + (d.prose ? ' is-prose' : ''), lang: d.lang || null, dir: B.rtl(d.lang) ? 'rtl' : null, style: '--no: ' + String(at + d.lines.length).length }, d.lines.map(function (s) {
      if (!s) return Kit.h('div', { class: 'k-lang-annotated__gap' });
      var no = at++, p = Kit.h('p', { 'data-n': !d.prose && every && no % every === 0 ? no : null });
      P.marks(s).forEach(function (x) {
        if (typeof x === 'string') { B.words(x, d.lang).forEach(function (n) { p.append(n); }); return; }
        f.need(notes[x.i], 'Chỗ "' + x.t + '" gắn với chú giải ' + (x.i + 1) + ', nhưng "notes" chỉ có ' + notes.length + ' mục.');
        var cut = /\{/.test(x.t) ? 0 : x.t.lastIndexOf(' ') + 1;       // số chú giải dính với từ cuối, không rớt dòng một mình
        var m = B.press(Kit.h('span', { class: 'k-lang-annotated__m', style: look(notes[x.i]) }, B.words(x.t.slice(0, cut), d.lang).concat(Kit.h('span', { class: 'k-lang-annotated__tail', 'data-i': x.i + 1, 'data-long': x.i > 8 ? '' : null }, B.words(x.t.slice(cut), d.lang)))), function () { pick(x.i); });
        spots[x.i].push(m); p.append(m);
      });
      return p;
    }));
    var list = Kit.h('ol', { class: 'k-lang-annotated__notes' }, notes.map(function (n, i) {
      var li = Kit.h('li', { style: look(n) }, [
        Kit.h('button', { class: 'k-lang-annotated__b', type: 'button', 'aria-pressed': 'false', onclick: function () { pick(i); } }, [Kit.h('span', { class: 'k-num k-lang-annotated__n' }, String(i + 1)), Kit.h('b', { lang: 'en' }, n.title || n.kind || 'Note')]),
        Kit.h('p', null, n.text || '')]);
      items.push(li); return li;
    }));
    f.stage.appendChild(Kit.h('div', { class: 'k-lang-annotated__in' }, [
      Kit.h('div', { class: 'k-lang-annotated__main' }, [text, d.source ? Kit.h('p', { class: 'k-lang-annotated__src' }, d.source) : null]), notes.length ? list : null]));
    if (kinds.length > 1) V.ui(f.fig, { ui: Kit.h('div', { class: 'k-lang-annotated__bar' }, f.choice({ label: 'Show notes', options: [[null, 'All']].concat(kinds.map(function (k) { return [k, k + ' ' + notes.filter(function (n) { return (n.kind || 'Note') === k; }).length]; })), value: null, onChange: function (v) { only = v; if (v != null && cur != null && (notes[cur].kind || 'Note') !== v) cur = null; paint(); } })) });
    paint();
  });
});
