/* viz/window-grid.js — lưới số có khung trượt (kernel trên ảnh), cũng dùng làm feature map có ô chọn. Bấm ô hoặc đi bằng phím mũi tên.
   const g = V.windowGrid(container, M, {win, stride, at, gray, diverging, min, max, fmt, cell, maxW, color, label, onMove});
     M: ma trận số; ô null = chưa có / bị che (kẻ đứt). win: khung [cao, rộng] hoặc một số (mặc định 1 = chọn từng ô; không có cả win lẫn onMove thì chỉ là lưới số). stride: bước của khung (mặc định 1).
     gray: true — điểm ảnh thật (min đen, max trắng, giống nhau ở hai theme); gray: 'ink' — nét vẽ trên giấy (0 = ô trống, càng lớn càng đậm); diverging: âm san hô, dương ngọc; mặc định thang ngọc. color: màu khung (mặc định c3).
     onMove(r, c): khung tới vị trí thứ (r, c) — chỉ số của vị trí khung, tức là ô (r, c) của feature map. Gọi khi bấm / phím, không gọi khi trang tự move.
   g.update(M), g.move(r, c), g.at() → [r, c], g.size → [số vị trí dọc, ngang], g.rect(r, c, h, w) → {x0, y0, x1, y1}: chỗ của ô (hay khối h × w ô) trên màn hình, để nối sang hình khác.
   Cả lưới là một điểm dừng Tab: mũi tên đi từng bước, Home / End về đầu / cuối hàng. CSS: viz-marks.css. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.windowGrid = function (container, M, o) {
    var R = M.length, C = M[0].length, S = o.cell || 40, gap = Math.max(2, S * .06), rx = +(S * .15).toFixed(1), W = [].concat(o.win || 1, o.win || 1), st = o.stride || 1, m = 8, pos = o.at || [0, 0];
    var h = W[0], w = W[1], size = [Math.floor((R - h) / st) + 1, Math.floor((C - w) / st) + 1];
    var svg = V.svg(container, { w: C * S + 2 * m, h: R * S + 2 * m, label: o.label || 'Grid', minFont: { max: 1.3 } });
    svg.style.maxWidth = (o.maxW || C * S + 2 * m) + 'px'; svg.style.width = 'calc(100% + ' + 2 * m + 'px)'; svg.style.margin = -m / 2 + 'px ' + -m + 'px';   // m là chỗ của vòng focus: kéo ra ngoài để ô đầu thẳng mép với nhãn
    Kit.snap(svg, S);
    var g = V.el('g', { class: 'k-wgrid', transform: 'translate(' + m + ',' + m + ')' }, svg), cells = [];
    if (o.onMove) { g.setAttribute('tabindex', 0); g.setAttribute('role', 'application'); g.setAttribute('aria-roledescription', 'grid, arrow keys move'); V.live(g); }
    M.forEach(function (row, r) { cells.push(row.map(function (_, c) {
      var e = V.el('rect', { class: 'k-cell' + (o.gray === true ? ' k-cell--px' : '') + (o.onMove ? ' k-hot' : ''), x: c * S + gap / 2, y: r * S + gap / 2, width: S - gap, height: S - gap, rx: rx }, g);
      if (o.onMove) e.addEventListener('click', function () { go(Math.round((r - (h - 1) / 2) / st), Math.round((c - (w - 1) / 2) / st)); });
      return { r: e, t: V.text(g, c * S + S / 2, r * S + S / 2 + 4, '', { 'text-anchor': 'middle', class: 'k-t-mono', 'pointer-events': 'none' }) };
    })); });
    var win = V.el('rect', { class: 'k-wgrid__win', x: 0, y: 0, width: w * S, height: h * S, rx: rx + 2 }, g);
    var ring = V.el('rect', { class: 'k-svg-ring', x: -5, y: -5, width: w * S + 10, height: h * S + 10, rx: 8 }, g);
    if (o.color) win.style.setProperty('--c', V.css(o.color));
    if (o.win == null && !o.onMove) win.style.display = 'none';
    function fmt(v) { return V.minus((o.fmt || V.fmt)(v)); }
    function ok(v) { return v != null && isFinite(v); }
    function paint() {
      var flat = [].concat.apply([], M).filter(ok), lo = o.min == null ? Math.min.apply(null, flat.concat(0)) : o.min, hi = o.max == null ? Math.max.apply(null, flat.concat(0)) : o.max;
      var span = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
      M.forEach(function (row, r) { row.forEach(function (v, c) {
        var q = cells[r][c], t = ok(v) ? (v - lo) / ((hi - lo) || 1) : 0;
        q.r.classList.toggle('is-masked', !ok(v));
        q.t.textContent = ok(v) ? fmt(v) : '';
        if (!ok(v)) { q.r.removeAttribute('fill'); return; }
        var fill = o.gray === 'ink' ? (t <= 0 ? V.colors(svg).grid : V.seq(.35 + .65 * t, svg)) : o.gray ? V.mix('rgb(24,33,29)', 'rgb(240,245,242)', t) : o.diverging ? V.div(v / span, svg) : V.seq(t, svg);
        q.r.setAttribute('fill', fill); q.t.style.fill = V.inkOn(fill);
      }); });
    }
    function move(r, c) {
      pos = [Kit.clamp(r, 0, size[0] - 1), Kit.clamp(c, 0, size[1] - 1)];
      var t = 'translate(' + pos[1] * st * S + 'px,' + pos[0] * st * S + 'px)', v = M[pos[0] * st][pos[1] * st];
      win.style.transform = ring.style.transform = t;
      if (o.onMove) g.setAttribute('aria-label', (o.label || 'Grid') + ', row ' + (pos[0] + 1) + ', column ' + (pos[1] + 1) + (h * w === 1 && ok(v) ? ', value ' + fmt(v) : ''));
    }
    function go(r, c) {
      var p = pos; move(r, c);
      if (p[0] !== pos[0] || p[1] !== pos[1]) o.onMove(pos[0], pos[1]);
    }
    if (o.onMove) g.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], Home: [0, -1e3], End: [0, 1e3] }[e.key];
      if (!d || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); go(pos[0] + d[0], pos[1] + d[1]);
    });
    paint(); move(pos[0], pos[1]);
    var off = V.onTheme(function () { if (svg.isConnected) paint(); else off(); });
    return { el: svg, size: size, update: function (x) { M = x; paint(); move(pos[0], pos[1]); }, move: move, at: function () { return pos.slice(); },
      rect: function (r, c, hh, ww) { var b = svg.getBoundingClientRect(), k = b.width / svg.W, x = b.left + (m + c * S) * k, y = b.top + (m + r * S) * k; return { x0: x, y0: y, x1: x + (ww || 1) * S * k, y1: y + (hh || 1) * S * k }; } };
  };
})(window.Kit);
