/* pages/js/tennis-dashboard-rallies.js — thẻ Rallies của trang Session: mỗi pha một ô nhỏ quanh vạch cuối, cùng thang; pha lên lưới thì ô cao gấp đôi để thấy tới lưới. Bấm một ô thì xem lại pha ấy ở sân lớn.
   TD.ui.rallies(card) → {update(buổi, đang lọc?), draw()}. Pha: TD.insight.rallies. Nửa sân, đường chạy: TD.ui.half. Không có vị trí thì thẻ ẩn, trừ khi buổi có video mà mất vị trí. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, PAGE = 18, PAD = 1, PIECES = 10, NEAR = 3, SERVICE = 6.4, NET = 12.6;   // NEAR, SERVICE, NET: ô nhỏ, sân lớn và pha lên lưới cho thấy tới mét thứ mấy trong sân
  var ORDER = [['long', 'Longest first'], ['time', 'By time'], ['lost', 'Ended in a miss']];

  /** Đường chạy đậm dần theo giờ: mười khúc, khúc sau đậm hơn. */
  function run(c, u, track, a, b, col, width, end) {
    var step = Math.max(track.step, (b - a) / PIECES);
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = col.c1; c.lineWidth = width;
    for (var t = a; t < Math.min(b, end) - 1e-6; t += step) { c.globalAlpha = .22 + .73 * Math.min(1, (t + step - a) / (b - a)); piece(c, u, track, t, Math.min(b, end, t + step)); }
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

  U.rallies = function (card) {
    var h = U.h, T = U.T, ses = null, all = [], shown = [], open = null, order = 'long', limit = PAGE, pts = [], fed = false, view = { low: 0, y: S.Y, top: new Map() }, cells = new Map(), last = null;
    var pick = U.select('Order of the rallies', function (v) { order = v; limit = PAGE; arrange(); }), rate = U.seg('Speed', [['1', '1×'], ['4', '4×']], '1', function (v) { player.rate(+v); });
    var more = U.btn('Show more', function () { limit += PAGE; arrange(true); }), none = h('p', { class: 'td-none' }), grid = h('div', { class: 'td-rally__grid', role: 'group', 'aria-label': 'Rallies' });
    var name = h('p', { class: 'td-rally__name', lang: 'en', role: 'status' }), field = h('div'), cv = null;
    var player = U.player({ label: 'Time in the rally', step: .1, fmt: function (t) { return open ? U.clock(Math.floor(Math.max(0, t - open.from + PAD))) : ''; }, onTime: function () { if (cv) cv.draw(); }, extra: [rate] });
    var big = h('div', { class: 'td-rally__big' }, [name, field, player.el]), wrap = h('div', { class: 'td-rally' }, [big, h('div', { class: 'td-rally__side' }, [grid, none, more])]);
    card.tools.append(pick);

    /** Phần sân cần thấy để mọi pha của buổi đều nằm trong khung. top: mỗi pha vào sân sâu nhất tới đâu. */
    function frame() {
      var low = -3.5, y = [-.8, S.WIDTH + .8], top = new Map();
      all.forEach(function (r) {
        var deep = 0;
        function grow(a, b) { low = Math.min(low, a - .8); deep = Math.max(deep, a); y = [Math.min(y[0], b - .8), Math.max(y[1], b + .8)]; }
        for (var t = r.from - PAD; t <= r.to + PAD; t += ses.track.step) { var p = foot(ses.track, t); if (p) grow(p.x, p.y); }
        r.strokes.forEach(function (s) { if (s.x != null) grow(s.x, s.y); });
        top.set(r, deep + .5);
      });
      return { low: Math.max(S.X[0], low), y: [Math.max(S.Y[0], y[0]), Math.min(S.Y[1], y[1])], top: top };
    }
    function wide() { return view.y[1] - view.y[0]; }
    function tall(w) { return Math.round(w * (SERVICE - view.low) / wide()); }
    /** Vẽ mặt sân, đáy khung là chỗ xa vạch cuối nhất. u: điểm ảnh mỗi mét. Trả về {at(x, y) → điểm ảnh}. */
    function floor(c, w, H, u, col) {
      var dx = (view.y[0] - S.Y[0]) * u - (w - wide() * u) / 2, dy = (S.X[1] - view.low) * u - H;
      c.save(); c.translate(-dx, -dy); U.half.floor(c, u, col); U.half.lines(c, u, col, true); c.restore();
      return { at: function (x, y) { var p = U.half.place(u, x, y); return [p[0] - dx, p[1] - dy]; } };
    }
    function draw(c, w, H, col) {
      if (!open) return;
      var k = Math.min(w / wide(), H / ((view.top.get(open) > SERVICE ? NET : SERVICE) - view.low)), u = floor(c, w, H, k, col), t = player.at, here = foot(ses.track, t), sel = TD.app.sel, hit = null, R = U.Kit.clamp(k * .21, 7, 10);
      pts = [];
      run(c, u, ses.track, open.from - PAD, open.to + PAD, col, 2.4, t);
      open.strokes.forEach(function (s, i) {
        if (s.x == null || s.t > t) return;
        var p = u.at(s.x, s.y);
        pts.push({ s: s, x: p[0], y: p[1] });
        if (s === sel) hit = p; else stamp(c, s, i + 1, p[0], p[1], R, col);
      });
      if (here && t < open.to + PAD - .05) { here = u.at(here.x, here.y); c.beginPath(); c.arc(here[0], here[1], R + 3.5, 0, 7); c.strokeStyle = col.ink; c.lineWidth = 2; c.stroke(); }
      if (hit) U.ring(c, sel, hit[0], hit[1], 5, col);
    }
    /** Một cú trong pha: vào sân thì số thứ tự nằm trong chấm, còn lại là dấu kết quả với số ở trên. */
    function stamp(c, s, n, x, y, R, col) {
      var inside = s.outcome === 'in';
      c.beginPath(); c.arc(x, y, (inside ? R : R - 1) + 1.5, 0, 7); c.fillStyle = col.bg; c.fill();
      U.mark(c, s.outcome, x, y, inside ? R : R - 2, col.kind[s.kind], col.bg);
      c.font = col.mono.replace('500', '700'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = col.bg;
      if (!inside) { y -= R + 6; c.strokeText(n, x, y); }
      c.fillStyle = inside ? col.bg : col.ink; c.fillText(n, x, y + .5); c.textBaseline = 'alphabetic';
    }
    function long(r) { return U.clock(r.to - r.from); }
    function title(r) { return U.count(r.strokes.length, 'stroke') + ' · ' + long(r) + ' · at ' + U.clock(r.from) + (r.end ? ' · ' + U.OUT[r.end].toLowerCase() : ''); }
    function show(r) {
      open = r;
      name.replaceChildren(h('b', null, U.count(r.strokes.length, 'stroke')), h('span', null, title(r).split(' · ').slice(1).join(' · ')));
      player.range(r.from - PAD, r.to + PAD, r.to + PAD);
      light();
    }
    function light() { cells.forEach(function (b, r) { b.setAttribute('aria-pressed', String(r === open)); }); }
    /** Ô nhỏ là một nút; canvas trong nó vẽ một lần, vẽ lại khi đổi cỡ hoặc đổi màu nền. */
    function cell(r) {
      var net = view.top.get(r) > NEAR, plot = h('span', { class: 'td-cell__plot' }), b = h('button', { class: 'td-cell' + (net ? ' is-tall' : ''), type: 'button', 'aria-pressed': 'false', 'aria-label': title(r), onclick: function () { show(r); } }, [plot, h('span', { class: 'td-cell__name', lang: 'en', 'aria-hidden': 'true' }, r.strokes.length + ' · ' + long(r))]);
      var v = U.V.canvas(plot, { h: 60 });
      v.canvas.setAttribute('aria-hidden', 'true'); v.canvas.removeAttribute('role');
      v.canvas.style.height = net ? '100%' : 'auto'; if (!net) v.canvas.style.aspectRatio = wide() + ' / ' + (NEAR - view.low);
      v.onResize = b.paint = function () {
        if (v.w < 2) return;
        var c = v.ctx, col = U.colors(v.canvas), u;
        c.clearRect(0, 0, v.w, v.h); u = floor(c, v.w, v.h, v.w / wide(), col);
        run(c, u, ses.track, r.from - PAD, r.to + PAD, col, 1.4, Infinity);
        r.strokes.forEach(function (s) { if (s.x == null) return; var p = u.at(s.x, s.y); U.mark(c, s.outcome, p[0], p[1], 2.6, col.kind[s.kind], col.bg); });
      };
      return b;
    }
    function arrange(keep) {
      shown = all.filter(function (r) { return order !== 'lost' || r.end; });
      if (order === 'long') shown = shown.slice().sort(function (a, b) { return b.strokes.length - a.strokes.length || (b.to - b.from) - (a.to - a.from); });
      pick.value = order;
      cells = new Map(shown.slice(0, limit).map(function (r) { return [r, keep && cells.get(r) || cell(r)]; }));
      grid.replaceChildren.apply(grid, Array.from(cells.values()));
      more.hidden = shown.length <= limit; more.textContent = 'Show more (' + (shown.length - limit) + ')';
      none.hidden = shown.length > 0; none.textContent = T.rally.noMiss;
      if (keep || !shown.length) light(); else show(shown[0]);
    }
    function holds(s) { return all.filter(function (r) { return r.strokes.indexOf(s) >= 0; })[0]; }
    return {
      update: function (session, filtered) {
        var video = session.film != null || TD.measures(session, 'video') === true, fresh = ses !== session || !wrap.isConnected, s = TD.app.sel;
        if (ses !== session) { order = 'long'; limit = PAGE; open = null; }
        ses = session; last = null; player.stop();
        card.el.hidden = !session.track && !(video && session.strokes.length);
        if (card.el.hidden) return;
        all = session.track ? TD.insight.rallies(session).filter(function (r) { return r.strokes.length > 1 && r.strokes.some(function (q) { return q.x != null; }); }) : [];
        fed = all.length > 0 && all[0].fed; pick.hidden = !all.length;
        card.title.textContent = fed ? 'Feeds' : 'Rallies';
        if (!all.length) { cv = null; card.empty(session.track ? T.rally.none : session.sync === 'failed' ? T.courtFailed : T.courtNone); card.note(''); return; }
        if (card.stage.firstChild !== wrap) card.stage.replaceChildren(wrap);
        if (!cv) { cv = U.canvas(field, { label: 'One rally on the court', h: tall, draw: draw, near: function (x, y) { return U.nearest(pts, x, y, 16); }, at: function (q) { return U.spot(pts, q); } }); cv.host.classList.add('td-rally__court'); }
        view = frame();
        pick.fill(ORDER, order);
        if (fresh || !open) arrange(); else cells.forEach(function (b) { b.paint(); });
        if (s && holds(s)) show(holds(s));
        card.foot.replaceChildren(U.legendKinds(U.kindsIn(session.strokes)), U.legendMarks(U.outsIn(session.strokes)));
        card.note((fed ? T.rally.fed : T.rally.note) + (filtered ? ' ' + T.rally.whole : ''));
      },
      draw: function () {
        var s = TD.app.sel, r;
        if (!cv || card.el.hidden) return;
        if (s && s !== last && s.s === ses && (r = holds(s)) && r !== open) show(r);
        last = s; cv.draw();
      }
    };
  };
})();
