/* viz/axis.js — trục và lưới. V.frame(svg, {m: {t, r, b, l}}) → {x0, x1, y0, y1, w, h, g} vùng vẽ bên trong lề;
   V.axes(svg, {x, y, frame, xTicks, yTicks, xLabel, yLabel, fmtX, fmtY, grid, xMinor, yMinor}) vẽ lưới mờ + trục + nhãn, trả <g>.
   x, y là thang V.linear hoặc V.log đã khớp với frame. xMinor / yMinor: true (lấy scale.minor(), thang log) hoặc mảng giá trị → vạch phụ ngắn. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.frame = function (svg, o) {
    var m = Object.assign({ t: 16, r: 16, b: 36, l: 44 }, (o && o.m) || {});
    return { x0: m.l, x1: svg.W - m.r, y0: svg.H - m.b, y1: m.t, w: svg.W - m.l - m.r, h: svg.H - m.t - m.b, m: m };
  };
  V.fmt = function (v, d) {
    if (d != null) return (+v).toFixed(d);
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e4 || a < 1e-3)) return (+v).toExponential(0).replace('e+', 'e');
    return String(+(+v).toPrecision(4));
  };
  V.axes = function (svg, o) {
    var f = o.frame || V.frame(svg), x = o.x, y = o.y;
    var g = V.el('g', { class: 'k-axes' }, svg);
    var fx = o.fmtX || V.fmt, fy = o.fmtY || V.fmt;
    var xt = Array.isArray(o.xTicks) ? o.xTicks : x.ticks(o.xTicks || 6);
    var yt = Array.isArray(o.yTicks) ? o.yTicks : y.ticks(o.yTicks || 5);
    if (o.grid !== false) {
      var gg = V.el('g', { class: 'k-grid' }, g);
      yt.forEach(function (v) { V.el('line', { x1: f.x0, x2: f.x1, y1: y(v), y2: y(v) }, gg); });
      if (o.grid === 'both') xt.forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y1 }, gg); });
    }
    var ax = V.el('g', { class: 'k-axis' }, g);
    V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0 }, ax);
    V.el('line', { x1: f.x0, x2: f.x0, y1: f.y0, y2: f.y1 }, ax);
    xt.forEach(function (v) {
      V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y0 + 4 }, ax);
      V.text(ax, x(v), f.y0 + 16, fx(v), { 'text-anchor': 'middle' });
    });
    yt.forEach(function (v) {
      V.el('line', { x1: f.x0 - 4, x2: f.x0, y1: y(v), y2: y(v) }, ax);
      V.text(ax, f.x0 - 7, y(v) + 4, fy(v), { 'text-anchor': 'end' });
    });
    var xm = o.xMinor === true ? (x.minor ? x.minor() : []) : (o.xMinor || []);
    var ym = o.yMinor === true ? (y.minor ? y.minor() : []) : (o.yMinor || []);
    if (xm.length || ym.length) {
      var mg = V.el('g', { class: 'k-axis k-axis--minor' }, g);
      xm.forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y0 + 2.5 }, mg); });
      ym.forEach(function (v) { V.el('line', { x1: f.x0 - 2.5, x2: f.x0, y1: y(v), y2: y(v) }, mg); });
    }
    if (o.xLabel) V.text(g, (f.x0 + f.x1) / 2, svg.H - 4, o.xLabel, { 'text-anchor': 'middle', class: 'k-t-muted' });
    if (o.yLabel) V.text(g, 12, (f.y0 + f.y1) / 2, o.yLabel, { 'text-anchor': 'middle', class: 'k-t-muted', transform: 'rotate(-90 12 ' + (f.y0 + f.y1) / 2 + ')' });
    return g;
  };
})(window.Kit);
