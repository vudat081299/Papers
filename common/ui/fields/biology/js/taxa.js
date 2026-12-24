/* fields/biology/js/taxa.js — thẻ loài: ảnh, tên khoa học, bậc phân loại, tình trạng IUCN; hai ba loài thì tô các bậc chung. figure.k-viz.k-bio-taxa.
   JSON: { "ranks"?: ["Kingdom", …, "Species"], "species": [{ "name", "latin", "taxa": ["Animalia", …], "status"?: "EN", "image"?, "facts"?: [["Range", "…"]] }], "notes"?: { "Felidae": "…" } }
   taxa: cùng số mục với ranks, từ bậc lớn xuống. Bấm một bậc: giải thích và loài nào chung bậc ấy. */
Kit.define('bio-taxa', function (Kit) {
  'use strict';
  var V = Kit.viz, RANKS = ['Kingdom', 'Phylum', 'Class', 'Order', 'Family', 'Genus', 'Species'];
  var NONE = { DD: 'Data Deficient', NE: 'Not Evaluated' };      // không nằm trên thang nguy cấp: chỉ ghi chữ
  var IUCN = [['LC', 'Least Concern'], ['NT', 'Near Threatened'], ['VU', 'Vulnerable'], ['EN', 'Endangered'], ['CR', 'Critically Endangered'], ['EW', 'Extinct in the Wild'], ['EX', 'Extinct']];
  return Kit.dataFigure.module('k-bio-taxa', function (f) {
    var d = f.data, R = d.ranks || RANKS, S = d.species || [], notes = d.notes || {}, m = S.length, cur = null, facts = [], cells = [];
    f.need(m >= 1 && m <= 3, '"species" cần một đến ba loài.');
    S.forEach(function (s) { f.need((s.taxa || []).length === R.length, '"' + s.name + '": "taxa" cần ' + R.length + ' mục, ứng với ' + R.join(', ') + '.'); f.need(!s.status || NONE[s.status] || IUCN.some(function (x) { return x[0] === s.status; }), 'status phải là một trong: ' + IUCN.map(function (x) { return x[0]; }).join(', ') + ', DD, NE.'); });
    function strip(s) {
      if (!s.status) return null;
      if (NONE[s.status]) return Kit.h('p', { class: 'k-bio-iucn' }, Kit.h('span', { class: 'k-bio-iucn__t', lang: 'en' }, NONE[s.status] + ' (' + s.status + ')'));
      var full = IUCN.filter(function (x) { return x[0] === s.status; })[0][1];
      return Kit.h('div', { class: 'k-bio-iucn', role: 'img', 'aria-label': 'IUCN Red List: ' + full }, [Kit.h('div', { class: 'k-bio-iucn__bar', 'aria-hidden': 'true' }, IUCN.map(function (x) { return Kit.h('span', { 'data-s': x[0], class: x[0] === s.status ? 'is-on' : null }, x[0]); })), Kit.h('span', { class: 'k-bio-iucn__t', lang: 'en', 'aria-hidden': 'true' }, full)]);
    }
    var grid = Kit.h('div', { class: 'k-bio-tax', style: '--n: ' + m, 'data-n': m });
    if (m > 1) grid.appendChild(Kit.h('span', { class: 'k-bio-tax__r is-head' }));
    S.forEach(function (s) {
      grid.appendChild(Kit.h('div', { class: 'k-bio-tax__top' }, [s.image ? Kit.h('img', { src: new URL(s.image, document.baseURI).href, alt: s.alt || s.name, loading: 'lazy' }) : null, Kit.h('p', { class: 'k-bio-tax__name', lang: 'en' }, s.name), Kit.h('p', { class: 'k-bio-tax__latin', lang: 'la' }, s.latin), strip(s),
        s.facts ? Kit.h('dl', { class: 'k-bio-tax__facts' }, [].concat.apply([], s.facts.map(function (x) { return [Kit.h('dt', { lang: 'en' }, x[0]), Kit.h('dd', null, x[1])]; }))) : null]));
    });
    var ladder = m > 1 ? grid : Kit.h('div', { class: 'k-bio-tax__one' });
    if (m === 1) { grid.appendChild(ladder); }
    R.forEach(function (r, i) {
      ladder.appendChild(Kit.h('span', { class: 'k-bio-tax__r', lang: 'en' }, r));
      for (var a = 0; a < m;) {
        var b = a + 1; while (b < m && S[b].taxa[i] === S[a].taxa[i]) b++;
        (function (a, b) {
          var t = S[a].taxa[i], who = S.slice(a, b), id = facts.length, low = /^(genus|species)$/i.test(r);
          facts.push({ title: t, tag: r, text: (notes[t] ? notes[t] + ' ' : '') + (m > 1 ? (who.length > 1 ? 'Chung: ' + who.map(function (s) { return s.name; }).join(', ') + '.' : 'Chỉ ' + who[0].name + ' trong các loài đang so.') : '') || r + '.' });
          var c = Kit.h('button', { class: 'k-bio-tax__c' + (m > 1 && who.length > 1 ? ' is-shared' : ''), type: 'button', lang: 'la', style: 'grid-column: span ' + (b - a), 'aria-pressed': 'false', 'aria-label': r + ': ' + t, onclick: function () { cur = cur === id ? null : id; cells.forEach(function (n, k) { n.setAttribute('aria-pressed', String(k === cur)); }); info.show(cur); } }, low ? Kit.h('i', null, t) : t);
          cells.push(c); ladder.appendChild(c);
        })(a, b);
        a = b;
      }
    });
    f.stage.appendChild(grid);
    var info = f.info(facts, m > 1 ? 'Bậc tô màu là bậc các loài có chung. Bấm một bậc.' : 'Bấm một bậc phân loại.');
    V.ui(f.fig, { ui: info });
  });
});
