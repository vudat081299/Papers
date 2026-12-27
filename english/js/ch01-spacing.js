/* Spacing (chương 01): năm lần ôn, đặt dồn hay đặt giãn. Mô hình đồ chơi: R = exp(−Δt / S), S bắt đầu bằng 1;
   mỗi lần ôn S nhân (1.15 + 3.5 · (1 − R)): càng quên bớt lúc ôn thì sau đó càng nhớ lâu. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-spacing');
  if (!fig) return;
  var CRAM = [0, 0, 0, 0, 0], SPACED = [1, 3, 7, 21, 60], TMAX = 180, START = 30, EPS = 0.001;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Days later', output: '30', min: 1, max: TMAX, step: 1, value: START, attrs: { 'data-days': '' } })]),
      V.ui.readouts([['spaced', 'Spaced'], ['crammed', 'Crammed'], ['done', 'Spaced reviews done']])]
  });
  var stage = fig.querySelector('[data-stage]'), label = V.ui.text(fig, 'svg').textContent, now = START, cur = null, y = null, slider = null;
  function keep(revs, t) {      // phần còn nhớ ở ngày t, chưa tính lần ôn đúng ngày t
    var S = 1, last = 0;
    revs.forEach(function (d) {
      if (d >= t) return;
      S *= 1.15 + 3.5 * (1 - Math.exp(-(d - last) / S));
      last = d;
    });
    return Math.exp(-(t - last) / S);
  }
  function curve(revs) {
    var ts = [];
    for (var t = 0; t <= TMAX; t += 0.5) { ts.push(t); if (revs.indexOf(t) >= 0) ts.push(t + EPS); }
    return ts.map(function (d) { return [d, keep(revs, d)]; });
  }
  function pct(v) { return Math.round(v * 100) + '%'; }
  function show(t) {
    now = t;
    if (cur) cur.set(t, [{ y: y(keep(SPACED, t)), color: 'c1', halo: true }, { y: y(keep(CRAM, t)), color: 'viz-ink', kind: 'ring' }]);
    fig.querySelector('[data-k=spaced]').textContent = pct(keep(SPACED, t));
    fig.querySelector('[data-k=crammed]').textContent = pct(keep(CRAM, t));
    fig.querySelector('[data-k=done]').textContent = SPACED.filter(function (d) { return d < t; }).length + ' / 5';
  }
  V.onResize(stage, function () {
    V.clear(stage);
    var svg = V.svg(stage, { w: V.innerW(stage), h: 280, minFont: true, label: label });
    var f = V.frame(svg, { m: { l: 48, r: 14, t: 24, b: 42 } }), x = V.linear([0, TMAX], [f.x0, f.x1]);
    y = V.linear([0, 1], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xLabel: 'days since first study', yLabel: 'remembered', xTicks: [0, 30, 60, 90, 120, 150, 180], yTicks: [0, 0.25, 0.5, 0.75, 1], fmtY: pct });
    var a = curve(SPACED), b = curve(CRAM);
    V.line(svg, b, { x: x, y: y, color: 'viz-ink', dash: '5 4' });
    V.line(svg, a, { x: x, y: y, color: 'c1' });
    V.labels(svg, [{ key: 's', x: x(110), y: y(keep(SPACED, 110)), r: 5, text: 'Spaced', color: 'c1', prefer: ['ne', 'n'] },
      { key: 'c', x: x(105), y: y(keep(CRAM, 105)), r: 5, text: 'Crammed', color: 'viz-ink', prefer: ['n', 'ne'] }], { box: f, segs: V.segs(a, x, y, 3).concat(V.segs(b, x, y, 3)) });
    cur = V.cursor(svg, { x: x, frame: f, onMove: function (v) { slider.set(Math.max(1, Math.round(v))); } });
    show(now);
  });
  slider = V.bind(fig.querySelector('[data-days]'), show, { fmt: function (v) { return v + (v === 1 ? ' day' : ' days'); } });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { slider.set(START); });
});
