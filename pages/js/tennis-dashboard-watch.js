/* pages/js/tennis-dashboard-watch.js — vẽ đồng hồ quay về phía nào lúc giật, mỗi nhóm cú một chiếc trung bình. Số đo: W.watch ở tennis-dashboard-wrist.js.
   U.drawWatch(c, view, watch, {x, y, size, col, aim}): vẽ lên canvas, tâm ở x, y; size: nửa chiều cao thân máy, px; view: W.view(…), nên xoay cùng hình lớn.
   U.watchRow() → {el, update(watch, path)}: ba hướng bằng chữ. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, W = TD.wrist, DEG = 180 / Math.PI;

  /* ---------- hình: thân máy vê cạnh, mặt số, núm xoay, vòng dây. Đơn vị: nửa chiều cao thân máy. Chiếu song song nên mặt phẳng nào cũng vẽ được bằng một phép biến đổi 2D ---------- */
  var HALF = [.84, 1], THICK = .25, ROUND = .36, SUN = [-.42, .66, -.62], METAL = [198, 202, 208], BAND = [66, 84, 104], GLASS = [14, 16, 20], LENS = [40, 46, 54];
  /** Viền thân máy: điểm và pháp tuyến. */
  var RIM = (function () { var out = []; [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(function (q) { for (var a = 0; a <= 90; a += 9) { var c = Math.cos((q[2] + a) / DEG), s = Math.sin((q[2] + a) / DEG); out.push([q[0] * (HALF[0] - ROUND) + ROUND * c, q[1] * (HALF[1] - ROUND) + ROUND * s, c, s]); } }); return out; })();
  /** Cạnh vê tròn từ lưng lên mặt: [thụt vào, cao, pháp tuyến ngang, pháp tuyến dọc]. */
  var EDGE = [-90, -60, -30, 0, 0, 30, 60, 90].map(function (a, i) { var c = Math.cos(a / DEG), s = Math.sin(a / DEG); return [.17 * (1 - c), (i < 4 ? -1 : 1) * (THICK - .17) + .17 * s, c, s]; });

  U.drawWatch = function (c, view, watch, o) {
    var col = o.col, size = o.size, names = [], near = {};
    function turn(x, y, z) { var p = [0, 1, 2].map(function (i) { return x * watch.crown[i] + y * watch.top[i] + z * watch.face[i]; }); return view(p[0], p[1], p[2]); }
    function place(x, y, z) { var q = turn(x, y, z); return [o.x + size * q[0], o.y - size * q[1]]; }
    /** Màu một mảnh theo hướng của nó: nắng từ trên, bên trái, phía người xem. */
    function lit(base, n, gloss) {
      var d = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]), k = .5 + .55 * d, g = (gloss || 0) * Math.pow(d, 9);
      return 'rgb(' + base.map(function (v) { return Math.round(Math.min(255, v * k + 255 * g)); }).join(' ') + ')';
    }
    function piece(pts, fill) { c.beginPath(); pts.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.closePath(); c.fillStyle = c.strokeStyle = fill; c.lineWidth = .7; c.fill(); c.stroke(); }
    /** Vẽ phẳng lên mặt z: trong draw, trục y chỉ xuống như canvas thường. */
    function flat(z, draw) { var a = place(0, 0, z), x = turn(1, 0, 0), y = turn(0, 1, 0); c.save(); c.transform(size * x[0], -size * x[1], -size * y[0], size * y[1], a[0], a[1]); draw(); c.restore(); }
    function plate(w, h, r, fill) { c.beginPath(); c.roundRect(-w, -h, 2 * w, 2 * h, r); c.fillStyle = fill; c.fill(); }
    ['crown', 'top', 'face'].forEach(function (k, i) { near[k] = turn(+(i === 0), +(i === 1), +(i === 2))[2] < 0; });

    function band() {
      var n = 60, from = 128 / DEG, span = 284 / DEG, list = [], i;
      function at(i, side, out) { var a = from + span * i / n, w = .64 - .13 * Math.sin(Math.PI * i / n); return [side * w, (1.0 + out) * Math.cos(a), -.98 + (1.0 + out) * Math.sin(a)]; }
      for (i = 0; i < n; i++) (function (i) {
        var a = from + span * (i + .5) / n, up = turn(0, Math.cos(a), Math.sin(a)), side = turn(1, 0, 0);
        list.push([turn(0, Math.cos(a), -.98 + Math.sin(a))[2], function () {
          var s = side[2] < 0 ? 1 : -1, face = up[2] < 0;
          function quad(s1, o1, s2, o2, color) { piece([at(i, s1, o1), at(i + 1, s1, o1), at(i + 1, s2, o2), at(i, s2, o2)].map(function (p) { return place(p[0], p[1], p[2]); }), color); }
          quad(-1, face ? .07 : -.03, 1, face ? .07 : -.03, lit(BAND, face ? up : up.map(function (v) { return -v * .8; }), face ? .1 : 0));
          quad(s, -.03, s, .07, lit(BAND, side.map(function (v) { return v * s; }), .1));
        }]);
      })(i);
      list.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (p) { p[1](); });
    }
    function body() {
      var i, j, k, n = RIM.length, mid, last = near.face ? EDGE.length - 1 : 0;
      for (k = 0; k < EDGE.length - 1; k++) for (i = 0; i < n; i++) {
        j = (i + 1) % n; mid = [0, 1, 2].map(function (m) { var e = (EDGE[k][2] + EDGE[k + 1][2]) / 2; return m < 2 ? e * (RIM[i][m + 2] + RIM[j][m + 2]) / 2 : (EDGE[k][3] + EDGE[k + 1][3]) / 2; });
        mid = turn(mid[0], mid[1], mid[2]);
        if (mid[2] < .05) piece([[i, k], [j, k], [j, k + 1], [i, k + 1]].map(function (q) { var r = RIM[q[0]], e = EDGE[q[1]]; return place(r[0] - r[2] * e[0], r[1] - r[3] * e[0], e[1]); }), lit(METAL, mid, .35));
      }
      piece(RIM.map(function (r) { var e = EDGE[last]; return place(r[0] - r[2] * e[0], r[1] - r[3] * e[0], e[1]); }), lit(METAL, turn(0, 0, near.face ? 1 : -1), .2));
      if (near.face) flat(THICK, dial); else flat(-THICK, function () { c.beginPath(); c.arc(0, 0, .5, 0, 7); c.fillStyle = lit(LENS, [0, 0, -1]); c.fill(); c.lineWidth = .03; c.strokeStyle = lit(METAL, [0, 0, -1]); c.beginPath(); c.arc(0, 0, .3, 0, 7); c.stroke(); });
    }
    /** Mặt số có giờ: chữ đứng thẳng cho thấy đâu là cạnh trên. */
    function dial() {
      var shine, r = .17;
      plate(HALF[0] - .1, HALF[1] - .1, .3, 'rgb(' + GLASS.join(' ') + ')');
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgb(244 246 248)'; c.font = '700 .5px ' + getComputedStyle(c.canvas).fontFamily; c.fillText('10:09', 0, -.28);
      c.lineCap = 'round'; c.lineWidth = .075;
      [[col.v.c2, .8], [col.v.c1, .62], [col.v.c5, .7]].forEach(function (g, i) { var x = (i - 1) * .45; c.strokeStyle = g[0]; c.globalAlpha = .28; c.beginPath(); c.arc(x, .36, r, 0, 7); c.stroke(); c.globalAlpha = 1; c.beginPath(); c.arc(x, .36, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * g[1]); c.stroke(); });
      shine = c.createLinearGradient(-.8, -1, .5, .6); shine.addColorStop(0, 'rgb(255 255 255 / .2)'); shine.addColorStop(.45, 'rgb(255 255 255 / .03)'); shine.addColorStop(.46, 'rgb(255 255 255 / 0)');
      plate(HALF[0] - .1, HALF[1] - .1, .3, shine);
    }
    function crown() {
      var n = 28, r = .19, at = .4, i, out = near.crown ? 1 : 0;
      function spot(a, k) { return place(HALF[0] - .03 + .17 * k, at + r * Math.cos(a), r * Math.sin(a)); }
      for (i = 0; i < n; i++) { var a = 2 * Math.PI * i / n, b = 2 * Math.PI * (i + 1) / n, u = turn(0, Math.cos((a + b) / 2), Math.sin((a + b) / 2)); if (u[2] < .05) piece([spot(a, 0), spot(b, 0), spot(b, 1), spot(a, 1)], lit(i % 2 ? METAL : METAL.map(function (v) { return v * .72; }), u, .3)); }
      if (out) { var ring = []; for (i = 0; i < n; i++) ring.push(spot(2 * Math.PI * i / n, 1)); piece(ring, lit(METAL, turn(1, 0, 0), .25)); c.strokeStyle = col.v.c2; c.lineWidth = Math.max(1.4, size * .045); c.beginPath(); ring.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.closePath(); c.stroke(); }
    }
    /** Mũi tên thẳng góc với một mặt; chĩa vào mắt thì còn một chấm. Chữ đặt ở đầu. */
    function arrow(from, to, name, color) {
      var a = place.apply(null, from), b = place.apply(null, to), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), s = 6.5;
      if (len < 10) { c.beginPath(); c.arc(b[0], b[1], 3.5, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 1.5; c.strokeStyle = col.bg; c.stroke(); dx = 0; dy = 1; }
      else {
        dx /= len; dy /= len; c.lineCap = 'round';
        [[col.bg, 4.4], [color, 1.8]].forEach(function (n) { c.strokeStyle = n[0]; c.lineWidth = n[1]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0] - dx * s, b[1] - dy * s); c.stroke(); });
        c.fillStyle = color; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(b[0] - dx * s - dy * 3.6, b[1] - dy * s + dx * 3.6); c.lineTo(b[0] - dx * s + dy * 3.6, b[1] - dy * s - dx * 3.6); c.closePath(); c.fill();
      }
      names.push([name, b[0] + dx * 22, b[1] + dy * 11, color]);
    }
    var arrows = { face: function () { arrow([0, 0, THICK], [0, 0, 1.55], 'Face', col.ink); }, crown: function () { arrow([HALF[0] + .16, .4, 0], [1.85, .4, 0], 'Crown', col.v.c2); }, top: function () { arrow([0, HALF[1], 0], [0, 1.85, 0], 'Top', col.ink); } };
    c.save(); c.lineJoin = 'round';
    // Mỗi cặp bộ phận có một mặt phẳng ngăn giữa, nên thứ tự trước sau luôn đúng.
    ['face', 'crown', 'top'].forEach(function (k) { if (!near[k]) arrows[k](); });
    if (!near.crown) crown();
    if (near.face) { band(); body(); } else { body(); band(); }
    if (near.crown) crown();
    ['face', 'top', 'crown'].forEach(function (k) { if (near[k]) arrows[k](); });
    c.font = '600 12px ' + getComputedStyle(c.canvas).fontFamily; c.textAlign = 'center'; c.textBaseline = 'middle';
    names.forEach(function (n) { c.lineWidth = 4; c.strokeStyle = col.bg; c.strokeText(n[0], n[1], n[2]); c.fillStyle = n[3]; c.fillText(n[0], n[1], n[2]); });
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
