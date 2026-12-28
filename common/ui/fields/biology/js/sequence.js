/* fields/biology/js/sequence.js — DNA → mRNA → amino acid, chia theo codon; nhiều biến thể thì so với biến thể đầu; mất hay thêm base thì chỉ ra đúng chỗ trên hàng DNA. figure.k-viz.k-bio-sequence.
   JSON: { "dna": "ATG…" } (mạch mã hoá, 5′→3′) hoặc { "variants": [{ "label": "Normal", "dna": "…" }, { "label": "…", "dna": "…" }] }
         "start"?: base đầu của khung đọc (mặc định 1), "numbering"?: số của codon đầu (mặc định 1). U và T đều nhận. */
Kit.define('bio-sequence', function (Kit) {
  'use strict';
  var V = Kit.viz, X = Kit.bioCode, PAIR = { A: 'T', T: 'A', C: 'G', G: 'C' };
  function rna(s) { return s.replace(/T/g, 'U'); }
  return Kit.dataFigure.module('k-bio-sequence', function (f) {
    var d = f.data, from = (d.start || 1) - 1, num = d.numbering == null ? 1 : d.numbering, now = 0, cur = null;
    var vars = (d.variants || [{ label: 'Sequence', dna: d.dna }]).map(function (v) {
      var s = String(v.dna || '').toUpperCase().replace(/[\s-]/g, '').replace(/U/g, 'T'), out = [], stop = false;
      f.need(/^[ACGT]{3,}$/.test(s), '"dna" chỉ gồm A, C, G, T (hoặc U), ít nhất ba base.');
      s = s.slice(from); f.need(s.length >= 3, '"start" quá lớn: sau nó không còn đủ một codon.');
      for (var i = 0; i + 3 <= s.length; i += 3) { var c = s.slice(i, i + 3), a = X.of(c); out.push({ c: c, a: a, off: stop }); if (a.one === '*') stop = true; }
      return { label: v.label, s: s, n: s.length, codons: out };
    });
    var ref = vars[0], most = Math.max.apply(null, vars.map(function (v) { return v.codons.length; }));
    /* Biến thể dài, ngắn hơn bản đầu: tìm một đoạn mất hoặc thêm duy nhất giải thích được chỗ khác → {at: vị trí base, s: đoạn ấy, add}. Không có thì null. */
    vars.forEach(function (v) {
      var a = ref.s, b = v.s, n = v.n - ref.n, p = 0;
      if (!n) return;
      while (p < Math.min(a.length, b.length) && a[p] === b[p]) p++;
      if (n < 0 ? a.slice(p - n) === b.slice(p) : b.slice(p + n) === a.slice(p)) v.indel = { at: p, s: n < 0 ? a.slice(p, p - n) : b.slice(p, p + n), add: n > 0 };
    });
    var marks = vars.some(function (v) { return v.indel; });
    function indel(v, i) {   // phần của đoạn mất / thêm rơi vào codon i → {k: base có dấu, bases: base mới thêm, text} hoặc null
      var g = v.indel, k = g ? g.at - 3 * i : -1, last = i === v.codons.length - 1, bases = g && g.add ? [0, 1, 2].filter(function (j) { return j >= k && j < k + g.s.length; }) : [];
      if (!g || !bases.length && (k < 0 || k > (last ? 5 : 2))) return null;   // codon cuối nhận cả đoạn cụt đứng sau nó
      return { k: k >= 0 ? Math.min(k, 3) : null, bases: bases, tag: (g.add ? '+' : '−') + (g.s.length > 4 ? g.s.length + ' bases' : g.s), text: (g.add ? 'Thêm ' : 'Mất ') + (g.s.length > 4 ? g.s.length + ' base' : g.s) + (k > 2 ? ' ở cuối.' : ' ở đây.') };
    }
    function change(v, i) {     // so với bản đầu → null | {bases: [vị trí khác], aa: bool, text}
      var x = v.codons[i], r = ref.codons[i];
      if (v === ref || (r && r.c === x.c && (r.off === x.off || x.off))) return null;
      var m = indel(v, i);
      if (v.n !== ref.n) return { bases: m ? m.bases : [], aa: !x.off, text: (m ? m.text + ' ' : '') + (Math.abs(v.n - ref.n) % 3 ? 'Khung đọc đã lệch' : 'Khác bản đầu') + (r && !r.off ? ': ở đây vốn là ' + rna(r.c) + ' (' + r.a.abbr + ').' : '.') };
      var b = [0, 1, 2].filter(function (k) { return x.c[k] !== r.c[k]; }), start = i === 0 && r.a.one === 'M' && x.a !== r.a;
      if (!b.length) return { bases: b, aa: true, text: 'Bản đầu dừng trước chỗ này; ở đây vẫn dịch tiếp.' };
      if (x.off || r.off) return { bases: b, aa: !x.off, text: rna(r.c) + ' đổi thành ' + rna(x.c) + (x.off ? ', nằm ngoài đoạn được dịch.' : '. Bản đầu không dịch tới đây.') };
      return { bases: b, aa: x.a !== r.a, text: rna(r.c) + ' (' + r.a.abbr + ') đổi thành ' + rna(x.c) + ' (' + x.a.abbr + '): ' + (start ? 'start-loss mutation, mất codon mở đầu.' : x.a === r.a ? 'silent mutation.' : x.a.one === '*' ? 'nonsense mutation.' : r.a.one === '*' ? 'stop-loss mutation, chuỗi dài thêm.' : 'missense mutation.') };
    }
    var facts = [], at = vars.map(function (v) {
      var o = facts.length;
      v.codons.forEach(function (x, i) {
        var ch = change(v, i), m = indel(v, i), t = x.off ? 'Sau stop codon, không được dịch.' : x.a.one === '*' ? 'Stop codon: kết thúc chuỗi.' : x.a.name + ' (' + x.a.one + '), nhóm ' + x.a.group.toLowerCase() + '.' + (x.a.one === 'M' && i === 0 ? ' Codon mở đầu.' : '');
        facts.push({ title: rna(x.c) + ' → ' + (x.off ? '–' : x.a.abbr), tag: 'codon ' + (i + num), text: t + (ch ? ' ' + ch.text : m ? ' ' + m.text : '') });
      });
      return o;
    });
    var info = f.info(facts, 'Bấm một codon.'), body = Kit.h('div', { class: 'k-bio-seq' + (marks ? ' has-marks' : '') });
    f.stage.appendChild(body); f.stage.appendChild(X.legend(Kit));
    V.ui(f.fig, { head: vars.length > 1 ? f.choice({ label: 'Variant', options: vars.map(function (v, i) { return [i, v.label]; }), value: 0, onChange: function (v) { now = v; if (cur != null && cur >= vars[now].codons.length) cur = null; paint(); } }) : null, ui: info });
    function bases(s, ch, cls) { return Kit.h('span', { class: 'k-bio-seq__b ' + cls }, s.split('').map(function (c, k) { return Kit.h('i', { class: ch && ch.bases.indexOf(k) >= 0 ? 'is-mut' : null }, c); })); }
    var width = 0;
    function paint() {
      var per = Math.max(3, Math.floor((width - 66) / 50)), cw = Math.min(72, Math.floor((width - 66) / Math.min(per, most))), v = vars[now], lines = [], focus = body.contains(document.activeElement) ? cur : null;
      for (var l = 0; l * per < most; l++) {
        var row = Kit.h('div', { class: 'k-bio-seq__line' }, [Kit.h('div', { class: 'k-bio-seq__side', style: l * per < v.codons.length ? null : 'visibility: hidden', 'aria-hidden': 'true', lang: 'en' }, ['', marks ? '' : null, '5′ Coding', '3′ Template', '5′ mRNA', 'Protein'].filter(function (t) { return t != null; }).map(function (t) { return Kit.h('span', null, t); }))]);
        for (var i = l * per; i < Math.min(most, (l + 1) * per); i++) (function (i) {
          var x = v.codons[i];
          if (!x) { row.appendChild(Kit.h('div', { class: 'k-bio-seq__codon is-empty', 'aria-hidden': 'true' })); return; }
          var ch = change(v, i), m = indel(v, i);
          var b = Kit.h('button', { class: 'k-bio-seq__codon' + (x.off ? ' is-off' : '') + (ch ? ' is-diff' : ''), type: 'button', 'aria-pressed': String(cur === i), 'aria-label': 'Codon ' + (i + num) + ', ' + rna(x.c) + ', ' + (x.off ? 'not translated' : x.a.name) + (ch ? ', changed' : '') + (m && m.k != null ? ', ' + (v.indel.add ? 'inserted ' : 'deleted ') + v.indel.s : ''),
            onclick: function () { cur = cur === i ? null : i; Kit.$$('.k-bio-seq__codon', body).forEach(function (n) { if (n.__i != null) n.setAttribute('aria-pressed', String(n.__i === cur)); }); show(); } }, [
            Kit.h('span', { class: 'k-bio-seq__n' }, String(i + num)), marks ? Kit.h('span', { class: 'k-bio-seq__mark' }, m && m.k != null ? Kit.h('b', { style: '--k: ' + m.k }, m.tag) : null) : null, bases(x.c, ch, 'is-dna'), bases(x.c.split('').map(function (c) { return PAIR[c]; }).join(''), ch, 'is-tpl'), bases(rna(x.c), ch, 'is-rna'),
            Kit.h('span', { class: 'k-bio-aa' + (ch && ch.aa ? ' is-mut' : ''), 'data-g': x.off ? null : x.a.g }, x.off ? '–' : x.a.abbr)]);
          b.__i = i; row.appendChild(b); if (focus === i) setTimeout(function () { b.focus({ preventScroll: true }); });
        })(i);
        lines.push(row);
      }
      body.style.setProperty('--cw', cw + 'px'); body.replaceChildren.apply(body, lines); show();
    }
    function show() { info.show(cur == null ? null : at[now] + cur); }
    f.draw(function (w) { width = w; paint(); }, { max: 900 });
  });
});
