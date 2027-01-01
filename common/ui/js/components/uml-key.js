/* components/uml-key.js — chú giải chung của bộ sơ đồ: màu của từng máy, nghĩa của từng nét, từng hình dạng. figure.k-viz.k-uml.k-uml-key.
   JSON: { "machines": [ { "icon": "watch", "name": "Watch", "text"?: "…" } ], "lines"?: [ { "kind", "text" } ], "shapes"?: [ { "kind", "text" } ] }
   kind của lines: now, todo, reply, own, lost, pick; của shapes: act, main, ask, bar, start, end, many. */
Kit.define('uml-key', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, U = Kit.umlBase, KINDS = {
    now: function (s) { U.arrow(s, [[2, 11], [52, 11]]); },
    todo: function (s) { U.arrow(V.el('g', { class: 'k-uml__link is-todo' }, s), [[2, 11], [52, 11]], { todo: true }); },
    reply: function (s) { U.arrow(s, [[2, 11], [52, 11]], { head: 'open' }); },
    own: function (s) { U.head(s, 2, 11, 1, 0, 'own'); U.line(s, [[18, 11], [52, 11]]); },
    lost: function (s) { U.line(s, [[2, 11], [36, 11]]); V.el('path', { d: 'M32,6l10,10m0,-10l-10,10', class: 'k-uml__lost' }, s); },
    pick: function (s) { var g = V.el('g', { class: 'k-uml__link is-picked' }, s); U.arrow(g, [[2, 11], [52, 11]]); U.badge(g, 24, 11, 1, 9); },
    act: function (s) { U.box(s, 9, 2, 36, 18, { r: 6, cls: 'is-act' }); },
    main: function (s) { U.box(s, 9, 2, 36, 18, { r: 6, cls: 'is-main' }); },
    ask: function (s) { V.el('path', { d: 'M8,11L15,2H39L46,11L39,20H15Z', class: 'k-uml__box is-ask' }, s); },
    bar: function (s) { V.el('rect', { x: 6, y: 9, width: 42, height: 5, rx: 2.500, class: 'k-uml__solid' }, s); },
    start: function (s) { V.el('circle', { cx: 27, cy: 11, r: 7.500, class: 'k-uml__solid' }, s); },
    end: function (s) { V.el('circle', { cx: 27, cy: 11, r: 9, class: 'k-uml__ring' }, s); V.el('circle', { cx: 27, cy: 11, r: 5, class: 'k-uml__solid' }, s); },
    many: function (s) { U.text(s, 27, 3, '0..*', { size: 13, bold: true, anchor: 'middle' }); }
  };
  return Kit.dataFigure.module('k-uml-key', function (f) {
    var d = f.data;
    f.fig.classList.add('k-uml');
    f.need(Array.isArray(d.machines) && d.machines.length, '"machines" cần một danh sách.');
    function pic(w, tall, draw) { var s = V.svg(null, { w: w, h: tall, label: '' }); s.removeAttribute('role'); s.removeAttribute('aria-label'); s.setAttribute('aria-hidden', 'true'); s.style.width = w + 'px'; s.classList.add('k-uml__svg'); draw(s); return s; }
    function row(list) {
      return list && h('ul', { class: 'k-uml-key__row' }, list.map(function (l) {
        f.need(KINDS[l.kind], 'Không có ký hiệu "' + l.kind + '".');
        return h('li', { 'data-tone': 'phone' }, [pic(54, 22, KINDS[l.kind]), h('span', null, l.text)]);
      }));
    }
    f.stage.append.apply(f.stage, [h('ul', { class: 'k-uml-key__machines' }, d.machines.map(function (m, i) {
      f.need(U.TONES[m.icon], 'Máy thứ ' + (i + 1) + ': không có hình "' + m.icon + '".');
      return h('li', { 'data-tone': U.TONES[m.icon] }, [pic(40, 40, function (s) { U.tile(s, m.icon, 20, 20, 19); }), h('span', null, [h('b', null, m.name), m.text || null])]);
    })), row(d.lines), row(d.shapes)].filter(Boolean));
  });
});
