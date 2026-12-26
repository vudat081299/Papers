/* Chi phí tăng thêm khi bỏ ngày hết hàng khỏi dữ liệu học (so với để nguyên), tách làm hai phần bằng đối chứng bỏ ngẫu nhiên đúng bằng ấy ngày:
   few = phần do còn ít ngày để học (bỏ ngẫu nhiên − để nguyên), wrong = phần do bỏ trúng những ngày ấy (bỏ thật − bỏ ngẫu nhiên), all = few + wrong.
   FreshRetailNet có cờ hết hàng, học 60 ngày, chấm 30 ngày sau; hai bản mã viết độc lập (2,399 và 2,370 chuỗi), 3 lần bỏ ngẫu nhiên.
   Mỗi số: [%, cận dưới, cận trên] của khoảng tin cậy 95%. Thứ tự hàng: ROWS. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-stockout');
  if (!fig) return;
  var ROWS = ['SES · bản mã 1', 'ARIMA · bản mã 2', 'LightGBM · bản mã 1', 'LightGBM · bản mã 2', 'LSTM · bản mã 1', 'LSTM · bản mã 2'];
  var PART = [['few', 'Vì còn ít ngày để học', 'c1'], ['wrong', 'Vì bỏ trúng những ngày ấy', 'c2']];
  var DATA = {
    ban7: [
      { all: [8.6, 7.7, 9.5], few: [7, 6.5, 7.5], wrong: [1.6, 0.9, 2.3] },
      { all: [5.7, 4.9, 6.8], few: [4.1, 3.7, 4.5], wrong: [1.6, 0.9, 2.5] },
      { all: [8.6, 7.8, 9.3], few: [5.5, 5, 6], wrong: [3.1, 2.5, 3.6] },
      { all: [5.2, 4, 6.6], few: [4.9, 4.3, 5.6], wrong: [0.3, -0.5, 1.1] },
      { all: [12.2, 11.6, 13], few: [6.5, 6.1, 6.9], wrong: [5.7, 5.3, 6.2] },
      { all: [3.8, 3, 4.6], few: [5.8, 5.2, 6.4], wrong: [-2, -2.6, -1.4] }
    ],
    ban9: [
      { all: [15.1, 13.2, 17], few: [11, 10, 12], wrong: [4.1, 2.6, 5.6] },
      { all: [7.3, 6.3, 8.3], few: [5.4, 4.8, 5.9], wrong: [1.9, 0.9, 2.9] },
      { all: [13.9, 12.1, 15.5], few: [9, 7.7, 10.2], wrong: [4.9, 3.6, 6] },
      { all: [4.1, 3.1, 5.1], few: [5.6, 5, 6.1], wrong: [-1.5, -2.4, -0.5] },
      { all: [17, 15.7, 18.3], few: [6.1, 5.6, 6.7], wrong: [10.9, 9.9, 11.9] },
      { all: [2.3, 1.5, 3.1], few: [5.9, 5.3, 6.5], wrong: [-3.6, -4.2, -3] }
    ],
    con7: [
      { all: [3.5, 2.5, 4.5], few: [6.8, 6.1, 7.7], wrong: [-3.4, -4.2, -2.5] },
      { all: [-1.3, -2.7, 0], few: [2.8, 2, 3.6], wrong: [-4.1, -5.1, -3.2] },
      { all: [3.9, 3.1, 4.7], few: [5.2, 4.6, 5.8], wrong: [-1.3, -1.9, -0.6] },
      { all: [-1.2, -2.5, -0.3], few: [3.2, 1.9, 4.1], wrong: [-4.3, -5.1, -3.5] },
      { all: [9.3, 8.5, 10.1], few: [6.2, 5.7, 6.7], wrong: [3.1, 2.6, 3.6] },
      { all: [-1.8, -2.7, -1], few: [4.4, 3.4, 5.2], wrong: [-6.2, -6.7, -5.5] }
    ],
    con9: [
      { all: [9.4, 7.5, 11.4], few: [10.6, 9.3, 12.1], wrong: [-1.3, -2.9, 0.3] },
      { all: [1, -0.8, 2.5], few: [4.4, 3.1, 5.5], wrong: [-3.4, -4.6, -2.3] },
      { all: [8.4, 6.6, 10.4], few: [8.4, 6.8, 10.1], wrong: [0, -1.3, 1.2] },
      { all: [-0.6, -1.5, 0.3], few: [4.7, 3.9, 5.5], wrong: [-5.3, -6.4, -4.3] },
      { all: [13.8, 12.5, 15.2], few: [5.9, 5.2, 6.6], wrong: [8, 6.9, 9.1] },
      { all: [-2.3, -3.3, -1.5], few: [4.9, 4.2, 5.6], wrong: [-7.3, -8.1, -6.4] }
    ]
  };
  var st = { y: 'ban', t: '9' }, TICKS = [-5, 0, 5, 10, 15];
  function group(label, key, list) {
    return ['div.k-control', { role: 'group', 'aria-label': label }, ['span.k-control__label', label], ['div.k-btn-group'].concat(list.map(function (o) {
      return ['button.k-btn.k-btn--sm', { type: 'button', 'data-set': key, 'data-v': o[0], 'aria-pressed': String(st[key] === o[0]) }, o[1]];
    }))];
  }
  V.ui(fig, { ui: [
    V.ui.controls([group('Chấm trên', 'y', [['ban', 'Mọi ngày'], ['con', 'Riêng ngày còn hàng']]), group('Mức đủ hàng τ', 't', [['7', '0.7'], ['9', '0.9']])]),
    V.ui.readouts(PART.map(function (p) { return [p[0], p[1]]; }))
  ] });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div'));
  V.legend(stage, PART.map(function (p) { return { label: p[1], kind: 'square', color: p[2] }; }));
  function sign(v) { return (v > 0 ? '+' : '') + V.fmt(v, 1) + '%'; }
  function draw() {
    var d = DATA[st.y + st.t], w = V.innerW(box, 270, 720), wide = w >= 520, rowH = wide ? 44 : 56, top = 26, sum = 58;
    V.clear(box);
    var s = V.svg(box, { w: w, h: top + ROWS.length * rowH + 34, minFont: true, label: V.ui.text(fig, 'label').textContent });
    var f = V.frame(s, { m: { l: wide ? 160 : 8, r: sum + 6, t: top, b: 34 } }), x = V.linear([-9, 17.5], [f.x0, f.x1]);
    V.axes(s, { x: x, y: null, frame: f, xTicks: TICKS, fmtX: function (v) { return (v > 0 ? '+' : '') + v + '%'; } });
    V.text(s, x(0) - 8, 14, 'rẻ hơn', { class: 'k-t-muted', 'text-anchor': 'end' });
    V.text(s, x(0) + 8, 14, 'tốn hơn để nguyên', { class: 'k-t-muted' });
    V.text(s, w, 14, 'Tổng', { class: 'k-t-muted', 'text-anchor': 'end' });
    ROWS.forEach(function (name, i) {
      var y0 = f.y1 + i * rowH, y1 = wide ? y0 + 9 : y0 + 23;
      if (i) V.el('line', { x1: 0, x2: w, y1: y0, y2: y0, stroke: V.css(i % 2 ? 'viz-grid' : 'viz-axis'), 'stroke-width': 1 }, s);
      TICKS.forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: wide ? y0 : y0 + 20, y2: y0 + rowH, stroke: V.css(v ? 'viz-grid' : 'viz-ink'), 'stroke-width': v ? 1 : 1.5 }, s); });
      V.text(s, 0, wide ? y0 + rowH / 2 + 4 : y0 + 15, name, { class: 'k-t-strong' });
      PART.forEach(function (p, j) {
        var v = d[i][p[0]], y = y1 + j * 14, a = Math.min(x(0), x(v[0])), b = Math.max(x(0), x(v[0]));
        V.el('rect', { x: a, y: y, width: Math.max(1, b - a), height: 11, rx: 2, fill: V.css(p[2]) }, s);
        V.el('line', { x1: x(v[1]), x2: x(v[2]), y1: y + 5.5, y2: y + 5.5, stroke: V.css('viz-ink'), 'stroke-width': 1.5 }, s);
      });
      V.text(s, w, y1 + 17, sign(d[i].all[0]), { class: 'k-t-strong', 'text-anchor': 'end' });
    });
    PART.forEach(function (p) {
      var all = d.map(function (r) { return r[p[0]][0]; });
      fig.querySelector('[data-k="' + p[0] + '"]').textContent = sign(Math.min.apply(null, all)) + ' đến ' + sign(Math.max.apply(null, all));
    });
  }
  fig.addEventListener('click', function (e) {
    var b = e.target.closest('[data-set]');
    if (!b) return;
    var key = b.getAttribute('data-set');
    st[key] = b.getAttribute('data-v');
    Kit.$$('[data-set="' + key + '"]', fig).forEach(function (n) { n.setAttribute('aria-pressed', String(n === b)); });
    draw();
  });
  V.onResize(box, draw);
  draw();
});
