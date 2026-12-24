/* viz/axis.js — trục và lưới. V.frame(svg, {m: {t, r, b, l}}) → {x0, x1, y0, y1, w, h, g} vùng vẽ bên trong lề;
   V.axes(svg, {x, y, frame, xTicks, yTicks, xLabel, yLabel, fmtX, fmtY, grid, xMinor, yMinor}) vẽ lưới mờ + trục + nhãn, trả <g>.
     x, y là thang V.linear, V.log hoặc V.band đã khớp với frame; chỉ cần một trục thì trục kia ghi null.
     Trục phân loại: V.band(['A', 'B'], …) (hoặc V.band(n, …) và xTicks: ['A', 'B']) → một nhãn giữa mỗi ô, không vạch; nhãn dài xuống hai dòng, còn dài thì "…".
     Lưới ngang, một vạch đáy; vạch trục Y chỉ hiện khi grid là 'both' / false, hoặc yLine: true. yLabel đứng dọc; lề trái hẹp tới mức đè số của trục thì tự nằm ngang trên trục (chừa m.t ≥ 20) hoặc trong khung.
     xMinor / yMinor: true (lấy scale.minor(), thang log) hoặc mảng giá trị → vạch phụ ngắn.
   V.fmt(v, d) → số chung cho nhãn: 12,000 · 0.25 · −3. d: số chữ số thập phân; bỏ d: 4 chữ số có nghĩa, phần nguyên giữ đủ, dạng mũ khi ≥ 1e7 hoặc < 1e-3. Dấu trừ "−", không có "−0".
   V.fmtTicks(mốc, room) → nhãn cho cả dãy mốc: thêm chữ số để hai mốc không trùng chữ; dài hơn room (đơn vị viewBox, cỡ chữ 11) thì viết gọn 12K, 1.5M. V.axes tự dùng khi không có fmtX / fmtY.
   V.minus(s) → đổi dấu "-" đứng trước một số trong chuỗi thành "−" (nhãn trục, V.bind, V.bars tự gọi). */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.frame = function (svg, o) {
    var m = Object.assign({ t: 16, r: 16, b: 36, l: 44 }, (o && o.m) || {});
    return { x0: m.l, x1: svg.W - m.r, y0: svg.H - m.b, y1: m.t, w: svg.W - m.l - m.r, h: svg.H - m.t - m.b, m: m };
  };

  function sign(s) { return (/^-[0.,]+$/.test(s) ? s.slice(1) : s).replace(/-/g, '−'); }
  function group(s) { return s.replace(/^-?\d+/, function (n) { return n.replace(/\B(?=(\d{3})+$)/g, ','); }); }
  /** sig: số chữ số có nghĩa; phần nguyên không bao giờ bị làm tròn mất chữ số. */
  function general(v, sig, exp) {
    var a = Math.abs(v);
    if (a !== 0 && isFinite(a) && (exp || a >= 1e7 || a < 1e-3)) return (+v.toPrecision(sig)).toExponential().replace('e+', 'e');
    if (!isFinite(a)) return String(v);
    return group(String(+v.toPrecision(Math.max(sig, a >= 1 ? Math.floor(Math.log10(a)) + 1 : 1))));
  }
  V.fmt = function (v, d) { return sign(d != null ? group((+v).toFixed(d)) : general(+v, 4)); };
  function wide(s) { return s.length * 6.7; }   // chữ trục: mono cỡ 11
  V.fmtTicks = function (ts, room) {
    var abs = ts.map(Math.abs).filter(Boolean), hi = Math.max.apply(null, abs.concat(0));
    var exp = hi >= 1e7 && Math.min.apply(null, abs) >= hi / 100;   // trục đều tới hàng chục triệu: mọi mốc cùng dạng mũ
    var tries = [4, 5, 6, 7, 8, 9, 10, 12].map(function (g) { return function (v) { return sign(general(v, g, exp && v !== 0)); }; })
      .concat([3, 4, 5, 6].map(function (g) { return function (v) { return V.compact(v, g); }; }));
    var best = null, least = Infinity;   // không cách nào vừa room: lấy cách ngắn nhất
    for (var i = 0; i < tries.length; i++) {
      var out = ts.map(function (v) { return tries[i](v); });
      if (out.some(function (s, j) { return j > 0 && s === out[j - 1] && ts[j] !== ts[j - 1]; })) continue;
      var w = Math.max.apply(null, out.map(wide));
      if (room == null || w <= room) return out;
      if (w < least - .1) { best = out; least = w; }
    }
    return best || ts.map(function (v) { return V.fmt(v); });
  };
  V.minus = function (s) { return String(s).replace(/(^|[\s(\[,;:=×·±+]|\de)-(?=[\d.∞])/g, '$1−'); };

  /** Thang là V.band → mảng tên ô (tên truyền ở xTicks / yTicks, tên trong thang, hoặc 1, 2, 3…); thang số → null. */
  function cats(s, ticks) {
    if (!s || typeof s.center !== 'function') return null;
    var names = Array.isArray(ticks) ? ticks : s.names || [], out = [];
    for (var i = 0; i < (s.n || names.length); i++) out.push(names[i] == null ? String(i + 1) : String(names[i]));
    return out;
  }
  function catText(g, x, y, str, room, anchor, lines) {
    var t = V.text(g, x, y, str, { 'text-anchor': anchor });
    function fits(s) { t.textContent = s; var w = 0; try { w = t.getComputedTextLength(); } catch (e) { /* đang ẩn */ } return (w || wide(s)) <= room; }
    if (fits(str)) return;
    var rows = [''];
    str.split(' ').forEach(function (w) {
      var i = rows.length - 1, next = rows[i] ? rows[i] + ' ' + w : w;
      if (rows[i] && rows.length < lines && !fits(next)) rows.push(w); else rows[i] = next;
    });
    var cut = false;
    rows = rows.map(function (r) {
      if (fits(r)) return r;
      cut = true;
      while (r.length > 1 && !fits(r + '…')) r = r.slice(0, -1).trim();
      return r + '…';
    });
    t.textContent = '';
    rows.forEach(function (r, i) { V.el('tspan', { x: x, dy: i ? '1.15em' : null, text: r }, t); });
    if (cut) V.el('title', { text: str }, t);
  }

  V.axes = function (svg, o) {
    var x = o.x, y = o.y;
    if (!x && !y) throw new Error('V.axes: pass at least one scale, e.g. V.axes(svg, { x: V.linear([0, 10], [f.x0, f.x1]), y: V.linear([0, 1], [f.y0, f.y1]) })');
    if (x === undefined || y === undefined) console.warn('V.axes: no ' + (x ? 'y' : 'x') + ' scale, so that axis is not drawn. Pass ' + (x ? 'y' : 'x') + ': null if that is what you want.');
    var f = o.frame || V.frame(svg), k = V.fontK ? V.fontK(svg) : 1;
    var g = V.el('g', { class: 'k-axes' }, svg);
    var bx = cats(x, o.xTicks), by = cats(y, o.yTicks);
    var xt = !x || bx ? [] : Array.isArray(o.xTicks) ? o.xTicks : x.ticks(o.xTicks || 6);
    var yt = !y || by ? [] : Array.isArray(o.yTicks) ? o.yTicks : y.ticks(o.yTicks || 5);
    var xs = o.fmtX ? xt.map(function (v) { return o.fmtX(v); }) : V.fmtTicks(xt, xt.length > 1 ? Math.abs(x(xt[1]) - x(xt[0])) / k - 6 : null);
    var ys = o.fmtY ? yt.map(function (v) { return o.fmtY(v); }) : V.fmtTicks(yt, (f.x0 - 7) / k);
    if (o.grid !== false) {
      var gg = V.el('g', { class: 'k-grid' }, g);
      yt.forEach(function (v) { V.el('line', { x1: f.x0, x2: f.x1, y1: y(v), y2: y(v) }, gg); });
      if (o.grid === 'both' || by) xt.forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y1 }, gg); });
    }
    var ax = V.el('g', { class: 'k-axis' }, g);
    if (x) V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0 }, ax);
    var side = y && (o.yLine == null ? by || o.grid === false || o.grid === 'both' : o.yLine);   // đã có lưới ngang thì bỏ vạch dọc cho nhẹ hình
    if (side) V.el('line', { x1: f.x0, x2: f.x0, y1: f.y0, y2: f.y1 }, ax);
    xt.forEach(function (v, i) {
      V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y0 + 4 }, ax);
      V.text(ax, x(v), f.y0 + 16, V.minus(xs[i]), { 'text-anchor': 'middle' });
    });
    if (bx) bx.forEach(function (t, i) { catText(ax, x.center(i), f.y0 + 16, t, Math.abs(x.step) - 4, 'middle', 2); });
    var xCount = Kit.$$('text', ax).length;
    yt.forEach(function (v, i) {
      if (side) V.el('line', { x1: f.x0 - 4, x2: f.x0, y1: y(v), y2: y(v) }, ax);
      V.text(ax, f.x0 - 7, y(v) + 4, V.minus(ys[i]), { 'text-anchor': 'end' });
    });
    if (by) by.forEach(function (t, i) { catText(ax, f.x0 - 7, y.center(i) + 4, t, f.x0 - 9, 'end', 1); });
    var xm = !x ? [] : o.xMinor === true ? (x.minor ? x.minor() : []) : (o.xMinor || []);
    var ym = !y ? [] : o.yMinor === true ? (y.minor ? y.minor() : []) : (o.yMinor || []);
    if (xm.length || ym.length) {
      var mg = V.el('g', { class: 'k-axis k-axis--minor' }, g);
      xm.forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y0 + 2.5 }, mg); });
      ym.forEach(function (v) { V.el('line', { x1: f.x0 - 2.5, x2: f.x0, y1: y(v), y2: y(v) }, mg); });
    }
    if (o.xLabel) V.text(g, (f.x0 + f.x1) / 2, svg.H - 4, o.xLabel, { 'text-anchor': 'middle', class: 'k-t-muted' });
    if (o.yLabel) {
      /* Tên trục Y đứng dọc bên trái cột số. Thật sự đè lên số thì lần lượt thử: sát mép trái, nằm ngang trên trục, nằm trong khung ở đầu trục.
         Đo lại khi V.minFont phóng chữ. */
      var ym0 = (f.y0 + f.y1) / 2, yl = V.text(g, 12, ym0, o.yLabel, { 'text-anchor': 'middle', class: 'k-t-muted' }), yTexts = Kit.$$('text', ax).slice(xCount);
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
