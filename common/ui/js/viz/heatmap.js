/* viz/heatmap.js — ma trận màu (attention weights, ma trận trọng số, confusion…).
   const hm = V.heatmap(container, matrix, {rows, cols, min, max, diverging, fmt, values, cell, label, onHover, onClick});
   matrix: mảng hai chiều [hàng][cột]. diverging: âm (c2) ← 0 → dương (c1); mặc định tuần tự nền → c1.
   Ô null / NaN / ±Infinity = ô bị che (ví dụ causal mask): kẻ sọc, không màu, không số, không tính vào min / max.
   values: true để in số trong ô (chữ đen / trắng tự chọn theo nền). onHover(i, j, v), onLeave(), onClick(i, j).
   hm.update(matrix), hm.focus(r, c) (c bỏ trống = cả hàng), hm.focus(null) bỏ tô. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.heatmap = function (container, M, o) {
    o = o || {};
    var R = M.length, C = (M[0] || []).length, cell = o.cell || 40;
    var lw = o.rows ? (o.labelW || 72) : 0, th = o.cols ? (o.labelH || 28) : 0;
    var svg = V.svg(container, { w: lw + C * cell + 2, h: th + R * cell + 2, label: o.label || 'Heatmap' });
    if (o.maxW) svg.style.maxWidth = o.maxW + 'px';
    var tip = V.tip(container);
    (o.cols || []).forEach(function (t, j) { V.text(svg, lw + j * cell + cell / 2, th - 9, String(t), { 'text-anchor': 'middle', class: 'k-t-mono' }); });
    (o.rows || []).forEach(function (t, i) { V.text(svg, lw - 8, th + i * cell + cell / 2 + 4, String(t), { 'text-anchor': 'end', class: 'k-t-mono' }); });
    var rects = [], texts = [];
    for (var i = 0; i < R; i++) {
      rects.push([]); texts.push([]);
      for (var j = 0; j < C; j++) {
        var r = V.el('rect', { class: 'k-cell' + (o.onClick ? ' k-hot' : ''), x: lw + j * cell, y: th + i * cell, width: cell, height: cell, rx: 2 }, svg);
        r.dataset.r = i; r.dataset.c = j;
        rects[i].push(r);
        texts[i].push(o.values ? V.text(svg, lw + j * cell + cell / 2, th + i * cell + cell / 2 + 4, '', { 'text-anchor': 'middle', class: 'k-t-mono', 'pointer-events': 'none' }) : null);
      }
    }
    function ok(v) { return v != null && isFinite(v); }
    function paint() {
      var flat = [].concat.apply([], M).filter(ok);
      if (!flat.length) flat = [0];
      var lo = o.min != null ? o.min : Math.min.apply(null, flat), hi = o.max != null ? o.max : Math.max.apply(null, flat);
      var span = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
      for (var i = 0; i < R; i++) for (var j = 0; j < C; j++) {
        var v = M[i][j];
        rects[i][j].classList.toggle('is-masked', !ok(v));
        if (!ok(v)) { rects[i][j].removeAttribute('fill'); if (texts[i][j]) texts[i][j].textContent = ''; continue; }
        var fill = o.diverging ? V.div(v / span) : V.seq((v - lo) / ((hi - lo) || 1));
        rects[i][j].setAttribute('fill', fill);
        if (texts[i][j]) { texts[i][j].textContent = (o.fmt || function (x) { return V.fmt(x, 2); })(v); texts[i][j].style.fill = V.inkOn(fill); }
      }
    }
    svg.addEventListener('pointermove', function (e) {
      var t = e.target.closest && e.target.closest('.k-cell');
      if (!t) { tip.hide(); return; }
      var i = +t.dataset.r, j = +t.dataset.c, p = V.point(svg, e);
      if (!ok(M[i][j])) { tip.hide(); return; }
      var cr = container.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      tip.show(p.px + sr.left - cr.left, p.py + sr.top - cr.top, (o.rows ? o.rows[i] : i) + ' → ' + (o.cols ? o.cols[j] : j) + ': ' + (o.fmt || function (x) { return V.fmt(x, 3); })(M[i][j]));
      if (o.onHover) o.onHover(i, j, M[i][j]);
    });
    svg.addEventListener('pointerleave', function () { tip.hide(); if (o.onLeave) o.onLeave(); });
    if (o.onClick) svg.addEventListener('click', function (e) { var t = e.target.closest('.k-cell'); if (t) o.onClick(+t.dataset.r, +t.dataset.c); });
    paint();
    V.onTheme(paint);
    return {
      el: svg,
      update: function (m) { M = m; paint(); },
      focus: function (r, c) { if (r == null) r = -1; rects.forEach(function (row, i) { row.forEach(function (x, j) { x.classList.toggle('is-focus', i === r && (c == null || j === c)); }); }); }
    };
  };
})(window.Kit);
