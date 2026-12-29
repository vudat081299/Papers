/* pages/js/tennis-tracking-augment.js — hình viz-augment: các biến đổi khi dạy model loại cú, như hàm augment trong
   tennis-tracking/analysis/tennis_tracking/train.py. Tín hiệu gốc là số minh hoạ; phép biến đổi tính thật. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-augment');
  if (!fig) return;
  var N = 90, RATE = 60, AXES = ['x', 'y', 'z'], st = { shift: 0, scale: 0, hold: 0, turn: 0 };
  function bump(t, at, wide, high) { return high * Math.exp(-Math.pow((t - at) / wide, 2)); }
  var time = [], raw = [[], [], []];
  for (var i = 0; i < N; i++) {
    var t = i / RATE - 1; time.push(t);
    raw[0].push(bump(t, -0.45, 0.16, -180) + bump(t, 0, 0.09, 820) + bump(t, 0.24, 0.12, 200));
    raw[1].push(bump(t, -0.35, 0.18, 150) + bump(t, 0.03, 0.1, -430) + bump(t, 0.3, 0.1, -120));
    raw[2].push(bump(t, -0.5, 0.2, 120) + bump(t, -0.02, 0.08, 380) + bump(t, 0.2, 0.1, -260));
  }
  /* xoay quanh một trục nghiêng cố định (Rodrigues); khi dạy thì trục và góc đều ngẫu nhiên */
  function turned(p, deg) {
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = [0.48, 0.6, 0.64], d = k[0] * p[0] + k[1] * p[1] + k[2] * p[2];
    return [0, 1, 2].map(function (j) { var m = (j + 1) % 3, n = (j + 2) % 3; return p[j] * c + (k[m] * p[n] - k[n] * p[m]) * s + k[j] * d * (1 - c); });
  }
  function varied() {
    var out = [[], [], []];
    for (var i = 0; i < N; i++) {
      var j = Math.min(Math.max(i + st.shift, st.hold), N - 1 - st.hold), p = turned([raw[0][j], raw[1][j], raw[2][j]], st.turn);
      for (var a = 0; a < 3; a++) out[a].push(p[a] * (1 + st.scale / 100));
    }
    return out;
  }
  function total(d) { return time.map(function (_, i) { return Math.hypot(d[0][i], d[1][i], d[2][i]); }); }
  function range(label, key, min, max, step) { return V.ui.range({ label: label, output: '', min: min, max: max, step: step, value: st[key], attrs: { 'data-aug': key } }); }
  V.ui(fig, { ui: [V.ui.controls([range('Xoay đồng hồ', 'turn', 0, 180, 5), range('Dịch thời gian', 'shift', -3, 3, 1), range('To nhỏ', 'scale', -10, 10, 1), range('Giữ yên hai đầu', 'hold', 0, 7, 1)]),
    V.ui.readouts([['x', 'Đỉnh trục x'], ['y', 'Đỉnh trục y'], ['z', 'Đỉnh trục z'], ['all', 'Đỉnh tốc độ xoay tổng']])] });
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div'); stage.appendChild(box);
  V.legend(stage, [{ label: 'Bản đưa vào dạy', kind: 'line', color: 'c2' }, { label: 'Bản gốc', kind: 'dash', color: 'ink-3' }]);
  function draw() {
    var w = V.innerW(stage, 280, 760), now = varied(), rows = AXES.map(function (n, a) { return ['Trục ' + n + ' (°/s)', raw[a], now[a], [-1200, 1200], [-1000, 0, 1000]]; });
    rows.push(['Tốc độ xoay tổng (°/s)', total(raw), total(now), [0, 1200], [0, 500, 1000]]);
    V.clear(box);
    var each = 104, svg = V.svg(box, { w: w, h: rows.length * each + 22, label: V.ui.text(fig, 'label').textContent });
    rows.forEach(function (r, n) {
      var top = n * each, f = { x0: 48, x1: w - 20, y0: top + each - 6, y1: top + 24, w: w - 68, h: each - 30 }, x = V.linear([-1, 0.5], [f.x0, f.x1]), y = V.linear(r[3], [f.y0, f.y1]);
      V.text(svg, 2, top + 14, r[0], { class: 'k-t-muted' });
      V.axes(svg, { x: x, y: y, frame: f, xTicks: n === rows.length - 1 ? [-1, -0.5, 0, 0.5] : [], yTicks: r[4], fmtX: function (v) { return v + ' s'; } });
      V.line(svg, r[1].map(function (v, i) { return [time[i], v]; }), { x: x, y: y, color: 'ink-3', width: 1.5, dash: '4 4' });
      V.line(svg, r[2].map(function (v, i) { return [time[i], v]; }), { x: x, y: y, color: 'c2', width: 2.25 });
    });
    function peak(a) { return Math.round(Math.max.apply(null, a.map(Math.abs))).toLocaleString('en-US') + ' °/s'; }
    ['x', 'y', 'z'].forEach(function (n, a) { fig.querySelector('[data-k=' + n + ']').textContent = peak(now[a]); });
    fig.querySelector('[data-k=all]').textContent = peak(total(now));
  }
  var FMT = { turn: function (v) { return v + '°'; }, shift: function (v) { return (v > 0 ? '+' : '') + Math.round(v * 1000 / RATE) + ' ms'; }, scale: function (v) { return (v > 0 ? '+' : '') + v + '%'; }, hold: function (v) { return v + ' mẫu'; } };
  Object.keys(FMT).forEach(function (key) { V.bind(fig.querySelector('[data-aug=' + key + ']'), function (v) { st[key] = v; draw(); }, { fmt: FMT[key] }); });
  V.onResize(stage, draw);
});
