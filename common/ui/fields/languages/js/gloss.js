/* fields/languages/js/gloss.js — interlinear gloss theo quy tắc Leipzig: câu gốc, hình vị, gloss xếp thẳng cột, bản dịch. figure.k-viz.k-lang-gloss.
   JSON: { "lang": "tr", "translit"?: true, "examples": [{ "text": "Evlerimizde …", "morphemes": "ev-ler-imiz-de …", "gloss": "house-PL-1PL.POSS-LOC …", "free": "bản dịch", "note"?, "lang"? }], "abbr"?: { "HON": "kính ngữ" } }
   Hai dòng morphemes và gloss phải khớp số từ, số dấu - = ~ trong từng từ; lệch thì hình báo đúng từ sai.
   translit: dòng morphemes là phiên âm Latin của một chữ viết khác. */
Kit.define('lang-gloss', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.langParse, B = Kit.langBase;
  return Kit.dataFigure.module('k-lang-gloss', function (f) {
    var d = f.data, list = d.examples || [d], facts = [], cells = [], cur = null;
    f.need(Array.isArray(list) && list.every(function (e) { return e && e.morphemes && e.gloss; }), 'Mỗi ví dụ cần "morphemes" và "gloss".');
    function pick(i) { cur = cur === i ? null : i; cells.forEach(function (c, k) { c.setAttribute('aria-pressed', String(k === cur)); }); info.show(cur); }
    var body = Kit.h('ol', { class: 'k-lang-gloss__list' }, list.map(function (e, n) {
      var lang = e.lang || d.lang, latin = (e.translit == null ? d.translit : e.translit) ? lang + '-Latn' : lang;
      var words = P.align(e.morphemes, e.gloss).map(function (w) {
        return Kit.h('span', { class: 'k-lang-gloss__word' }, w.map(function (s) {
          var i = facts.length, gram = P.abbr(s.g, d.abbr);
          facts.push({ title: s.m, tag: s.g, text: (gram.length ? gram.join(', ') : 'nghĩa từ vựng') + '.' + (s.sep === '=' ? ' Phụ từ bám (clitic).' : s.sep === '-' ? ' Phụ tố hoặc thành tố ghép.' : s.sep === '~' ? ' Phần láy.' : '') });
          var c = B.press(Kit.h('span', { class: 'k-lang-gloss__m' + (gram.length && !/[a-z]{2}/.test(s.g) ? ' is-gram' : ''), 'aria-pressed': 'false', 'aria-label': s.m + ': ' + s.g }, [
            Kit.h('span', { class: 'k-lang-gloss__s', lang: latin }, [s.sep ? Kit.h('i', null, s.sep) : null, s.m]),
            Kit.h('span', { class: 'k-lang-gloss__g', lang: 'en' }, [s.sep ? Kit.h('i', null, s.sep) : null].concat(s.g.split(/([.<>:\\\/])/).map(function (t) { return P.abbr(t, d.abbr).length || /^[A-Z0-9]{2,}$/.test(t) ? Kit.h('span', { class: 'k-lang-gloss__sc' }, t) : t; })))]), function () { pick(i); });
          c.__t = [s.sep + s.m, s.sep + s.g]; cells.push(c); return c;
        }));
      });
      return Kit.h('li', null, [
        Kit.h('span', { class: 'k-lang-gloss__no', 'aria-hidden': 'true' }, '(' + (n + 1) + ')'),
        Kit.h('div', { class: 'k-lang-gloss__in' }, [
          e.text ? Kit.h('div', { class: 'k-lang-gloss__top' }, [B.line('p', 'k-lang-gloss__text', e.text, lang), B.say(e.text, lang, 'Listen to example ' + (n + 1))]) : null,
          Kit.h('div', { class: 'k-lang-gloss__words', dir: 'ltr' }, words),
          e.free ? Kit.h('p', { class: 'k-lang-gloss__free' }, '‘' + e.free + '’') : null,
          e.note ? Kit.h('p', { class: 'k-lang-gloss__note' }, e.note) : null])]);
    }));
    var info = f.info(facts, 'Bấm một hình vị để xem nghĩa của ký hiệu.');
    f.stage.appendChild(body);
    /* Chép từ hai hình vị trở lên: ra từng dòng (câu gốc, hình vị, gloss, bản dịch), từ cách nhau một tab để thẳng cột */
    body.addEventListener('copy', function (e) {
      var s = getSelection(), out = [];
      function has(n) { return n && s.containsNode(n, true); }
      if (cells.filter(has).length < 2) return;
      Kit.$$('li', body).forEach(function (li) {
        function row(k) { return Kit.$$('.k-lang-gloss__word', li).map(function (w) { return Array.from(w.children).filter(has).map(function (c) { return c.__t[k]; }).join(''); }).filter(Boolean).join('\t'); }
        ['text', 'words', 'free', 'note'].forEach(function (p) { var n = Kit.$('.k-lang-gloss__' + p, li); if (has(n)) out = out.concat(p === 'words' ? [row(0), row(1)] : p === 'text' ? P.plain(list[Array.from(body.children).indexOf(li)].text) : n.textContent); });
      });
      e.clipboardData.setData('text/plain', out.join('\n')); e.preventDefault();
    });
    V.ui(f.fig, { ui: info });
  });
});
