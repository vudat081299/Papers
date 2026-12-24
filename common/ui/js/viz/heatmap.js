/* viz/heatmap.js — ma trận màu (attention weights, ma trận trọng số, confusion…).
   const hm = V.heatmap(container, matrix, {rows, cols, min, max, diverging, fmt, values, cell, label, onHover, onClick});
   matrix: mảng hai chiều [hàng][cột]. diverging: âm (san hô) ← 0 → dương (ngọc); mặc định tuần tự trên thang ngọc (V.seq). color: thang nền → màu ấy; accent: màu khung hàng / ô đang chọn (mặc định c3).
   Ô null / NaN / ±Infinity = ô bị che (ví dụ causal mask): xám viền đứt, không màu, không số, không tính vào min / max.
   values: true để in số trong ô (chữ đen / trắng tự chọn theo nền). onHover(i, j, v), onLeave(), onClick(i, j).
   hm.update(matrix), hm.focus(r, c) (c bỏ trống = cả hàng), hm.focus(null) bỏ tô. hm.layout = {left, top, cell, w, h} (viewBox).
   colLabels: false → không in nhãn cột (đã có hàng token của V.arcs ngay trên); tooltip vẫn dùng cols.
   minFont: true → V.minFont trên svg; nhãn cột dài hơn ô thì cả hàng nhãn xoay chéo (hình cao thêm);
   nhãn hàng dài hơn labelW thì cắt "…" (chữ đủ trong <title>). */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.heatmap = function (container, M, o) {
    o = o || {};
    var R = M.length, C = (M[0] || []).length, cell = o.cell || 40, gap = Math.max(1.5, cell * .06), rx = +(cell * .15).toFixed(1);
    var lw = o.rows ? (o.labelW || 72) : 0, named = o.cols && o.colLabels !== false, th = named ? (o.labelH || 28) : 0;
    var svg = V.svg(container, { w: lw + C * cell + 2, h: th + R * cell + 2, label: o.label || 'Heatmap' });
    if (o.maxW) svg.style.maxWidth = o.maxW + 'px';
    var tip = V.tip(container);
    var labels = [];   // [text node, chuỗi gốc, bề rộng tối đa (đơn vị viewBox)]
    (named ? o.cols : []).forEach(function (t, j) { labels.push([V.text(svg, lw + j * cell + cell / 2, th - 9, String(t), { 'text-anchor': 'middle', class: 'k-t-mono' }), String(t), cell - 4]); });
    (o.rows || []).forEach(function (t, i) { labels.push([V.text(svg, lw - 8, th + i * cell + cell / 2 + 4, String(t), { 'text-anchor': 'end', class: 'k-t-mono' }), String(t), lw - 12]); });
    /* Nhãn dài hơn ô (hoặc phóng to bởi V.minFont trên màn hẹp) thì cắt bằng "…", chữ đủ nằm trong <title> (rê chuột thấy). */
    function fitLabels() {
      var k = V.fontK(svg), ch = 6.7 * k;   // bề rộng một ký tự mono 11px ≈ 6.7 đơn vị
      tilt(ch);
      labels.forEach(function (L) {
        if (L[3]) return;
        var max = Math.max(1, Math.floor(L[2] / ch)), s = L[1];
        L[0].textContent = s.length > max ? s.slice(0, Math.max(1, max - 1)) + '…' : s;
        if (s.length > max) V.el('title', { text: s }, L[0]);
      });
    }
    /* Nhãn cột không vừa ô: xoay 45°, chữ kết thúc ngay trên cột; nới viewBox lên trên, toạ độ ô không đổi. */
    function tilt(ch) {
      var L = labels.slice(0, named ? C : 0), len = Math.max.apply(null, [0].concat(L.map(function (l) { return l[1].length; }))), on = len > Math.floor((cell - 4) / ch), up = 0;
      if (on) up = Math.max(0, Math.ceil((len * ch + 8) * .71 + 8 - th));
      L.forEach(function (l, j) {
        var x = lw + j * cell + cell / 2;
        l[3] = on;
        if (on) { l[0].textContent = l[1]; l[0].setAttribute('text-anchor', 'end'); l[0].setAttribute('x', x + 2); l[0].setAttribute('transform', 'rotate(45 ' + (x + 2) + ' ' + (th - 9) + ')'); }
        else { l[0].setAttribute('text-anchor', 'middle'); l[0].setAttribute('x', x); l[0].removeAttribute('transform'); }
      });
      if (up !== tilt.up) { tilt.up = up; svg.setAttribute('viewBox', '0 ' + -up + ' ' + (lw + C * cell + 2) + ' ' + (th + R * cell + 2 + up)); }
    }
    tilt.up = 0;
    fitLabels();
    if (o.minFont) V.minFont(svg, Object.assign({ onChange: fitLabels }, typeof o.minFont === 'object' ? o.minFont : {}));
    else if (labels.length) new ResizeObserver(function () { fitLabels(); }).observe(svg);
    var rects = [], texts = [];
    for (var i = 0; i < R; i++) {
      rects.push([]); texts.push([]);
      for (var j = 0; j < C; j++) {
        var r = V.el('rect', { class: 'k-cell' + (o.onClick ? ' k-hot' : ''), x: lw + j * cell + gap / 2, y: th + i * cell + gap / 2, width: cell - gap, height: cell - gap, rx: rx }, svg);
        r.dataset.r = i; r.dataset.c = j;
        rects[i].push(r);
        texts[i].push(o.values ? V.text(svg, lw + j * cell + cell / 2, th + i * cell + cell / 2 + 4, '', { 'text-anchor': 'middle', class: 'k-t-mono k-t-fixed', 'pointer-events': 'none' }) : null);
      }
    }
    var sel = V.el('rect', { class: 'k-cell-sel', rx: rx + 1, visibility: 'hidden', style: o.accent ? '--c: ' + V.css(o.accent) : null }, svg);   // một khung quanh cả hàng / ô đang chọn
    /* Số trong ô: cỡ thật luôn ≥ 11px. Ô hẹp thì bỏ số 0 đầu (".64"); vẫn không vừa thì ẩn cả bảng số (số vẫn có ở tooltip và readout). */
    function fitValues() {
      if (!o.values) return;
      var sc = svg.getBoundingClientRect().width / (lw + C * cell + 2) || 1, fs = Math.max(11, 11 / sc), room = (cell - gap - 1) / (fs * .61);
      var all = [].concat.apply([], texts), len = function (s) { return Math.max.apply(null, all.map(function (t) { return (t.__v || '').replace(s ? /^([−-]?)0\./ : /$^/, '$1.').length; })); };
      var strip = len(false) > room, hide = strip && len(true) > room;
      all.forEach(function (t) { t.style.fontSize = fs + 'px'; t.textContent = hide ? '' : strip ? (t.__v || '').replace(/^([−-]?)0\./, '$1.') : t.__v || ''; });
    }
    if (o.values) new ResizeObserver(fitValues).observe(svg);
    function ok(v) { return v != null && isFinite(v); }
    function paint() {
      var flat = [].concat.apply([], M).filter(ok);
      if (!flat.length) flat = [0];
      var lo = o.min != null ? o.min : Math.min.apply(null, flat), hi = o.max != null ? o.max : Math.max.apply(null, flat);
      var span = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
      for (var i = 0; i < R; i++) for (var j = 0; j < C; j++) {
        var v = M[i][j];
        rects[i][j].classList.toggle('is-masked', !ok(v));
        if (!ok(v)) { rects[i][j].removeAttribute('fill'); if (texts[i][j]) texts[i][j].__v = ''; continue; }
        var fill = o.diverging ? V.div(v / span, svg) : V.seq((v - lo) / ((hi - lo) || 1), o.color || svg, svg);
        rects[i][j].setAttribute('fill', fill);
        if (texts[i][j]) { texts[i][j].__v = V.minus((o.fmt || function (x) { return V.fmt(x, 2); })(v)); texts[i][j].style.fill = V.inkOn(fill); }
      }
      fitValues();
    }
    svg.addEventListener('pointermove', function (e) {
      var t = e.target.closest && e.target.closest('.k-cell');
      if (!t) { tip.hide(); return; }
      var i = +t.dataset.r, j = +t.dataset.c, p = V.point(svg, e);
      if (!ok(M[i][j])) { tip.hide(); return; }
      var cr = container.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      tip.show(p.px + sr.left - cr.left, p.py + sr.top - cr.top, (o.rows ? o.rows[i] : i) + ' → ' + (o.cols ? o.cols[j] : j) + ': ' + V.minus((o.fmt || function (x) { return V.fmt(x, 3); })(M[i][j])));
      if (o.onHover) o.onHover(i, j, M[i][j]);
    });
    svg.addEventListener('pointerleave', function () { tip.hide(); if (o.onLeave) o.onLeave(); });
    if (o.onClick) svg.addEventListener('click', function (e) { var t = e.target.closest('.k-cell'); if (t) o.onClick(+t.dataset.r, +t.dataset.c); });
    paint();
    V.onTheme(paint);
    return {
      el: svg,
      layout: { left: lw, top: th, cell: cell, w: lw + C * cell + 2, h: th + R * cell + 2 },   // để canh hàng token (V.arcs align) theo cột
      update: function (m) { M = m; paint(); },
      focus: function (r, c) {
        labels.forEach(function (L, i) { var n = named ? C : 0; L[0].classList.toggle('k-t-on', r != null && (i >= n ? i - n === r : c != null && i === c)); });
        if (r == null || r < 0 || r >= R) { sel.setAttribute('visibility', 'hidden'); return; }
        var one = c != null;
        [['x', lw + (one ? c * cell : 0)], ['y', th + r * cell], ['width', one ? cell : C * cell], ['height', cell], ['visibility', 'visible']].forEach(function (a) { sel.setAttribute(a[0], a[1]); });
      }
    };
  };
})(window.Kit);
