/* viz/axis.js — trục và lưới. V.frame(svg, {m: {t, r, b, l}}) → {x0, x1, y0, y1, w, h, g} vùng vẽ bên trong lề;
   V.axes(svg, {x, y, frame, xTicks, yTicks, xLabel, yLabel, fmtX, fmtY, grid, xMinor, yMinor}) vẽ lưới mờ + trục + nhãn, trả <g>.
   V.fmt(v, d) → số chung cho nhãn (d chữ số thập phân; bỏ d: tự gọn, dạng mũ khi quá lớn / nhỏ), luôn dùng dấu trừ "−", không có "−0".
   V.minus(s) → đổi dấu "-" đứng trước một số trong chuỗi thành "−" (nhãn trục, V.bind, V.bars tự gọi).
   Lưới ngang, một vạch đáy; vạch trục Y chỉ hiện khi grid là 'both' / false, hoặc yLine: true. yLabel đứng dọc; lề trái hẹp tới mức đè số của trục thì tự nằm ngang trên trục (chừa m.t ≥ 20) hoặc trong khung.
   x, y là thang V.linear hoặc V.log đã khớp với frame. xMinor / yMinor: true (lấy scale.minor(), thang log) hoặc mảng giá trị → vạch phụ ngắn. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.frame = function (svg, o) {
    var m = Object.assign({ t: 16, r: 16, b: 36, l: 44 }, (o && o.m) || {});
    return { x0: m.l, x1: svg.W - m.r, y0: svg.H - m.b, y1: m.t, w: svg.W - m.l - m.r, h: svg.H - m.t - m.b, m: m };
  };
  V.fmt = function (v, d) {
    if (d != null) return sign((+v).toFixed(d));
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e4 || a < 1e-3)) return sign((+v).toExponential(0).replace('e+', 'e'));
    return sign(String(+(+v).toPrecision(4)));
  };
  function sign(s) { return (/^-[0.]+$/.test(s) ? s.slice(1) : s).replace(/-/g, '−'); }
  V.minus = function (s) { return String(s).replace(/(^|[\s(\[,;:=×·±+]|\de)-(?=[\d.∞])/g, '$1−'); };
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
    var side = o.yLine == null ? o.grid === false || o.grid === 'both' : o.yLine;   // đã có lưới ngang thì bỏ vạch dọc cho nhẹ hình
    if (side) V.el('line', { x1: f.x0, x2: f.x0, y1: f.y0, y2: f.y1 }, ax);
    xt.forEach(function (v) {
      V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y0 + 4 }, ax);
      V.text(ax, x(v), f.y0 + 16, V.minus(fx(v)), { 'text-anchor': 'middle' });
    });
    yt.forEach(function (v) {
      if (side) V.el('line', { x1: f.x0 - 4, x2: f.x0, y1: y(v), y2: y(v) }, ax);
      V.text(ax, f.x0 - 7, y(v) + 4, V.minus(fy(v)), { 'text-anchor': 'end' });
    });
    var xm = o.xMinor === true ? (x.minor ? x.minor() : []) : (o.xMinor || []);
    var ym = o.yMinor === true ? (y.minor ? y.minor() : []) : (o.yMinor || []);
    if (xm.length || ym.length) {
      var mg = V.el('g', { class: 'k-axis k-axis--minor' }, g);
      xm.forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y0 + 2.5 }, mg); });
      ym.forEach(function (v) { V.el('line', { x1: f.x0 - 2.5, x2: f.x0, y1: y(v), y2: y(v) }, mg); });
    }
    if (o.xLabel) V.text(g, (f.x0 + f.x1) / 2, svg.H - 4, o.xLabel, { 'text-anchor': 'middle', class: 'k-t-muted' });
    if (o.yLabel) {
      /* Tên trục Y đứng dọc bên trái cột số. Thật sự đè lên số thì lần lượt thử: sát mép trái, nằm ngang trên trục, nằm trong khung ở đầu trục.
         Đo lại khi V.minFont phóng chữ. */
      var ym0 = (f.y0 + f.y1) / 2, yl = V.text(g, 12, ym0, o.yLabel, { 'text-anchor': 'middle', class: 'k-t-muted' }), yTexts = Kit.$$('text', ax).slice(xt.length);
      var placeY = function () {
        var k = V.fontK(svg), nb = yTexts.map(function (t) {
          var q = V.textBox(t), y = +t.getAttribute('y') - q.dy;
          return [f.x0 - 7 - q.w, y - q.h / 2 + 2 * k, f.x0 - 7, y + q.h / 2 - 2 * k];
        });
        var q = V.textBox(yl), up = Math.max(12 * k, f.y1 - 9 * k), opt = [12, 10 * k].map(function (x) {
          return { b: [x - 9 * k, ym0 - q.w / 2, x + 2 * k, ym0 + q.w / 2], x: x, y: ym0, 'text-anchor': 'middle', transform: 'rotate(-90 ' + x + ' ' + ym0 + ')' };
        }).concat({ b: [0, up - 9 * k, q.w, up + 2 * k], x: 0, y: up, 'text-anchor': 'start', transform: '' }, { x: f.x0 + 7, y: f.y1 + 10 * k, 'text-anchor': 'start', transform: '' });
        var c = opt.filter(function (c) { return !c.b || !nb.some(function (n) { return n[0] < c.b[2] && n[2] > c.b[0] && n[1] < c.b[3] && n[3] > c.b[1]; }); })[0];
        ['x', 'y', 'text-anchor', 'transform'].forEach(function (n) { yl.setAttribute(n, c[n]); });
      };
      placeY();
      if (V.onFontK) V.onFontK(svg, yl, placeY);
    }
    return g;
  };
})(window.Kit);
