/* pages/js/tennis-dashboard-watch.js — vẽ đồng hồ quay về phía nào lúc giật, mỗi nhóm cú một chiếc trung bình. Số đo: W.watch ở tennis-dashboard-wrist.js.
   U.drawWatch(c, view, watch, {x, y, size, col, aim}): vẽ lên canvas, tâm ở x, y; size: nửa chiều cao thân máy, px; view: W.view(…), nên xoay cùng hình lớn.
   U.watchRow() → {el, update(watch, path)}: ba hướng bằng chữ. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, W = TD.wrist, DEG = 180 / Math.PI;

  /* ---------- hình: thân máy bo góc, màn hình, núm xoay, vòng dây. Đơn vị: nửa chiều cao thân máy ---------- */
  var HALF = [.84, 1, .26], DIAL = .74;
  function rounded(w, h, r) { var out = []; [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(function (q) { for (var a = 0; a <= 90; a += 15) out.push([q[0] * (w - r) + r * Math.cos((q[2] + a) / DEG), q[1] * (h - r) + r * Math.sin((q[2] + a) / DEG)]); }); return out; }
  var BODY = rounded(HALF[0], HALF[1], .34), DISPLAY = rounded(HALF[0] - .13, HALF[1] - .13, .25);

  U.drawWatch = function (c, view, watch, o) {
    var col = o.col, V = U.V, far = view.apply(null, watch.face)[2], seen = far < 0, parts = [], metal = V.mix(col.ink3, col.bg, .45), dark = V.mix(col.ink, col.bg, .08), glass = V.mix(col.ink, col.bg, 0);
    function place(x, y, z) { var p = [0, 1, 2].map(function (i) { return x * watch.crown[i] + y * watch.top[i] + z * watch.face[i]; }), q = view(p[0], p[1], p[2]); return [o.x + o.size * q[0], o.y - o.size * q[1], q[2]]; }
    function shape(pts, fill, edge) { c.beginPath(); pts.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 1; c.strokeStyle = edge || fill; c.stroke(); }
    function slab(outline, z) { return outline.map(function (p) { return place(p[0], p[1], z); }); }
    function depth(x, y, z) { return place(x, y, z)[2]; }
    /** Vòng dây khép kín, chia khúc để khúc xa nằm sau thân máy; mặt trong tối hơn mặt ngoài. Nhìn từ lưng vẫn ra chiếc đồng hồ. */
    function strap() {
      var out = [], i;
      function at(a, side) { return place(.56 * side, 1.06 * Math.cos(a), -.86 + .86 * Math.sin(a)); }
      function piece(a) {
        var b = a + Math.PI / 18, m = a + Math.PI / 36, outer, n = [0, 1, 2].map(function (k) { return Math.cos(m) * watch.top[k] + Math.sin(m) * watch.face[k]; });
        outer = view(n[0], n[1], n[2])[2] < 0;
        out.push([depth(0, 1.06 * Math.cos(m), -.86 + .86 * Math.sin(m)), function () { shape([at(a, -1), at(a, 1), at(b, 1), at(b, -1)], V.mix(col.ink3, col.bg, outer ? .62 : .4)); }]);
      }
      for (i = 0; i < 36; i++) if (i < 5 || i > 12) piece(i * Math.PI / 18);                     // chỗ thân máy che thì không vẽ
      return out;
    }
    function body() {
      var near = seen ? HALF[2] : -HALF[2], back = slab(BODY, -near), front = slab(BODY, near), n = BODY.length, i, j;
      shape(back, metal);
      for (i = 0; i < n; i++) { j = (i + 1) % n; shape([back[i], back[j], front[j], front[i]], metal); }
      shape(front, seen ? dark : V.mix(col.ink3, col.bg, .6), V.mix(col.ink3, col.bg, .2));
      if (!seen) { shape(slab(BODY.map(function (p) { return [p[0] * .55, p[1] * .46]; }), near), V.mix(col.ink3, col.bg, .35)); return; }
      shape(slab(DISPLAY, near), glass);
      c.strokeStyle = col.bg; c.lineCap = 'round';                                              // mặt số: vạch 12 giờ đậm để thấy đâu là cạnh trên
      for (i = 0; i < 12; i++) { var a = i * Math.PI / 6, r = i ? .86 : .7, p = place(DIAL * .82 * Math.sin(a), DIAL * Math.cos(a), near), q = place(DIAL * .82 * r * Math.sin(a), DIAL * r * Math.cos(a), near); c.lineWidth = i ? 1 : 2.6; c.globalAlpha = i ? .55 : 1; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); }
      c.globalAlpha = 1;
    }
    function crown() {
      var r = .2, at = .38, ring = [0, 1].map(function (k) { var out = []; for (var a = 0; a < 360; a += 30) out.push(place(HALF[0] - .02 + .17 * k, at + r * Math.cos(a / DEG), r * Math.sin(a / DEG))); return out; }), out = view.apply(null, watch.crown)[2] < 0;
      if (out) ring.reverse();
      shape(ring[1], col.v.c2);
      for (var i = 0; i < 12; i++) shape([ring[0][i], ring[0][(i + 1) % 12], ring[1][(i + 1) % 12], ring[1][i]], col.v.c2);
      shape(ring[0], V.mix(col.v.c2, col.bg, .25), col.v.c2);
    }
    /** Mũi tên thẳng góc với một mặt; chữ đặt ở đầu. */
    function arrow(from, to, name, color) {
      return [depth.apply(null, to), function () {
        var a = place.apply(null, from), b = place.apply(null, to), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), s = 7;
        if (len < 9) { c.beginPath(); c.arc(b[0], b[1], 4, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 2; c.strokeStyle = col.bg; c.stroke(); dx = 0; dy = -1; } else {
          dx /= len; dy /= len; c.lineCap = 'butt';
          [[col.bg, 5], [color, 2.2]].forEach(function (n) { c.strokeStyle = n[0]; c.lineWidth = n[1]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0] - dx * s, b[1] - dy * s); c.stroke(); });
          c.fillStyle = color; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(b[0] - dx * s - dy * 4.4, b[1] - dy * s + dx * 4.4); c.lineTo(b[0] - dx * s + dy * 4.4, b[1] - dy * s - dx * 4.4); c.closePath(); c.fill();
        }
        names.push([name, b[0] + dx * 20, b[1] + dy * 11]);
      }];
    }
    var names = [];
    c.save(); c.lineJoin = 'round';
    parts = strap(); parts.push([0, body], [depth(HALF[0] + .1, .38, 0), crown]);
    parts.push(arrow([0, 0, HALF[2]], [0, 0, 1.75], 'Face', col.ink), arrow([HALF[0] + .16, .38, 0], [1.95, .38, 0], 'Crown', col.v.c2), arrow([0, HALF[1], 0], [0, 2.15, 0], 'Top', col.ink));
    parts.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (p) { p[1](); });
    c.font = '600 12px ' + getComputedStyle(c.canvas).fontFamily; c.textAlign = 'center'; c.textBaseline = 'middle';
    names.forEach(function (n) { c.lineWidth = 4; c.strokeStyle = col.bg; c.strokeText(n[0], n[1], n[2]); c.fillStyle = col.ink; c.fillText(n[0], n[1], n[2]); });
    c.restore();
  };

  U.watchRow = function () {
    var h = U.h, el = h('div', { class: 'td-watch' });
    return { el: el, update: function (watch, path) {
      var L = U.T.swing.watch, aim = path && W.aim(path);
      el.hidden = !watch;
      if (!watch) return;
      el.replaceChildren.apply(el, [h('b', { class: 'td-watch__name', lang: 'en' }, 'Watch at the jolt')].concat(!watch.steady ? [h('p', { class: 'td-say' }, U.say(L.loose, { n: watch.n, deg: watch.off }))] : [
        h('dl', { class: 'td-pairs', lang: 'en' }, [['Face', 'face'], ['Crown side', 'crown'], ['Top edge', 'top']].map(function (r) { return h('div', null, [h('dt', null, r[0]), h('dd', null, [W.side(watch[r[1]]), aim ? h('span', { class: 'td-fine' }, Math.round(W.angle(watch[r[1]], aim)) + '° off the hand’s direction') : null].filter(Boolean))]); })),
        h('p', { class: 'td-fine' }, U.say(L.note, { n: watch.n, deg: watch.off }))]));
    } };
  };
})();
