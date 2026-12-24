/* viz/arcs.js — sơ đồ cung giữa các token trên một hàng (attention: token đang hỏi → các token nó nhìn).
   const a = V.arcs(container, tokens, {label, fontSize, gap, h, maxW, align, minFont});  (maxW: bề rộng tối đa px, canh giữa)
   align: {left, cell, width} — đặt tâm token i ở left + (i + .5)·cell trong viewBox rộng width, để hàng token thẳng cột heatmap
     bên dưới: V.arcs(box, toks, {align: hm.layout}) (hm = V.heatmap…, cùng bề rộng hiển thị). minFont: mặc định bật (V.minFont, tối đa 1.4).
   Số trên cung có viền nền (k-t-halo), tự tránh các cung khác và các số khác.
   a.update(from, weights, {values, min}) — vẽ cung từ token `from` tới mỗi token j; độ dày và độ đậm ∝ weights[j] (0–1).
     weights[j] null / NaN = bị che (không vẽ, token mờ). values: true in số trên đỉnh cung (bỏ cung < min, mặc định 0.01).
   a.onPick(fn) — bấm một token gọi fn(j). Cung màu ngọc; token đang hỏi và cung nặng nhất mang màu accent (mặc định c3). opts.color, opts.accent đổi hai màu ấy. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.arcs = function (container, tokens, o) {
    o = o || {};
    var n = tokens.length, fs = o.fontSize || 15, al = o.align;
    var gap = al ? al.cell : o.gap || 64;
    var W = al ? al.width || al.w : Math.max(n * gap, 300), H = o.h || 150, base = H - 34, pick = null;
    var svg = V.svg(container, { w: W, h: H + 7, label: o.label || 'Attention arcs' });
    svg.style.setProperty('--k-on', V.css(o.accent || 'c3'));
    if (o.maxW) { svg.style.maxWidth = o.maxW + 'px'; svg.style.display = 'block'; svg.style.margin = '0 auto'; }
    Kit.snap(svg, al ? [al.cell, al.cellH || al.cell] : gap);
    var gArcs = V.el('g', null, svg), gTok = V.el('g', null, svg);
    var xs = tokens.map(function (_, i) { return al ? al.left + (i + 0.5) * al.cell : (W - n * gap) / 2 + (i + 0.5) * gap; });
    var toks = tokens.map(function (t, i) {
      var g = V.el('g', { class: 'k-arc-tok', tabindex: 0, role: 'button', 'aria-label': String(t) }, gTok);
      var ring = V.el('rect', { class: 'k-svg-ring', x: xs[i] - gap / 2 - 0.5, y: base + 0.5, width: gap + 1, height: fs + 19, rx: 9 }, g);
      var sh = V.el('rect', { class: 'k-shadow', x: xs[i] - gap / 2 + 3, y: base + 5.6, width: gap - 6, height: fs + 12, rx: 7 }, g);
      var r = V.el('rect', { class: 'k-arc-tok__box', x: xs[i] - gap / 2 + 3, y: base + 4, width: gap - 6, height: fs + 12, rx: 7 }, g);
      var tx = V.text(g, xs[i], base + 4 + fs + 2, String(t), { 'text-anchor': 'middle', style: { fontSize: 'calc(' + fs + 'px * var(--k-fk, 1))' } });
      g.addEventListener('click', function () { if (pick) pick(i); });
      g.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && pick) { e.preventDefault(); pick(i); } });
      return { g: g, r: r, sh: sh, t: tx, ring: ring };
    });
    function sizeToks() {   // chữ token phóng theo --k-fk: ô token cao theo
      var k = V.fontK(svg);
      toks.forEach(function (t) { t.r.setAttribute('height', fs * k + 12); t.sh.setAttribute('height', fs * k + 12); t.ring.setAttribute('height', fs * k + 19); t.t.setAttribute('y', base + 4 + fs * k + 2); });
    }
    if (o.minFont !== false) V.minFont(svg, Object.assign({ base: 12, max: 1.4, onChange: sizeToks }, typeof o.minFont === 'object' ? o.minFont : {}));
    function draw(from, w, opt) {
      opt = opt || {};
      V.clear(gArcs);
      var top = -1; w.forEach(function (v, j) { if (v != null && isFinite(v) && (top < 0 || v > w[top])) top = j; });
      toks.forEach(function (t, j) {
        var masked = !(w[j] != null && isFinite(w[j]));
        t.g.classList.toggle('is-from', j === from);
        t.g.classList.toggle('is-masked', masked);
      });
      var min = opt.min == null ? 0.01 : opt.min, arcs = [];
      w.map(function (_, j) { return j; }).sort(function (a, b) { return (a === top) - (b === top); }).forEach(function (j) {   // cung nặng nhất vẽ sau cùng, nằm trên
        var v = w[j];
        if (!(v != null && isFinite(v)) || v < min) return;
        var x0 = xs[from], x1 = xs[j], P, off = Math.min(12, gap / 5);   // P: điểm điều khiển Bézier (3 hoặc 4 điểm)
        if (j === from) {
          var lh = Math.min(56, base - 30);
          P = [[x0 - off, base], [x0 - off - 14, base - lh], [x0 + off + 14, base - lh], [x0 + off, base]];
        } else {
          x0 += j < from ? -off : off;
          var up = base - 4 / 3 * (26 + (base - 44) * Math.abs(j - from) / Math.max(1, n - 1));   // hai đầu cung đi thẳng đứng, đỉnh ở 3/4 điểm điều khiển
          P = [[x0, base], [x0, up], [x1, up], [x1, base]];
        }
        var sw = 1.2 + 7 * v;
        V.el('path', { d: 'M' + P[0] + (P.length === 4 ? ' C' : ' Q') + P.slice(1).join(' '), fill: 'none', stroke: j === top ? 'var(--k-on)' : V.css(o.color || 'c1'), 'stroke-width': sw, 'stroke-opacity': j === top ? 1 : 0.45 + 0.5 * v, 'stroke-linecap': 'round' }, gArcs);
        arcs.push({ P: P, sw: sw, v: v });
      });
      if (opt.values) label(arcs);
    }
    function at(P, t) {   // điểm trên cung ở tham số t (de Casteljau)
      while (P.length > 1) P = P.slice(1).map(function (q, i) { return [P[i][0] + (q[0] - P[i][0]) * t, P[i][1] + (q[1] - P[i][1]) * t]; });
      return P[0];
    }
    /* Số trên cung: thử đỉnh cung trước, rồi dịch dọc theo cung (trên / dưới nét), lấy chỗ ít đè lên cung và số khác nhất;
       số luôn phải gần cung của nó hơn mọi cung khác. */
    function label(arcs) {
      var k = V.fontK(svg), lw = 7.4 * 4 * k, lh = 13 * k, dots = [], placed = [];
      arcs.forEach(function (a, n) { a.n = n; for (var t = 0; t <= 1; t += 0.02) { var p = at(a.P, t); dots.push([p[0], p[1], a.sw / 2 + 1, n]); } });
      function cost(x, y, me) {   // x: giữa số, y: chân số; me: cung của số này
        var l = x - lw / 2, r = x + lw / 2, t = y - lh * 0.8, b = y + 2, s = 0, own = 1e9, other = 1e9;
        dots.forEach(function (d) {
          var g = Math.hypot(Math.max(l - d[0], 0, d[0] - r), Math.max(t - d[1], 0, d[1] - b)) - d[2];
          if (d[3] === me) { own = Math.min(own, g); if (g < 0) s += 0.3; } else { other = Math.min(other, g); if (g < 0) s += 3; }
        });
        if (Math.max(own, 0) + 2 > other) s += 30;   // gần cung khác hơn cung của mình: người đọc gán nhầm số
        placed.forEach(function (q) { if (Math.abs(q[0] - x) < lw + 2 && Math.abs(q[1] - y) < lh) s += 40; });
        if (t < 0 || l < 0 || r > W || b > base + 3) s += 60;   // ra ngoài khung, hoặc chui dưới hộp token
        return s;
      }
      arcs.slice().sort(function (a, b) { return at(b.P, 0.5)[1] - at(a.P, 0.5)[1]; }).forEach(function (a) {
        var best = null;
        [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.9].forEach(function (t, i) {
          var p = at(a.P, t), slope = Math.abs(t - 0.5) * 2;
          [[0, -a.sw / 2 - 5], [0, a.sw / 2 + lh], [0, a.sw / 2 + lh * 1.6], [(t < 0.5 ? -1 : 1) * Math.sign(a.P[a.P.length - 1][0] - a.P[0][0]) * (lw / 2 + a.sw / 2 + 4), -1],
            [0, lh * 0.35], [0, -a.sw / 2 - 5 - lh * 0.6]].forEach(function (o, m) {   // cuối: nằm ngay trên cung của nó (chữ có viền nền), nhấc cao hơn
            if (m === 3 && slope < 0.15) return;
            var x = p[0] + o[0], y = p[1] + o[1], s = cost(x, y, a.n) + i * 0.6 + (m === 4 ? 4 : m * 0.4);
            if (!best || s < best[0]) best = [s, x, y];
          });
        });
        placed.push([best[1], best[2]]);
        V.text(gArcs, best[1], best[2], V.fmt(a.v, 2), { 'text-anchor': 'middle', class: 'k-t-mono k-arc-val' });
      });
    }
    return { el: svg, update: draw, onPick: function (fn) { pick = fn; toks.forEach(function (t) { t.g.classList.add('k-hot'); }); } };
  };
})(window.Kit);
