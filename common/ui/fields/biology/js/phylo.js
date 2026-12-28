/* fields/biology/js/phylo.js — cây phát sinh từ chuỗi Newick; bấm hai loài thì sáng đường tới tổ tiên chung gần nhất. figure.k-viz.k-bio-phylo.
   JSON: { "newick": "((Human,Chimpanzee)Hominini,Gorilla);",  tên có dấu cách: gạch dưới hoặc 'nháy đơn'; ":12.5" sau tên là độ dài nhánh
           "species"?: { "Human": { "latin": "Homo sapiens", "text": "…" } },
           "traits"?: [{ "on": "Hominini", "label": "…" }]   đặc điểm mới xuất hiện trên nhánh dẫn tới nút hay loài ấy
           "scale"?: "Million years ago" }                   mọi nhánh có độ dài thì cây vẽ theo tỉ lệ. Ngọn thẳng hàng (cây thời gian): trục đếm ngược từ các ngọn. Ngọn lệch nhau: không có trục, chỉ một thước đo độ dài nhánh. Trục, thước mang tên này */
Kit.define('bio-phylo', function (Kit) {
  'use strict';
  var V = Kit.viz, ROW = 38;
  function parse(s) {
    var i = 0;
    function name() { var m; if (s[i] === "'") { m = /^'((?:[^']|'')*)'/.exec(s.slice(i)); i += m ? m[0].length : 1; return m ? m[1].replace(/''/g, "'") : ''; } m = /^[^():,;]*/.exec(s.slice(i)); i += m[0].length; return m[0].trim().replace(/_/g, ' '); }
    function node() {
      var n = { kids: [] };
      if (s[i] === '(') { do { i++; n.kids.push(node()); } while (s[i] === ','); if (s[i] !== ')') throw 0; i++; }
      n.name = name();
      if (s[i] === ':') { i++; var m = /^\s*[-+.\deE]+/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; n.len = +m[0]; }
      return n;
    }
    try { s = s.replace(/\[[^\]]*\]/g, '').replace(/([(),:;])\s+/g, '$1').trim(); var r = node(); return i >= s.replace(/;$/, '').length ? r : null; } catch (e) { return null; }
  }
  return Kit.dataFigure.module('k-bio-phylo', function (f) {
    var d = f.data, root = parse(String(d.newick || '')), sp = d.species || {}, traits = d.traits || [], tips = [], inner = [], sel = [];
    f.need(root && root.kids.length, '"newick" không đọc được. Mẫu: "((Human,Chimpanzee),Gorilla);"');
    (function walk(n, up, depth) {
      n.up = up; n.depth = up ? up.depth + (n.len || 0) : 0; n.kids.forEach(function (k) { walk(k, n); });
      n.h = n.kids.length ? 1 + Math.max.apply(null, n.kids.map(function (k) { return k.h; })) : 0;
      n.tips = n.kids.length ? [].concat.apply([], n.kids.map(function (k) { return k.tips; })) : [n];
      if (n.kids.length) { n.y = (n.kids[0].y + n.kids[n.kids.length - 1].y) / 2; inner.push(n); } else { n.y = tips.length; tips.push(n); }
    })(root, null);
    var nodes = tips.concat(inner), scaled = nodes.every(function (n) { return n === root || n.len != null; }), far = Math.max.apply(null, tips.map(function (t) { return t.depth; })), even = tips.every(function (t) { return far - t.depth <= far * .01; });   // 1%: số trong Newick hay bị làm tròn
    traits.forEach(function (t) { t.node = nodes.filter(function (n) { return n.name === t.on; })[0]; f.need(t.node, 'traits: không có nút hay loài tên "' + t.on + '" trong cây.'); });
    function unitName() { return d.scale.replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); }); }
    function unit(v) { return +v.toFixed(1) + ' ' + unitName(); }
    var info = f.info(inner.map(function (n) {
      return { title: n.name || 'Common ancestor', tag: scaled && even && d.scale ? unit(far - n.depth) : n.tips.length + ' species', text: 'Tổ tiên chung gần nhất của ' + n.tips.map(function (t) { return t.name; }).join(', ') + '.' };
    }).concat(tips.map(function (t) { return { title: t.name, tag: (sp[t.name] || {}).latin, text: ((sp[t.name] || {}).text ? sp[t.name].text + ' ' : '') + 'Bấm thêm một loài để tìm tổ tiên chung.' }; })), 'Bấm hai loài để tìm tổ tiên chung gần nhất.');
    var box = Kit.h('div', { class: 'k-bio-phy' });
    f.stage.appendChild(box);
    if (traits.length) f.stage.appendChild(Kit.h('ol', { class: 'k-legend k-legend--stage k-bio-phy__key', lang: 'en' }, traits.map(function (t, i) { return Kit.h('li', null, [Kit.h('b', { class: 'k-num k-num--sm' }, String(i + 1)), t.label]); })));
    V.ui(f.fig, { ui: info });
    function chain(n) { var a = []; for (; n; n = n.up) a.push(n); return a; }
    function mrca() { if (sel.length < 2) return null; var a = chain(sel[0]); return chain(sel[1]).filter(function (n) { return a.indexOf(n) >= 0; })[0]; }
    f.draw(function (w) {
      var latin = tips.some(function (t) { return (sp[t.name] || {}).latin; }), LW = Math.min(w * (w < 480 ? .6 : .44), Math.max.apply(null, tips.map(function (t) { return Math.max(t.name.length * 7.6, ((sp[t.name] || {}).latin || '').length * 6.1); })) + 22);
      var top = 20, H = top + (tips.length - 1) * ROW + 24 + (scaled ? 34 : 0), x0 = traits.some(function (t) { return t.node === root; }) ? 40 : 22, x1 = w - LW, focus = box.contains(document.activeElement) ? document.activeElement.__n : null;
      function X(n) { return x0 + (x1 - x0) * (scaled ? n.depth / far : 1 - n.h / root.h); }
      function Y(n) { return top + n.y * ROW; }
      box.replaceChildren();
      var svg = V.svg(box, { w: w, h: H, label: 'Phylogenetic tree of ' + tips.map(function (t) { return t.name; }).join(', '), minFont: true });
      if (scaled) {
        var step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].map(function (m) { return m * Math.pow(10, Math.floor(Math.log10(far / 4)) - (far / 4 >= 100 ? 2 : far / 4 >= 10 ? 1 : 0)); }).filter(function (s) { return far / s <= (w < 480 ? 4 : 7); })[0] || far, yb = H - 34;
        if (!even) {
          var sx = x0 + (x1 - x0) * step / far;
          V.el('path', { class: 'k-bio-phy__ruler', d: 'M' + x0 + ' ' + (yb + 5) + 'v8M' + x0 + ' ' + (yb + 9) + 'H' + sx + 'M' + sx + ' ' + (yb + 5) + 'v8' }, svg);
          V.text(svg, x0, yb + 28, +step.toPrecision(3) + (d.scale ? ' ' + unitName() : ''), { class: 'k-t-muted' });
        } else for (var a = 0; a <= far + 1e-9; a += step) { var gx = x1 - (x1 - x0) * a / far; V.el('line', { class: 'k-bio-phy__grid', x1: gx, y1: 6, x2: gx, y2: yb }, svg); V.text(svg, gx, yb + 14, a >= 1000 ? String(Math.round(a)).replace(/\B(?=(\d{3})+$)/g, ',') : String(+a.toFixed(4)), { class: 'k-t-muted', 'text-anchor': 'middle' }); }
        if (even && d.scale) V.text(svg, x0, yb + 29, d.scale, { class: 'k-t-muted' });
      }
      var edges = nodes.map(function (n) { return V.el('path', { class: 'k-bio-phy__e', d: n.up ? 'M' + X(n.up) + ' ' + Y(n.up) + 'V' + Y(n) + 'H' + X(n) : 'M' + (x0 === 40 ? 6 : 8) + ' ' + Y(n) + 'H' + X(n) }, svg); });
      var over = V.el('g', null, svg), dots = inner.map(function (n) {
        var g = V.el('g', { class: 'k-bio-phy__n' }, svg); g.__n = n;
        f.hot(g, { label: (n.name || 'Common ancestor') + ' of ' + n.tips.map(function (t) { return t.name; }).join(', '), pressed: false, x: X(n), y: Y(n), w: 24, h: 24, on: function () { var pair = [n.kids[0].tips[0], n.kids[n.kids.length - 1].tips[0]]; sel = mrca() === n ? [] : pair; paint(); } });
        V.el('circle', { cx: X(n), cy: Y(n), r: 5 }, g);
        return g;
      });
      traits.forEach(function (t, i) {
        var n = t.node, same = traits.filter(function (q) { return q.node === n; }), k = same.indexOf(t), a = n.up ? X(n.up) : 0, b = X(n), g = V.el('g', { class: 'k-bio-phy__m' }, svg), x = a + (b - a) * (k + 1) / (same.length + 1);
        V.el('circle', { cx: x, cy: Y(n), r: 8 }, g); V.text(g, x, Y(n) + 4, String(i + 1), { 'text-anchor': 'middle' });
      });
      var leaves = tips.map(function (t) {
        var g = V.el('g', { class: 'k-bio-phy__t' }, svg), s = sp[t.name] || {}; g.__n = t;
        f.hot(g, { label: t.name + (s.latin ? ', ' + s.latin : ''), pressed: false, x: X(t) + LW / 2 + 4, y: Y(t), w: LW - 12, h: ROW - 4, on: function () { var i = sel.indexOf(t); if (mrca() && sel.length === 2 && i < 0) sel = [sel[1], t]; else if (i >= 0) sel.splice(i, 1); else sel.push(t); paint(); } });
        V.el('circle', { cx: X(t), cy: Y(t), r: 5.5 }, g);
        V.text(g, X(t) + 14, Y(t) + (s.latin ? -2 : 4.5), t.name, { class: 'k-bio-phy__name' });
        if (s.latin) V.text(g, X(t) + 14, Y(t) + 12, s.latin.length * 5.9 > LW - 16 ? s.latin.replace(/^(\S)\S+ /, '$1. ') : s.latin, { class: 'k-t-muted k-bio-phy__latin' });
        return g;
      });
      function paint() {
        var m = mrca(), path = [];
        if (m) sel.forEach(function (t) { for (var n = t; n !== m; n = n.up) path.push(n); });
        V.clear(over);
        path.forEach(function (n) { V.el('path', { class: 'k-bio-phy__e is-on', d: 'M' + X(n) + ' ' + Y(n) + 'H' + X(n.up) + 'V' + Y(m === n.up ? m : n.up) }, over); });
        edges.forEach(function (e, i) { e.classList.toggle('is-dim', !!m && nodes[i].tips.length > 0 && !within(nodes[i], m)); });
        dots.forEach(function (g, i) { g.setAttribute('aria-pressed', String(inner[i] === m)); g.classList.toggle('is-path', path.indexOf(inner[i]) >= 0); });
        leaves.forEach(function (g, i) { g.setAttribute('aria-pressed', String(sel.indexOf(tips[i]) >= 0)); g.classList.toggle('is-dim', !!m && !within(tips[i], m)); });
        info.show(m ? inner.indexOf(m) : sel.length ? inner.length + tips.indexOf(sel[0]) : null);
      }
      function within(n, m) { return chain(n).indexOf(m) >= 0 && n !== m; }
      paint();
      if (focus) dots.concat(leaves).forEach(function (g) { if (g.__n === focus) g.focus({ preventScroll: true }); });
    }, { max: 780 });
  });
});
