/* Bảy dự báo của cuộc thi VN1, chấm bằng thước đo cùng tên WAPE ở ba thư viện: mỗi thư viện một bảng xếp hạng. 15,053 mặt hàng × 13 tuần.
   Số là đầu ra của chính hàm trong thư viện: torchmetrics 1.9.0 (weighted_mean_absolute_percentage_error), utilsforecast 0.2.17 (wape, agg_fn='mean'),
   darts 0.48.1 (wmape). Thứ tự hàng: năm đội thắng cuộc theo hạng chính thức, rồi hai mốc của ban tổ chức: Đoán lặp (tuần nào cũng bằng tuần cuối đã biết), TB 12 tuần. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-libraries');
  if (!fig) return;
  var NAMES = ['Đội 1', 'Đội 2', 'Đội 3', 'Đội 4', 'Đội 5', 'Đoán lặp', 'TB 12 tuần'], NAIVE = 5, FOUR = 3;
  var LIBS = [
    ['torchmetrics', [45.25, 46.26, 46.00, 47.54, 44.99, 50.13, 60.97]],
    ['utilsforecast', [198.82, 207.98, 207.45, 235.34, 185.51, 170.97, 440.58]],
    ['darts', [198.82, 207.98, 207.45, 165.57, 133.44, 111.21, 314.47]]
  ];
  var RANK = LIBS.map(function (l) { return l[1].map(function (v) { return 1 + l[1].filter(function (u) { return u < v; }).length; }); });
  var on = NAIVE, KEY = {};
  KEY[NAIVE] = 'naive'; KEY[FOUR] = 'four';
  V.ui(fig, {
    head: V.ui.btns([{ label: NAMES[NAIVE], act: 'naive', pressed: true }, { label: NAMES[FOUR], act: 'four', pressed: false }]),
    ui: [V.ui.readouts(LIBS.map(function (l, i) { return ['w' + i, 'WAPE ở ' + l[0]]; }))]
  });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), out = stage.appendChild(h('p', { class: 'k-mb-0', 'aria-live': 'polite' }));
  function draw() {
    var w = V.innerW(box, 270, 640), side = w < 460 ? 68 : 104, top = 44, step = 38, r = 12;
    V.clear(box);
    var s = V.svg(box, { w: w, h: top + 7 * step - 6, minFont: true, label: V.ui.text(fig, 'label').textContent });
    function x(c) { return side + 6 + c * (w - 2 * side - 12) / 2; }
    function y(rank) { return top + (rank - .5) * step; }
    LIBS.forEach(function (l, c) { V.text(s, x(c), 16, l[0], { class: 'k-t-strong', 'text-anchor': 'middle' }); });
    V.el('line', { x1: 0, x2: w, y1: 28, y2: 28, stroke: V.css('viz-axis'), 'stroke-width': 1 }, s);
    NAMES.map(function (n, i) { return i; }).sort(function (a, b) { return (a === on) - (b === on); }).forEach(function (i) {
      var hot = i === on, g = V.el('g', {}, s), d = '';
      RANK.forEach(function (rk, c) {
        if (!c) { d = 'M' + x(0) + ' ' + y(rk[i]); return; }
        var m = (x(c - 1) + x(c)) / 2;
        d += 'C' + m + ' ' + y(RANK[c - 1][i]) + ' ' + m + ' ' + y(rk[i]) + ' ' + x(c) + ' ' + y(rk[i]);
      });
      V.el('path', { d: d, fill: 'none', stroke: V.css(hot ? 'c2' : 'viz-3'), 'stroke-width': hot ? 3.5 : 1.75, 'stroke-linecap': 'round' }, g);
      RANK.forEach(function (rk, c) {
        V.el('circle', { cx: x(c), cy: y(rk[i]), r: r, fill: hot ? V.tint('c2', 20) : V.css('viz-card'), stroke: V.css(hot ? 'c2' : 'viz-3'), 'stroke-width': hot ? 2.5 : 1.25 }, g);
        V.text(g, x(c), y(rk[i]) + 4.5, String(rk[i]), { class: 'k-t-strong', 'text-anchor': 'middle' });
      });
      var o = { class: hot ? 'k-t-strong' : 'k-t-muted' };
      V.text(g, x(0) - r - 6, y(RANK[0][i]) + 4, NAMES[i], Object.assign({ 'text-anchor': 'end' }, o));
      V.text(g, x(2) + r + 6, y(RANK[2][i]) + 4, NAMES[i], o);
    });
  }
  function say() {
    LIBS.forEach(function (l, i) { fig.querySelector('[data-k=w' + i + ']').textContent = V.fmt(l[1][on], 1) + '%'; });
    V.clear(out).append(V.ui.text(fig, KEY[on]));
  }
  [NAIVE, FOUR].forEach(function (i) {
    fig.querySelector('[data-act=' + KEY[i] + ']').addEventListener('click', function () {
      on = i;
      [NAIVE, FOUR].forEach(function (j) { fig.querySelector('[data-act=' + KEY[j] + ']').setAttribute('aria-pressed', String(j === i)); });
      say(); draw();
    });
  });
  V.onResize(box, draw);
  V.hold(out, function (snap) { [NAIVE, FOUR].forEach(function (i) { V.clear(out).append(V.ui.text(fig, KEY[i])); snap(); }); say(); });
  draw();
});
