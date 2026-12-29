/* pages/js/tennis-dashboard-curves.js — đường cong cổ tay: mọi cú cùng loại chồng ở lúc cổ tay xoay nhanh nhất (giây 0), dải nửa giữa, trung vị, cú đang chọn tô đậm.
   TD.ui.curves(card) → {update(các cú, buổi), draw()}: một buổi, có ô chọn loại. TD.ui.curvePair(card) → {update([{color, dash, s: buổi, strokes}], lý do trống) → có vẽ?}: trung vị của hai buổi. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, M = { l: 46, r: 12, t: 12, b: 26 };

  function axes(c, w, h, col, top, from, to) {
    var V = U.V, x = V.linear([from, to], [M.l, w - M.r]), y = V.linear([0, top], [h - M.b, M.t]);
    c.font = col.mono; c.lineWidth = 1;
    y.ticks(4).forEach(function (t) { c.strokeStyle = col.grid; c.beginPath(); c.moveTo(M.l, y(t)); c.lineTo(w - M.r, y(t)); c.stroke(); c.fillStyle = col.ink3; c.textAlign = 'right'; c.fillText(U.int(t), M.l - 7, y(t) + 4); });
    c.strokeStyle = col.axis; c.beginPath(); c.moveTo(M.l, y(0)); c.lineTo(w - M.r, y(0)); c.stroke();
    c.textAlign = 'center';
    [-1, -.5, 0, .5, 1].forEach(function (t) { if (t < from - 1e-6 || t > to + 1e-6) return; c.fillStyle = col.ink3; c.fillText(t === 0 ? 'peak' : (t > 0 ? '+' : '−') + Math.abs(t) + ' s', Math.min(w - 20, Math.max(M.l + 12, x(t))), h - 8); });
    c.setLineDash([4, 3]); c.beginPath(); c.moveTo(x(0), M.t); c.lineTo(x(0), y(0)); c.stroke(); c.setLineDash([]);
    return { x: x, y: y };
  }
  function path(c, v, xs, y) {
    var on = false;
    c.beginPath();
    for (var k = 0; k < xs.length; k++) { if (v[k] == null || v[k] < 0) { on = false; continue; } if (on) c.lineTo(xs[k], y(v[k])); else c.moveTo(xs[k], y(v[k])); on = true; }
    c.stroke();
  }
  function area(c, b, xs, y) {
    var n = b.q1.length, k;
    c.beginPath();
    for (k = 0; k < n; k++) if (b.q3[k] != null) c.lineTo(xs[k], y(b.q3[k]));
    for (k = n - 1; k >= 0; k--) if (b.q1[k] != null) c.lineTo(xs[k], y(b.q1[k]));
    c.closePath(); c.fill();
  }

  U.curves = function (card) {
    var kind = null, bare = '', all = [], list = [], band = null, top = 1000, ses = null, geo = null, cv = null;
    var pick = U.select('Stroke type of the curves', function (v) { kind = v; set(); show(); });
    card.tools.append(pick);
    function of(s) { return ses.curves.v.subarray(s.i * ses.curves.n, (s.i + 1) * ses.curves.n); }
    function set() {
      var hi = 0;
      list = all.filter(function (s) { return s.kind === kind; });
      band = list.length >= S.MIN ? S.band(list) : null;
      list.forEach(function (s) { var a = of(s); for (var k = 0; k < a.length; k++) if (a[k] > hi) hi = a[k]; });
      top = Math.max(100, hi * 1.04);
    }
    function draw(c, w, h, col) {
      var n = ses.curves.n, a = axes(c, w, h, col, top, ses.curveFrom, ses.curveFrom + (n - 1) * ses.curveStep), k = col.kind[kind], xs = [], sel = TD.app.sel;
      for (var i = 0; i < n; i++) xs.push(a.x(ses.curveFrom + i * ses.curveStep));
      geo = { xs: xs, y: a.y };
      c.lineJoin = 'round'; c.strokeStyle = k; c.lineWidth = 1; c.globalAlpha = Math.min(.5, Math.max(.07, 9 / list.length));
      list.forEach(function (s) { path(c, of(s), xs, a.y); });
      if (band) { c.fillStyle = k; c.globalAlpha = .26; area(c, band, xs, a.y); c.globalAlpha = 1; c.lineWidth = 3; path(c, band.mid, xs, a.y); }
      c.globalAlpha = 1;
      if (sel && sel.kind === kind && list.indexOf(sel) >= 0) { c.strokeStyle = col.bg; c.lineWidth = 6; path(c, of(sel), xs, a.y); c.strokeStyle = col.ink; c.lineWidth = 2.6; path(c, of(sel), xs, a.y); }
    }
    function near(x, y) {
      if (!geo || x < M.l) return null;
      var step = geo.xs[1] - geo.xs[0], k = U.Kit.clamp(Math.round((x - geo.xs[0]) / step), 0, geo.xs.length - 1), best = null, d = 16;
      list.forEach(function (s) { var v = of(s)[k], q = v < 0 ? 99 : Math.abs(geo.y(v) - y); if (q < d) { d = q; best = s; } });
      return best;
    }
    function peak(s) { var v = of(s), m = 0; for (var k = 0; k < v.length; k++) if (v[k] > v[m]) m = k; return [geo.xs[m], geo.y(v[m])]; }
    function show() {
      if (!list.length) { cv = null; card.empty(bare || (ses && !ses.swing ? U.noSwing(ses) : U.T.curveNone)); card.note(''); return; }
      if (!cv) cv = U.canvas(card.stage, { label: 'Wrist speed curves', h: function (w) { return w < 480 ? 230 : 380; }, draw: draw, near: near, at: peak });
      cv.draw();
      card.note(U.say(band ? U.T.curveNote : U.T.curveFew, { n: list.length, kind: U.lower(kind) }));
    }
    return {
      update: function (strokes, session) {
        ses = session; bare = strokes.length ? '' : TD.app.empty([session]);
        all = session.curves ? strokes.filter(function (s) { return of(s).some(function (v) { return v >= 0; }); }) : [];
        var n = S.countBy(all, 'kind'), kinds = TD.KINDS.filter(function (k) { return n[k]; });
        if (!n[kind]) kind = kinds.slice().sort(function (a, b) { return n[b] - n[a]; })[0] || null;
        pick.fill(kinds.map(function (k) { return [k, U.KIND[k].label + ' (' + n[k] + ')']; }), kind);
        pick.disabled = kinds.length < 2;
        set(); show();
      },
      draw: function () {
        var s = TD.app.sel;
        if (s && s.kind !== kind && all.indexOf(s) >= 0) { kind = s.kind; pick.value = kind; set(); show(); } else if (cv) cv.draw();
      }
    };
  };

  U.curvePair = function (card) {
    var rows = [], cv = null, top = 1000;
    function draw(c, w, h, col) {
      var a = axes(c, w, h, col, top, -1, 1);
      rows.forEach(function (r) {
        var xs = r.band.mid.map(function (_, k) { return a.x(r.s.curveFrom + k * r.s.curveStep); }), k = col.v[r.color];
        c.lineJoin = 'round'; c.fillStyle = k; c.globalAlpha = .15; area(c, r.band, xs, a.y); c.globalAlpha = 1;
        c.strokeStyle = k; c.lineWidth = 2.8; c.setLineDash(r.dash ? [7, 4] : []); path(c, r.band.mid, xs, a.y); c.setLineDash([]);
      });
    }
    return { update: function (list, why) {
      rows = list.filter(function (r) { return r.strokes.length >= S.MIN && r.s.curves; });
      if (!rows.length) { cv = null; card.empty(why); return false; }
      rows.forEach(function (r) { r.band = S.band(r.strokes); });
      top = Math.max.apply(null, rows.map(function (r) { return Math.max.apply(null, r.band.q3); })) * 1.06;
      if (!cv) cv = U.canvas(card.stage, { label: 'Median wrist speed curve of the two sessions', h: function (w) { return U.Kit.clamp(Math.round(w * .95), 250, 440); }, draw: draw, near: function () { return null; }, at: function () { return [0, 0]; } });
      cv.draw();
      return true;
    } };
  };
})();
