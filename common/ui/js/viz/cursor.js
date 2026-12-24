/* viz/cursor.js — con trỏ đọc số trên biểu đồ: vạch dọc + chấm trên các đường, đi theo chuột (rê, hoặc nhấn giữ: core/follow.js) hoặc ngón tay (kéo ngang; vẫn cuộn dọc được).
   const cur = V.cursor(svg, {x, frame, onMove, parent, color});
     onMove(v): giá trị dữ liệu dưới con trỏ (đã kẹp trong miền của x). Trang đặt trạng thái rồi gọi cur.set — hoặc đặt thanh trượt, để bàn phím cũng dùng được.
   cur.set(v, [{y, color, r, halo}]) — y theo toạ độ viewBox; chấm ngoài khung không vẽ. cur.seg() → đoạn thẳng của vạch, đưa vào segs của V.labels.
   Gọi sau khi vẽ các đường để con trỏ nằm trên. SVG vẽ lại từ đầu thì tạo con trỏ mới cùng nó. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.cursor = function (svg, o) {
    var f = o.frame, x = o.x, g = V.el('g', { class: 'k-cursor', 'pointer-events': 'none' }, o.parent || svg), at = null;
    function pick(e) {
      if (!Kit.follow(e)) return;
      var p = V.point(svg, e);
      if (p.x < f.x0 - 6 || p.x > f.x1 + 6 || p.y < f.y1 - 6 || p.y > f.y0 + 6) return;
      o.onMove(x.invert(Kit.clamp(p.x, f.x0, f.x1)));
    }
    if (o.onMove) { svg.classList.add('k-follows'); svg.style.touchAction = 'pan-y'; svg.addEventListener('pointermove', pick); svg.addEventListener('pointerdown', pick); }
    return {
      el: g,
      set: function (v, dots) {
        at = Kit.clamp(x(v), f.x0, f.x1);
        V.clear(g);
        V.el('line', { x1: at, x2: at, y1: f.y0, y2: f.y1, class: 'k-cursor__line' }, g);
        (dots || []).forEach(function (d) { if (d.y >= f.y1 - 0.5 && d.y <= f.y0 + 0.5) V.marker(g, d.kind || 'dot', at, d.y, { r: d.r || 5, halo: d.halo, color: d.color || o.color || 'ink' }); });
      },
      seg: function () { return [at, f.y0, at, f.y1, 1]; }
    };
  };
})(window.Kit);
