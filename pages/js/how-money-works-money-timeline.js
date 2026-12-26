/* Mười hiện vật tiền: chấm ở đúng năm trên trục, nhãn xếp đều và nối bằng đường dẫn. Khung hẹp: trục đứng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-money-timeline');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, name = fig.querySelector('.k-viz__title').lastChild.textContent;
  var items = Array.from({ length: 10 }, function (_, i) {
    var p = S('item-' + i).split(' | '), n = +p[1].replace(/\D/g, '');
    return { name: p[0], date: p[1], year: p[1].indexOf(S('bce')) > 0 ? -n : n };
  });
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 520, svg = V.svg(stage, { w: W, h: narrow ? 470 : 200, minFont: true, label: name });
    var from = -5000, to = 1000, hot = 'c2';
    var a = V.linear([from, to], narrow ? [24, 446] : [34, W - 34]), base = narrow ? 58 : 48;
    var at = function (v, off) { return narrow ? [base + off, a(v)] : [a(v), base + off]; };
    var line = function (p, q, attrs) { return V.el('line', Object.assign({ x1: p[0], y1: p[1], x2: q[0], y2: q[1] }, attrs), svg); };
    var band = { x: a(-1000), w: a(900) - a(-1000) };
    V.el('rect', narrow ? { x: base - 7, y: band.x - 7, width: 14, height: band.w + 14, rx: 7, fill: V.tint(hot, 26) } : { x: band.x - 7, y: base - 7, width: band.w + 14, height: 14, rx: 7, fill: V.tint(hot, 26) }, svg);
    line(at(from, 0), at(to, 0), { class: 'k-axisline', stroke: V.css('viz-axis'), 'stroke-width': 1.25 });
    [-5000, -4000, -3000, -2000, -1000, 0, 1000].forEach(function (v) {
      var p = at(v, narrow ? -12 : -14), end = v === from ? ' ' + S('bce') : v === to ? ' ' + S('ce') : '';
      line(at(v, -4), at(v, 4), { stroke: V.css('viz-axis') });
      V.text(svg, p[0], p[1] + (narrow ? 4 : 0), V.fmt(Math.abs(v)) + (narrow ? '' : end), { 'text-anchor': narrow ? 'end' : 'middle', class: 'k-t-muted' });
    });
    items.forEach(function (it, i) {
      var pos = narrow ? 30 + i * 45.5 : 34 + (W - 68) * (i + .5) / items.length, p = at(it.year, 8), c = V.css('viz-3');
      var d = narrow ? 'M' + p + ' L' + [base + 20, p[1]] + ' L' + [base + 44, pos] + ' L' + [base + 52, pos] : 'M' + p + ' L' + [p[0], base + 26] + ' L' + [pos, base + 52] + ' L' + [pos, base + 62];
      V.el('path', { d: d, fill: 'none', stroke: c, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, svg);
      if (narrow) {
        V.text(svg, base + 60, pos, it.name.replace('-/', '-').replace('/', ' '), { class: 'k-t-strong' });
        V.text(svg, base + 60, pos + 15, it.date, { class: 'k-t-muted' });
        return;
      }
      it.name.split('/').forEach(function (t, j) { V.text(svg, pos, base + 80 + j * 15, t, { 'text-anchor': 'middle', class: 'k-t-strong' }); });
      V.text(svg, pos, base + 116, it.date, { 'text-anchor': 'middle', class: 'k-t-muted' });
    });
    items.forEach(function (it) { var p = at(it.year, 0); V.marker(svg, 'dot', p[0], p[1], { r: 4.5, color: it.year >= -1000 ? hot : 'c1' }); });
  });
});
