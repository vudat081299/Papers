/* pages/js/tennis-dashboard-replay.js — thẻ “Replay”: xem lại đường chạy và chỗ đánh của một pha trên sân. Nửa sân: TD.ui.half.
   TD.ui.replay(card) → {update(buổi) → có gì để xem không, show(pha), draw()}. */
(function () {
  'use strict';
  // DEEP, NET: khung thường và khung của pha lên lưới cho thấy tới mét thứ mấy trong sân
  var TD = window.TD, U = TD.ui, S = TD.stats, PAD = 1, PIECES = 10, DEEP = 4.4, NET = 12.6;

  /** Đường chạy đậm dần theo giờ: mười khúc, khúc sau đậm hơn. */
  function run(c, u, track, a, b, col, width, end) {
    var step = Math.max(track.step, (b - a) / PIECES);
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = col.ink; c.lineWidth = width;
    for (var t = a; t < Math.min(b, end) - 1e-6; t += step) {
      c.globalAlpha = .22 + .73 * Math.min(1, (t + step - a) / (b - a)); piece(c, u, track, t, Math.min(b, end, t + step));
    }
    c.globalAlpha = 1; c.lineCap = 'butt';
  }
  /** Như trail của sân lớn, nhưng dừng đúng giây b giữa hai điểm của lưới 0.5 giây. */
  function piece(c, u, track, a, b) {
    var p = foot(track, a), i = Math.floor((a - track.from) / track.step + 1e-6) + 1, t, q;
    if (p) { c.beginPath(); move(c, u, p, true); }
    for (;; i++) {
      t = Math.min(b, track.from + i * track.step); q = foot(track, t);
      if (p && q && p.far === q.far) move(c, u, q); else if (q) { if (p) c.stroke(); c.beginPath(); move(c, u, q, true); }
      if (!q && p) c.stroke();
      p = q;
      if (t >= b - 1e-6) break;
    }
    if (p) c.stroke();
  }
  function move(c, u, p, up) { var q = u.at(p.x, p.y); if (up) c.moveTo(q[0], q[1]); else c.lineTo(q[0], q[1]); }
  /** Chỗ đứng ở giây t, đã gộp về nửa sân gần; null khi không thấy người hoặc đang đổi đầu sân. */
  function foot(track, t) {
    var q = (t - track.from) / track.step, i = Math.floor(q + 1e-6), w = Math.max(0, q - i), j = w > 1e-6 ? i + 1 : i, x = track.x, far;
    if (i < 0 || j >= x.length || isNaN(x[i]) || isNaN(x[j])) return null;
    far = x[i] > S.LENGTH / 2;
    if (far !== x[j] > S.LENGTH / 2) return null;
    var p = S.fold(x[i] * (1 - w) + x[j] * w, track.y[i] * (1 - w) + track.y[j] * w);
    return { x: p[0], y: p[1], far: far };
  }

  U.replay = function (card) {
    var h = U.h, T = U.T, ses = null, all = [], open = null, pts = [], view = { low: 0, y: S.Y, top: new Map() }, cv = null;
    var rate = U.seg('Speed', [['1', '1×'], ['4', '4×']], '1', function (v) { player.rate(+v); }),
      name = h('p', { class: 'td-rally__name', lang: 'en', role: 'status' }), field = h('div'), none = h('p', { class: 'td-none' }, T.replay.none);
    var player = U.player({
      label: 'Time in the rally', step: .1, fmt: function (t) { return open ? U.clock(U.Kit.clamp(t, open.from, open.to) - open.from) : ''; },
      onTime: function () { if (cv) cv.draw(); }, extra: [rate]
    });
    card.stage.append(h('div', { class: 'td-rally__big' }, [name, field, none, player.el]));

    /** Phần sân cần thấy để mọi pha của buổi đều nằm trong khung. top: mỗi pha vào sân sâu nhất tới đâu. */
    function frame() {
      var low = -3.5, y = [-.8, S.WIDTH + .8], top = new Map();
      all.forEach(function (r) {
        var deep = 0;
        function grow(a, b) { low = Math.min(low, a - .8); deep = Math.max(deep, a); y = [Math.min(y[0], b - .8), Math.max(y[1], b + .8)]; }
        for (var t = r.from - PAD; t <= r.to + PAD; t += ses.track.step) { var p = foot(ses.track, t); if (p) grow(p.x, p.y); }
        r.strokes.forEach(function (s) { if (s.x != null) grow(s.x, s.y); });
        top.set(r.i, deep + .5);
      });
      return { low: Math.max(S.X[0], low), y: [Math.max(S.Y[0], y[0]), Math.min(S.Y[1], y[1])], top: top };
    }
    function wide() { return view.y[1] - view.y[0]; }
    function tall(w) { return Math.round(w * (DEEP - view.low) / wide()); }
    /** Vẽ mặt sân, đáy khung là chỗ xa vạch cuối nhất. u: điểm ảnh mỗi mét. Trả về {at(x, y) → điểm ảnh}. */
    function floor(c, w, H, u, col) {
      var dx = (view.y[0] - S.Y[0]) * u - (w - wide() * u) / 2, dy = (S.X[1] - view.low) * u - H;
      c.save(); c.translate(-dx, -dy); U.half.floor(c, u, col); U.half.lines(c, u, col); c.restore();
      return { at: function (x, y) { var p = U.half.place(u, x, y); return [p[0] - dx, p[1] - dy]; } };
    }
    function draw(c, w, H, col) {
      if (!open) return;
      var k = Math.min(w / wide(), H / ((view.top.get(open.i) > DEEP ? NET : DEEP) - view.low)), u = floor(c, w, H, k, col), t = player.at, here = foot(ses.track, t),
        sel = TD.app.sel, hit = null, R = U.Kit.clamp(k * .21, 7, 10);
      pts = [];
      run(c, u, ses.track, open.from - PAD, open.to + PAD, col, 2.4, t);
      open.strokes.forEach(function (s, i) {
        if (s.x == null || s.t > t) return;
        var p = u.at(s.x, s.y);
        pts.push({ s: s, x: p[0], y: p[1] });
        if (s === sel) hit = p; else stamp(c, s, i + 1, p[0], p[1], R, col);
      });
      if (here && t < open.to + PAD - .05) {
        here = u.at(here.x, here.y); c.beginPath(); c.arc(here[0], here[1], R + 3.5, 0, 7); c.strokeStyle = col.ink; c.lineWidth = 2; c.stroke();
      }
      if (hit) U.ring(c, sel, hit[0], hit[1], 5, col);
    }
    /** Một cú trong pha: vào sân hay chưa ghi thì số thứ tự nằm trong chấm, còn lại là dấu kết quả với số ở trên. */
    function stamp(c, s, n, x, y, R, col) {
      var inside = s.outcome === 'in' || s.outcome === 'missing';
      c.beginPath(); c.arc(x, y, (inside ? R : R - 1) + 1.5, 0, 7); c.fillStyle = col.bg; c.fill();
      U.mark(c, inside ? 'in' : s.outcome, x, y, inside ? R : R - 2, col.kind[s.kind], col.bg);
      c.font = col.mono.replace('500', '700'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = col.bg;
      if (!inside) { y -= R + 6; c.strokeText(n, x, y); }
      c.fillStyle = inside ? col.bg : col.ink; c.fillText(n, x, y + .5); c.textBaseline = 'alphabetic';
    }
    return {
      update: function (session) {
        ses = session; open = null; player.stop();
        card.el.hidden = !session.track;
        if (card.el.hidden) return false;
        all = TD.insight.rallies(session).filter(function (r) { return r.strokes.some(function (q) { return q.x != null; }); });
        view = frame();
        if (!cv) {
          cv = U.canvas(field, {
            label: 'One rally on the court', h: tall, draw: draw, near: function (x, y) { return U.nearest(pts, x, y, 16); }, at: function (q) { return U.spot(pts, q); }
          });
          cv.host.classList.add('td-rally__court');
        }
        card.note(T.replay.see);
        return true;
      },
      show: function (r) {
        var seen = all.some(function (q) { return q.i === r.i; });
        open = r; none.hidden = seen; field.hidden = player.el.hidden = !seen;
        name.replaceChildren(h('b', null, U.count(r.strokes.length, 'stroke')), h(
          'span', null, (r.strokes.length > 1 ? U.clock(r.to - r.from) + ' long · ' : '') + (r.end ? U.OUT[r.end].toLowerCase() + ' at ' : 'last stroke at ') + U.clock(r.to)
        ));
        player.range(r.from - PAD, r.to + PAD, r.to + PAD);
      },
      draw: function () { if (cv && open) cv.draw(); }
    };
  };
})();
