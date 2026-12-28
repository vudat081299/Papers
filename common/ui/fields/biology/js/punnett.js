/* fields/biology/js/punnett.js — Punnett square: chọn kiểu gene hai bố mẹ, ra bảng tổ hợp, tỉ lệ kiểu gene và kiểu hình. figure.k-viz.k-bio-punnett.
   JSON: { "parents": ["Aa", "Aa"], "traits": [ { "name", "dominant", "recessive", "heterozygous"? } | { "name", "phenotypes": { "I^A i": "A", … } } ],
           "colors"?: { "tên kiểu hình": màu }, "parentLabels"?: ["Mother", "Father"] }
   Một hoặc hai gene. Allele một chữ viết liền ("AaBb"); allele có chỉ số viết cách ("I^A i", "X^B Y"). Allele xếp theo thứ tự ASCII: chữ hoa trước chữ thường; Y của cặp XY, W của cặp ZW đứng sau.
   Hai gene coi như phân li độc lập. */
Kit.define('bio-punnett', function (Kit) {
  'use strict';
  var V = Kit.viz;
  var SUP = { A: 'ᴬ', B: 'ᴮ', D: 'ᴰ', E: 'ᴱ', G: 'ᴳ', H: 'ᴴ', I: 'ᴵ', J: 'ᴶ', K: 'ᴷ', L: 'ᴸ', M: 'ᴹ', N: 'ᴺ', O: 'ᴼ', P: 'ᴾ', R: 'ᴿ', T: 'ᵀ', U: 'ᵁ', W: 'ᵂ', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', g: 'ᵍ', h: 'ʰ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', w: 'ʷ', '+': '⁺' };

  function tail(x, o) { return x === 'Y' && o[0] === 'X' || x === 'W' && o[0] === 'Z'; }      // nhiễm sắc thể giới tính của giới dị giao tử; Y trong "RrYy" là allele thường
  function duo(x, y) { return tail(x, y) || !tail(y, x) && x > y ? [y, x] : [x, y]; }
  /** "AaBb" | "I^A i" → [[a1, a2], …] theo gene. */
  function parse(s) {
    var a = /[\s^]/.test(String(s).trim()) ? String(s).trim().split(/\s+/) : String(s).split(''), out = [];
    for (var i = 0; i < a.length; i += 2) if (a[i + 1]) out.push(duo(a[i], a[i + 1]));
    return a.length && a.length % 2 === 0 ? out : null;
  }
  function flat(g) { return g.map(function (p) { return p.join(' '); }).join(' '); }                 // khoá so sánh
  function simple(g) { return g.every(function (p) { return p.every(function (x) { return x.length === 1; }); }); }
  function supOk(g) { return g.every(function (p) { return p.every(function (x) { return (x.split('^')[1] || '').split('').every(function (c) { return SUP[c]; }); }); }); }
  function plain(g, ok) {      // chữ trong <option>: chỉ số trên bằng ký tự Unicode; cả danh sách có một ký tự thiếu (S, F…) thì viết liền hết: HbA HbS
    return g.map(function (p) { return p.map(function (x) { var m = x.split('^'); return m[0] + (m[1] ? ok ? m[1].split('').map(function (c) { return SUP[c]; }).join('') : m[1] : ''); }).join(ok ? '' : ' '); }).join(simple(g) ? '' : ' ');
  }
  function allele(x) { var m = x.split('^'); return Kit.h('i', null, [m[0], m[1] ? Kit.h('sup', null, m[1]) : null]); }
  function geno(g) { return Kit.h('span', { class: 'k-bio-geno' }, g.map(function (p) { return Kit.h('span', null, p.map(allele)); })); }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function pairs(al) { var out = []; al.forEach(function (x, i) { al.slice(i).forEach(function (y) { out.push(duo(x, y)); }); }); return out; }
  function gametes(g) { return g.length === 1 ? g[0].map(function (x) { return [x]; }) : [[0, 0], [0, 1], [1, 0], [1, 1]].map(function (k) { return [g[0][k[0]], g[1][k[1]]]; }); }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  return Kit.dataFigure.module('k-bio-punnett', function (f) {
    var d = f.data, par = (d.parents || []).map(parse), traits = d.traits || [], names = d.parentLabels || ['Parent 1', 'Parent 2'];
    f.need(par.length === 2 && par[0] && par[1], '"parents" cần hai kiểu gene, ví dụ ["Aa", "Aa"] hoặc ["I^A i", "I^B i"].');
    f.need(par[0].length === par[1].length && par[0].length <= 2, 'Hai bố mẹ phải cùng số gene, một hoặc hai.');
    var genes = par[0].map(function (_, i) {
      var t = traits[i] || {}, map = {}, al = uniq(par[0][i].concat(par[1][i]));
      if (t.phenotypes) Object.keys(t.phenotypes).forEach(function (k) { var p = parse(k); if (p) { map[p[0].join(' ')] = t.phenotypes[k]; al = uniq(al.concat(p[0])); } });
      else {
        f.need(al.every(function (x) { return x.toLowerCase() === al[0].toLowerCase(); }), 'Gene "' + par[0][i].join('') + '" × "' + par[1][i].join('') + '": hai allele phải cùng một chữ; allele khác thì khai "phenotypes".');
        al = uniq([al[0].toUpperCase(), al[0].toLowerCase()]);
        map[al[0] + ' ' + al[0]] = t.dominant || al[0] + '−'; map[al[0] + ' ' + al[1]] = t.heterozygous || t.dominant || al[0] + '−'; map[al[1] + ' ' + al[1]] = t.recessive || al[1] + al[1];
      }
      return { map: map, all: pairs(al.sort()), order: uniq(Object.keys(map).sort().map(function (k) { return map[k]; })) };
    });
    function pheno(g) { return g.map(function (p, i) { return genes[i].map[p.join(' ')] || '?'; }).join(', '); }
    var order = genes.length === 1 ? genes[0].order : [].concat.apply([], genes[0].order.map(function (x) { return genes[1].order.map(function (y) { return x + ', ' + y; }); }));
    var COLORS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'viz-axis', 'viz-5', 'viz-ink'];
    function color(p) { return V.css((d.colors || {})[p] || COLORS[Math.max(0, order.indexOf(p)) % COLORS.length]); }

    /* Ô chọn: mọi kiểu gene; có Y (hay W của cặp ZW) thì bên ấy chỉ gồm kiểu gene có nó. */
    function options(k) {
      var list = genes.map(function (G, i) { var y = tail(par[k][i][1], par[k][i][0]), sx = G.all.some(function (p) { return tail(p[1], p[0]); }); return G.all.filter(function (p) { return !sx || (y ? tail(p[1], p[0]) : !/^[YW]$/.test(p[1])); }); });
      return list.length === 1 ? list[0].map(function (p) { return [p]; }) : [].concat.apply([], list[0].map(function (p) { return list[1].map(function (q) { return [p, q]; }); }));
    }
    var selects = [0, 1].map(function (k) {
      return Kit.h('select', { class: 'k-select', 'data-k-size': 'sm', onchange: function (e) { par[k] = opts[k][e.target.selectedIndex]; paint(); } });
    });
    var all = [options(0), options(1)], sup = all.every(function (o) { return o.every(supOk); });
    var opts = [0, 1].map(function (k) {
      var o = all[k], now = flat(par[k]);
      o.forEach(function (g) { selects[k].appendChild(Kit.h('option', { selected: flat(g) === now }, plain(g, sup))); });
      return o;
    });
    V.ui(f.fig, { ui: [V.ui.controls([0, 1].map(function (k) { return Kit.h('label', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, names[k]), selects[k]]); }))] });
    Kit.$('.k-controls', f.fig).classList.add('k-controls--2');

    var grid = Kit.h('div', { class: 'k-bio-punnett__sq' }), side = Kit.h('div', { class: 'k-bio-punnett__out' }), pin = null;
    f.stage.appendChild(Kit.h('div', { class: 'k-bio-punnett__in' }, [grid, side]));

    function mark(p, r, c) {      // tô: một kiểu hình, hoặc một ô và hai giao tử của nó
      Kit.$$('td', grid).forEach(function (td) { td.classList.toggle('is-dim', p != null && td.__p !== p); td.classList.toggle('is-on', r != null && td.__r === r && td.__c === c); });
      Kit.$$('th[data-i]', grid).forEach(function (th) { th.classList.toggle('is-on', r != null && (th.dataset.i === 'r' + r || th.dataset.i === 'c' + c)); });
      Kit.$$('button', side).forEach(function (b) { b.setAttribute('aria-pressed', String(b.__p === pin)); });
    }
    function rows(title, list) {
      return Kit.h('div', null, [Kit.h('div', { class: 'k-bio-punnett__hd' }, [Kit.h('p', { class: 'k-label' }, title), Kit.h('p', { class: 'k-bio-punnett__ratio' }, list.n.map(function (n) { return n / list.g; }).join(' : '))]), list.node]);
    }
    function tally(P1, P2) {      // số ô của từng kiểu gene, kiểu hình
      var t = { gs: {}, ps: {} };
      gametes(P1).forEach(function (y) { gametes(P2).forEach(function (x) { var g = y.map(function (al, i) { return duo(al, x[i]); }), k = flat(g), p = pheno(g); t.gs[k] = t.gs[k] || { g: g, n: 0 }; t.gs[k].n++; t.ps[p] = (t.ps[p] || 0) + 1; }); });
      return t;
    }
    function results(t, total) {
      var gs = t.gs, ps = t.ps, P = order.concat(Object.keys(ps)).filter(function (p, i, all) { return ps[p] && all.indexOf(p) === i; }), pn = P.map(function (p) { return ps[p]; });
      var K = Object.keys(gs).sort(), kn = K.map(function (k) { return gs[k].n; });
      var bar = Kit.h('div', { class: 'k-bio-punnett__bar', 'aria-hidden': 'true', style: '--gaps: ' + (P.length - 1) }, P.map(function (p) { return Kit.h('span', { style: '--c: ' + color(p) + '; --w: ' + ps[p] / V.sum(P.map(function (x) { return ps[x]; })) }); }));
      var ph = Kit.h('div', null, [bar, Kit.h('ul', { class: 'k-bio-punnett__ph' }, P.map(function (p) {
        var btn = Kit.h('button', { type: 'button', 'aria-pressed': 'false' }, [Kit.h('span', { class: 'k-swatch', style: '--c: ' + color(p) }), Kit.h('span', null, p), Kit.h('b', null, ps[p] + '/' + total), Kit.h('span', { class: 'k-muted' }, +(ps[p] / total * 100).toFixed(2) + '%')]);
        btn.__p = p;
        btn.addEventListener('click', function () { pin = pin === p ? null : p; mark(pin); });
        return Kit.h('li', null, btn);
      }))]);
      var ge = Kit.h('ul', { class: 'k-bio-punnett__ge' }, K.map(function (k) { return Kit.h('li', { class: 'k-chip k-chip--outline' }, [Kit.h('b', null, String(gs[k].n)), geno(gs[k].g)]); }));
      return Kit.h('div', { class: 'k-bio-punnett__res' }, [rows('Phenotypes', { node: ph, n: pn, g: pn.reduce(gcd) }), rows('Genotypes', { node: ge, n: kn, g: kn.reduce(gcd) })]);
    }
    /* Bản ẩn của phép lai cho nhiều kết quả nhất: giữ chiều cao, đổi bố mẹ thì hình không co giãn. */
    var most = null, room = -1;
    opts[0].forEach(function (x) { opts[1].forEach(function (y) { var t = tally(x, y), v = Object.keys(t.ps).length * 100 + Object.keys(t.gs).length; if (v > room) { room = v; most = t; } }); });
    var ghost = results(most, genes.length === 1 ? 4 : 16);
    ghost.classList.add('is-ghost'); ghost.setAttribute('aria-hidden', 'true');
    function paint() {
      var a = gametes(par[0]), b = gametes(par[1]), n = a.length, total = n * n;
      pin = null;
      var tb = Kit.h('table', { class: 'k-bio-punnett__t' }, [
        Kit.h('caption', { class: 'k-sr' }, names[0] + ' ' + plain(par[0], sup) + ' × ' + names[1] + ' ' + plain(par[1], sup)),
        Kit.h('thead', null, Kit.h('tr', null, [Kit.h('td', null, '')].concat(b.map(function (x, c) { return Kit.h('th', { scope: 'col', 'data-i': 'c' + c }, geno([x])); })))),
        Kit.h('tbody', null, a.map(function (y, r) {
          return Kit.h('tr', null, [Kit.h('th', { scope: 'row', 'data-i': 'r' + r }, geno([y]))].concat(b.map(function (x, c) {
            var g = y.map(function (al, i) { return duo(al, x[i]); }), p = pheno(g);
            var td = Kit.h('td', { style: '--c: ' + color(p), title: p }, [geno(g), Kit.h('span', { class: 'k-sr' }, ' ' + p)]);
            td.__p = p; td.__r = r; td.__c = c;
            ['pointerenter', 'pointerdown'].forEach(function (t) { td.addEventListener(t, function (e) { if (pin == null && Kit.follow(e)) mark(null, r, c); }); });
            td.addEventListener('pointerleave', function () { if (pin == null) mark(null); });
            return td;
          })));
        }))]);
      tb.style.setProperty('--n', n);
      if (n === 4 && !simple(par[0].concat(par[1]))) tb.classList.add('is-long');
      grid.replaceChildren(Kit.h('span', { class: 'k-bio-punnett__ax' }, names[1] + ' gametes'), Kit.h('span', { class: 'k-bio-punnett__ax k-bio-punnett__ax--y' }, names[0] + ' gametes'), tb);
      side.replaceChildren(ghost, results(tally(par[0], par[1]), total));
    }
    paint();
  });
});
