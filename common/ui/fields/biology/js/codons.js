/* fields/biology/js/codons.js — bảng 64 codon của mã di truyền chuẩn; bấm một codon thì sáng mọi codon cùng nghĩa. figure.k-viz.k-bio-codons.
   JSON: { "select"?: "AUG", "dna"?: true (viết T thay U) } */
Kit.define('bio-codons', function (Kit) {
  'use strict';
  var V = Kit.viz, X = Kit.bioCode, B = ['T', 'C', 'A', 'G'];
  return Kit.dataFigure.module('k-bio-codons', function (f) {
    var d = f.data, keys = Object.keys(X.aa), btns = [], cur = null;
    function w(s) { return d.dna ? s.replace(/U/g, 'T') : s.replace(/T/g, 'U'); }
    var info = f.info(keys.map(function (k) {
      var a = X.aa[k], same = X.same(k).map(w);
      return { title: a.name, tag: k === '*' ? same.length + ' codons' : a.abbr + ' · ' + k, text: same.join(', ') + (k === '*' ? '. Báo hết chuỗi, không ứng với amino acid nào.' : '. Nhóm ' + a.group.toLowerCase() + '.' + (k === 'M' ? ' Cũng là codon mở đầu.' : '')) };
    }), 'Bấm một codon để thấy các codon cùng nghĩa.');
    var t = Kit.h('table', { class: 'k-bio-codons__t' }, [
      Kit.h('caption', { class: 'k-sr' }, 'Standard genetic code'),
      Kit.h('thead', null, [Kit.h('tr', null, [Kit.h('td')].concat(B.map(function (b) { return Kit.h('th', { scope: 'col', 'aria-label': 'Second base ' + w(b) }, w(b)); })))]),
      Kit.h('tbody', null, B.map(function (a) {
        return Kit.h('tr', null, [Kit.h('th', { scope: 'row', 'aria-label': 'First base ' + w(a) }, w(a))].concat(B.map(function (b) {
          return Kit.h('td', null, B.map(function (c) {
            var x = X.of(a + b + c), n = Kit.h('button', { type: 'button', 'data-g': x.g, 'aria-label': w(a + b + c) + ', ' + x.name, onclick: function () { pick(n); } }, [Kit.h('span', null, w(a + b + c)), Kit.h('b', null, x.abbr)]);
            n.__c = a + b + c; n.__a = x.one; btns.push(n); return n;
          }));
        })));
      }))]);
    f.stage.appendChild(Kit.h('div', { class: 'k-bio-codons__in' }, [Kit.h('p', { class: 'k-bio-codons__ax', lang: 'en' }, 'Second base'), t]));
    f.stage.appendChild(X.legend(Kit));
    V.ui(f.fig, { ui: info });
    function pick(n) {
      cur = cur === n ? null : n;
      btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === cur)); b.classList.toggle('is-same', !!cur && b !== cur && b.__a === cur.__a); b.classList.toggle('is-dim', !!cur && b.__a !== cur.__a); });
      info.show(cur ? keys.indexOf(cur.__a) : null);
    }
    var first = d.select && btns.filter(function (b) { return b.__c === d.select.toUpperCase().replace(/U/g, 'T'); })[0];
    f.need(!d.select || first, '"select" cần một codon, ví dụ "AUG".');
    if (first) pick(first);
  });
});
