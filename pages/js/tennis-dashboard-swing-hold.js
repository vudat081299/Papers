/* pages/js/tennis-dashboard-swing-hold.js — thẻ Arm at contact của trang Swing: cẳng tay chếch bao nhiêu, cổ tay xoay bao nhiêu ngay trước lúc giật, mỗi cú một chấm, chỉ cú thuận và cú trái.
   U.swingHold() → {el, update([View]), draw()}. View: tennis-dashboard-swing-groups.js. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, M = { l: 40, r: 10, t: 12, b: 34 };
  function middle(v) { v = v.slice().sort(function (a, b) { return a - b; }); return v[v.length >> 1]; }

  /** Một loại cú: chấm theo nhóm, chữ của nhóm ở giữa đám. */
  function plot(view) {
    var h = U.h, V = U.V, box = h('div'), pts = [], hold = view.entry.hold, parts = view.parts.map(function (p) { return { css: p.color, letter: p.group.letter, n: p.strokes.length, list: seen(p.strokes) }; });
    function seen(list) { return list.filter(function (s) { var q = hold.get(s); return q && q.roll != null; }); }
    var odd = seen(view.odd), any = odd.length || parts.some(function (p) { return p.list.length; }), cv = null;
    function draw(c, w, H, col) {
      var x = V.linear([-180, 180], [M.l, w - M.r]), y = V.linear([-90, 90], [H - M.b, M.t]);
      pts = [];
      parts.forEach(function (p) { p.color = V.resolve(p.css, box); });
      c.font = col.mono; c.lineWidth = 1;
      [-90, -45, 0, 45, 90].forEach(function (t) { c.strokeStyle = t ? col.grid : col.axis; c.beginPath(); c.moveTo(M.l, y(t)); c.lineTo(w - M.r, y(t)); c.stroke(); c.fillStyle = col.ink3; c.textAlign = 'right'; c.fillText(V.fmt(t, 0) + '°', M.l - 6, y(t) + 4); });
      [-180, -90, 0, 90, 180].forEach(function (t) { c.strokeStyle = t ? col.grid : col.axis; c.beginPath(); c.moveTo(x(t), M.t); c.lineTo(x(t), y(-90)); c.stroke(); c.textAlign = t === 180 ? 'right' : 'center'; c.fillText(V.fmt(t, 0) + '°', x(t), H - M.b + 16); });
      c.textAlign = 'left'; c.fillText('hand higher', M.l + 6, M.t + 12); c.fillText('hand lower', M.l + 6, y(-90) - 6);
      c.fillText('← palm down', M.l, H - 3); c.textAlign = 'right'; c.fillText('palm up →', w - M.r, H - 3);
      function dots(list, color, a) { c.fillStyle = color; c.globalAlpha = a; list.forEach(function (s) { var q = hold.get(s), p = { s: s, x: x(q.roll), y: y(q.height) }; pts.push(p); c.beginPath(); c.arc(p.x, p.y, 2.7, 0, 7); c.fill(); }); c.globalAlpha = 1; }
      dots(odd, col.ink3, .55);
      parts.forEach(function (p) { dots(p.list, p.color, Math.min(.7, Math.max(.3, 60 / p.list.length))); });
      parts.forEach(function (p) {
        if (p.list.length < TD.grouping.LEAST) return;
        var a = x(TD.grouping.heading(p.list.map(function (s) { return hold.get(s).roll; }))), b = y(middle(p.list.map(function (s) { return hold.get(s).height; })));
        c.beginPath(); c.arc(a, b, 11, 0, 7); c.fillStyle = p.color; c.fill(); c.lineWidth = 2.5; c.strokeStyle = col.bg; c.stroke();
        c.fillStyle = V.resolve(U.badgeTone(p.letter, 'td-on-') || 'bg', box); c.font = '700 12px ' + getComputedStyle(box).fontFamily; c.textAlign = 'center'; c.fillText(p.letter, a, b + 4.5);
      });
      pts.forEach(function (p) { if (p.s === TD.app.sel) { c.beginPath(); c.arc(p.x, p.y, 6, 0, 7); c.fillStyle = col.ink; c.fill(); c.lineWidth = 2; c.strokeStyle = col.bg; c.stroke(); } });
    }
    if (any) cv = U.canvas(box, { label: U.KIND[view.kind].label + ': forearm height and wrist turn at the jolt', h: function (w) { return Math.round(U.Kit.clamp(w * .62, 250, 380)); }, draw: draw, near: function (a, b) { return U.nearest(pts, a, b, 14); }, at: function (s) { return U.spot(pts, s); } });
    else box.append(h('p', { class: 'td-none' }, U.T.swing.hold.none));
    return { draw: function () { if (cv) cv.draw(); }, el: h('div', { class: 'td-hold__one' }, [h('div', { class: 'td-hold__head', lang: 'en' }, [h('h4', null, U.KIND[view.kind].label)].concat(any ? view.parts.map(function (p) { return h('span', null, [U.swingBadge(p), U.swingName(p)]); }) : [], odd.length ? [h('span', null, [h('i', { class: 'td-hold__odd', 'aria-hidden': 'true' }), 'One-offs'])] : [])), box]) };
  }

  /** Thẻ gập được trên điện thoại, mặc định đóng (.td-fold trong tennis-dashboard-swing.css); màn rộng thì luôn mở và không có nút. */
  U.foldable = function (card, opened) {
    var b = U.btn('Show', function () { var on = card.el.classList.toggle('is-open'); b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-expanded', String(on)); if (on && opened) opened(); }, { cls: 'k-btn--ghost td-fold__btn', attrs: { 'aria-expanded': 'false', lang: 'en' } });
    card.tools.append(b);
  };

  U.swingHold = function () {
    var card = U.card('Arm at contact', { cls: 'td-fold' }), plots = [], box = U.h('div', { class: 'td-hold' });
    card.stage.append(box); card.note(U.T.swing.hold.note);
    U.foldable(card, function () { plots.forEach(function (p) { p.draw(); }); });
    return {
      el: card.el,
      update: function (views) {
        plots = views.filter(function (v) { return v.kind === 'forehand' || v.kind === 'backhand'; }).sort(function (a, b) { return (a.hand < b.hand) - (a.hand > b.hand) || (a.kind < b.kind) - (a.kind > b.kind); }).map(plot);
        box.replaceChildren.apply(box, plots.map(function (p) { return p.el; }));
        card.el.hidden = !plots.length;
        plots.forEach(function (p) { p.draw(); });
      },
      draw: function () { plots.forEach(function (p) { p.draw(); }); }
    };
  };
})();
