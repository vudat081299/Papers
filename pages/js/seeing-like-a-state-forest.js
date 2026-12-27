/* Seeing Like a State — hai khu rừng nhìn từ trên xuống: bên trái cây to nhỏ khác loài, có bụi; bên phải 16 cây giống hệt xếp lưới 4 × 4. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('fig-forest');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]');
  /* [x, y, bán kính] trên khung 164 × 150. */
  var BUSH = [[22, 132, 6], [64, 66, 5], [142, 30, 6], [110, 134, 5], [50, 22, 4], [96, 90, 4], [144, 104, 5]];
  var WILD = [[30, 34, 20], [88, 24, 12], [130, 62, 22], [36, 96, 15], [80, 122, 18], [140, 132, 9], [70, 74, 8]];
  var GRID = V.range(16).map(function (i) { return [28 + 36 * (i % 4), 24 + 34 * Math.floor(i / 4), 12]; });
  function words(key) { return V.ui.text(fig, key).textContent; }
  function panel(name, trees, bushes, head, see, more) {
    var box = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, name)]);
    var svg = V.svg(box, { w: 164, h: 150, label: name });
    V.el('rect', { class: 'k-vcard', x: .5, y: .5, width: 163, height: 149, rx: 8 }, svg);
    bushes.forEach(function (c) { V.el('circle', { cx: c[0], cy: c[1], r: c[2], fill: 'var(--viz-grid)', stroke: 'var(--viz-axis)' }, svg); });
    trees.forEach(function (c) { V.el('circle', { cx: c[0], cy: c[1], r: c[2], fill: 'var(--viz-1)', stroke: 'var(--c1)', 'stroke-width': 1.25 }, svg); });
    var note = Kit.h('p', { style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm); line-height: 1.5' }, [Kit.h('b', null, words(head)), ' ' + words(see)]);
    more.forEach(function (t) { note.append(Kit.h('br'), Kit.h('b', null, t)); });
    box.appendChild(note);
    return box;
  }
  stage.appendChild(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 140px' }, [
    panel('Rừng tự nhiên', WILD, BUSH, 'l0', 'l1', []),
    panel('Rừng tính toán', GRID, [], 'r0', 'r1', ['Vòng 1: lãi lớn', '2–3 thế hệ sau: mất 20–30% gỗ'])
  ]));
});
