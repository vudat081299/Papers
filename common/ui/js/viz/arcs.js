/* viz/arcs.js — sơ đồ cung giữa các token trên một hàng (attention: token đang hỏi → các token nó nhìn).
   const a = V.arcs(container, tokens, {label, fontSize, gap, h, maxW});  (maxW: bề rộng tối đa px, canh giữa)
   a.update(from, weights, {values, min}) — vẽ cung từ token `from` tới mỗi token j; độ dày và độ đậm ∝ weights[j] (0–1).
     weights[j] null / NaN = bị che (không vẽ, token mờ). values: true in số trên đỉnh cung (bỏ cung < min, mặc định 0.01).
   a.onPick(fn) — bấm một token gọi fn(j). Token đang hỏi tô viền c2, cung màu c1. Màu đọc từ theme nên tự đổi sáng / tối. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.arcs = function (container, tokens, o) {
    o = o || {};
    var n = tokens.length, fs = o.fontSize || 15, gap = o.gap || 64;
    var W = Math.max(n * gap, 300), H = o.h || 150, base = H - 34, pick = null;
    var svg = V.svg(container, { w: W, h: H, label: o.label || 'Attention arcs' });
    if (o.maxW) { svg.style.maxWidth = o.maxW + 'px'; svg.style.display = 'block'; svg.style.margin = '0 auto'; }
    var gArcs = V.el('g', null, svg), gTok = V.el('g', null, svg);
    var xs = tokens.map(function (_, i) { return (i + 0.5) * W / n; });
    var toks = tokens.map(function (t, i) {
      var g = V.el('g', { class: 'k-arc-tok', tabindex: 0, role: 'button', 'aria-label': String(t) }, gTok);
      var r = V.el('rect', { x: xs[i] - gap / 2 + 3, y: base + 4, width: gap - 6, height: fs + 12, rx: 6 }, g);
      var tx = V.text(g, xs[i], base + 4 + fs + 2, String(t), { 'text-anchor': 'middle', style: { fontSize: fs + 'px' } });
      g.addEventListener('click', function () { if (pick) pick(i); });
      g.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && pick) { e.preventDefault(); pick(i); } });
      return { g: g, r: r, t: tx };
    });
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
      var min = opt.min == null ? 0.01 : opt.min;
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
        V.el('path', { d: d, fill: 'none', stroke: c.c1, 'stroke-width': 1 + 9 * v, 'stroke-opacity': 0.3 + 0.7 * v, 'stroke-linecap': 'round' }, gArcs);
        if (opt.values) {
          var lx = j === from ? x0 : (x0 + x1) / 2;
          V.text(gArcs, lx, apexY - 6, V.fmt(v, 2), { 'text-anchor': 'middle', class: 'k-t-mono k-arc-val' });
        }
      });
    }
    V.onTheme(function () { if (last) draw(last[0], last[1], last[2]); });
    return { el: svg, update: draw, onPick: function (fn) { pick = fn; toks.forEach(function (t) { t.g.classList.add('k-hot'); }); } };
  };
})(window.Kit);
