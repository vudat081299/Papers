/* viz/stride.js — một hàng ô của input và các vị trí kernel đặt lên nó (stride, padding).
   const s = V.stride(container, {n, k, p, s, color, accent});  s.update({k: 5});  s.out() → {out, left}
     n: số ô của input; k: kernel; p: padding mỗi bên (ô kẻ đứt); s: stride. Từ 9 vị trí trở lên chỉ vẽ 3 vị trí đầu và vị trí cuối.
     out = ⌊(n − k + 2p)/s⌋ + 1 (0 khi kernel lớn hơn input); left: số ô thừa cuối hàng. Vị trí cuối và các ô nó che mang màu accent (mặc định c3). Vẽ theo bề rộng thật, tự vẽ lại khi đổi cỡ. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.stride = function (container, q) {
    q = Object.assign({ n: 7, k: 3, p: 0, s: 1 }, q);
    var box = Kit.h('div');
    container.appendChild(box);
    function calc() {
      var N = q.n + 2 * q.p, span = N - q.k, out = span < 0 ? 0 : Math.floor(span / q.s) + 1;
      return { N: N, out: out, left: out ? N - ((out - 1) * q.s + q.k) : 0 };
    }
    function draw() {
      var W = V.innerW(box), r = calc(), N = r.N, x0 = 8, cw = (W - 2 * x0) / N, H = 22, sy = 106;
      V.clear(box);
      var svg = V.svg(box, { w: W, h: 150, minFont: true, label: q.n + ' input cells, kernel ' + q.k + ', padding ' + q.p + ', stride ' + q.s + ': ' + r.out + ' kernel positions' });
      var X = function (i) { return x0 + i * cw; }, isPad = function (i) { return i < q.p || i >= q.p + q.n; }, hotA = (r.out - 1) * q.s;   // ô dưới vị trí cuối: màu nhấn
      if (N <= 64) V.range(N).forEach(function (i) {
        V.el('rect', { x: X(i) + 0.75, y: sy, width: Math.max(1, cw - 1.5), height: H, rx: Math.min(5, cw / 5), class: isPad(i) ? 'k-cell is-masked' : 'k-strip__cell' + (r.out && i >= hotA && i < hotA + q.k ? ' is-on' : '') }, svg);
      }); else {
        V.el('rect', { x: X(q.p), y: sy, width: q.n * cw, height: H, rx: 2, class: 'k-strip__cell' }, svg);
        if (q.p) [0, q.p + q.n].forEach(function (a) { V.el('rect', { x: X(a), y: sy, width: q.p * cw, height: H, class: 'k-cell is-masked' }, svg); });
      }
      if (cw >= 20) V.range(N).forEach(function (i) { V.text(svg, X(i + 0.5), sy + H / 2 + 4, isPad(i) ? '0' : String(i - q.p + 1), { 'text-anchor': 'middle', class: 'k-t-muted' }); });
      V.text(svg, X(0), sy + H + 17, N + ' cells' + (q.p ? ' = ' + q.n + ' + 2 × ' + q.p + ' pad' : ''), { class: 'k-t-muted' });
      if (!r.out) { V.text(svg, W / 2, 54, 'Kernel is larger than the padded input', { 'text-anchor': 'middle', class: 'k-t-strong' }); return; }
      var show = r.out <= 8 ? V.range(r.out) : [0, 1, 2, r.out - 1], labs = [], bars = [];
      show.forEach(function (t, i) {
        var y = 10 + (i % 3) * 28, x = X(t * q.s), w = q.k * cw, c = V.css(i === show.length - 1 ? q.accent || 'c3' : q.color || 'c1');
        if (i === show.length - 1) V.el('rect', { x: x + 1, y: y + 20, width: Math.max(2, w - 2), height: sy - y - 20, fill: V.fade(svg, c, .24, .06) }, svg);
        [x + 1, x + w - 1].forEach(function (lx) { V.el('line', { x1: lx, x2: lx, y1: y + 20, y2: sy, class: 'k-leader', style: { stroke: c } }, svg); });
        V.el('rect', { x: x + 1, y: y, width: Math.max(2, w - 2), height: 20, rx: Math.min(6, w / 4), fill: V.tint(c, 20), stroke: c, 'stroke-width': 1.5 }, svg);
        if (cw >= 26) for (var j = 1; j < q.k; j++) if (2 * j !== q.k) V.el('line', { x1: x + j * cw, x2: x + j * cw, y1: y + 5, y2: y + 15, stroke: c, 'stroke-opacity': .45 }, svg);
        bars.push({ x0: x, x1: x + w, y0: y, y1: y + 20 });
        labs.push({ key: t, text: '#' + (t + 1), class: 'k-t-mono', cands: function (it, tw) {
          return w > tw + 10 ? [{ id: 'in', x: x + w / 2, y: y + 10, cost: 0 }] : [{ id: 'r', x: x + w + 5 + tw / 2, y: y + 10, cost: 0 }, { id: 'l', x: x - 5 - tw / 2, y: y + 10, cost: 2 }];
        } });
      });
      if (r.out > 8) labs.push({ key: 'more', text: '… ' + (r.out - 4) + ' more …', class: 'k-t-muted', cands: function () {
        var a = X(2 * q.s + q.k), b = X((r.out - 1) * q.s);
        return [0.5, 0.4, 0.6, 0.3, 0.7].map(function (f, i) { return { id: 'm' + i, x: a + (b - a) * f, y: 48, cost: i }; });
      } });
      V.labels(svg, labs, { boxes: bars });
      if (r.left) {
        V.el('rect', { x: X(N - r.left), y: sy - 3, width: r.left * cw, height: H + 6, rx: 3, class: 'k-strip__left' }, svg);
        V.text(svg, W - x0, sy + H + 17, r.left + (r.left > 1 ? ' cells' : ' cell') + ' unused', { 'text-anchor': 'end', style: { fill: 'var(--danger)', fontWeight: 600 } });
      }
    }
    draw();
    V.onResize(box, draw, { key: function () { return Math.round(V.innerW(box) / 8); } });
    return { el: box, out: calc, update: function (p) { Object.assign(q, p); draw(); } };
  };
})(window.Kit);
