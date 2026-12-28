/* viz/heatmap.js — ma trận màu (attention weights, ma trận trọng số, confusion…).
   const hm = V.heatmap(container, matrix, {rows, cols, min, max, diverging, fmt, values, cell, label, onHover, onClick});
   matrix: mảng hai chiều [hàng][cột]. diverging: âm (san hô) ← 0 → dương (ngọc); mặc định tuần tự trên thang ngọc (V.seq). color: thang nền → màu ấy; accent: màu khung hàng / ô đang chọn (mặc định c3).
   Ô null / NaN / ±Infinity = ô bị che (ví dụ causal mask): xám viền đứt, không màu, không số, không tính vào min / max. masked: 'plain' — ô xám trơn, cho ma trận lớn.
   values: true để in số trong ô (chữ đen / trắng tự chọn theo nền). onHover(i, j, v), onLeave(), onClick(i, j).
   Có onClick thì bấm được cả bằng phím: Tab vào ma trận (một điểm dừng), mũi tên, Home, End đi từng ô, Enter / Space chọn. keys: false — tắt, khi hình đã có đường phím khác cho cùng việc (hàng token của V.arcs).
   hm.update(matrix), hm.focus(r, c) (c bỏ trống = cả hàng), hm.focus(null) bỏ tô. hm.layout = {left, top, cell, cellH, w, h} (viewBox).
   bars: true hoặc {w, gap, labels, fmt} — bên phải là các thanh của hàng đang chọn (hm.focus), thanh j ứng với cột j, nối với hàng bằng một dải nhạt;
     thanh lớn nhất mang màu accent. w: bề rộng cả cột thanh, gap: bề rộng dải nối, labels: false bỏ tên cột cạnh thanh. Hợp nhất khi số hàng = số cột.
   colLabels: false → không in nhãn cột (đã có hàng token của V.arcs ngay trên); tooltip vẫn dùng cols.
   cellH: chiều cao ô khi khác bề rộng (mặc định ô vuông).
   minFont: true → V.minFont trên svg; nhãn cột dài hơn ô thì cả hàng nhãn xoay chéo (hình cao thêm);
   nhãn hàng dài hơn labelW thì cắt "…" (chữ đủ trong <title>). */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.heatmap = function (container, M, o) {
    o = o || {};
    var R = M.length, C = (M[0] || []).length, cell = o.cell || 40, ch = o.cellH || cell, gap = Math.max(2, Math.min(cell, ch) * .06), rx = +(Math.min(cell, ch) * .15).toFixed(1);
    var lw = o.rows ? (o.labelW || 72) : 0, named = o.cols && o.colLabels !== false, th = named ? (o.labelH || 28) : 0;
    var B = o.bars ? Object.assign({ w: 230, gap: 40, labels: true }, o.bars === true ? {} : o.bars) : null, W = lw + C * cell + 2 + (B ? B.gap + B.w : 0);
    var svg = V.svg(container, { w: W, h: th + R * ch + 2, label: o.label || 'Heatmap' });
    if (o.maxW) svg.style.maxWidth = o.maxW + 'px';
    Kit.snap(svg, [cell, ch]);
    var tip = V.tip(container);
    var labels = [];   // [text node, chuỗi gốc, bề rộng tối đa (đơn vị viewBox)]
    (named ? o.cols : []).forEach(function (t, j) { labels.push([V.text(svg, lw + j * cell + cell / 2, th - 9, String(t), { 'text-anchor': 'middle', class: 'k-t-mono' }), String(t), cell - 4]); });
    (o.rows || []).forEach(function (t, i) { labels.push([V.text(svg, lw - 8, th + i * ch + ch / 2 + 4, String(t), { 'text-anchor': 'end', class: 'k-t-mono' }), String(t), lw - 12]); });
    /* Nhãn dài hơn ô (hoặc phóng to bởi V.minFont trên màn hẹp) thì cắt bằng "…", chữ đủ nằm trong <title> (rê chuột thấy). */
    function fitLabels() {
      var k = V.fontK(svg), cw = 6.7 * k;   // bề rộng một ký tự mono 11px ≈ 6.7 đơn vị
      tilt(cw);
      labels.forEach(function (L) {
        if (L[3]) return;
        var max = Math.max(1, Math.floor(L[2] / cw)), s = L[1];
        L[0].textContent = s.length > max ? s.slice(0, Math.max(1, max - 1)) + '…' : s;
        if (s.length > max) V.el('title', { text: s }, L[0]);
      });
    }
    /* Nhãn cột không vừa ô: xoay 45°, chữ kết thúc ngay trên cột; nới viewBox lên trên, toạ độ ô không đổi. */
    function tilt(cw) {
      var L = labels.slice(0, named ? C : 0), len = Math.max.apply(null, [0].concat(L.map(function (l) { return l[1].length; }))), on = len > Math.floor((cell - 4) / cw), up = 0;
      if (on) up = Math.max(0, Math.ceil((len * cw + 8) * .71 + 8 - th));
      L.forEach(function (l, j) {
        var x = lw + j * cell + cell / 2;
        l[3] = on;
        if (on) { l[0].textContent = l[1]; l[0].setAttribute('text-anchor', 'end'); l[0].setAttribute('x', x + 2); l[0].setAttribute('transform', 'rotate(45 ' + (x + 2) + ' ' + (th - 9) + ')'); }
        else { l[0].setAttribute('text-anchor', 'middle'); l[0].setAttribute('x', x); l[0].removeAttribute('transform'); }
      });
      if (up !== tilt.up) { tilt.up = up; svg.setAttribute('viewBox', '0 ' + -up + ' ' + W + ' ' + (th + R * ch + 2 + up)); }
    }
    tilt.up = 0;
    fitLabels();
    if (o.minFont) V.minFont(svg, Object.assign({ onChange: fitLabels }, typeof o.minFont === 'object' ? o.minFont : {}));
    else if (labels.length) new ResizeObserver(function () { fitLabels(); }).observe(svg);
    var rects = [], texts = [], keys = !!o.onClick && o.keys !== false, cur = null;   // cur: ô nhận Tab
    for (var i = 0; i < R; i++) {
      rects.push([]); texts.push([]);
      for (var j = 0; j < C; j++) {
        var r = V.el('rect', { class: 'k-cell' + (o.masked === 'plain' ? ' k-cell--plain' : '') + (o.onClick ? ' k-hot' : ''), x: lw + j * cell + gap / 2, y: th + i * ch + gap / 2, width: cell - gap, height: ch - gap, rx: rx }, svg);
        r.dataset.r = i; r.dataset.c = j;
        if (keys) { r.setAttribute('tabindex', '-1'); r.setAttribute('role', 'button'); }
        rects[i].push(r);
        texts[i].push(o.values ? V.text(svg, lw + j * cell + cell / 2, th + i * ch + ch / 2 + 4, '', { 'text-anchor': 'middle', class: 'k-t-mono k-t-fixed', 'pointer-events': 'none' }) : null);
      }
    }
    var ring = keys ? V.el('rect', { class: 'k-cell-ring', rx: rx + 1, width: cell, height: ch, visibility: 'hidden' }, svg) : null;   // vòng focus: vẽ sau mọi ô để không bị ô bên cạnh che
    var sel = V.el('rect', { class: 'k-cell-sel', rx: rx + 1, visibility: 'hidden', style: o.accent ? '--c: ' + V.css(o.accent) : null }, svg);   // một khung quanh cả hàng / ô đang chọn
    /* Thanh của hàng đang chọn: dải nối từ mép phải hàng mở ra hết chiều cao cột thanh. */
    var side = null, at = null;
    if (B) {
      var gS = V.el('g', { class: 'k-hm-side', 'pointer-events': 'none' }, svg), bx = lw + C * cell + 2 + B.gap, qh = R * ch / C, bh = Math.min(28, qh * .6), lb = B.labels ? 48 : 0, vw = B.labels ? 44 : 32, tw = B.w - lb - vw;
      side = { band: V.el('path', { style: '--c: ' + V.css(o.accent || 'c3'), class: 'k-hm-lens', visibility: 'hidden' }, gS), rows: [] };
      for (var b = 0; b < C; b++) {
        var cy = th + (b + .5) * qh, gB = V.el('g', null, gS), row = { g: gB };
        if (lb) row.lab = V.text(gB, bx + lb - 8, cy + 4, String((o.cols || [])[b] == null ? b + 1 : o.cols[b]), { 'text-anchor': 'end', class: 'k-t-mono' });
        V.el('rect', { class: 'k-track', x: bx + lb, y: cy - bh / 2, width: tw, height: bh, rx: Math.min(5, bh / 3) }, gB);
        row.bar = V.el('rect', { x: bx + lb, y: cy - bh / 2, width: 0, height: bh, rx: Math.min(5, bh / 3), style: 'transition: width .25s var(--ease)' }, gB);
        row.val = V.text(gB, bx + lb + tw + 6, cy + 4, '', { class: 'k-t-mono' });
        side.rows.push(row);
      }
    }
    function paintSide() {
      if (!side) return;
      var v = at == null ? [] : M[at], top = V.argmax(v.map(function (x) { return ok(x) ? x : -Infinity; })), hi = Math.max(o.max != null ? o.max : 0, ok(v[top]) ? v[top] : 0) || 1;
      side.rows.forEach(function (r, j) {
        var on = at != null && j === top, x = at != null && ok(v[j]) ? v[j] : null, c = on ? o.accent || 'c3' : 'c1';
        r.bar.setAttribute('width', x == null ? 0 : Math.max(0, tw * x / hi));
        if (r.c !== c) { r.c = c; r.bar.setAttribute('fill', V.tone(r.g, c, 'x')); }
        r.val.textContent = x == null ? '' : V.minus((B.fmt || o.fmt || V.fmt)(x));
        [r.lab, r.val].forEach(function (t) { if (t) t.classList.toggle('k-t-on', on); });
      });
      side.band.setAttribute('visibility', at == null ? 'hidden' : 'visible');
      if (at == null) return;
      var x0 = lw + C * cell + 1.5, x1 = x0 + B.gap * .72, y0 = th + at * ch, y1 = y0 + ch, m = (x0 + x1) / 2, e = th + R * ch;
      side.band.setAttribute('d', 'M' + [x0, y0] + 'C' + [m, y0, m, th, x1, th] + 'V' + e + 'C' + [m, e, m, y1, x0, y1] + 'Z');
    }
    function short(s) { return (s || '').replace(/^([−-]?)0\./, '$1.').replace(/^([−-]?\d+)\.0+$/, '$1'); }
    /* Số trong ô: cỡ thật luôn ≥ 11px. Ô hẹp thì bỏ số 0 thừa (".64", "1"); vẫn không vừa thì ẩn cả bảng số (số vẫn có ở tooltip và readout). */
    function fitValues() {
      if (!o.values) return;
      var sc = svg.getBoundingClientRect().width / W || 1, fs = Math.max(11, 11 / sc), room = (cell - gap - 1) / (fs * .61);
      var all = [].concat.apply([], texts), len = function (s) { return Math.max.apply(null, all.map(function (t) { return (s ? short(t.__v) : t.__v || '').length; })); };
      var strip = len(false) > room, hide = strip && len(true) > room;
      all.forEach(function (t) { t.style.fontSize = fs + 'px'; t.textContent = hide ? '' : strip ? short(t.__v) : t.__v || ''; });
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
      if (keys) rects.forEach(function (row, i) { row.forEach(function (r, j) { r.setAttribute('aria-label', name(i, j)); }); });
      fitValues();
      paintSide();
    }
    function name(i, j) { return (o.rows ? o.rows[i] : i) + ' → ' + (o.cols ? o.cols[j] : j) + ': ' + (ok(M[i][j]) ? V.minus((o.fmt || function (x) { return V.fmt(x, 3); })(M[i][j])) : 'masked'); }
    function tipAt(x, y, i, j) {
      var cr = container.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      tip.show(x + sr.left - cr.left, y + sr.top - cr.top, name(i, j));
    }
    function point(e) {
      if (!Kit.follow(e, svg)) return;
      var t = e.target.closest && e.target.closest('.k-cell');
      if (!t) { tip.hide(); return; }
      var i = +t.dataset.r, j = +t.dataset.c, p = V.point(svg, e);
      if (!ok(M[i][j])) { tip.hide(); return; }
      tipAt(p.px, p.py, i, j);
      if (o.onHover) o.onHover(i, j, M[i][j]);
    }
    svg.addEventListener('pointermove', point); svg.addEventListener('pointerdown', point);
    svg.addEventListener('pointerleave', function () { tip.hide(); if (o.onLeave) o.onLeave(); });
    if (o.onClick) svg.addEventListener('click', function (e) { var t = e.target.closest('.k-cell'); if (!t) return; if (keys) stop(+t.dataset.r, +t.dataset.c); o.onClick(+t.dataset.r, +t.dataset.c); });
    /** Ô (i, j) là chỗ Tab dừng. */
    function stop(i, j) {
      if (cur) rects[cur[0]][cur[1]].setAttribute('tabindex', '-1');
      cur = [i, j];
      rects[i][j].setAttribute('tabindex', '0');
    }
    if (keys && R && C) {
      V.live(rects[0][0]); stop(0, 0);
      /* Nghe ở từng ô, không ở svg: Chromium cho Tab dừng ở mọi phần tử SVG có listener focus. */
      rects.forEach(function (row, i) { row.forEach(function (r, j) {
        r.addEventListener('focus', function () {
          if (!r.matches(':focus-visible')) return;
          var b = r.getBoundingClientRect(), s = svg.getBoundingClientRect();
          ring.setAttribute('x', lw + j * cell); ring.setAttribute('y', th + i * ch); ring.setAttribute('visibility', 'visible');
          tipAt(b.left + b.width / 2 - s.left, b.top - s.top, i, j);
        });
        r.addEventListener('blur', function () { ring.setAttribute('visibility', 'hidden'); tip.hide(); });
      }); });
      svg.addEventListener('keydown', function (e) {
        var d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Home: [0, -C], End: [0, C] }[e.key];
        if (!e.target.classList.contains('k-cell') || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onClick(cur[0], cur[1]); return; }
        if (!d) return;
        e.preventDefault();
        stop(Kit.clamp(cur[0] + d[0], 0, R - 1), Kit.clamp(cur[1] + d[1], 0, C - 1));
        rects[cur[0]][cur[1]].focus();
      });
    }
    paint();
    V.onTheme(paint);
    return {
      el: svg,
      layout: { left: lw, top: th, cell: cell, cellH: ch, w: W, h: th + R * ch + 2 },   // để canh hàng token (V.arcs align) theo cột
      update: function (m) { M = m; paint(); },
      focus: function (r, c) {
        labels.forEach(function (L, i) { var n = named ? C : 0; L[0].classList.toggle('k-t-on', r != null && (i >= n ? i - n === r : c != null && i === c)); });
        at = r == null || r < 0 || r >= R ? null : r;
        paintSide();
        if (keys && at != null && !svg.contains(document.activeElement)) stop(r, c == null ? cur[1] : c);   // Tab vào thì đứng ở hàng, ô đang chọn
        if (at == null) { sel.setAttribute('visibility', 'hidden'); return; }
        var one = c != null;
        [['x', lw + (one ? c * cell : 0)], ['y', th + r * ch], ['width', one ? cell : C * cell], ['height', ch], ['visibility', 'visible']].forEach(function (a) { sel.setAttribute(a[0], a[1]); });
      }
    };
  };
})(window.Kit);
