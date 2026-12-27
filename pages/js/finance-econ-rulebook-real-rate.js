/* viz-real — lãi suất thực r = i − π. Mặc định 8% và 6%: r = 2%, 100 triệu thành 108, sức mua 108 / 1.06 = 101.9 triệu. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, P = window.FER_PCT, pc = function (v) { return N(v, 1) + '%'; };
  window.FER_LAB(Kit, 'viz-real', {
    ranges: [['i', 'Lãi ghi trên hợp đồng', 0, 16, .5, 8, pc], ['p', 'Lạm phát năm tới (dự kiến)', 0, 16, .5, 6, pc]],
    reads: [['r', 'Lãi suất thực', '+16.0%'], ['got', 'Gửi 100 triệu, nhận về', '116.0 triệu'], ['buy', 'Sức mua theo giá hôm nay', '116.0 triệu']],
    notes: ['good', 'thin', 'zero', 'loss'],
    draw: function (k, w) {
      var V = k.V, i = k.v.i, p = k.v.p, r = i - p, s = k.svg(w, 178), x = V.linear([0, 16], [4, w - 4]), Y = 148;
      [0, 4, 8, 12, 16].forEach(function (t) {
        V.el('line', { x1: x(t), x2: x(t), y1: 22, y2: Y, stroke: V.css('viz-grid') }, s);
        V.text(s, x(t), Y + 18, t + '%', { class: 'k-t-muted', 'text-anchor': t === 0 ? 'start' : t === 16 ? 'end' : 'middle' });
      });
      function bar(y, a, b, color, name) {
        V.text(s, x(0), y - 6, name, { class: color === 'c2' ? 'k-t-strong' : 'k-t-muted' });
        if (b > a) V.el('rect', { x: x(a), y: y, width: x(b) - x(a), height: 18, rx: 4, fill: V.tone(s, color, 'x') }, s);
        else V.el('line', { x1: x(a), x2: x(a), y1: y - 2, y2: y + 20, stroke: V.css(color), 'stroke-width': 3 }, s);
      }
      bar(20, 0, i, 'c1', 'Lãi ghi trên hợp đồng ' + pc(i));
      bar(66, 0, p, 'viz-3', 'Giá cả tăng ' + pc(p));
      bar(112, Math.min(i, p), Math.max(i, p), 'c2', (r < 0 ? 'Phần mất đi ' : 'Phần còn lại ') + P(r, 1));
      k.out('r', P(r, 1)); k.out('got', N(100 + i, 1) + ' triệu'); k.out('buy', N((100 + i) / (1 + p / 100), 1) + ' triệu');
      k.say(r >= 1.5 ? 'good' : r > .24 ? 'thin' : r > -.24 ? 'zero' : 'loss');
    }
  });
});
