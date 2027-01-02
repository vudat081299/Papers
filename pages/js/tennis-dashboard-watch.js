/* pages/js/tennis-dashboard-watch.js — vẽ đồng hồ quay về phía nào lúc giật, mỗi nhóm cú một chiếc trung bình. Số đo: W.watch ở tennis-dashboard-wrist.js.
   U.drawWatch(c, view, watch, {x, y, size, col, aim}): vẽ lên canvas, tâm ở x, y; size: nửa chiều cao thân máy, px; view: W.view(…), nên xoay cùng hình lớn.
   U.watchRow() → {el, update(watch, path)}: ba hướng bằng chữ. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, W = TD.wrist, DEG = 180 / Math.PI;

  /* ---------- hình: khối đen bo góc và núm xoay. Màn hình là một viền mảnh, lưng là một vòng tròn. Đơn vị: nửa chiều cao thân máy ---------- */
  var HALF = [.84, 1], THICK = .2, ROUND = .34, CROWN = { at: .4, r: .17, from: .82, to: .98 };
  function rounded(w, h, r) { var out = []; [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(function (q) { for (var a = 0; a <= 90; a += 9) out.push([q[0] * (w - r) + r * Math.cos((q[2] + a) / DEG), q[1] * (h - r) + r * Math.sin((q[2] + a) / DEG)]); }); return out; }
  function circle(r, n) { var out = []; for (var i = 0; i < n; i++) out.push([r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n)]); return out; }
  var BODY = rounded(HALF[0], HALF[1], ROUND), DISPLAY = rounded(HALF[0] - .12, HALF[1] - .12, ROUND - .1), SENSOR = circle(.42, 40), KNOB = circle(CROWN.r, 24);

  U.drawWatch = function (c, view, watch, o) {
    var col = o.col, size = o.size, names = [], front = 'rgb(20 21 23)', side = 'rgb(58 60 64)', rim = 'rgb(150 153 158)';
    function turn(x, y, z) { var p = [0, 1, 2].map(function (i) { return x * watch.crown[i] + y * watch.top[i] + z * watch.face[i]; }); return view(p[0], p[1], p[2]); }
    function place(p) { var q = turn(p[0], p[1], p[2]); return [o.x + size * q[0], o.y - size * q[1]]; }
    function trace(pts) { c.beginPath(); pts.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.closePath(); }
    /** Khối giữa hai mặt phẳng giống nhau: thành bên một màu, mặt quay về phía người xem một màu. */
    function block(a, b, seesB) {
      var far = (seesB ? a : b).map(place), near = (seesB ? b : a).map(place), i, k;
      c.fillStyle = c.strokeStyle = side; c.lineWidth = .8;
      trace(far); c.fill();
      for (i = 0; i < a.length; i++) { k = (i + 1) % a.length; trace([far[i], far[k], near[k], near[i]]); c.fill(); c.stroke(); }
      c.fillStyle = front; trace(near); c.fill(); c.strokeStyle = rim; c.lineWidth = .8; c.stroke();
    }
    function level(list, z) { return list.map(function (p) { return [p[0], p[1], z]; }); }
    function body() {
      var seen = turn(0, 0, 1)[2] < 0;
      block(level(BODY, -THICK), level(BODY, THICK), seen);
      c.strokeStyle = rim; c.lineWidth = 1; trace((seen ? level(DISPLAY, THICK) : level(SENSOR, -THICK)).map(place)); c.stroke();
    }
    function knob() { function ring(x) { return KNOB.map(function (p) { return [x, CROWN.at + p[0], p[1]]; }); } block(ring(CROWN.from), ring(CROWN.to), turn(1, 0, 0)[2] < 0); }
    /** Mũi tên thẳng góc với một mặt; chĩa vào mắt thì còn một chấm. Chữ đặt ở đầu. */
    function arrow(from, to, name) {
      var a = place(from), b = place(to), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), s = 7;
      c.fillStyle = c.strokeStyle = col.v.c2;
      if (len < 10) { c.beginPath(); c.arc(b[0], b[1], 4, 0, 7); c.fill(); dx = 0; dy = 1; }
      else {
        dx /= len; dy /= len; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0] - dx * s, b[1] - dy * s); c.stroke();
        trace([b, [b[0] - dx * s - dy * 4, b[1] - dy * s + dx * 4], [b[0] - dx * s + dy * 4, b[1] - dy * s - dx * 4]]); c.fill();
      }
      names.push([name, b[0] + dx * 22, b[1] + dy * 11]);
    }
    // Mỗi bộ phận nằm hẳn một phía của thân máy: phía xa vẽ trước, phía gần vẽ sau.
    var parts = [
      [turn(0, 0, 1)[2], function () { arrow([0, 0, THICK], [0, 0, 1.45], 'Face'); }],
      [turn(1, 0, 0)[2], function () { arrow([CROWN.to, CROWN.at, 0], [1.9, CROWN.at, 0], 'Crown'); }, knob],
      [turn(0, 1, 0)[2], function () { arrow([0, HALF[1], 0], [0, 1.85, 0], 'Top'); }]
    ];
    c.save(); c.lineJoin = 'round'; c.lineCap = 'butt';
    parts.forEach(function (p) { if (p[0] >= 0) { p[1](); if (p[2]) p[2](); } });
    body();
    parts.forEach(function (p) { if (p[0] < 0) { if (p[2]) p[2](); p[1](); } });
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
