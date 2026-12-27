/* Hình lab-sdt — phát hiện tín hiệu, hai phân phối chuẩn cùng phương sai: nhiễu N(0, 1), tín hiệu N(d′, 1), ngưỡng c. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  function f1(v) { return v.toFixed(1); }
  window.PSY_LAB(Kit, 'lab-sdt', {
    ranges: [['d', 'Năng lực phân biệt d′', 0, 4, 0.1, 1.8, f1], ['c', 'Ngưỡng quyết định', -3, 6, 0.1, 1.5, f1]],
    reads: [['hit', 'Bắt đúng', '100%'], ['miss', 'Bỏ sót', '100%'], ['fa', 'Báo nhầm', '100%'], ['cr', 'Cho qua đúng', '100%']],
    notes: ['blind', 'loose', 'strict', 'mid'],
    legend: [{ label: 'có tín hiệu', kind: 'line', color: 'c1' }, { label: 'không có tín hiệu', kind: 'dash', color: 'viz-axis' }, { label: 'ngưỡng', kind: 'line', color: 'c2' }],
    draw: function (k, w) {
      var V = k.V, d = k.v.d, c = k.v.c, dom = [-3.4, 7.4];
      var s = k.svg(w, 270), f = V.frame(s, { m: { l: 14, r: 14, t: 30, b: 42 } });
      var x = V.linear(dom, [f.x0, f.x1]), y = V.linear([0, 0.42], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xLabel: k.T('x'), yTicks: [], grid: false });
      function part(m, color, op) {
        var p = V.fn(function (v) { return V.normal(v, m, 1); }, [c, dom[1]], 90);
        V.el('path', { d: V.path([[c, 0]].concat(p, [[dom[1], 0]]), x, y) + 'Z', fill: V.css(color), opacity: op }, s);
      }
      part(d, 'viz-3', 0.45); part(0, 'c2', 0.4);
      V.line(s, V.fn(function (v) { return V.normal(v, 0, 1); }, dom, 160), { x: x, y: y, color: 'viz-axis', dash: '6 4', width: 2 });
      V.line(s, V.fn(function (v) { return V.normal(v, d, 1); }, dom, 160), { x: x, y: y, color: 'c1' });
      V.el('line', { x1: x(c), x2: x(c), y1: 24, y2: f.y0, stroke: V.css('c2'), 'stroke-width': 2.5 }, s);
      V.text(s, x(c) - 8, 16, '← ' + k.T('no'), { 'text-anchor': 'end', class: 'k-t-muted' });
      V.text(s, x(c) + 8, 16, k.T('yes') + ' →', { class: 'k-t-strong' });
      var hit = 1 - window.PSY_CDF(c - d), fa = 1 - window.PSY_CDF(c);
      function p(v) { return Math.round(v * 100) + '%'; }
      k.out('hit', p(hit)); k.out('miss', p(1 - hit)); k.out('fa', p(fa)); k.out('cr', p(1 - fa));
      k.say(d < 0.4 ? 'blind' : fa > 0.4 ? 'loose' : hit < 0.5 ? 'strict' : 'mid');
    }
  });
});
