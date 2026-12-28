/* viz-circuit — mua bán chỉ chuyển giá trị từ túi này sang túi kia (tổng luôn 75); thêm sản xuất thì tổng tăng từ 160 lên 200, ở đúng một bước.
   Giả định của hình: chỉ lao động thêm giá trị mới. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-circuit');
  if (!fig) return;
  var V = Kit.viz, P = window.PoliticalFigures(Kit), $ = P.money, C = P.color;
  var T = P.vi ? {
    mode: 'Tình huống', trade: 'Chỉ mua bán', make: 'Mua bán và sản xuất', price: 'Giá bán', ten: 'Ai cũng bán đắt thêm 10%', back: 'Lùi', next: 'Tiếp', step: 'Bước',
    before: 'Trước', after: 'Sau', buyer: 'Người mua', total: 'tổng', cash: 'tiền', shirt: 'áo', cloth: 'vải',
    sells: 'An bán áo', buys: 'An mua vải', gets: 'thu', pays: 'trả', worth: 'trị giá', anGain: 'An được', buyerGain: 'Người mua được', asSeller: 'Khi bán', asBuyer: 'Khi mua', change: 'Tổng thay đổi',
    now: 'Giá trị hiện có', since: 'Tăng so với đầu', nodes: ['T', 'H', 'SX', 'H′', 'T′'],
    circ: 'lưu thông', prod: 'sản xuất',
    c: 'c', v: 'v', s: 'm'
  } : {
    mode: 'Situation', trade: 'Only trade', make: 'Trade plus production', price: 'Selling price', ten: 'Everyone charges 10% more', back: 'Back', next: 'Next', step: 'Step',
    before: 'Before', after: 'After', buyer: 'Buyer', total: 'total', cash: 'cash', shirt: 'shirt', cloth: 'cloth',
    sells: 'An sells a shirt', buys: 'An buys cloth', gets: 'gets', pays: 'pays', worth: 'worth', anGain: 'An’s gain', buyerGain: 'Buyer’s gain', asSeller: 'As seller', asBuyer: 'As buyer', change: 'Total change',
    now: 'Value now', since: 'Change since start', nodes: ['M', 'C', 'P', 'C′', 'M′'],
    circ: 'circulation', prod: 'production',
    c: 'c', v: 'v', s: 's'
  };
  /* Tên các phần, các bước: ở trường texts của khối viz. */
  ['value', 'start', 'fresh', 'goods', 'power', 'surplus', 'wage', 'shirts', 'chart-trade', 'chart-make'].forEach(function (k) { T[k] = V.ui.text(fig, k).textContent; });
  T.names = [1, 2, 3, 4, 5].map(function (i) { return V.ui.text(fig, 'name-' + i).textContent; });
  var mode = 'trade', price = 30, ten = false, step = 1, grown = 40, H = 218, run = 0;
  function signed(v) { return (v > 0 ? '+' : '') + $(v); }

  var tabs = V.ui.btns([{ label: T.trade, act: 'trade', pressed: true }, { label: T.make, act: 'make', pressed: false }]);
  tabs.className = 'k-btn-group'; tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', T.mode);
  var range = V.ui.range({ label: T.price, output: $(30), min: 15, max: 35, step: 1, value: 30, attrs: { 'data-p': '' } });
  var tenBtn = Kit.h('div', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label', 'aria-hidden': 'true' }, '\u00a0'), V.ui.btns([{ label: T.ten, act: 'ten', pressed: false }])]);
  var where = Kit.h('output', null, ''), steps = Kit.h('div', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, [Kit.h('span', null, ''), where]), V.ui.btns([{ label: T.back, act: 'back' }, { label: T.next, act: 'next' }])]);
  var controls = V.ui.controls([range, tenBtn, steps]), reads = V.ui.readouts([['a', T.anGain], ['b', T.buyerGain], ['c', T.change]]);
  var keys = ['trade-gain', 'trade-loss', 'trade-even', 'ten-percent', 'step-1', 'step-2', 'step-3', 'step-4', 'step-5'], note = P.note(fig, keys);
  V.ui(fig, { head: tabs, ui: [controls, reads, note.el] });
  var stage = fig.querySelector('[data-stage]'), act = function (n) { return fig.querySelector('[data-act=' + n + ']'); }, input = fig.querySelector('[data-p]');

  function row(svg, w, y, name, right, segs, k, left2, right2) {
    V.text(svg, 0, y, name, { class: 'k-t-strong' });
    V.text(svg, w, y, right, { 'text-anchor': 'end' });
    P.bar(svg, { x: 0, y: y + 9, h: 36, k: k, segs: segs });
    V.text(svg, 0, y + 62, left2, { class: 'k-t-muted' });
    if (right2) V.text(svg, w, y + 62, right2, { 'text-anchor': 'end', class: 'k-t-muted' });
  }
  function drawTrade(svg, w) {
    if (ten) {
      var kt = w / 27.5;
      row(svg, w, 20, T.sells, T.gets + ' ' + $(27.5), [{ v: 25, color: C.v, text: T.shirt + ' ' + T.worth + ' ' + $(25) }, { v: 2.5, color: C.s, text: '+' }], kt, signed(2.5));
      row(svg, w, 120, T.buys, T.pays + ' ' + $(27.5), [{ v: 25, color: C.c, text: T.cloth + ' ' + T.worth + ' ' + $(25) }, { v: 2.5, color: C.s, open: true, text: '−' }], kt, signed(-2.5));
      return;
    }
    var k = w / 75, d = price - 25, all = T.total + ' ' + $(75);
    row(svg, w, 20, T.before, all, [{ v: 25, color: C.v, text: 'An ' + $(25) }, { v: 50, color: C.c, text: T.buyer + ' ' + $(50) }], k, T.shirt + ' ' + $(25), T.cash + ' ' + $(50));
    var moved = { v: Math.abs(d), color: C.s };
    row(svg, w, 120, T.after, all, d >= 0 ? [{ v: 25, color: C.v, text: 'An ' + $(price) }, moved, { v: 50 - d, color: C.c, text: T.buyer + ' ' + $(75 - price) }]
      : [{ v: price, color: C.v, text: 'An ' + $(price) }, moved, { v: 50, color: C.c, text: T.buyer + ' ' + $(75 - price) }], k, T.cash + ' ' + $(price), T.shirt + ' ' + $(25) + ' + ' + T.cash + ' ' + $(50 - price));
    if (d) V.text(svg, (25 + d / 2) * k, 182, $(Math.abs(d)), { 'text-anchor': 'middle', class: 'k-t-strong k-t-c', style: '--c: var(--c2)' });      // phần giá trị vừa đổi chủ
    V.el('line', { x1: 25 * k, x2: 25 * k, y1: 68, y2: 126, style: { stroke: V.css('viz-ink') }, 'stroke-width': 1.25, 'stroke-dasharray': '4 3' }, svg);
  }
  function drawMake(svg, w) {
    var R = 17, gap = (w - 2 * R - 4) / 4, X = function (i) { return R + 2 + i * gap; }, y = 22;
    [0, 1, 2, 3].forEach(function (i) {
      var circ = i === 0 || i === 3, on = i === 0 ? step === 2 : i === 3 ? step === 5 : step === 3;
      V.vector(svg, X(i), y, X(i + 1), y, { from: R + 3, to: R + 3, width: on ? 2.4 : 1.4, head: 7, color: on ? 'c2' : 'viz-axis', dash: circ ? null : '3 3' });
    });
    T.nodes.forEach(function (n, i) {
      var on = i + 1 === step;
      V.el('circle', { cx: X(i), cy: y, r: R, class: 'k-node', style: on ? { fill: V.tint('c2', 24), stroke: V.css('c2'), strokeWidth: 2.4 } : null }, svg);
      V.text(svg, X(i), y + 4.5, n, { 'text-anchor': 'middle', class: on ? 'k-t-strong' : null });
    });
    [[.5, T.circ, step === 2], [2, T.prod, step === 3], [3.5, T.circ, step === 5]].forEach(function (l) {
      V.text(svg, X(l[0]), y + 37, l[1], { 'text-anchor': 'middle', class: l[2] ? 'k-t-strong' : 'k-t-muted' });
    });
    var k = w / 200, by = 106, now = step < 3 ? 160 : step === 3 ? 120 + grown : 200;
    V.text(svg, 0, by - 11, T.value, { class: 'k-t-strong' });
    V.text(svg, w, by - 11, $(Math.round(now)), { 'text-anchor': 'end', class: 'k-t-strong' });
    var segs = step === 1 ? [{ v: 160, color: 'viz-mute', text: T.cash + ' ' + $(160) }]
      : step === 5 ? [{ v: 160, color: 'viz-mute', text: T.cash + ' ' + $(160) }, { v: 40, color: C.s, text: '+' + $(40) }]
      : [{ v: 120, color: C.c, text: 'c ' + $(120) }, { v: 40, color: C.v, text: 'v ' + $(40) }].concat(step === 2 ? [] : [{ v: step === 3 ? grown - 40 : 40, color: C.s, text: T.s + ' ' + $(40) }]);
    P.bar(svg, { x: 0, y: by, h: 40, k: k, segs: segs });
    V.el('line', { x1: 160 * k, x2: 160 * k, y1: by - 6, y2: by + 50, style: { stroke: V.css('viz-ink') }, 'stroke-width': 1.25, 'stroke-dasharray': '4 3' }, svg);
    if (step === 3) {
      V.el('path', { d: 'M' + 120 * k + ',' + (by + 50) + 'v6H' + (w - 1) + 'v-6', fill: 'none', style: { stroke: V.css('viz-ink') }, 'stroke-width': 1.25 }, svg);
      V.text(svg, w, by + 73, T.fresh + ' ' + $(80), { 'text-anchor': 'end', class: 'k-t-strong' });
    } else {
      V.text(svg, 160 * k - 5, by + 60, T.start + ' ' + $(160), { 'text-anchor': 'end', class: 'k-t-muted' });
      if (step === 4) {
        [1, 2, 3, 4, 5, 6, 7].forEach(function (i) { V.el('line', { x1: i * 25 * k, x2: i * 25 * k, y1: by + 33, y2: by + 40, style: { stroke: V.css('viz-ink') }, 'stroke-width': 1.25 }, svg); });
        V.text(svg, 0, by + 60, T.shirts + ' × ' + $(25), { class: 'k-t-muted' });
      }
    }
    if (step > 1 && step < 5) P.names(svg, by + 94, w, [{ color: C.c, name: T.goods, sym: T.c, value: $(120) }, { color: C.v, name: step === 2 ? T.power : T.wage, sym: T.v, value: $(40) }].concat(step > 2 ? [{ color: C.s, name: T.surplus, sym: T.s, value: $(40) }] : []));
  }
  function draw() {
    V.clear(stage);
    var w = V.innerW(stage, 260, 860), svg = V.svg(stage, { w: w, h: H, label: T['chart-' + mode] });
    (mode === 'trade' ? drawTrade : drawMake)(svg, w);
  }
  function set(k, t, v) { var d = reads.querySelector('[data-k=' + k + ']'); d.parentNode.style.display = t == null ? 'none' : ''; if (t != null) { d.previousSibling.textContent = t; d.textContent = v; } }
  function paint() {
    var trade = mode === 'trade', d = price - 25;
    act('trade').setAttribute('aria-pressed', String(trade)); act('make').setAttribute('aria-pressed', String(!trade));
    range.style.display = tenBtn.style.display = trade ? '' : 'none'; steps.style.display = trade ? 'none' : '';
    act('ten').setAttribute('aria-pressed', String(ten)); input.disabled = ten;
    steps.querySelector('.k-control__label > span').textContent = T.nodes[step - 1] + ' · ' + T.names[step - 1];
    where.textContent = T.step + ' ' + step + ' / 5';
    [['back', step === 1], ['next', step === 5]].forEach(function (b) { if (b[1]) act(b[0]).setAttribute('aria-disabled', 'true'); else act(b[0]).removeAttribute('aria-disabled'); });
    if (trade) {
      set('a', ten ? T.asSeller : T.anGain, signed(ten ? 2.5 : d)); set('b', ten ? T.asBuyer : T.buyerGain, signed(ten ? -2.5 : -d)); set('c', T.change, $(0));
    } else { set('a', T.now, $(step < 3 ? 160 : 200)); set('b', T.since, signed(step < 3 ? 0 : 40)); set('c', null); }
    note.show(trade ? (ten ? 'ten-percent' : d > 0 ? 'trade-gain' : d < 0 ? 'trade-loss' : 'trade-even') : 'step-' + step);
    draw();
  }
  function go(n) {
    if (n < 1 || n > 5) return;
    var grow = step === 2 && n === 3, me = ++run;
    step = n; grown = grow && !V.reduced ? 40 : 80; paint();
    if (grow) V.tween(40, 80, 900, function (v) { if (me === run) { grown = v; draw(); } });
  }
  act('trade').addEventListener('click', function () { mode = 'trade'; run++; paint(); });
  act('make').addEventListener('click', function () { mode = 'make'; run++; grown = 80; paint(); });
  act('ten').addEventListener('click', function () { ten = !ten; paint(); });
  act('back').addEventListener('click', function () { go(step - 1); });
  act('next').addEventListener('click', function () { go(step + 1); });
  V.bind(input, function (v) { price = v; paint(); }, { fmt: $ });
  V.onResize(stage, draw);
  /* Đổi tình huống, đổi bước: khung giữ chiều cao lớn nhất. */
  V.hold([controls, reads], function (snap) {
    var old = [mode, ten, step, price];
    [['trade', false, 1, 15], ['trade', false, 1, 35], ['trade', true, 1], ['make', false, 1], ['make', false, 3], ['make', false, 5]].forEach(function (s) { mode = s[0]; ten = s[1]; step = s[2]; price = s[3] || old[3]; paint(); snap(); });
    mode = old[0]; ten = old[1]; step = old[2]; price = old[3]; paint();
  });
  note.hold();
});
