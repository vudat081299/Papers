/* fields/languages/js/vocab.js — mục từ: chữ, phát âm, trọng âm, các dạng, nghĩa, ví dụ, nút đọc. figure.k-viz.k-lang-vocab.
   JSON: { "lang": "en-GB", "word": "record", "entries": [{ "pos": "noun", "ipa": [["UK", "/ˈrek.ɔːd/", "en-GB"], …] | "/…/", "say"?: "a record",
             "forms"?: [["plural", "records"]], "senses": [{ "mean": "nghĩa", "ex"?: "câu có **từ** in đậm", "tr"?: "dịch câu" }] }], "labels"?: … }
   IPA có dấu chấm giữa âm tiết thì hình tự vẽ chấm trọng âm (● nhấn, · nhẹ). say: chuỗi đưa cho giọng đọc, khi đọc riêng từ ấy dễ sai (từ đồng tự). Cách đọc phía trên: "{食|た}べる". */
Kit.define('lang-vocab', function (Kit) {
  'use strict';
  var P = Kit.langParse, B = Kit.langBase;
  /** '/rɪˈkɔːd/' → [0, 1]; không có ˈ, hoặc một đoạn chứa hơn một nguyên âm (thiếu dấu chấm nên không đếm được âm tiết) thì null */
  function stress(ipa) {
    if (ipa.indexOf('ˈ') < 0) return null;
    var parts = ipa.replace(/[\/\[\]]/g, '').replace(/([^.])([ˈˌ])/g, '$1.$2').split(/[.\s]/).filter(Boolean);
    if (parts.some(function (s) { return (s.match(/[aeiouyæɑɒɔəɚɘɛɜɝɞɪɨɯɤɐɵʉʊʌøœɶ][aeiouyæɑɒɔəɚɘɛɜɝɞɪɨɯɤɐɵʉʊʌøœɶː\p{M}]*/gu) || []).length > 1; })) return null;
    return parts.map(function (s) { return s[0] === 'ˈ' ? 2 : s[0] === 'ˌ' ? 1 : 0; });
  }
  return Kit.dataFigure.module('k-lang-vocab', function (f) {
    var d = f.data, list = d.entries || [d];
    f.need(d.word, 'Cần "word".');
    f.need(Array.isArray(list) && list.every(function (e) { return e && Array.isArray(e.senses) && e.senses.length && e.senses.every(function (s) { return s && s.mean; }); }), 'Mỗi mục trong "entries" cần "senses": [{ "mean": "…" }].');
    f.stage.appendChild(Kit.h('div', { class: 'k-lang-vocab__list' + (list.length > 1 ? ' is-many' : '') }, list.map(function (e) {
      var ipa = e.ipa ? (Array.isArray(e.ipa) ? e.ipa : [e.ipa]).map(function (p) { return Array.isArray(p) ? p : ['', p]; }) : [], beats = ipa.length && stress(ipa[0][1]);
      return Kit.h('section', { class: 'k-lang-vocab__e' }, [
        Kit.h('div', { class: 'k-lang-vocab__h' }, [
          Kit.h('div', { class: 'k-lang-vocab__w' }, [B.line('p', 'k-lang-vocab__word', e.word || d.word, d.lang),
            beats && beats.length > 1 ? Kit.h('span', { class: 'k-lang-vocab__beat', role: 'img', 'aria-label': 'Stress on syllable ' + (beats.indexOf(2) + 1) + ' of ' + beats.length }, beats.map(function (b) { return Kit.h('i', { class: b === 2 ? 'is-main' : b ? 'is-second' : null }); })) : null]),
          e.pos ? Kit.h('p', { class: 'k-lang-vocab__pos', lang: 'en' }, e.pos) : null,
          ipa.length ? Kit.h('ul', { class: 'k-lang-vocab__ipa' }, ipa.map(function (p) {
            return Kit.h('li', null, [p[0] ? Kit.h('span', { class: 'k-lang-vocab__reg', lang: 'en' }, p[0]) : null, Kit.h('span', { class: 'k-lang-vocab__ph' }, p[1]), B.say(e.say || e.word || d.word, p[2] || d.lang, 'Listen' + (p[0] ? ', ' + p[0] : ''))]);
          })) : null,
          e.forms && e.forms.length ? Kit.h('dl', { class: 'k-lang-vocab__forms' }, e.forms.map(function (x) { return Kit.h('div', null, [Kit.h('dt', { lang: 'en' }, x[0]), B.line('dd', null, x[1], d.lang)]); })) : null]),
        Kit.h('ol', { class: 'k-lang-vocab__senses' + (e.senses.length > 1 ? '' : ' is-one') }, e.senses.map(function (s) {
          return Kit.h('li', null, [Kit.h('p', { class: 'k-lang-vocab__mean' }, s.mean),
            s.ex ? Kit.h('div', { class: 'k-lang-vocab__ex' }, [Kit.h('div', null, [B.line('p', 'k-lang-vocab__q', s.ex, d.lang), s.tr ? Kit.h('p', { class: 'k-lang-vocab__tr' }, s.tr) : null]), B.say(s.ex, d.lang, 'Listen to the example')]) : null]);
        }))]);
    })));
    if (/\{[^{}|]+\|/.test(JSON.stringify(d))) Kit.viz.ui(f.fig, { head: f.toggle({ label: 'Readings', on: true, onChange: function (v) { f.stage.classList.toggle('k-lang-noread', !v); } }) });
  });
});
