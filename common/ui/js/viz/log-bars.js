/* viz/log-bars.js — cột theo layer trên trục log quanh mốc 1 (gradient lớn dần / tắt dần qua từng layer).
   const b = V.logBars(parent, values, {x0, x1, y, half, decades, color, layers, skip, dir, ticks});
     values[i]: số thật của layer i (âm thì cột nhạt hơn; 0 coi như nhỏ vô hạn). Cột đi lên khi |v| > 1, đi xuống khi |v| < 1.
     y: toạ độ mốc 1; half: chiều cao mỗi nửa (mặc định 44); decades: số bậc 10 mỗi nửa (mặc định 8; số lẻ như Math.log10(3) cũng được). Vượt trục thì có tam giác ở đầu cột.
     dir: 'down' | 'up' — chỉ vẽ một nửa trục (mọi số ≤ 1, hoặc ≥ 1): cột treo từ mốc 1 xuống, hoặc mọc từ mốc 1 lên, và nhạt dần khi về gần 1. ticks: số mũ của các vạch giữa, vd. [2, 4].
     layers: true vẽ hàng ô layer bên dưới; skip: true thêm cung lối tắt dưới mỗi ô (residual). Nhãn trục cần ~40 đơn vị bên trái x0.
   Trả {center(i), bw, bottom} — bottom: mép dưới của mọi thứ đã vẽ, để đặt chú thích. V.pow10(n) → "10⁻⁸". */
(function (Kit) {
  'use strict';
  var V = Kit.viz, SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  /** Ghi số vào readout / output (HTML): số mũ Unicode ("10²³", nét quá nhỏ ở chữ mono) thành <sup>. Trong SVG dùng thẳng V.pow10. */
  V.put = function (el, text) {
    text = String(text);
    el.setAttribute('data-k-text', text);
    el.replaceChildren.apply(el, text.split(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)/).filter(Boolean).map(function (t) {
      return '⁰¹²³⁴⁵⁶⁷⁸⁹⁻'.indexOf(t[0]) < 0 ? t : Kit.h('sup', null, t.replace(/./g, function (c) { return '0123456789−'.charAt('⁰¹²³⁴⁵⁶⁷⁸⁹⁻'.indexOf(c)); }));
    }));
  };
  V.pow10 = function (n) { return '10' + (n < 0 ? '⁻' : '') + String(Math.abs(n)).split('').map(function (d) { return SUP[+d]; }).join(''); };
  V.logBars = function (parent, values, o) {
    var D = o.decades || 8, h = o.half || 44, y = o.y, n = values.length, cw = (o.x1 - o.x0) / n, bw = Math.max(1.5, Math.min(26, cw * 0.68)), c = V.css(o.color || 'c1'), one = o.dir === 'down' ? -1 : o.dir === 'up' ? 1 : 0;
    var g = V.el('g', { class: 'k-logbars' }, parent), ax = V.el('g', { class: 'k-axis' }, g);
    var marks = [0].concat(o.ticks || [], D), lev = one ? marks.map(function (t) { return t * one; }) : [0].concat.apply([0], marks.slice(1).map(function (t) { return [t, -t]; }));
    lev.map(function (t) { return [t, !t ? '1' : t % 1 ? V.fmt(+Math.pow(10, t).toPrecision(2)) : V.pow10(t)]; }).forEach(function (t) {
      var yy = y - t[0] / D * h;
      V.el('line', { x1: o.x0, x2: o.x1, y1: yy, y2: yy, 'stroke-dasharray': t[0] && !one ? '3 4' : null, 'stroke-opacity': t[0] ? 0.55 : null, style: one && t[0] ? 'stroke: var(--viz-grid); stroke-opacity: 1' : null }, ax);
      V.text(ax, o.x0 - 7, yy + 4, t[1], { 'text-anchor': 'end' });
    });
    var center = function (i) { return o.x0 + (i + 0.5) * cw; };
    values.forEach(function (v, i) {
      var l = v === 0 ? -Infinity : Math.log10(Math.abs(v)), up = l >= 0, len = Math.min(D, Math.abs(l)) / D * h, x = center(i);
      if (len > 0.3) V.el('rect', { x: x - bw / 2, y: up ? y - len : y, width: bw, height: len, rx: Math.min(3, bw / 4), fill: V.tone(g, up ? c : V.tint(c, 82), 'y'), 'fill-opacity': v < 0 ? 0.45 : one ? .42 + .58 * Math.sqrt(len / h) : .78 + .22 * len / h }, g);
      if (Math.abs(l) > D) {
        var s = up ? -1 : 1, t = y + s * (h + 2), a = Math.min(4, Math.max(2, cw / 2 - 0.5));
        V.el('path', { d: 'M' + (x - a) + ',' + t + 'h' + 2 * a + 'L' + x + ',' + (t + s * 6) + 'Z', fill: c }, g);
      }
    });
    var bottom = (one > 0 ? y : y + h) + 10;
    if (o.layers) {
      values.forEach(function (_, i) {
        var x = center(i), hw = cw / 2 - 1;
        V.el('rect', { x: x - bw / 2, y: bottom + 2, width: bw, height: 14, rx: Math.min(4, bw / 3), class: 'k-vcard', style: { stroke: o.skip ? c : 'var(--viz-axis)' } }, g);
        if (o.skip) V.el('path', { d: 'M' + (x - hw) + ',' + (bottom + 16) + 'Q' + x + ',' + (bottom + 34) + ' ' + (x + hw) + ',' + (bottom + 16), fill: 'none', stroke: c, 'stroke-width': 1.5, 'stroke-linecap': 'round' }, g);
      });
      bottom += o.skip ? 28 : 18;
    }
    return { el: g, center: center, bw: bw, bottom: bottom };
  };
})(window.Kit);
