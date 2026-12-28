/* viz-profit-rate — tỷ suất lợi nhuận p′ = e / (1 + q), q = c/v, e = tỷ suất giá trị thặng dư.
   Năm điểm rỗng là bảng của Marx (Capital III, ch. 13): v = 100, s = 100, c = 50, 100, 200, 300, 400. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-profit-rate');
  if (!fig) return;
  var V = Kit.viz, P = window.PoliticalFigures(Kit), $ = P.money;
  var T = P.vi ? {
    q: 'Cấu tạo hữu cơ c/v', e: 'Tỷ suất giá trị thặng dư', buy: 'Ai cũng mua máy', yield: '…và lao động sinh lợi hơn', reset: 'Đặt lại', rate: 'Tỷ suất lợi nhuận', on: 'Thặng dư trên ' + $(160), sv: 'm/v',
    y: 'tỷ suất lợi nhuận (%)', x: 'cấu tạo hữu cơ c/v', now: 'đường ở m/v đang chọn', base: 'm/v = 100%', marx: 'Số của Marx', line: 'mức ban đầu 25%'
  } : {
    q: 'Organic composition c/v', e: 'Rate of surplus value', buy: 'Everyone buys the machine', yield: '…and labour yields more', reset: 'Reset', rate: 'Rate of profit', on: 'Surplus on ' + $(160), sv: 's/v',
    y: 'rate of profit (%)', x: 'organic composition c/v', now: 'curve at the chosen s/v', base: 's/v = 100%', marx: 'Marx’s own figures', line: 'starting level 25%'
  };
  var q = 3, e = 100, ready = false, CASES = { buy: [6, 100], yield: [6, 175] };
  var btns = V.ui.btns([{ label: T.buy, act: 'buy', pressed: false }, { label: T.yield, act: 'yield', pressed: false }]);
  var reads = V.ui.readouts([['q', 'c/v'], ['e', T.sv], ['p', T.rate], ['on', T.on]]);
  V.ui(fig, {
    head: V.ui.btns([{ label: T.reset, act: 'reset', ghost: true }]),
    ui: [btns, V.ui.controls([V.ui.range({ label: T.q, min: .5, max: 8, step: .5, value: 3, attrs: { 'data-q': '' } }), V.ui.range({ label: T.e, min: 50, max: 300, step: 25, value: 100, attrs: { 'data-e': '' } })]), reads]
  });
  var stage = fig.querySelector('[data-stage]');
  function rate(x, k) { return k / (1 + x); }

  function draw() {
    if (!ready) return;
    var p = rate(q, e), top = Math.max(100, Math.ceil(rate(.5, e) / 50 - 1e-9) * 50);
    V.clear(stage);
    var w = V.innerW(stage, 260, 860), svg = V.svg(stage, { w: w, h: 310, label: V.ui.text(fig, 'chart').textContent }), F = V.frame(svg, { m: { l: 46, r: 14, t: 14, b: 42 } });
    var x = V.linear([0, 8.5], [F.x0, F.x1]), y = V.linear([0, top], [F.y0, F.y1]);
    V.axes(svg, { x: x, y: y, frame: F, xLabel: T.x, yLabel: T.y, xTicks: [0, 1, 2, 3, 4, 5, 6, 7, 8], yTicks: top > 100 ? V.range(top / 50 + 1).map(function (i) { return i * 50; }) : [0, 25, 50, 75, 100] });
    var curve = function (k) { return V.fn(function (t) { return rate(t, k); }, [.5, 8.5]); }, now = curve(e), base = curve(100);
    V.refLine(svg, 25, { y: y, frame: F });
    if (e !== 100) V.line(svg, base, { x: x, y: y, color: 'viz-2', width: 2 });
    V.line(svg, now, { x: x, y: y, color: 'c1', width: 2.5 });
    [.5, 1, 2, 3, 4].forEach(function (t) { V.marker(svg, 'ring', x(t), y(rate(t, 100)), { r: 4.5, color: 'viz-5' }); });
    V.marker(svg, 'dot', x(q), y(p), { r: 6.5, color: 'c2', halo: true });
    V.labels(svg, [{ key: 'p', x: x(q), y: y(p), r: 8, text: p.toFixed(1) + '%', color: 'c2', prefer: ['ne', 'n', 'nw'] }], { box: F, segs: V.segs(now, x, y, 4).concat(V.segs(base, x, y, 4), [[F.x0, y(25), F.x1, y(25), 2]]) });
    V.legend(stage, [{ label: T.now, kind: 'line' }, { label: T.base, kind: 'line', color: 'viz-2' }, { label: T.marx, kind: 'ring', color: 'viz-5' }, { label: T.line, kind: 'dash', color: 'viz-ink' }]);
    var set = function (k, t) { reads.querySelector('[data-k=' + k + ']').textContent = t; };
    set('q', V.fmt(q)); set('e', e + '%'); set('p', p.toFixed(1) + '%'); set('on', '$' + (1.6 * p).toFixed(2));
    ['buy', 'yield'].forEach(function (k) { btns.querySelector('[data-act=' + k + ']').setAttribute('aria-pressed', String(q === CASES[k][0] && e === CASES[k][1])); });
  }
  var a = V.bind(fig.querySelector('[data-q]'), function (v) { q = v; draw(); }, { fmt: function (v) { return V.fmt(v); } });
  var b = V.bind(fig.querySelector('[data-e]'), function (v) { e = v; draw(); }, { fmt: function (v) { return v + '%'; } });
  function pick(c) { ready = false; a.set(c[0]); b.set(c[1]); ready = true; draw(); }
  btns.querySelector('[data-act=buy]').addEventListener('click', function () { pick(CASES.buy); });
  btns.querySelector('[data-act=yield]').addEventListener('click', function () { pick(CASES.yield); });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { pick([3, 100]); });
  ready = true; draw();
  V.onResize(stage, draw);
  V.hold(reads, { q: '7.5', e: '300%', p: '200.0%', on: $(320.01) });
});
