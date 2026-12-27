/* Hình viz-dlog: tìm a từ g^a mod p thật, bằng thử lần lượt và baby-step giant-step; so với số phép nhân của Alice. Thanh trên thang log2. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-dlog');
  if (!fig) return;
  var P = [[1019, 2], [32749, 2], [1000003, 2], [15485863, 6]], at = 2, a = 0, res = null, rnd = V.rng(5), stage = fig.querySelector('[data-stage]');      // g là phần tử sinh
  /* p < 2^24 nên tích hai số nhỏ hơn 2^48, vẫn đúng với số thực 53 bit. */
  function pow(g, e, p) { var r = 1; while (e) { if (e % 2) r = r * g % p; g = g * g % p; e = Math.floor(e / 2); } return r; }
  function mults(e) { var s = e.toString(2); return s.length - 1 + s.replace(/0/g, '').length - 1; }
  function solve() {
    var p = P[at][0], g = P[at][1], A = pow(g, a, p), v = g, i = 1;
    while (v !== A) { v = v * g % p; i++; }
    var m = Math.ceil(Math.sqrt(p - 1)), baby = new Map(), steps = 0, j;
    for (v = 1, j = 0; j < m; j++, steps++) { baby.set(v, j); v = v * g % p; }
    var back = pow(g, (p - 1 - m % (p - 1)), p), y = A, k = 0;
    while (!baby.has(y)) { y = y * back % p; k++; steps++; }
    res = { A: A, brute: i, bsgs: steps, found: k * m + baby.get(y), alice: mults(a) };
  }
  function fresh(r) { a = 2 + Math.floor(r() * (P[at][0] - 3)); solve(); draw(); }
  var pick = h('select', { class: 'k-select', 'data-p': '' }, P.map(function (q, i) { return h('option', i === at ? { value: i, selected: '' } : { value: i }, 'p = ' + V.fmt(q[0], 0)); }));
  V.ui(fig, {
    head: V.ui.btns([{ label: 'New secret', act: 'new' }]),
    ui: [V.ui.controls([h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, 'Prime'), pick])]),
      V.ui.readouts([['pub', 'Eve sees'], ['sec', 'Alice’s secret a'], ['got', 'Eve finds']])]
  });
  function draw() {
    V.clear(stage);
    var W = V.innerW(stage), rows = [['Alice computes A', res.alice, 'multiplications'], ['Eve, baby-step giant-step', res.bsgs, 'steps'], ['Eve, one by one', res.brute, 'steps']];
    var svg = V.svg(stage, { w: W, h: 210, minFont: true, label: fig.querySelector('.k-viz__title').lastChild.textContent }), x = V.linear([0, 24], [0, W - 2]);
    rows.forEach(function (r, i) {
      var y = 16 + i * 58, w = Math.max(3, x(Math.log2(r[1])));
      V.text(svg, 0, y, r[0], { class: 'k-t-strong' });
      V.text(svg, W, y, V.fmt(r[1], 0) + ' ' + r[2], { 'text-anchor': 'end' });
      V.el('rect', { x: 0, y: y + 10, width: W, height: 16, rx: 4, fill: V.css('viz-grid'), 'fill-opacity': .5 }, svg);
      V.el('rect', { x: 0, y: y + 10, width: w, height: 16, rx: 4, fill: V.css(i === 2 ? 'c2' : i ? 'c1' : 'viz-3') }, svg);
    });
    [0, 8, 16, 24].forEach(function (t) { V.text(svg, x(t), 196, ['1', '256', '65,536', '16.8 M'][t / 8], { class: 'k-t-muted', 'text-anchor': t === 0 ? 'start' : t === 24 ? 'end' : 'middle' }); });
    fig.querySelector('[data-k=pub]').textContent = 'g = ' + P[at][1] + ', A = ' + V.fmt(res.A, 0);
    fig.querySelector('[data-k=sec]').textContent = V.fmt(a, 0);
    fig.querySelector('[data-k=got]').textContent = V.fmt(res.found, 0);
  }
  fresh(rnd);
  V.onResize(stage, draw);
  V.hold(fig.querySelector('.k-readouts'), { pub: 'g = 2, A = 15,485,862', sec: '15,485,862', got: '15,485,862' });
  pick.addEventListener('change', function () { at = +pick.value; fresh(Math.random); });
  fig.querySelector('[data-act=new]').addEventListener('click', function () { fresh(Math.random); });
});
