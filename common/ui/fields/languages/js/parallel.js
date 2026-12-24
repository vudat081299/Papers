/* fields/languages/js/parallel.js — song ngữ thẳng hàng từng câu; có "who" thì thành hội thoại. figure.k-viz.k-lang-parallel.
   JSON: { "lang": "en", "to": "vi", "labels"?: ["English", "Vietnamese"],
           "rows": [["câu gốc", "bản dịch"], …]  hoặc  [{ "who": "A", "s": "…", "t": "…" }, …], "voices"?: { "A": "en-GB" } }
   Cụm tương ứng ở hai bên mang cùng số: "[grow up](1)" ↔ "[lớn lên](1)" (số tính trong từng hàng). Cách đọc phía trên chữ: "{你|nǐ}". Bấm cụm: sáng cả hai bên. */
Kit.define('lang-parallel', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.langParse, B = Kit.langBase;
  return Kit.dataFigure.module('k-lang-parallel', function (f) {
    var d = f.data, to = d.to || 'vi', links = {}, cur = null, seen = [];
    f.need(Array.isArray(d.rows) && d.rows.length, 'Cần "rows": mỗi hàng là ["câu gốc", "bản dịch"].');
    var rows = d.rows.map(function (r) { return Array.isArray(r) ? { s: r[0], t: r[1] } : r || {}; }), talk = rows.some(function (r) { return r.who; }), ruby = rows.some(function (r) { return /\{[^{}|]+\|/.test(r.s); });
    rows.forEach(function (r, i) { f.need(r.s && r.t, 'Hàng ' + (i + 1) + ': cần cả câu gốc và bản dịch.'); });
    var who = []; rows.forEach(function (r) { if (r.who && who.indexOf(r.who) < 0) who.push(r.who); });
    function pick(k) { cur = cur === k ? null : k; Object.keys(links).forEach(function (q) { links[q].forEach(function (n) { n.classList.toggle('is-on', q === cur); n.setAttribute('aria-pressed', String(q === cur)); }); }); }
    function cell(s, lang, row, cls) {
      var p = Kit.h('p', { class: cls, lang: lang, dir: B.rtl(lang) ? 'rtl' : 'ltr' });
      P.marks(s).forEach(function (x) {
        if (typeof x === 'string') { B.words(x, lang).forEach(function (n) { p.append(n); }); return; }
        var k = row + ':' + x.i, m = B.press(Kit.h('span', { class: 'k-lang-parallel__m', 'aria-pressed': 'false' }, B.words(x.t, lang)), function () { pick(k); });
        (links[k] = links[k] || []).push(m); p.append(m);
      });
      return p;
    }
    var labels = d.labels || [], hide = false;
    var body = Kit.h('div', { class: talk ? 'k-lang-parallel__talk' : 'k-lang-parallel__rows' }, rows.map(function (r, i) {
      var voice = (d.voices && d.voices[r.who]) || d.lang, src = cell(r.s, d.lang, i, 'k-lang-parallel__src');
      var tr = Kit.h('div', { class: 'k-lang-parallel__tr' }, [cell(r.t, to, i, 'k-lang-parallel__to'), Kit.h('button', { class: 'k-lang-parallel__show', type: 'button', 'aria-label': 'Show translation ' + (i + 1), onclick: function () { tr.classList.add('is-seen'); } })]);
      seen.push(tr);
      var one = Kit.h('div', { class: 'k-lang-parallel__s' }, [src, B.say(r.s, voice, 'Listen to sentence ' + (i + 1))]);
      if (!talk) return Kit.h('div', { class: 'k-lang-parallel__row' }, [one, tr]);
      var side = who.indexOf(r.who) % 2;
      return Kit.h('div', { class: 'k-lang-parallel__turn' + (side ? ' is-b' : '') }, [Kit.h('p', { class: 'k-lang-parallel__who' }, r.who), Kit.h('div', { class: 'k-lang-parallel__bubble' }, [one, tr])]);
    }));
    var head = !talk && labels.length ? Kit.h('div', { class: 'k-lang-parallel__head', lang: 'en', 'aria-hidden': 'true' }, labels.map(function (t) { return Kit.h('span', null, t); })) : null;
    if (head) f.stage.appendChild(head);
    f.stage.appendChild(body);
    V.ui(f.fig, { head: Kit.h('div', { class: 'k-btns' }, [
      ruby ? f.toggle({ label: 'Readings', on: true, onChange: function (v) { body.classList.toggle('k-lang-noread', !v); } }) : null,
      f.toggle({ label: 'Translation', on: true, onChange: function (v) { hide = !v; body.classList.toggle('is-hidden', hide); seen.forEach(function (n) { n.classList.remove('is-seen'); }); } })]) });
  });
});
