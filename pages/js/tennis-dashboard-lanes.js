/* pages/js/tennis-dashboard-lanes.js — hai hàng theo giờ của một buổi, cùng trục và cùng đoạn phóng với Timeline.
   TD.ui.heart(card) → {update(buổi, các cú), draw(), span([từ, tới])}: nhịp tim, và dấu ở các cú hỏng (lưới, ngoài). TD.ui.plays(card) → cùng các hàm: đoạn có bóng so với cả phim.
   Không có số đo thì ẩn cả thẻ. Chỗ nhịp tim cách nhau quá 30 giây thì đường đứt, không nối. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, AX = 24, GAP = 30;

  /** o: {label, height, draw(c, x, w, base, col, win) → [{s, x, y}] bấm được} */
  function lane(card, o) {
    var h = U.h, win = [0, 1], pts = [], cv = null, heads = h('div', { class: 'td-heads td-heads--lane', lang: 'en' }), plot = h('div'), wrap = h('div', { class: 'td-rows td-rows--time' }, [heads, plot]);
    function paint(c, w, H, col) {
      var x = U.V.linear(win, [8, w - 8]), base = H - AX, step = [10, 15, 30, 60, 120, 300, 600, 900, 1200, 1800, 3600].filter(function (s) { return x(win[0] + s) - x(win[0]) >= 58; })[0] || 3600;
      c.font = col.mono; c.lineWidth = 1; c.textAlign = 'center';
      for (var t = Math.ceil(win[0] / step) * step; t <= win[1]; t += step) { c.strokeStyle = col.grid; c.beginPath(); c.moveTo(x(t), 0); c.lineTo(x(t), base); c.stroke(); c.fillStyle = col.ink3; c.fillText(U.clock(t), Math.min(w - 16, Math.max(16, x(t))), base + 16); }
      c.strokeStyle = col.axis; c.beginPath(); c.moveTo(0, base); c.lineTo(w, base); c.stroke();
      pts = o.draw(c, x, w, base, col, win) || [];
    }
    return {
      heads: function (name, small, ticks) { heads.replaceChildren.apply(heads, [h('div', null, [h('b', null, name), h('small', null, small)])].concat(ticks || [])); if (card.stage.firstChild !== wrap) card.stage.replaceChildren(wrap); },
      draw: function () { if (card.el.hidden) return; if (!cv) cv = U.canvas(plot, { label: o.label, h: o.height + AX, draw: paint, near: function (x, y) { return U.nearest(pts, x, y, 13); }, at: function (s) { return U.spot(pts, s); } }); cv.draw(); },
      span: function (w) { win = w; }
    };
  }

  U.heart = function (card) {
    var heart = null, missed = [], dom = [60, 180], TALL = 132, SPAN = [TALL - 8, 12];
    function marks() { var every = dom[1] - dom[0] > 90 ? 40 : 20, out = []; for (var v = Math.ceil(dom[0] / every) * every; v <= dom[1]; v += every) out.push(v); return out; }
    var row = lane(card, { label: 'Heart rate over the session, with missed strokes', height: TALL, draw: function (c, x, w, base, col, win) {
      var y = U.V.linear(dom, SPAN), on = false, last = 0, pts = [], sel = TD.app.sel, hit = null;
      c.lineWidth = 1;
      marks().forEach(function (v) { c.strokeStyle = col.grid; c.beginPath(); c.moveTo(0, y(v)); c.lineTo(w, y(v)); c.stroke(); });
      c.strokeStyle = col.c1; c.lineWidth = 1.8; c.lineJoin = 'round'; c.beginPath();
      heart.t.forEach(function (t, i) { if (t < win[0] - GAP || t > win[1] + GAP) { on = false; return; } if (on && t - last <= GAP) c.lineTo(x(t), y(heart.bpm[i])); else c.moveTo(x(t), y(heart.bpm[i])); on = true; last = t; });
      c.stroke();
      missed.forEach(function (s) {
        if (s.t < win[0] || s.t > win[1]) return;
        var p = { s: s, x: x(s.t), y: y(s.bpm) };
        pts.push(p);
        if (s === sel) hit = p; else U.mark(c, s.outcome, p.x, p.y, 3.8, col.v.hot, col.bg);
      });
      if (hit) U.ring(c, sel, hit.x, hit.y, 4.5, col);
      return pts;
    } });
    return { draw: row.draw, span: row.span, update: function (session, strokes) {
      heart = session.heart; card.el.hidden = !heart;
      if (!heart) return;
      var T = U.T, all = strokes.filter(function (s) { return s.outcome === 'net' || s.outcome === 'out'; }), lo = Math.min.apply(null, heart.bpm), hi = Math.max.apply(null, heart.bpm);
      missed = all.filter(function (s) { return s.bpm != null; });
      dom = [Math.floor((Math.min(lo, hi - 30) - 4) / 10) * 10, Math.ceil(hi / 10) * 10];
      row.heads('Heart rate', U.int(lo) + '–' + U.int(hi) + ' bpm', marks().map(function (v) { var tick = U.h('span', { class: 'td-heads__tick', 'aria-hidden': 'true' }, String(v)); tick.style.top = U.V.linear(dom, SPAN)(v) + 'px'; return tick; }));
      card.foot.replaceChildren(missed.length ? U.legendMarks(U.outsIn(missed)) : '');
      card.note((missed.length ? U.say(T.heartNote, { n: missed.length }) : T.heartNoMiss) + (all.length > missed.length ? ' ' + U.say(T.heartFar, { n: all.length - missed.length }) : ''));
      row.draw();
    } };
  };

  U.plays = function (card) {
    var plays = [];
    var row = lane(card, { label: 'Parts of the film with the ball in play', height: 40, draw: function (c, x, w, base, col, win) {
      plays.forEach(function (p) {
        if (p.to < win[0] || p.from > win[1]) return;
        var a = Math.max(0, x(p.from)), b = Math.min(w, x(p.to));
        c.fillStyle = col.c1; c.globalAlpha = p.sure ? 1 : .3; c.fillRect(a, 10, Math.max(1.5, b - a), base - 16); c.globalAlpha = 1;
      });
    } });
    return { draw: row.draw, span: row.span, update: function (session) {
      plays = session.plays || []; card.el.hidden = !session.plays || !session.film;
      if (card.el.hidden) return;
      var T = U.T, sum = plays.reduce(function (n, p) { return n + p.to - p.from; }, 0), thin = plays.filter(function (p) { return !p.sure; }).length;
      row.heads('In play', U.hours(sum) + ' of ' + U.hours(session.film));
      card.note(plays.length ? U.say(T.playsNote, { n: plays.length, share: U.pct(Math.min(1, sum / session.film)) }) + (thin ? ' ' + U.say(T.playsThin, { n: thin }) : '') : T.playsNone);
      row.draw();
    } };
  };
})();
