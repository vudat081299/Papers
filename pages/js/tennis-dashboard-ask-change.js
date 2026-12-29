/* pages/js/tennis-dashboard-ask-change.js — câu “Has my swing change stuck?”: ngày bắt đầu sửa, cú nào, bài nào là đấu, và hình của câu ấy.
   TD.askSet: {get(st) → {change: {since, kind, hand}, contexts, trial}, put({since | kind, hand | contexts | trial})}.
     Lưu ở localStorage 'td-ask' = {since: 'yyyy-mm-dd', kind, hand, contexts: {bài: practice | match}, trial: mã phiên thử}, chỉ trên máy này.
   Bộ dữ liệu dựng sẵn chưa chọn ngày thì lấy 30 ngày cuối làm ví dụ. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, I = TD.insight, P = U.plain, KEY = 'td-ask', NEW = 'var(--c5)', OLD = 'var(--ink-3)';
  var NAME = { share: 'Share of ', speed: 'Wrist speed', lift: 'Path angle', way: 'Path length', height: 'Forearm angle' };
  function read() { try { return JSON.parse(U.Kit.store.get(KEY)) || {}; } catch (e) { return {}; } }
  function made(st) { return st.all.length > 0 && st.all.every(function (s) { return s.synthetic; }); }

  TD.askSet = {
    get: function (st) {
      var v = read(), last = st.all.length ? st.all[st.all.length - 1].start : 0, since = v.since ? S.midnight(v.since) : null;
      if (made(st) && (since == null || since < st.all[0].start || since > last)) since = S.midnight(S.ymd(last), -I.DAYS);
      return { change: { since: since, kind: v.kind || null, hand: v.hand || null }, contexts: v.contexts || {}, trial: v.trial || null };
    },
    put: function (o) { U.Kit.store.set(KEY, JSON.stringify(Object.assign(read(), o))); }
  };

  /** Nút của câu này; changed() khi người xem đổi điều gì. */
  U.askTools = function (card, st, a, changed) {
    var h = U.h, since = TD.askSet.get(st).change.since, kinds = TD.ways(st.all).kinds.filter(function (k) { return (k.kind === 'forehand' || k.kind === 'backhand') && k.groups.length; });
    if (!kinds.length) return;
    var now = kinds.findIndex(function (k) { return k.kind === a.kind && k.hand === a.hand; });
    var pick = U.seg('Stroke', kinds.map(function (k, i) { return [String(i), U.askKind(k, a.hands)]; }), String(now), function (v) { TD.askSet.put({ kind: kinds[+v].kind, hand: kinds[+v].hand }); changed(); });
    var date = h('input', {
      class: 'k-input k-input--sm', type: 'date', 'aria-label': 'Working on it since', min: S.ymd(st.all[0].start), max: S.ymd(st.all[st.all.length - 1].start), value: since == null ? '' : S.ymd(since),
      onchange: function () { TD.askSet.put({ since: date.value || null }); changed(); }
    });
    card.tools.replaceChildren(kinds.length > 1 ? pick : '', h('label', { class: 'td-since' }, [h('span', { lang: 'en' }, 'Since'), date]));
  };

  /** Bấm để đổi một bài giữa tập và đấu. */
  function drills(st, contexts, changed) {
    var names = Array.from(new Set(st.all.map(function (s) { return s.drill; }).filter(Boolean)));
    return U.h('div', { class: 'td-chipset', role: 'group', 'aria-label': 'Drills that are matches' }, names.map(function (d) {
      var on = I.context({ drill: d }, contexts) === 'match';
      function flip() { var c = Object.assign({}, contexts); c[d] = on ? 'practice' : 'match'; TD.askSet.put({ contexts: c }); changed(); }
      return U.h('button', { class: 'k-btn k-btn--sm k-btn--pill', type: 'button', 'aria-pressed': String(on), onclick: flip }, d + (on ? ': match' : ': practice'));
    }));
  }

  U.askFigure.change = function (card, a, st, changed) {
    var V = U.V, L = U.T.ask.change, all = a.plot.measures.filter(function (m) { return m.points.length > 1; }), now = all[0], host, pick;
    if (!all.length) return null;
    function draw() {
      host.replaceChildren();
      var pts = now.points.filter(function (p) { return p.context; }), w = V.innerW(host, 200, 1100), svg, f, x, y, cut, v, lo, hi, pad;
      if (!pts.length) return;
      svg = V.svg(host, { w: w, h: 300, label: now.id + ' of every session' }); f = V.frame(svg, { m: { t: 28, r: 12, b: 28, l: 66 } });
      v = pts.map(function (p) { return p.value; }); lo = Math.min.apply(null, v); hi = Math.max.apply(null, v); pad = (hi - lo) * .12 || 1;
      y = V.linear([lo - pad, hi + pad], [f.y0, f.y1]); x = V.linear([pts[0].session.start - 2 * P.DAY, pts[pts.length - 1].session.start + 2 * P.DAY], [f.x0, f.x1]);
      cut = a.since == null ? null : U.Kit.clamp(x(a.since), f.x0, f.x1);
      if (cut != null) { P.after(svg, f, cut); P.mute(svg, U.Kit.clamp((cut + f.x1) / 2, 40, w - 50), 20, 'Since ' + U.day(a.since)); }
      V.axes(svg, { x: null, y: y, frame: f, yTicks: 4, fmtY: function (t) { return U.askUnit(now.id, t); } });
      P.days(svg, f, x, w);
      if (cut != null) [false, true].forEach(function (late) {
        var q = pts.filter(function (p) { return p.context === 'practice' && p.late === late; }), m = q.length && y(P.mean(q));
        if (q.length) P.line(svg, late ? cut + 4 : f.x0, m, late ? f.x1 : cut - 4, m, late ? NEW : OLD, 3.5);
      });
      pts.forEach(function (p) {
        P.title(P.dot(svg, x(p.session.start), y(p.value), 4.6, p.late ? NEW : OLD, p.context === 'match'), U.date(p.session.start) + ', ' + p.session.drill + ': ' + U.askUnit(now.id, p.value) + ', ' + U.count(p.n, 'stroke'));
      });
    }
    pick = U.select('Measure', function (v) { now = all[+v]; draw(); });
    pick.fill(all.map(function (m, i) { return [String(i), NAME[m.id] + (m.id === 'share' ? '“' + U.swingName({ group: m.way }) + '”' : '')]; }), '0');
    card.stage.append(U.h('div', { class: 'td-ask__pick' }, pick));
    host = P.sized(card.stage, draw);
    P.legend(card, [{ label: 'Practice', kind: 'dot', color: 'c5' }, { label: 'Match', kind: 'ring', color: 'c5' }]);
    card.foot.append(drills(st, TD.askSet.get(st).contexts, changed));
    card.note(L.see + ' ' + L.contexts + (made(st) && !read().since ? ' ' + L.sample : ''));
    return {};
  };
})();
