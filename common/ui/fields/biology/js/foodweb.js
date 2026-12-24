/* fields/biology/js/foodweb.js — lưới thức ăn; mũi tên đi từ con mồi tới kẻ ăn (chiều năng lượng). Bấm một loài: sáng thức ăn, kẻ ăn nó, và loài chỉ sống nhờ nó. figure.k-viz.k-bio-foodweb.
   JSON: { "levels": [{ "name": "Producers", "species": ["Grass", { "name": "Clover", "text": "…" }] }, …]  từ dưới lên,
           "eats": { "Rabbit": ["Grass", "Clover"], … } } */
Kit.define('bio-foodweb', function (Kit) {
  'use strict';
  var V = Kit.viz;
  return Kit.dataFigure.module('k-bio-foodweb', function (f) {
    var d = f.data, eats = d.eats || {}, all = [], cur = null, links = [];
    f.need((d.levels || []).length > 1, '"levels" cần ít nhất hai bậc, từ dưới lên.');
    d.levels.forEach(function (l, i) { l.items = (l.species || []).map(function (s) { s = typeof s === 'string' ? { name: s } : s; var o = { name: s.name, text: s.text, level: i }; all.push(o); return o; }); });
    function get(name) { var o = all.filter(function (s) { return s.name === name; })[0]; f.need(o, '"eats" nhắc tới "' + name + '" không có trong "levels".'); return o; }
    all.forEach(function (s) { s.food = []; s.by = []; });
    Object.keys(eats).forEach(function (k) { eats[k].forEach(function (m) { var a = get(m), b = get(k); b.food.push(a); a.by.push(b); if (a !== b) links.push({ a: a, b: b }); }); });      // ăn thịt đồng loại: chỉ ghi ở phần chữ
    function names(l) { return l.map(function (s) { return s.name; }).join(', '); }
    all.forEach(function (s) { s.only = s.by.filter(function (b) { return b.food.length === 1; }); });
    var info = f.info(all.map(function (s) {
      return { title: s.name, tag: d.levels[s.level].name, text: (s.text ? s.text + ' ' : '') + (s.food.length ? 'Ăn: ' + names(s.food) + '. ' : s.level ? '' : 'Tự tạo chất hữu cơ. ') + (s.by.length ? 'Bị ăn bởi: ' + names(s.by) + '. ' : 'Không loài nào trong lưới ăn nó. ') + (s.only.length ? 'Mất nó, ' + names(s.only) + ' hết thức ăn trong lưới này.' : '') };
    }), 'Bấm một loài. Mũi tên đi từ thức ăn tới kẻ ăn.');
    var svg = V.el('svg', { class: 'k-svg k-bio-web__lines', 'aria-hidden': 'true' }), box = Kit.h('div', { class: 'k-bio-web' });
    d.levels.slice().reverse().forEach(function (l) {
      box.appendChild(Kit.h('div', { class: 'k-bio-web__row', role: 'group', 'aria-label': l.name }, [Kit.h('span', { class: 'k-bio-web__l', lang: 'en' }, l.name), Kit.h('div', { class: 'k-bio-web__in' }, l.items.map(function (s) {
        s.el = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--pill k-bio-web__s', type: 'button', lang: 'en', 'aria-pressed': 'false', onclick: function () { cur = cur === s ? null : s; paint(); } }, s.name);
        return s.el;
      }))]));
    });
    f.stage.appendChild(box); box.prepend(svg);
    f.stage.appendChild(Kit.h('ul', { class: 'k-legend k-legend--stage k-legend--center', lang: 'en' }, [['viz-4', 'its food'], ['viz-hot', 'eats it']].map(function (k) { return Kit.h('li', null, [Kit.h('i', { class: 'k-swatch k-swatch--line', style: '--c: var(--' + k[0] + ')', 'aria-hidden': 'true' }), k[1]]); })));
    V.ui(f.fig, { ui: info });
    links.forEach(function (l) { l.g = V.el('g', { class: 'k-bio-web__e' }, svg); l.p = V.el('path', null, l.g); l.h = V.el('path', { class: 'k-bio-web__h', d: 'M-8 -4.5L0 0L-8 4.5Z' }, l.g); });
    function place() {
      var o = box.getBoundingClientRect(); if (!o.width) return;
      svg.setAttribute('viewBox', '0 0 ' + o.width + ' ' + o.height); svg.setAttribute('width', o.width); svg.setAttribute('height', o.height);
      all.forEach(function (s) { var r = s.el.getBoundingClientRect(); s.x = r.left - o.left + r.width / 2; s.y0 = r.top - o.top; s.y1 = r.bottom - o.top; s.w = r.width; });
      function port(list, me, s) { var i = list.slice().sort(function (p, q) { return p.x - q.x; }).indexOf(me), n = list.length, m = Math.min(s.w - 24, (n - 1) * 12); return s.x + (n > 1 ? -m / 2 + m * i / (n - 1) : 0); }
      links.forEach(function (l) {
        if (l.a.y0 < l.b.y1 + 2) {      // thức ăn nằm cùng hàng hoặc cao hơn kẻ ăn: mũi tên đi xuống, vào từ phía trên
          var level = Math.abs(l.a.y0 - l.b.y0) < 2, dir = l.b.x < l.a.x ? -1 : 1, X1 = l.a.x + (level ? dir * l.a.w / 4 : 0), X2 = l.b.x - (level ? dir * l.b.w / 4 : 0), Y1 = level ? l.a.y0 : l.a.y1, Y2 = l.b.y0 - 2, bend = level ? -13 : Math.max(12, (Y2 - Y1) * .5);
          l.p.setAttribute('d', 'M' + X1 + ' ' + Y1 + 'C' + X1 + ' ' + (Y1 + bend) + ' ' + X2 + ' ' + (level ? Y1 + bend : Y2 - bend) + ' ' + X2 + ' ' + (Y2 - 6));
          l.h.setAttribute('transform', 'translate(' + X2 + ' ' + Y2 + ') rotate(90)');
          return;
        }
        var x1 = port(l.a.by, l.b, l.a), x2 = port(l.b.food, l.a, l.b), y1 = l.a.y0, y2 = l.b.y1 + 2, px = x1, py = y1, p = 'M' + x1 + ' ' + y1;
        function to(x, y) { var c = Math.max(14, (py - y) * .5); p += 'C' + px + ' ' + (py - c) + ' ' + x + ' ' + (y + c) + ' ' + x + ' ' + y; px = x; py = y; }
        all.filter(function (s) { return s.y1 < y1 && s.y0 > y2; }).map(function (s) { return s.y0; }).filter(function (y, i, a) { return a.indexOf(y) === i; }).sort(function (a, b) { return b - a; }).forEach(function (y0) {      // mỗi hàng nằm giữa: lách qua khe gần nhất, không chạy sau lưng loài khác
          var row = all.filter(function (s) { return Math.abs(s.y0 - y0) < 2; }).sort(function (a, b) { return a.x - b.x; }), top = row[0].y0, bot = row[0].y1, want = x1 + (x2 - x1) * (y1 - (top + bot) / 2) / (y1 - y2);
          var gaps = row.map(function (s, i) { return [i ? row[i - 1].x + row[i - 1].w / 2 : -4, s.x - s.w / 2]; }).concat([[row[row.length - 1].x + row[row.length - 1].w / 2, o.width + 4]]).filter(function (g) { return g[1] - g[0] >= 8; });
          var best = gaps.map(function (g) { var m = Math.min(9, (g[1] - g[0]) / 2); return Math.max(g[0] + m, Math.min(g[1] - m, want)); }).sort(function (a, b) { return Math.abs(a - want) - Math.abs(b - want); })[0];
          if (best == null) best = want;
          to(best, bot + 2); p += 'V' + (top - 2); py = top - 2;
        });
        to(x2, y2 + 6);
        l.p.setAttribute('d', p);
        l.h.setAttribute('transform', 'translate(' + x2 + ' ' + y2 + ') rotate(-90)');
      });
    }
    function paint() {
      box.classList.toggle('is-picked', !!cur);
      links.forEach(function (l) { l.g.classList.toggle('is-food', l.b === cur); l.g.classList.toggle('is-by', l.a === cur); if (l.a === cur || l.b === cur) svg.appendChild(l.g); });
      all.forEach(function (s) { s.el.setAttribute('aria-pressed', String(s === cur)); s.el.classList.toggle('is-food', !!cur && cur.food.indexOf(s) >= 0); s.el.classList.toggle('is-by', !!cur && cur.by.indexOf(s) >= 0); });
      info.show(cur ? all.indexOf(cur) : null);
    }
    place(); V.onResize(box, place); paint();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  });
});
