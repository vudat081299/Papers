/* viz/arcs.js — sơ đồ cung giữa các token trên một hàng (attention: token đang hỏi → các token nó nhìn).
   const a = V.arcs(container, tokens, {label, fontSize, gap, h, maxW, align, minFont});  (maxW: bề rộng tối đa px, canh giữa)
   align: {left, cell, width} — đặt tâm token i ở left + (i + .5)·cell trong viewBox rộng width, để hàng token thẳng cột heatmap
     bên dưới: V.arcs(box, toks, {align: hm.layout}) (hm = V.heatmap…, cùng bề rộng hiển thị). minFont: mặc định bật (V.minFont, tối đa 1.4).
   Số trên cung có viền nền (k-t-halo), nằm trên nét cung; nhãn chồng nhau được đẩy lên.
   a.update(from, weights, {values, min}) — vẽ cung từ token `from` tới mỗi token j; độ dày và độ đậm ∝ weights[j] (0–1).
     weights[j] null / NaN = bị che (không vẽ, token mờ). values: true in số trên đỉnh cung (bỏ cung < min, mặc định 0.01).
   a.onPick(fn) — bấm một token gọi fn(j). Token đang hỏi tô viền c2, cung màu c1. Màu đọc từ theme nên tự đổi sáng / tối. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.arcs = function (container, tokens, o) {
    o = o || {};
    var n = tokens.length, fs = o.fontSize || 15, al = o.align;
    var gap = al ? al.cell : o.gap || 64;
    var W = al ? al.width || al.w : Math.max(n * gap, 300), H = o.h || 150, base = H - 34, pick = null;
    var svg = V.svg(container, { w: W, h: H, label: o.label || 'Attention arcs' });
    if (o.maxW) { svg.style.maxWidth = o.maxW + 'px'; svg.style.display = 'block'; svg.style.margin = '0 auto'; }
    var gArcs = V.el('g', null, svg), gTok = V.el('g', null, svg);
    var xs = tokens.map(function (_, i) { return al ? al.left + (i + 0.5) * al.cell : (i + 0.5) * W / n; });
    var toks = tokens.map(function (t, i) {
      var g = V.el('g', { class: 'k-arc-tok', tabindex: 0, role: 'button', 'aria-label': String(t) }, gTok);
      var r = V.el('rect', { x: xs[i] - gap / 2 + 3, y: base + 4, width: gap - 6, height: fs + 12, rx: 6 }, g);
      var tx = V.text(g, xs[i], base + 4 + fs + 2, String(t), { 'text-anchor': 'middle', style: { fontSize: 'calc(' + fs + 'px * var(--k-fk, 1))' } });
      g.addEventListener('click', function () { if (pick) pick(i); });
      g.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && pick) { e.preventDefault(); pick(i); } });
      return { g: g, r: r, t: tx };
    });
    function sizeToks() {   // chữ token phóng theo --k-fk: ô token cao theo
      var k = V.fontK(svg);
      toks.forEach(function (t) { t.r.setAttribute('height', fs * k + 12); t.t.setAttribute('y', base + 4 + fs * k + 2); });
    }
    if (o.minFont !== false) V.minFont(svg, Object.assign({ base: 12, max: 1.4, onChange: sizeToks }, typeof o.minFont === 'object' ? o.minFont : {}));
    var last = null;
    function draw(from, w, opt) {
      opt = opt || {};
      last = [from, w, opt];
      var c = V.colors();
      V.clear(gArcs);
      toks.forEach(function (t, j) {
        var masked = !(w[j] != null && isFinite(w[j]));
        t.g.classList.toggle('is-from', j === from);
        t.g.classList.toggle('is-masked', masked);
      });
      var min = opt.min == null ? 0.01 : opt.min, labs = [];
      w.forEach(function (v, j) {
        if (!(v != null && isFinite(v)) || v < min) return;
        var x0 = xs[from], x1 = xs[j], d, apexY, off = Math.min(12, gap / 5);
        if (j === from) {
          var lh = Math.min(56, base - 30);
          d = 'M' + (x0 - off) + ',' + base + ' C' + (x0 - off - 14) + ',' + (base - lh) + ' ' + (x0 + off + 14) + ',' + (base - lh) + ' ' + (x0 + off) + ',' + base;
          apexY = base - lh * 0.75;
        } else {
          var hgt = 26 + (base - 44) * Math.abs(j - from) / Math.max(1, n - 1);
          x0 += j < from ? -off : off;
          d = 'M' + x0 + ',' + base + ' Q' + (x0 + x1) / 2 + ',' + (base - 2 * hgt) + ' ' + x1 + ',' + base;
          apexY = base - hgt;
        }
        var sw = 1 + 9 * v;
        V.el('path', { d: d, fill: 'none', stroke: c.c1, 'stroke-width': sw, 'stroke-opacity': 0.3 + 0.7 * v, 'stroke-linecap': 'round' }, gArcs);
        if (opt.values) labs.push({ x: j === from ? x0 : (x0 + x1) / 2, y: apexY - sw / 2 - 5, s: V.fmt(v, 2) });
      });
      /* Đặt số sau cùng (đè lên mọi cung); hai số chồng nhau thì đẩy số sau lên một dòng. */
      var k = V.fontK(svg), lw = 7.4 * 4 * k, lh = 14 * k, placed = [];
      labs.sort(function (a, b) { return b.y - a.y; }).forEach(function (L) {
        var y = L.y, hit = true, guard = 0;
        while (hit && guard++ < 6) {
          hit = placed.some(function (P) { return Math.abs(P.x - L.x) < lw && Math.abs(P.y - y) < lh; });
          if (hit) y -= lh;
        }
        placed.push({ x: L.x, y: y });
        V.text(gArcs, L.x, y, L.s, { 'text-anchor': 'middle', class: 'k-t-mono k-arc-val' });
      });
    }
    V.onTheme(function () { if (last) draw(last[0], last[1], last[2]); });
    return { el: svg, update: draw, onPick: function (fn) { pick = fn; toks.forEach(function (t) { t.g.classList.add('k-hot'); }); } };
  };
})(window.Kit);
