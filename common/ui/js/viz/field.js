/* viz/field.js — nền vùng quyết định của mô hình 2 đầu vào: tô từng điểm của mặt phẳng theo output.
   const bg = V.field(parent, f, {x, y, frame, color, max, res});  bg.update(f)
     f(x1, x2) → output, cắt về [0, 1]: 1 = màu color (mặc định c2), 0 = màu color0 (mặc định c1), 0.5 = màu nền; max: độ đậm ở hai đầu (mặc định 0.4). color0: false — chỉ tô phía 1.
     res: số điểm mỗi chiều (mặc định 160). Gọi trước V.axes để trục nằm trên nền; ranh giới tuyến tính vẽ bằng V.boundary. Tự tô lại khi đổi theme. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.field = function (parent, f, o) {
    var n = o.res || 160, F = o.frame, cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    cv.width = cv.height = n;
    var img = V.el('image', { class: 'k-field', x: F.x0, y: F.y1, width: F.w, height: F.h, preserveAspectRatio: 'none' }, parent);
    function paint() {
      var c = V.colors(parent), hot = V.rgb(V.resolve(o.color || 'c2', parent)), cold = o.color0 === false ? null : V.rgb(V.resolve(o.color0 || 'c1', parent)), base = V.rgb(c.card), d = ctx.createImageData(n, n), k = 0;
      for (var j = 0; j < n; j++) {
        var x2 = o.y.invert(F.y1 + (j + 0.5) / n * F.h);
        for (var i = 0; i < n; i++, k += 4) {
          var v = Kit.clamp(f(o.x.invert(F.x0 + (i + 0.5) / n * F.w), x2), 0, 1), to = hot, t = v * (o.max || 0.4);
          if (cold) { to = v < .5 ? cold : hot; t = (.1 + .9 * Math.abs(v - .5) * 2) * (o.max || 0.4); }   // hai phía của ranh giới: hai màu, nhạt nhất ngay tại ranh giới
          for (var q = 0; q < 3; q++) d.data[k + q] = base[q] + (to[q] - base[q]) * t;
          d.data[k + 3] = 255;
        }
      }
      ctx.putImageData(d, 0, 0);
      img.setAttribute('href', cv.toDataURL());
    }
    paint();
    var off = V.onTheme(function () { if (img.isConnected) paint(); else off(); });
    return { el: img, update: function (g) { if (g) f = g; paint(); } };
  };
})(window.Kit);
