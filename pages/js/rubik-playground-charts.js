/* rubik-playground-charts.js — ba biểu đồ của trang, vẽ bằng Kit.viz. Chỉ nhận số liệu và vẽ, không giữ trạng thái thí nghiệm.
   Xuất: RubikLab.charts.history, histogram, curve. */
(function (Lab) {
  'use strict';
  /* Nhiều điểm hơn bề rộng thì mỗi cột điểm ảnh giữ điểm thấp nhất và cao nhất: đường không mất đỉnh nào. */
  function thin(from, to, at, room) {
    var out = [], n = to - from + 1, i;
    if (n <= room * 2) { for (i = from; i <= to; i++) out.push([i, at(i)]); return out; }
    for (var b = 0; b < room; b++) {
      var a = from + Math.floor(b * n / room), z = from + Math.floor((b + 1) * n / room), lo = a, hi = a;
      for (i = a; i < z; i++) { if (at(i) < at(lo)) lo = i; if (at(i) > at(hi)) hi = i; }
      [Math.min(lo, hi), Math.max(lo, hi)].forEach(function (k) { if (!out.length || out[out.length - 1][0] < k) out.push([k, at(k)]); });
    }
    if (out[out.length - 1][0] !== to) out.push([to, at(to)]);
    return out;
  }
  function whole(ticks) { return ticks.filter(function (t) { return t === Math.round(t); }); }
  function stage(V, box, o) {
    V.clear(box);
    var svg = V.svg(box, { w: V.innerW(box, 260, 1100), h: o.h, label: o.label }), f = V.frame(svg, { m: { t: 12, r: 14, b: 36, l: 44 } });
    return { svg: svg, f: f };
  }

  Lab.charts = {
    /** o: { entries, from, to, max, mark: step đang xem hoặc null, onHover(step | null), onPick(step) } */
    history: function (V, box, o) {
      var es = o.entries, s = stage(V, box, { h: 236, label: 'Score by step: ' + es[o.to].score + ' of ' + o.max + ' at step ' + o.to }), f = s.f;
      var x = V.linear([o.from, Math.max(o.to, o.from + 10)], [f.x0, f.x1]), y = V.linear([0, o.max], [f.y0, f.y1]), room = Math.floor(f.w);
      V.axes(s.svg, { x: x, y: y, frame: f, xTicks: whole(x.ticks(6)), yTicks: [0, 1, 2, 3, 4].map(function (k) { return k * o.max / 4; }), xLabel: 'Step', yLabel: 'Score' });
      V.refLine(s.svg, o.max, { y: y, frame: f, color: 'c2' });
      V.line(s.svg, thin(o.from, o.to, function (i) { return es[i].best; }, room), { x: x, y: y, color: 'c3', width: 1.75, dash: '5 4' });
      V.line(s.svg, thin(o.from, o.to, function (i) { return es[i].score; }, room), { x: x, y: y, color: 'c1', width: 2 });
      if (o.to - o.from <= 60) for (var i = o.from; i <= o.to; i++) V.circle(s.svg, x(i), y(es[i].score), { r: 3, color: 'c1', ring: false });
      if (o.mark != null && o.mark >= o.from) V.marker(s.svg, 'dot', x(o.mark), y(es[o.mark].score), { r: 6, color: 'c1', halo: true });
      function step(v) { return window.Kit.clamp(Math.round(v), o.from, o.to); }
      var cur = V.cursor(s.svg, { x: x, frame: f, onMove: function (v) { show(step(v)); o.onHover(step(v)); } });
      function show(k) { cur.set(k, [{ y: y(es[k].score), color: 'c1' }, { y: y(es[k].best), color: 'c3', r: 3 }]); }
      s.svg.addEventListener('pointerleave', function () { V.clear(cur.el); o.onHover(null); });
      s.svg.addEventListener('click', function (e) { var p = V.point(s.svg, e).x; if (p >= f.x0 - 8 && p <= f.x1 + 8) o.onPick(step(x.invert(p))); });
      return { show: show };
    },
    /** Phân phối điểm cuối: counts[điểm] = số lần thử. */
    histogram: function (V, box, counts) {
      var s = stage(V, box, { h: 230, label: 'Final score distribution' }), f = s.f, top = Math.max.apply(null, counts), n = counts.length;
      var x = V.linear([-0.5, n - 0.5], [f.x0, f.x1]), y = V.linear([0, top], [f.y0, f.y1]), w = Math.max(1, (f.w / n) * 0.78);
      V.axes(s.svg, { x: x, y: y, frame: f, xTicks: [0, 1, 2, 3, 4].map(function (k) { return k * (n - 1) / 4; }), yTicks: whole(y.ticks(4)), xLabel: 'Final score', yLabel: 'Runs' });
      counts.forEach(function (c, i) { if (c) V.el('rect', { x: x(i) - w / 2, y: y(c), width: w, height: f.y0 - y(c), rx: Math.min(2, w / 3), fill: V.css('c1') }, s.svg); });
    },
    /** Điểm trung bình theo bước. */
    curve: function (V, box, values, max) {
      var s = stage(V, box, { h: 230, label: 'Mean score by step' }), f = s.f, last = values.length - 1;
      var x = V.linear([0, Math.max(1, last)], [f.x0, f.x1]), y = V.linear([0, max], [f.y0, f.y1]);
      V.axes(s.svg, { x: x, y: y, frame: f, xTicks: whole(x.ticks(6)), yTicks: [0, 1, 2, 3, 4].map(function (k) { return k * max / 4; }), xLabel: 'Step', yLabel: 'Mean score' });
      V.refLine(s.svg, max, { y: y, frame: f, color: 'c2' });
      V.line(s.svg, thin(0, last, function (i) { return values[i]; }, Math.floor(f.w)), { x: x, y: y, color: 'c1' });
    }
  };
})(window.RubikLab);
