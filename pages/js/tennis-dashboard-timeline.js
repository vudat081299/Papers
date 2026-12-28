/* pages/js/tennis-dashboard-timeline.js — mọi cú của một buổi theo giờ: mỗi loại một hàng, dấu theo kết quả; dưới cùng là tốc độ chạy. Kéo ngang để phóng to.
   TD.ui.timeline(card, onSpan) → {update(session, strokes), draw()}. onSpan([từ, tới]) chạy mỗi lần đổi đoạn đang xem. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, LANE = 34, RUN = 58, AX = 24, BLK = 20;

  U.timeline = function (card, onSpan) {
    var h = U.h, ses = null, list = [], kinds = [], sp = null, win = [0, 1], pts = [], drag = null, cv = null, scale = null;
    var heads = h('div', { class: 'td-heads td-heads--time', lang: 'en' }), plot = h('div'), wrap = h('div', { class: 'td-rows td-rows--time' }, [heads, plot]);
    var inn = U.btn('Zoom in', function () { zoom(.5); }), out = U.btn('Zoom out', function () { zoom(2); }), all = U.btn('Whole session', function () { go(0, ses.duration); });
    card.tools.append(inn, out, all);
    function blocks() { return ses.blocks.length ? BLK : 0; }
    function height() { return blocks() + kinds.length * LANE + (sp ? RUN : 0) + AX; }
    function go(a, b) {
      var full = Math.max(1, ses.duration), len = Math.min(full, Math.max(20, b - a));
      a = Math.max(0, Math.min(full - len, a)); win = [a, a + len];
      out.disabled = all.disabled = len >= full - .5; inn.disabled = len <= 20;
      cv.draw(); onSpan(win);
    }
    function zoom(k) { var sel = TD.app.sel, mid = sel && sel.t >= win[0] && sel.t <= win[1] ? sel.t : (win[0] + win[1]) / 2, half = (win[1] - win[0]) * k / 2; go(mid - half, mid + half); }
    function draw(c, w, H, col) {
      var x = scale = U.V.linear(win, [8, w - 8]), base = H - AX, y0 = blocks(), sel = TD.app.sel, hit = null;
      pts = [];
      c.font = col.mono;
      ses.blocks.forEach(function (b) {
        var p = Math.max(0, x(b.from)), q = Math.min(w, x(b.to));
        if (q <= 0 || p >= w) return;
        c.fillStyle = b.arm === 'new' ? col.c1 : col.ink3; c.globalAlpha = b.arm ? .13 : .06; c.fillRect(p, 0, q - p, base); c.globalAlpha = 1;
        c.fillStyle = col.ink3; c.textAlign = 'left'; var name = b.arm === 'new' || b.arm === 'old' ? b.arm : b.drill || '';                   // không có arm: lượt ngoài thử nghiệm
        if (c.measureText(name).width < q - p - 8) c.fillText(name, p + 5, 14);
      });
      kinds.forEach(function (k, i) { var y = y0 + i * LANE + LANE / 2; c.strokeStyle = col.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); });
      var ticks = [10, 15, 30, 60, 120, 300, 600, 900, 1200, 1800, 3600].filter(function (s) { return x(win[0] + s) - x(win[0]) >= 58; })[0] || 3600;
      c.textAlign = 'center';
      for (var t = Math.ceil(win[0] / ticks) * ticks; t <= win[1]; t += ticks) { c.strokeStyle = col.grid; c.beginPath(); c.moveTo(x(t), y0); c.lineTo(x(t), base); c.stroke(); c.fillStyle = col.ink3; c.fillText(U.clock(t), Math.min(w - 16, Math.max(16, x(t))), base + 16); }
      if (sp) run(c, w, base, x, col);
      c.strokeStyle = col.axis; c.beginPath(); c.moveTo(0, base); c.lineTo(w, base); c.stroke();
      list.forEach(function (s) {
        if (s.t < win[0] || s.t > win[1]) return;
        var q = { s: s, x: x(s.t), y: y0 + kinds.indexOf(s.kind) * LANE + LANE / 2 + ((s.i * .618034) % 1 - .5) * 14 };
        pts.push(q);
        if (s === sel) { hit = q; return; }
        c.globalAlpha = .85; U.mark(c, s.outcome, q.x, q.y, 3.8, col.kind[s.kind], col.bg); c.globalAlpha = 1;
      });
      if (hit) { c.strokeStyle = col.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hit.x, y0); c.lineTo(hit.x, base); c.stroke(); U.ring(c, sel, hit.x, hit.y, 4.5, col); }
      if (drag) { c.fillStyle = col.ink; c.globalAlpha = .1; c.fillRect(Math.min(drag[0], drag[1]), 0, Math.abs(drag[1] - drag[0]), base); c.globalAlpha = 1; }
    }
    /** Mỗi điểm ảnh lấy tốc độ lớn nhất trong khoảng của nó, nên phóng xa vẫn thấy những lần bứt tốc. */
    function run(c, w, base, x, col) {
      var t = ses.track, y = U.V.linear([0, 7], [base, base - RUN + 8]), i0 = Math.max(1, Math.floor((win[0] - t.from) / t.step)), i1 = Math.min(sp.v.length - 1, Math.ceil((win[1] - t.from) / t.step)), top = {}, on = false, i, v, px, py;
      c.strokeStyle = col.axis; c.setLineDash([3, 3]); c.lineWidth = 1; c.beginPath(); c.moveTo(0, y(S.RUN)); c.lineTo(w, y(S.RUN)); c.stroke(); c.setLineDash([]);
      c.strokeStyle = c.fillStyle = col.c1;
      if (x(win[0] + t.step) - x(win[0]) > 2) {
        c.beginPath(); c.lineWidth = 1.6;
        for (i = i0; i <= i1; i++) { v = sp.v[i]; if (isNaN(v)) { on = false; continue; } px = x(t.from + i * t.step); py = y(Math.min(7, v)); if (on) c.lineTo(px, py); else c.moveTo(px, py); on = true; }
        c.stroke(); return;
      }
      for (i = i0; i <= i1; i++) { v = sp.v[i]; px = Math.round(x(t.from + i * t.step)); if (!isNaN(v) && !(top[px] >= v)) top[px] = v; }
      c.globalAlpha = .6; Object.keys(top).forEach(function (p) { var q = y(Math.min(7, top[p])); c.fillRect(+p, q, 1, base - q); }); c.globalAlpha = 1;
    }
    return {
      update: function (session, strokes) {
        var fresh = ses !== session;
        ses = session; list = strokes; kinds = U.kindsIn(list); sp = ses.track ? S.speed(ses.track) : null;
        if (!list.length) { card.empty(TD.app.empty([ses])); card.note(ses.strokes.length ? U.T.noMatchHint : ''); [inn, out, all].forEach(function (b) { b.disabled = true; }); onSpan([0, ses.duration]); return; }
        if (card.stage.firstChild !== wrap) card.stage.replaceChildren(wrap);
        var n = S.countBy(list, 'kind');
        heads.replaceChildren.apply(heads, (blocks() ? [h('span', { class: 'td-heads__gap' })] : []).concat(kinds.map(function (k) { return h('div', null, [h('b', null, [U.dot(U.KIND[k].color), U.KIND[k].label]), h('small', null, U.int(n[k]))]); }), sp ? [h('div', { class: 'td-heads__run' }, [h('b', null, 'Run speed'), h('small', null, 'dashed: 2 m/s')])] : []));
        if (!cv) cv = U.canvas(plot, {
          label: 'Stroke timeline', h: height, draw: draw, near: function (x, y) { return U.nearest(pts, x, y, 13); }, at: function (s) { return U.spot(pts, s); },
          drag: function (a, b, end) { drag = end === false ? [a, b] : null; if (end && Math.abs(a - b) > 8) go(scale.invert(Math.min(a, b)), scale.invert(Math.max(a, b))); else cv.draw(); }
        });
        card.foot.replaceChildren(U.legendMarks(U.outsIn(list)));
        card.note(U.T.timelineNote);
        if (fresh) go(0, ses.duration); else go(win[0], win[1]);
      },
      draw: function () {
        var s = TD.app.sel;
        if (!cv || !list.length) return;
        if (s && s.s === ses && (s.t < win[0] || s.t > win[1])) { var half = (win[1] - win[0]) / 2; go(s.t - half, s.t + half); } else cv.draw();
      }
    };
  };
})();
