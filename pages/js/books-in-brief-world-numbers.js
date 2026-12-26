/* Rosling — người nhớ số của một năm cũ đấu với tinh tinh chọn bừa. Người ấy lấy phương án gần số mình nhớ nhất; đáp án theo số mới nhất, luôn là phương án thứ ba.
   Tinh tinh đúng mỗi câu với xác suất 1/3: P(k) = 32, 80, 80, 40, 10, 1 phần 243. Số liệu đọc ngày 27–28/9/2026: nghèo dưới 3 đô (giá 2021): World Bank PIP, bản 22/9/2026;
   chết trước 5 tuổi: UN IGME 2025 qua Our World in Data; số con: UN WPP 2024; GDP/người Việt Nam, sức mua, giá cố định 2021: World Bank WDI 13/7/2026.
   Cột cuối là năm mới nhất của từng chuỗi: 2024, 2024, 2023, 2023, 2025. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'rosling-lab');
  if (!B) return;
  var YEARS = ['1990', '1995', '2000', '2005', '2010', '2015', '2020', 'mới nhất'];
  function per(u) { return function (v) { return v + u; }; }
  /* opts xếp từ tệ tới tốt; d: số chữ số thập phân của số người ấy nhớ. */
  var Q = [
    { name: 'Thế giới · dưới 3 đô/ngày', opts: [40, 25, 10], tag: function (v) { return 'khoảng ' + v + '%'; }, d: 1, unit: '%', v: [43.41, 39.40, 36.20, 28.33, 20.98, 13.42, 11.41, 10.12] },
    { name: 'Thế giới · chết trước 5 tuổi', opts: [9, 6, 4], tag: per(' trên 100'), d: 1, v: [9.352, 8.749, 7.668, 6.233, 5.059, 4.288, 3.916, 3.737] },
    { name: 'Thế giới · số con/phụ nữ', opts: [3.3, 2.7, 2.2], tag: per(' con'), d: 2, v: [3.31, 2.89, 2.75, 2.63, 2.60, 2.54, 2.32, 2.25] },
    { name: 'Việt Nam · số con/phụ nữ', opts: [3.5, 2.5, 1.9], tag: per(' con'), d: 2, v: [3.60, 2.70, 2.03, 1.89, 1.91, 2.10, 1.96, 1.91] },
    { name: 'Việt Nam · GDP/người/năm', opts: [3000, 8000, 15000], tag: function (v) { return V.fmt(v, 0) + ' đô'; }, d: 0, v: [2468, 3328, 4349, 5776, 7275, 9248, 11851, 15457] }
  ];
  var P = [32, 80, 80, 40, 10, 1], PCT = ['13%', '33%', '33%', '16%', '4%', '0.4%'], BETTER = [211, 131, 51, 11, 1, 0], S = null;   // phần 243
  V.ui(B.fig, { ui: [V.ui.controls([V.ui.range({ label: 'Bức tranh năm', min: 0, max: 7, step: 1, value: 2, attrs: { 'data-year': '' } })])].concat(B.result()) });
  function nearest(q, v) { return q.opts.reduce(function (b, o, j) { return Math.abs(o - v) < Math.abs(q.opts[b] - v) ? j : b; }, 0); }
  function axes(W) {
    var RH = 84, box = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { style: 'margin: 0 0 var(--s2); font-size: var(--fs-sm)' }, B.say('axis'))), svg = V.svg(box, { w: W, h: RH * Q.length, label: S.aria, minFont: true });
    Q.forEach(function (q, i) {
      var y = i * RH, ya = y + 52, v = q.v[S.y], ok = S.picks[i] === 2;
      function X(u) { return 11 + Kit.clamp((u - q.opts[0]) / (q.opts[2] - q.opts[0]), -.02, 1.02) * (W - 22); }
      V.text(svg, 0, y + 12, q.name, { class: 'k-t-strong' });
      V.text(svg, 0, y + 28, 'nhớ ' + V.fmt(v, q.d) + (q.unit || '') + ' · ' + (ok ? 'đúng' : 'sai'), { class: 'k-t-muted' });
      V.el('line', { x1: 11, x2: W - 11, y1: ya, y2: ya, stroke: 'var(--viz-axis)' }, svg);
      q.opts.forEach(function (o, j) {
        if (j === 2) V.marker(svg, 'ring', X(o), ya, { r: 8, color: 'viz-ink' });
        if (j === S.picks[i]) V.marker(svg, 'dot', X(o), ya, { r: 5, color: 'c2' }); else if (j < 2) V.circle(svg, X(o), ya, { r: 3, color: 'viz-axis', ring: false });
        V.text(svg, j === 1 ? X(o) : j ? W : 0, ya + 21, q.tag(o), { class: j === S.picks[i] ? 'k-t-strong' : 'k-t-muted', 'text-anchor': ['start', 'middle', 'end'][j] });
      });
      V.marker(svg, 'diamond', X(v), ya - 14, { r: 4.5 });
    });
    V.legend(box, [{ label: 'số người ấy nhớ', kind: 'diamond' }, { label: 'người ấy chọn', kind: 'dot', color: 'c2' }, { label: 'đáp án, theo số mới nhất', kind: 'ring', color: 'viz-ink' }]);
    return box;
  }
  function apes(W, h) {
    var box = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { style: 'margin: 0 0 var(--s2); font-size: var(--fs-sm)' }, B.say('apes'))), svg = V.svg(box, { w: W, h: h, label: S.aria, minFont: true });
    var x = V.band(6, [0, W], .4), y0 = h - 24;
    V.el('line', { x1: 0, x2: W, y1: y0, y2: y0, stroke: 'var(--viz-axis)' }, svg);
    P.forEach(function (p, k) {
      var me = k === S.score, bh = Math.max(1.5, p / 80 * (y0 - 44)), t = { class: me ? 'k-t-strong' : 'k-t-muted', 'text-anchor': 'middle' };
      V.el('rect', { x: x.x(k), y: y0 - bh, width: x.bw, height: bh, rx: 2, fill: me ? 'var(--c2)' : 'var(--viz-2)' }, svg);
      V.text(svg, x.center(k), y0 - bh - 7, PCT[k], t); V.text(svg, x.center(k), y0 + 17, k + ' câu', t);
      if (me) V.text(svg, Kit.clamp(x.center(k), 24, W - 24), y0 - bh - 23, 'người ấy', t);
    });
    return box;
  }
  var redraw = B.chart(function (W, box) {
    if (!S) return;
    var side = W >= 620, a = side ? Math.round((W - 32) * .56) : W;
    box.appendChild(Kit.h('div', { style: 'display: grid; gap: var(--s5) 32px; grid-template-columns: ' + (side ? a + 'px 1fr' : '1fr') }, [axes(a), apes(side ? W - 32 - a : W, side ? 300 : 190)]));
  });
  function words(score) {
    var b = Math.round(BETTER[score] * 100 / 243);
    return score < 2 ? B.say('low', { b: b }) : score === 2 ? B.say('two', { b: b }) : score < 5 ? B.say('high', { b: b ? b + ' trong 100' : '4 trong 1,000' }) : B.say('five');
  }
  B.hold('sub', V.range(6).map(words));
  B.slide('[data-year]', function (yi) {
    var picks = Q.map(function (q) { return nearest(q, q.v[yi]); }), score = picks.filter(function (p) { return p === 2; }).length;
    S = { y: yi, picks: picks, score: score, aria: B.say('aria', { y: YEARS[yi], s: score }) };
    B.put('big', score + ' / 5'); B.put('sub', words(score));
    redraw();
  }, function (v) { return YEARS[v]; });
});
