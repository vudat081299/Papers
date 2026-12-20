/* viz/grouped-bars.js — cột đứng theo nhóm (mỗi nhóm K cột cạnh nhau, ví dụ "trước" và "sau").
   V.groupedBars(parent, groups, {band, y, base, gap, rx, attrs}) → {rects, x(i, j), w}
   - groups: [[v00, v01…], [v10, v11…]…] — nhóm i, chuỗi j. band = V.band(số nhóm, [x0, x1], pad); y = thang V.linear.
   - base: toạ độ pixel của đáy (mặc định y(0)); gap: khe giữa các cột trong nhóm (mặc định 4); rx: bo góc (mặc định 2).
   - attrs(i, j, v) → thuộc tính thêm cho <rect> (fill, opacity…); mặc định fill = V.series(j).
   x(i, j), w: vị trí và bề rộng cột để đặt nhãn. Không vẽ trục: gọi V.axes riêng. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.groupedBars = function (parent, groups, o) {
    var k = groups.length ? groups[0].length : 1, gap = o.gap == null ? 4 : o.gap;
    var w = (o.band.bw - (k - 1) * gap) / k, base = o.base == null ? o.y(0) : o.base;
    var bx = function (i, j) { return o.band.x(i) + j * (w + gap); };
    var rects = groups.map(function (g, i) {
      return g.map(function (v, j) {
        var top = Math.min(base, o.y(v));
        var a = Object.assign({ x: bx(i, j), y: top, width: w, height: Math.max(0, Math.abs(base - o.y(v))), rx: o.rx == null ? 2 : o.rx, fill: V.series(j) },
          o.attrs ? o.attrs(i, j, v) : null);
        return V.el('rect', a, parent);
      });
    });
    return { rects: rects, x: bx, w: w };
  };
})(window.Kit);
