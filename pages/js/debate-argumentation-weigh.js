/* Hình s-lab-weigh: hai tác động trên mặt phẳng xác suất × số người, và điểm minh hoạ = bậc 10 của số người × mức nặng × xác suất × thời điểm × đảo ngược. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, L = window.DebateLab, fig = document.getElementById('s-lab-weigh');
  if (!fig) return;
  var TIME = [[1, 'Ngay lập tức'], [0.75, 'Vài năm nữa'], [0.5, 'Hàng chục năm']], REV = [[0.6, 'Đảo ngược được'], [0.85, 'Khó đảo ngược'], [1, 'Không thể đảo']];
  var START = { a: { scope: 6, sev: 5, prob: 80, time: 0.75, rev: 0.85 }, b: { scope: 5, sev: 8, prob: 90, time: 1, rev: 0.6 } };
  var NAMES = { scope: 'số người', sev: 'mức nặng', prob: 'xác suất', time: 'thời điểm', rev: 'khả năng đảo ngược' };
  var S = JSON.parse(JSON.stringify(START)), inputs = {}, stage = fig.querySelector('[data-stage]'), T = function (k) { return V.ui.text(fig, k); };
  function people(e) { return e >= 6 ? Math.pow(10, e - 6) + ' triệu người' : e >= 3 ? Math.pow(10, e - 3) + ' nghìn người' : Math.pow(10, e) + ' người'; }
  function optionText(list, v) { return list.filter(function (o) { return o[0] === v; })[0][1]; }
  function show(k, v) { return k === 'scope' ? people(v) : k === 'sev' ? v + '/10' : k === 'prob' ? v + '%' : optionText(k === 'time' ? TIME : REV, v).toLowerCase(); }
  function score(s) { return s.scope * s.sev * s.prob / 100 * s.time * s.rev; }
  function group(p, title) {
    var kids = [['scope', 'Số người', 2, 7, 1], ['sev', 'Mức nặng', 1, 10, 1], ['prob', 'Xác suất', 5, 100, 5]].map(function (r) {
      var c = V.ui.range({ label: r[1], min: r[2], max: r[3], step: r[4], value: S[p][r[0]] });
      inputs[p + r[0]] = V.bind(c.querySelector('input'), function (v) { S[p][r[0]] = v; render(); }, { fmt: function (v) { return show(r[0], v).replace(' người', ''); } });
      return c;
    });
    [['time', 'Thời điểm', TIME], ['rev', 'Đảo ngược', REV]].forEach(function (r) {
      var c = L.select(Kit, r[1], r[2]);
      c.el.value = String(S[p][r[0]]); inputs[p + r[0]] = c.el;
      c.el.addEventListener('change', function () { S[p][r[0]] = +c.el.value; render(); });
      kids.push(c.box);
    });
    return h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, title), h('div', { class: 'k-controls k-controls--bare', style: '--k-control-min: 130px' }, kids)]);
  }
  var plot = h('div'), barBox = h('div'), say = h('p', { 'aria-live': 'polite' }), ready = false, bars;
  function draw() {
    V.clear(plot);
    var W = V.innerW(plot, 280, 640), svg = V.svg(plot, { w: W, h: 290, label: T('svg').textContent }), f = V.frame(svg, { m: { l: 62, r: 14, t: 26, b: 42 } });
    var x = V.linear([0, 100], [f.x0, f.x1]), y = V.linear([1.5, 7.5], [f.y0, f.y1]), mx = x(50), my = y(4.5);
    V.axes(svg, { x: x, y: y, frame: f, xLabel: T('x').textContent, yLabel: T('y').textContent, xTicks: [0, 25, 50, 75, 100], yTicks: [2, 3, 4, 5, 6, 7], fmtX: function (v) { return v + '%'; }, fmtY: function (v) { return ['100', '1k', '10k', '100k', '1M', '10M'][v - 2]; } });
    V.el('line', { x1: mx, x2: mx, y1: f.y0, y2: f.y1, stroke: 'var(--viz-axis)', 'stroke-dasharray': '4 4' }, svg);
    V.el('line', { x1: f.x0, x2: f.x1, y1: my, y2: my, stroke: 'var(--viz-axis)', 'stroke-dasharray': '4 4' }, svg);
    var pts = ['b', 'a'].map(function (p) {
      var s = S[p], cx = x(s.prob), cy = y(s.scope), r = 5 + s.sev * 0.9;
      V.marker(svg, 'dot', cx, cy, { r: r, color: p === 'a' ? 'c1' : 'c2' });
      return { x: cx, y: cy, r: r, text: p.toUpperCase(), class: 'k-t-strong', color: p === 'a' ? 'c1' : 'c2' };
    });
    [['tl', f.x0 + 6, f.y1 + 14], ['tr', mx + 6, f.y1 + 14], ['bl', f.x0 + 6, f.y0 - 8], ['br', mx + 6, f.y0 - 8]].forEach(function (q) {
      var t = V.text(svg, q[1], q[2], T(q[0]).textContent, { class: 'k-t-muted' }), w = t.getComputedTextLength(), hit = pts.some(function (p) { return p.x + p.r + 20 > q[1] && p.x - p.r - 20 < q[1] + w && p.y + p.r + 16 > q[2] - 12 && p.y - p.r - 16 < q[2] + 4; });
      if (hit) t.remove();
    });
    V.labels(svg, pts, { box: f, boxes: pts.map(function (p) { return { x: p.x, y: p.y, r: p.r }; }) });
  }
  function sentence(p, k, mine, theirs) {
    say.replaceChildren(h('b', null, T('s-' + p).textContent + ': '), T('say1'), ' ', T('say2'), ' ' + NAMES[k] + ' ', T('say3'), ' ' + mine + ' ', T('versus'), ' ' + theirs + '.”');
  }
  function render() {
    if (!ready) return;
    var a = score(S.a), b = score(S.b), hi = a >= b ? 'a' : 'b', lo = hi === 'a' ? 'b' : 'a', top = Math.max(a, b), even = Math.abs(a - b) / top < 0.06;
    draw(); bars.update([a, b]);
    var best = Object.keys(NAMES).map(function (k) { return [k, S[hi][k] / S[lo][k]]; }).sort(function (p, q) { return q[1] - p[1]; })[0];
    V.put(fig.querySelector('[data-k=heavier]'), even ? '≈' : hi.toUpperCase() + ' · ×' + (top / Math.min(a, b)).toFixed(1));
    V.put(fig.querySelector('[data-k=axis]'), even ? '—' : NAMES[best[0]] + ' · ×' + best[1].toFixed(2));
    if (even) say.replaceChildren(T('even'));
    else sentence(hi, best[0], show(best[0], S[hi][best[0]]), show(best[0], S[lo][best[0]]));
  }
  V.ui(fig, { head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]), ui: [V.ui.readouts([['heavier', 'Heavier side'], ['axis', 'Biggest gap']]), h('div', { class: 'k-viz__body' }, say)] });
  stage.append(L.stack(Kit, [plot, barBox, h('div', { class: 'k-viz__panels', style: '--k-panel-min: 280px' }, [group('a', 'Bên A · ủng hộ'), group('b', 'Bên B · phản đối')])]));
  bars = V.bars(barBox, [1, 1], { labels: ['A', 'B'], colors: ['c1', 'c2'], labelW: 62, w: 640, fmt: function (v) { return v.toFixed(1); }, label: 'Score' });
  Kit.use('dropdown').then(function () { Kit.dropdown.init(fig); });
  ready = true; render();
  V.onResize(plot, draw);
  V.hold(say, function (snap) { sentence('b', 'rev', show('rev', 1), show('rev', 0.6)); snap(); render(); });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () {
    S = JSON.parse(JSON.stringify(START));
    ['a', 'b'].forEach(function (p) {
      ['scope', 'sev', 'prob'].forEach(function (k) { inputs[p + k].set(START[p][k]); });
      ['time', 'rev'].forEach(function (k) { inputs[p + k].value = String(START[p][k]); inputs[p + k].dispatchEvent(new Event('change', { bubbles: true })); });
    });
  });
});
