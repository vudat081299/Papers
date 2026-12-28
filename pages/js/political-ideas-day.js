/* viz-day — ngày làm H giờ chia thành thời gian tất yếu n = 4 / g và thời gian thặng dư H − n. 1 giờ tạo 10 $ giá trị mới, dùng 15 $ nguyên liệu và máy. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-day');
  if (!fig) return;
  var V = Kit.viz, P = window.PoliticalFigures(Kit), $ = P.money, C = P.color;
  var T = P.vi ? {
    day: 'Độ dài ngày làm', base: 'Gốc', abs: 'Tuyệt đối', rel: 'Tương đối', reset: 'Đặt lại', presets: 'Trường hợp',
    need: 'Tất yếu', extra: 'Thặng dư', wage: 'Tiền công', surplus: 'Giá trị thặng dư', rate: 'Tỷ suất m′', needT: 'Thời gian tất yếu', extraT: 'Thời gian thặng dư', ghost: 'Ngày gốc', product: 'Giá trị sản phẩm trong ngày',
    c: 'Tư bản bất biến', v: 'Tư bản khả biến', s: 'Giá trị thặng dư', sym: 'm', h: 'giờ'
  } : {
    day: 'Length of the day', base: 'Base', abs: 'Absolute', rel: 'Relative', reset: 'Reset', presets: 'Cases',
    need: 'Necessary', extra: 'Surplus', wage: 'Wage', surplus: 'Surplus value', rate: 'Rate s′', needT: 'Necessary time', extraT: 'Surplus time', ghost: 'Base day', product: 'Value of the day’s product',
    c: 'Constant capital', v: 'Variable capital', s: 'Surplus value', sym: 's', h: 'h'
  };
  var CASES = { base: [8, 1], abs: [10, 1], rel: [8, 2] }, day = 8, g = 1, ready = false;
  function word(k) { return V.ui.text(fig, k).textContent; }
  function hours(v) { return V.fmt(+v.toFixed(2)) + ' ' + T.h; }

  var presets = Kit.h('div', { class: 'k-btn-group', role: 'group', 'aria-label': T.presets }, ['base', 'abs', 'rel'].map(function (k) {
    return Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-case': k, 'aria-pressed': 'false', onclick: function () { pick(k); } }, T[k]);
  }));
  var reads = V.ui.readouts([['need', T.need], ['extra', T.extra], ['wage', T.wage], ['s', T.surplus], ['rate', T.rate]]), note = P.note(fig, ['base', 'no-surplus', 'longer', 'shorter', 'cheaper', 'both']);
  V.ui(fig, {
    head: [Kit.h('div', { class: 'k-btns' }, [presets, Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', 'data-act': 'reset', onclick: function () { pick('base'); } }, T.reset)])],
    ui: [V.ui.controls([V.ui.range({ label: T.day, min: 4, max: 12, step: .5, value: 8, attrs: { 'data-h': '' } }), V.ui.range({ label: word('productivity'), min: 1, max: 2, step: .25, value: 1, attrs: { 'data-g': '' } })]), reads, note.el]
  });
  var stage = fig.querySelector('[data-stage]');

  function draw() {
    if (!ready) return;
    var n = 4 / g, v = 10 * n, c = 15 * day, s = 10 * day - v;
    V.clear(stage);
    var w = V.innerW(stage, 260, 860), svg = V.svg(stage, { w: w, h: 252, label: word('chart') });
    var GAP = 3, cell = Math.floor((w + GAP) / 12) - GAP, U = cell + GAP, y = 28, h = 38;
    var X = function (t) { var i = Math.min(11, Math.floor(t)); return t >= 12 ? 12 * U - GAP : i * U + (t - i) * cell; };
    V.text(svg, 0, 16, T.needT + ' ' + hours(n), { class: 'k-t-strong' });
    function part(i, a, b, color) {      // phần [a, b] rơi vào giờ thứ i
      var lo = Math.max(a, i), hi = Math.min(b, i + 1);
      if (hi - lo < 1e-6) return;
      V.el('rect', { x: i * U + (lo - i) * cell, y: y, width: (hi - lo) * cell, height: h, style: { fill: V.tint(color, 46) } }, clip);
    }
    for (var i = 0; i < 12; i++) {
      V.el('rect', { x: i * U, y: y, width: cell, height: h, rx: 4, style: { fill: V.css('viz-grid') } }, svg);
      var clip = V.clip(svg, { x: i * U, y: y, width: cell, height: h }, svg, 4);
      part(i, 0, n, C.v); part(i, n, day, C.s);
      V.text(svg, i * U + cell / 2, y + h / 2 + 4, String(i + 1), { 'text-anchor': 'middle', class: i < day ? 'k-t-strong' : 'k-t-muted' });
    }
    V.text(svg, Math.min(X(n), w - 150), y + h + 17, T.extraT + ' ' + hours(day - n), { class: 'k-t-strong' });
    /* Ngày gốc 8 giờ, tất yếu 4 giờ: thước so, luôn đứng yên. */
    var gy = 108;
    V.text(svg, 0, gy - 5, T.ghost, { class: 'k-t-muted' });
    [[0, 4, C.v], [4, 8, C.s]].forEach(function (r) { V.el('rect', { x: r[0] * U + .75, y: gy, width: (r[1] - r[0]) * U - GAP - 1.5, height: 12, rx: 3, fill: 'none', style: { stroke: V.css(r[2]) }, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, svg); });

    V.text(svg, 0, 156, T.product + ': ' + $(c + v + s), { class: 'k-t-strong' });
    P.bar(svg, { x: 0, y: 165, h: 32, k: (12 * U - GAP) / 300, segs: [{ v: c, color: C.c, text: 'c' }, { v: v, color: C.v, text: 'v' }, { v: s, color: C.s, text: T.sym }] });
    P.names(svg, 221, w, [{ color: C.c, sym: 'c', name: T.c, value: $(c) }, { color: C.v, sym: 'v', name: T.v, value: $(v) }, { color: C.s, sym: T.sym, name: T.s, value: $(s) }]);
    Kit.snap(svg, U);

    var set = function (k, t) { reads.querySelector('[data-k=' + k + ']').textContent = t; };
    set('need', hours(n)); set('extra', hours(day - n)); set('wage', $(v)); set('s', $(s)); set('rate', Math.round(s / v * 100) + '%');
    Kit.$$('[data-case]', fig).forEach(function (b) { var q = CASES[b.getAttribute('data-case')]; b.setAttribute('aria-pressed', String(q[0] === day && q[1] === g)); });
    note.show(day - n < 1e-6 ? 'no-surplus' : day === 8 ? (g === 1 ? 'base' : 'cheaper') : g === 1 ? (day > 8 ? 'longer' : 'shorter') : 'both');
  }
  var a = V.bind(fig.querySelector('[data-h]'), function (v) { day = v; draw(); }, { fmt: hours });
  var b = V.bind(fig.querySelector('[data-g]'), function (v) { g = v; draw(); }, { fmt: function (v) { return '×' + v.toFixed(2); } });
  function pick(k) { ready = false; a.set(CASES[k][0]); b.set(CASES[k][1]); ready = true; draw(); }
  ready = true; draw();
  V.onResize(stage, draw);
  V.hold(reads, { need: hours(2.667), extra: hours(9.333), wage: $(26.67), s: $(93.33), rate: '500%' });
  note.hold();
});
