/* viz-fx — giá bán USD ở ngân hàng so với hàng rào ±5% quanh tỷ giá trung tâm. 25/12/2026: 25,701 và 26,150 → trần 26,986, còn 3.2%. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, P = window.FER_PCT;
  window.FER_LAB(Kit, 'viz-fx', {
    ranges: [['p', 'Giá bán USD ở ngân hàng', 24400, 27000, 10, 26150, function (v) { return N(v) + ' đ'; }]],
    inputs: [['c', 'Tỷ giá trung tâm (đ/USD)', 25701, 1]],
    reads: [['room', 'Còn tới trần', '−10.0%'], ['pos', 'So với trung tâm', '−10.0%'], ['usd', '1 tỷ USD đổi ra', '26,150 tỷ đồng']],
    notes: ['in', 'high', 'low', 'out'],
    draw: function (k, w) {
      var V = k.V, c = k.v.c, p = k.v.p, hi = c * 1.05, lo = c * .95, s = k.svg(w, 150), x = V.linear([Math.min(lo, p) - c * .006, Math.max(hi, p) + c * .006], [6, w - 6]), y = 74;
      var room = (hi / p - 1) * 100;
      V.el('line', { x1: 6, x2: w - 6, y1: y, y2: y, stroke: V.css('viz-axis'), 'stroke-width': 2 }, s);
      V.el('rect', { x: x(lo), y: y - 9, width: x(hi) - x(lo), height: 18, rx: 4, fill: V.tint('c1', 24), stroke: V.css('c1') }, s);
      [[lo, 'Sàn', 'start'], [c, 'Trung tâm', 'middle'], [hi, 'Trần', 'end']].forEach(function (t) {
        V.el('line', { x1: x(t[0]), x2: x(t[0]), y1: y - 15, y2: y + 15, stroke: V.css('viz-ink'), 'stroke-width': 1.5 }, s);
        V.text(s, x(t[0]), y + 34, t[1], { 'text-anchor': t[2], class: 'k-t-muted' });
        V.text(s, x(t[0]), y + 52, N(t[0]), { 'text-anchor': t[2], class: 'k-t-strong' });
      });
      V.marker(s, 'dot', x(p), y, { r: 8, color: 'c2', halo: true });
      V.text(s, Math.max(62, Math.min(w - 62, x(p))), y - 34, 'Ngân hàng ' + N(p), { 'text-anchor': 'middle', class: 'k-t-strong', style: 'fill: ' + V.textColor('c2') });
      k.out('room', N(room, 1) + '%'); k.out('pos', P((p / c - 1) * 100, 1)); k.out('usd', N(p) + ' tỷ đồng');
      k.say(p > hi || p < lo ? 'out' : hi - p < c * .01 ? 'high' : p - lo < c * .01 ? 'low' : 'in');
    }
  });
});
