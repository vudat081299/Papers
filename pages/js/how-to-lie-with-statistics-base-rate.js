/* Mô hình 4 — nguy cơ tương đối và tuyệt đối. Hai khối, mỗi khối 1,000 chấm; người gặp rủi ro là chấm đậm to, phần lẻ là chấm có diện tích theo đúng phần ấy. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var F = window.LIE_FMT, P = [1 / 100000, 1 / 20000, 1 / 7000, 1 / 2000, 1 / 500, 1 / 100, 1 / 20, 1 / 5], NAME = ['1/100,000', '1/20,000', '1/7,000', '1/2,000', '1/500', '1/100', '1/20', '1/5'], COLS = 40;
  function per(p) { var v = p * 10000; return F(v, v < 1 ? 2 : (v < 10 ? 1 : 0)); }
  function dot(x, y, r) { return 'M' + (x - r).toFixed(1) + ' ' + y.toFixed(1) + 'a' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 1 0 ' + (2 * r).toFixed(2) + ' 0a' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 1 0 ' + (-2 * r).toFixed(2) + ' 0z'; }
  window.LIE_LAB(Kit, 'lab-base', {
    ranges: [['p', 'Tỉ lệ ban đầu', 0, 7, 1, 2, function (v) { return NAME[v]; }], ['m', 'Nhân lên', 11, 50, 1, 20, function (v) { return '×' + F(v / 10, 1); }]],
    reads: [['rel', 'Tiêu đề sẽ viết', '', 1], ['abs', 'Thêm bao nhiêu người'], ['ba', 'Trước → sau']],
    notes: ['cap', 'cap-few'],
    draw: function (k, w) {
      var V = k.V, p0 = P[k.v.p], p1 = Math.min(1, p0 * k.v.m / 10);
      k.out('rel', '+' + F((p1 / p0 - 1) * 100) + '%'); k.out('abs', '+' + per(p1 - p0)); k.out('ba', per(p0) + ' → ' + per(p1));
      var gap = w >= 560 ? 32 : 16, gw = Math.min((w - gap - 4) / 2, 400), cell = gw / COLS, left = (w - 2 * gw - gap) / 2, top = 28, s = k.svg(w, Math.ceil(top + 1000 / COLS * cell + 30));
      [[p0, 'Trước: '], [p1, 'Sau: ']].forEach(function (g, j) {
        var x0 = left + j * (gw + gap), c = g[0] * 1000, full = Math.floor(c + 1e-9), frac = c - full, off = '', on = '', big = Math.max(1.4, cell * 0.42);
        for (var q = 0; q < 1000; q++) {
          var x = x0 + (q % COLS + 0.5) * cell, y = top + (Math.floor(q / COLS) + 0.5) * cell;
          if (q < full) on += dot(x, y, big);
          else { off += dot(x, y, Math.max(0.8, cell * 0.2)); if (q === full && frac > 0.001) on += dot(x, y, big * Math.sqrt(frac)); }
        }
        if (off) V.el('path', { d: off, fill: V.css('viz-mute'), 'fill-opacity': .55 }, s);
        if (on) V.el('path', { d: on, fill: V.css('c2') }, s);
        V.text(s, x0, 16, g[1] + per(g[0]), { class: j ? 'k-t-strong' : 'k-t-muted' });
      });
      k.note(p1 * 1000 < 1 ? 'cap-few' : 'cap');
    }
  });
});
