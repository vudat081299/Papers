/* Hình "đồng hồ phóng xạ": phần chất mẹ còn lại → số lần chia đôi → tuổi, cho cacbon-14 và urani-238. Lời: khối lab-rad trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('lab-rad');
  if (!fig) return;
  var SOLAR = 4.568e9, NMAX = 10;   // tuổi Hệ Mặt Trời (năm); số chu kỳ trên trục
  var ISO = {
    c14: { name: 'cacbon-14', T: 5730, unit: 'mỗi chu kỳ 5,730 năm', end: 50000, zone: 'young' },
    u238: { name: 'urani-238', T: 4.463e9, unit: 'mỗi chu kỳ 4.46 tỉ năm', end: SOLAR, zone: 'old' }
  };
  function years(y) {
    if (y < 1e4) return V.fmt(Math.round(y / 10) * 10, 0) + ' năm';
    if (y < 1e6) return V.fmt(Math.round(y / 100) * 100, 0) + ' năm';
    if (y < 1e9) return V.fmt(y / 1e6, y < 1e7 ? 2 : 1) + ' triệu năm';
    return V.fmt(y / 1e9, 2) + ' tỉ năm';
  }
  function pct(f) { var p = f * 100; return V.fmt(p, p >= 10 ? 1 : p >= 1 ? 2 : 3) + '%'; }
  V.ui(fig, { ui: [
    V.ui.controls([
      ['div.k-control', ['span.k-control__label', 'Đồng hồ'], V.ui.btns([{ label: 'Cacbon-14', pressed: false, attrs: { 'data-iso': 'c14' } }, { label: 'Urani-238', pressed: true, attrs: { 'data-iso': 'u238' } }])],
      V.ui.range({ label: 'Chất mẹ còn lại', min: 0, max: 400, step: 0.01, value: 30.62, attrs: { 'data-f': '' } })
    ]),
    V.ui.readouts([['age', 'Tuổi của mẫu'], ['n', 'Số lần chia đôi'], ['ok', 'Đo được không?']])
  ] });
  var stage = fig.querySelector('[data-stage]'), alt = fig.querySelector('.k-details__body').textContent.trim(), iso = 'u238', now = 30.62;
  function say(k) { return V.ui.text(fig, k).textContent; }
  function out(k, s) { fig.querySelector('[data-k=' + k + ']').textContent = s; }
  function state() {
    var f = Math.pow(10, -now / 100), I = ISO[iso], n = Math.log2(1 / f), age = n * I.T, k;   // f: 1 → 0.0001
    if (iso === 'c14') k = age > I.end ? 'far' : f > 0.99 ? 'new' : 'ok';
    else k = age > I.end ? 'far' : age < 1e6 ? 'new' : 'ok';
    return { f: f, I: I, n: n, age: age, verdict: (k === 'ok' ? 'Được' : k === 'new' && iso === 'c14' ? 'Khó' : 'Không') + ' · ' + say(iso + '-' + k) };
  }
  function ageLine(age, I) { return years(age) + ' · đồng hồ ' + I.name + ', ' + I.unit; }
  function draw() {
    var s = state(), I = s.I;
    out('age', ageLine(s.age, I));
    out('n', V.fmt(s.n, s.n < 10 ? 2 : 1) + ' · chu kỳ bán rã đã qua');
    out('ok', s.verdict);
    fig.querySelectorAll('[data-iso]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-iso') === iso)); });
    V.clear(stage);
    var W = V.innerW(stage, 260, 760), svg = V.svg(stage, { w: W, h: 290, label: alt }), F = V.frame(svg, { m: { t: 14, r: 12, b: 46, l: 46 } });
    var x = V.linear([0, NMAX], [F.x0, F.x1]), y = V.linear([0, 1], [F.y0, F.y1]), bad = I.end / I.T, pts = V.fn(function (k) { return Math.pow(2, -k); }, [0, NMAX], 200), items = [];
    if (bad < NMAX) {
      V.region(svg, [bad, NMAX], { x: x, frame: F, hatch: true, opacity: 0.35 });
      V.refLine(svg, bad, { x: x, frame: F, color: 'viz-axis' });
    }
    V.axes(svg, { x: x, y: y, frame: F, yLine: true, yTicks: [0.25, 0.5, 0.75, 1], fmtY: function (v) { return V.fmt(v * 100, 0) + '%'; },
      xTicks: V.range(NMAX + 1).filter(function (k) { return W >= 340 || k % 2 === 0; }), fmtX: String, xLabel: say('xName') + (W >= 420 ? ' (' + I.unit + ')' : '') });
    V.line(svg, pts, { x: x, y: y, color: 'c1' });
    [1, 2, 3, 4].forEach(function (k) { V.marker(svg, 'ring', x(k), y(Math.pow(2, -k)), { r: 4, color: 'c1' }); });
    var mx = x(Math.min(s.n, NMAX)), my = y(s.f);
    V.el('path', { d: 'M' + F.x0 + ' ' + my + 'H' + mx + 'V' + F.y0, fill: 'none', stroke: V.css('c2'), 'stroke-width': 1.25, 'stroke-dasharray': '4 3' }, svg);
    V.marker(svg, 'dot', mx, my, { r: 6, color: 'c2', halo: true });
    items.push({ key: 'me', x: mx, y: my, r: 7, text: (s.n <= NMAX ? 'mẫu: ' : 'ngoài khung → ') + years(s.age), color: 'c2', prefer: ['ne', 'n', 'nw'] });
    if (bad < NMAX) items.push({ key: 'zone', x: bad > 6 ? x(NMAX) : x(bad), y: F.y1 + 12, r: 3, text: say(I.zone), class: 'k-t-muted', prefer: bad > 6 ? 'w' : 'e' });
    if (W >= 420) [[1, '½'], [2, '¼'], [3, '⅛']].forEach(function (q) {
      if (Math.abs(s.n - q[0]) > 0.35) items.push({ key: q[1], x: x(q[0]), y: y(Math.pow(2, -q[0])), r: 4, text: q[1], prefer: 'ne' });
    });
    V.labels(svg, items, { box: F, segs: V.segs(pts, x, y, 2.25).concat([[F.x0, my, mx, my, 1.25], [mx, my, mx, F.y0, 1.25]]), boxes: [{ x: mx, y: my, r: 7 }] });
  }
  V.bind(fig.querySelector('[data-f]'), function (v) { now = v; draw(); }, { fmt: function (v) { return pct(Math.pow(10, -v / 100)); } });
  fig.querySelectorAll('[data-iso]').forEach(function (b) { b.addEventListener('click', function () { iso = b.getAttribute('data-iso'); draw(); }); });
  V.onResize(stage, draw);
  V.hold(fig.querySelector('.k-readouts'), { age: ageLine(9.999e8, ISO.u238), ok: 'Không · ' + say('u238-far') });
});
