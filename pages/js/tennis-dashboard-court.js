/* pages/js/tennis-dashboard-court.js — nửa sân nhìn từ trên: lưới ở trên, vạch cuối ở dưới. Ba kiểu: từng cú, nhiệt đồ ô 1 m, đường chạy.
   TD.ui.court(card, {mode, modes, label}) → {update({strokes, session, window: [từ, tới], max: số cú của màu đậm nhất, khi hai sân chung thang}), draw(), span(đoạn)}. Khổ và ô giống HeatMap.swift, CourtMapView.swift của app.
   TD.ui.half: cùng nửa sân ấy cho hình khác: {place(u, x, y), floor(ctx, u, màu), lines(ctx, u, màu, small)}, u: điểm ảnh mỗi mét. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats;
  var L = S.LENGTH / 2, W = S.WIDTH, LINES = [[0, 0, 0, W], [0, 0, L, 0], [0, W, L, W], [0, 1.372, L, 1.372], [0, 9.598, L, 9.598], [5.485, 1.372, 5.485, 9.598], [5.485, 5.485, L, 5.485]];

  function unit(w) { return w / (S.Y[1] - S.Y[0]); }
  function place(u, x, y) { return [(y - S.Y[0]) * u, (S.X[1] - x) * u]; }
  function floor(c, u, col) { var a = place(u, L, 0), b = place(u, 0, W); c.fillStyle = col.grid; c.globalAlpha = .45; c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.globalAlpha = 1; }
  /** small: ô nhỏ, nét mảnh và không ghi “net”. */
  function lines(c, u, col, small) {
    c.strokeStyle = col.axis; c.lineWidth = small ? 1 : 1.5; c.beginPath();
    LINES.forEach(function (l) { var p = place(u, l[0], l[1]), q = place(u, l[2], l[3]); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); });
    c.stroke();
    var n = place(u, L, -.9), m = place(u, L, W + .9);
    c.strokeStyle = col.ink3; c.lineWidth = small ? 1.5 : 2.5; c.beginPath(); c.moveTo(n[0], n[1]); c.lineTo(m[0], m[1]); c.stroke();
    if (small) return;
    c.fillStyle = col.ink3; c.font = col.mono; c.textAlign = 'left'; c.fillText('net', m[0] + 5, m[1] + 4);
  }
  /** Đường chạy từ giây a tới giây b, gộp về một nửa; đổi đầu sân hoặc mất dấu thì nhấc bút. */
  function trail(c, u, t, a, b) {
    var i0 = Math.max(0, Math.floor((a - t.from) / t.step)), i1 = Math.min(t.x.length - 1, Math.ceil((b - t.from) / t.step)), on = false, far = null;
    c.beginPath();
    for (var i = i0; i <= i1; i++) {
      if (isNaN(t.x[i])) { on = false; continue; }
      var side = t.x[i] > L, q = S.fold(t.x[i], t.y[i]), p = place(u, q[0], q[1]);
      if (on && side === far) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]);
      on = true; far = side;
    }
    c.stroke();
  }
  U.half = { place: place, floor: floor, lines: lines };

  U.court = function (card, o) {
    var d = null, heat = null, mode = o.mode || 'strokes', pts = [], cv = null;
    if (o.modes) card.tools.append(U.seg('Court view', o.modes, mode, function (v) { mode = v; show(); }));
    function draw(c, w, h, col) {
      var u = unit(w), sel = TD.app.sel, hit = null, track = d.session && d.session.track, path = mode === 'path';
      pts = [];
      floor(c, u, col);
      if (mode === 'heat') heat.cells.forEach(function (q) {
        var p = place(u, q.x + 1, q.y);
        c.fillStyle = U.V.seq(.12 + .88 * q.n / (d.max || heat.max), card.el); c.beginPath(); c.roundRect(p[0] + 1, p[1] + 1, u - 2, u - 2, 3); c.fill();
      });
      lines(c, u, col);
      c.lineJoin = 'round';
      if (path && track) { c.strokeStyle = col.c1; c.globalAlpha = Math.min(.9, Math.max(.16, 240 / (d.window[1] - d.window[0]))); c.lineWidth = 1.6; trail(c, u, track, d.window[0], d.window[1]); c.globalAlpha = 1; }
      d.strokes.forEach(function (s) {
        if (s.x == null) return;
        var p = place(u, s.x, s.y), q = { s: s, x: p[0], y: p[1] };
        if (sel === s) hit = q;
        if (path && (s.t < d.window[0] || s.t > d.window[1])) return;
        pts.push(q);
        if (mode === 'heat' || sel === s) return;
        c.globalAlpha = .82; U.mark(c, s.outcome, q.x, q.y, path ? 3 : 3.8, col.kind[s.kind], col.bg); c.globalAlpha = 1;
      });
      if (!hit) return;
      if (track) { c.strokeStyle = col.ink; c.lineWidth = 2; trail(c, u, track, sel.t - 3, sel.t); }
      U.ring(c, sel, hit.x, hit.y, 4.5, col);
    }
    function show() {
      var T = U.T, h = U.h, one = d.session, track = one && one.track;
      if (!heat.n && !track) { cv = null; card.empty(!d.strokes.length && one ? TD.app.empty([one]) : !d.strokes.length ? d.none : one && one.sync === 'failed' ? T.courtFailed : T.courtNone); card.note(''); return; }
      if (!cv) {
        cv = U.canvas(card.stage, { label: o.label || 'Court map: where you stood', h: function (w) { return Math.round(unit(w) * (S.X[1] - S.X[0])); }, draw: draw, near: function (x, y) { return U.nearest(pts, x, y, 14); }, at: function (s) { return U.spot(pts, s); } });
        cv.host.classList.add('td-court');
      }
      cv.draw();
      card.note((mode !== 'path' ? U.say(heat.n < S.MIN ? T.courtFew : T.courtNote, { n: heat.n }) : track ? U.say(T.courtPath, { from: U.clock(d.window[0]), to: U.clock(d.window[1]) }) : T.pathNone) + (d.max && heat.n ? ' ' + T.courtShared : '') + (one && one.sync === 'unverified' ? ' ' + T.flags.unverified : ''));
      if (mode === 'heat') card.foot.replaceChildren(h('div', { class: 'td-ramp', lang: 'en' }, ['Fewer', h('i', { 'aria-hidden': 'true' }), 'More, up to ' + U.int(d.max || heat.max) + ' in 1 m²']));
      else card.foot.replaceChildren(U.legendKinds(U.kindsIn(d.strokes)), U.legendMarks(U.outsIn(d.strokes)));
    }
    return {
      update: function (data) { d = data; heat = S.heat(d.strokes); show(); },
      draw: function () { if (d && cv) cv.draw(); },
      span: function (w) { if (d) { d.window = w; if (mode === 'path') show(); } }
    };
  };
})();
