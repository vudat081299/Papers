/* fields/languages/js/tree.js — cây cú pháp dựng từ ngoặc vuông. figure.k-viz.k-lang-tree.
   JSON: { "tree": "[S [NP Mary] [VP …]]" } hoặc { "trees": [{ "label": "Reading 1", "tree": "…", "text"?: "nghĩa của cách đọc" }, …] }, "lang"?, "align"?: true (mọi từ nằm một hàng), "names"?: { "Num": "Numeral" }
   Cú pháp: [Nhãn con con]. NP_1 là chỉ số; [NP^ …] vẽ mái tam giác (tự vẽ khi cụm …P chứa nhiều từ). Lá t_1 là dấu vết: mũi tên nét đứt chạy tới nút mang cùng chỉ số. */
Kit.define('lang-tree', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.langParse, B = Kit.langBase, ctx = document.createElement('canvas').getContext('2d');
  var NAMES = { S: 'Sentence', "S'": 'Clause', NP: 'Noun phrase', VP: 'Verb phrase', PP: 'Prepositional phrase', AP: 'Adjective phrase', AdjP: 'Adjective phrase', AdvP: 'Adverb phrase', DP: 'Determiner phrase', CP: 'Complementizer phrase', TP: 'Tense phrase', IP: 'Inflectional phrase', vP: 'Light verb phrase', NumP: 'Number phrase', ClP: 'Classifier phrase',
    N: 'Noun', V: 'Verb', P: 'Preposition', A: 'Adjective', Adj: 'Adjective', Adv: 'Adverb', D: 'Determiner', Det: 'Determiner', C: 'Complementizer', T: 'Tense', I: 'Inflection', Pron: 'Pronoun', PN: 'Proper noun', Conj: 'Conjunction', Num: 'Numeral', Cl: 'Classifier', Clf: 'Classifier', Aux: 'Auxiliary' };
  function name(l, own) { var bar = /'$/.test(l) && l !== "S'"; return (own && own[l]) || NAMES[l] || (bar && NAMES[l.slice(0, -1)] ? NAMES[l.slice(0, -1)] + ', intermediate' : ''); }

  return Kit.dataFigure.module('k-lang-tree', function (f) {
    var d = f.data, list = d.trees || [{ tree: d.tree, text: d.text }], now = 0, cur = null, align = !!d.align, facts = [], svg, box = Kit.h('div', { class: 'k-lang-tree__box', 'data-k-scroll-x': '' });
    f.need(list.length && list.every(function (t) { return t && t.tree; }), 'Cần "tree": cây viết bằng ngoặc vuông, ví dụ "[S [NP Mary] [VP sings]]".');
    var trees = list.map(function (t) {
      var root = P.tree(t.tree), all = [];
      (function go(n, up) { n.up = up; all.push(n); n.kids.forEach(function (k) { go(k, n); }); })(root, null);
      var nodes = all.filter(function (n) { return n.word == null; });
      nodes.forEach(function (n) {
        n.fact = facts.length;
        var kids = n.kids.filter(function (k) { return k.word == null; });
        facts.push({ title: n.label + (n.sub ? ' ' + n.sub : ''), tag: name(n.label, d.names) || null, text: '“' + P.text(n) + '”' + (kids.length ? ' · ' + n.label + ' → ' + kids.map(function (k) { return k.label; }).join(' ') : '') });
      });
      /* t_1 → nút mang chỉ số 1 nằm bên trái dấu vết */
      var moves = P.leaves(root).filter(function (l) { return l.word === 't' && l.wordSub; }).map(function (l) {
        return [l, nodes.filter(function (n) { return n.sub === l.wordSub && n.words[0] < l.words[0]; })[0]];
      }).filter(function (m) { return m[1]; }).sort(function (a, b) { return (a[0].words[0] - a[1].words[0]) - (b[0].words[0] - b[1].words[0]); });      // ngắn trước: mũi tên dài vòng bên ngoài, không cắt nhau
      return { root: root, all: all, nodes: nodes, moves: moves };
    });
    var info = f.info(facts, 'Bấm một nút để xem cụm từ nó bao.'), deepest = 0;
    f.stage.appendChild(box);
    if (list.some(function (t) { return t.text; })) {
      var says = Kit.h('div', { class: 'k-lang-tree__says' }, list.map(function (t, i) { return Kit.h('p', { class: i ? null : 'is-on' }, t.text || ''); }));
      f.stage.insertBefore(says, box);
    }
    V.ui(f.fig, { head: [list.length > 1 ? f.choice({ label: 'Tree', options: list.map(function (t, i) { return [i, t.label || String(i + 1)]; }), value: 0, onChange: function (v) { now = v; cur = null; if (says) Kit.$$('p', says).forEach(function (p, i) { p.classList.toggle('is-on', i === v); }); paint(); } }) : null,
      f.toggle({ label: 'Align words', on: align, onChange: function (v) { align = v; paint(); } })], ui: info });

    var W = 0;
    function paint() {
      var small = W < 520, step = small ? 48 : 56, pad = small ? 4 : 10, t = trees[now], font = getComputedStyle(f.fig).getPropertyValue('--sans') || 'sans-serif';
      var had = box.contains(document.activeElement) ? t.nodes[document.activeElement.getAttribute('data-i')] : null;
      function size(n) { ctx.font = (n.word != null ? '500 16px ' : '650 15px ') + font; return ctx.measureText(n.word != null ? n.word + n.wordSub : n.label + n.sub).width + 6; }
      var place = trees.map(function (x) { return P.place(x.root, size, small ? 5 : 18); });
      deepest = Math.max.apply(null, place.map(function (p) { return p.depth; }));
      var wide = Math.max.apply(null, place.map(function (p) { return p.w; })) + pad * 2, w = Math.max(W, Math.ceil(wide)), moves = trees.some(function (x) { return x.moves.length; });
      var H = 34 + deepest * step + (moves ? 54 : 12), dx = (w - place[now].w) / 2, left = box.scrollLeft;
      /* Còn chỗ thì giãn cây ra */
      var k = Math.min(1.7, Math.max(1, (w - pad * 2) / (wide - pad * 2))); dx = (w - place[now].w * k) / 2;
      t.all.forEach(function (n) { n.px = dx + n.x * k; n.py = 20 + (n.word != null && align ? deepest : n.depth) * step; });
      if (svg) svg.remove();
      svg = V.svg(box, { w: w, h: H, label: 'Syntax tree of: ' + P.text(t.root) });
      svg.style.width = w + 'px'; svg.style.maxWidth = 'none';
      var under = V.el('g', null, svg), over = V.el('g', null, svg), on = cur, inside = {};
      if (on) (function mark(n) { inside[t.all.indexOf(n)] = 1; n.kids.forEach(mark); })(on);
      function lit(n) { return !on || inside[t.all.indexOf(n)]; }
      t.all.forEach(function (n) {
        n.kids.forEach(function (c) {
          var y1 = n.py + 12, y2 = c.py - 13, hot = on && lit(n), a = { stroke: V.css(hot ? 'c1' : 'viz-axis'), 'stroke-width': hot ? 2.2 : 1.5, 'stroke-linejoin': 'round', fill: 'none' };
          if (n.roof) { var hw = size(c) / 2 - 2; V.el('path', Object.assign(a, { d: 'M' + n.px + ' ' + y1 + 'L' + (c.px - hw) + ' ' + y2 + 'H' + (c.px + hw) + 'Z', fill: V.tint(hot ? 'c1' : 'viz-axis', 12) }), under); }
          else V.el('path', Object.assign(a, { d: 'M' + n.px + ' ' + y1 + 'L' + c.px + ' ' + y2 }), under);
        });
        if (n.word == null) return;
        var g = V.el('g', { class: 'k-lang-tree__leaf' + (lit(n) ? '' : ' is-out'), lang: d.lang || null }, over), hw2 = size(n) / 2;
        if (on && lit(n)) V.el('rect', { x: n.px - hw2 - 1, y: n.py - 13, width: hw2 * 2 + 2, height: 26, rx: 6, fill: V.tint('c1', 18) }, g);
        label(g, n.px, n.py, n.word, n.wordSub);
      });
      t.nodes.forEach(function (n, i) {
        var g = V.el('g', { class: 'k-lang-tree__node' + (on === n ? ' is-on' : '') + (lit(n) ? '' : ' is-out'), 'data-i': i }, over), hw = Math.max(17, size(n) / 2 + 4);
        V.el('rect', { x: n.px - hw, y: n.py - 13, width: hw * 2, height: 26, rx: 13 }, g);
        label(g, n.px, n.py, n.label, n.sub);
        f.hot(g, { label: n.label + (name(n.label, d.names) ? ', ' + name(n.label, d.names) : '') + ': ' + P.text(n), pressed: on === n, x: n.px, y: n.py, w: hw * 2, h: 26, on: function () { cur = cur === n ? null : n; paint(); } });
        if (had === n) g.focus({ preventScroll: true });
      });
      /* Mũi tên di chuyển: từ dấu vết vòng xuống dưới rồi lên chân từ đã dời */
      t.moves.forEach(function (m, i) {
        var a = m[0], b = P.leaves(m[1])[0], x1 = a.px, y1 = a.py + 14, x2 = b.px, y2 = b.py + 16, low = Math.min(H - 6, Math.max(y1, y2) + 20 + i * 13);
        V.el('path', { d: 'M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + (low + 6) + ' ' + (x1 - 16) + ' ' + low + ' ' + (x1 - 34) + ' ' + low + 'H' + Math.min(x1 - 34, x2 + 28) + 'C' + (x2 + 8) + ' ' + low + ' ' + x2 + ' ' + (low - 10) + ' ' + x2 + ' ' + y2, fill: 'none', stroke: V.css('c2'), 'stroke-width': 1.8, 'stroke-dasharray': '5 4', class: 'k-dash-flow', 'marker-end': V.arrow(svg, { color: 'c2', size: 7 }) }, under);
      });
      box.scrollLeft = left; info.show(on ? on.fact : null);
    }
    function label(g, x, y, s, sub) {
      var t = V.text(g, x, y + 5, s, { 'text-anchor': 'middle' });
      if (sub) V.el('tspan', { text: sub, dy: 4, class: 'k-lang-tree__sub' }, t);
    }
    f.draw(function (w) { W = w; paint(); }, { max: 900 });
  });
});
