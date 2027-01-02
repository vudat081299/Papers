/* pages/js/tennis-dashboard-facts.js — phép tính của Overview và Session: đứng đâu thì hỏng, buổi này khác mọi khi ở đâu, pha gãy ở đâu. Không đụng DOM, chạy được bằng Node. Luật: tennis-tracking/docs/SPEC.md, mục 7.
   I.spots(các buổi) → [{hand, kind, n, k, rate, why, cells: [{zone, side: left | middle | right, n, k, rate, ci, d, p, bold}], zones: [{zone, n, k, rate}]}]. zones: cả vùng, không chia ngang, cùng số với app iPhone. Mỗi tay cầm vợt có dùng một bộ thuận, trái riêng.
     why: vì sao không ghi tỉ lệ (khi ấy mọi rate là null): video (không biết chỗ đứng) | scored (chấm dở) | results (chưa đủ cú có kết quả); null là đủ.
   I.unlike(buổi, mọi buổi) → {same, rows, odd}: dòng như I.history, thêm id `path` (mét); odd: các dòng khác thường.
   I.breaks(buổi, mọi buổi) → {fed, rallies, broken: [{i, strokes, last, end}], first, ends: [{kind, n, share, usual}]}. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, S = TD.stats, I = TD.insight;
  var HANDS = ['right', 'left'], GROUND = ['forehand', 'backhand'], ODD = ['better', 'worse', 'high', 'low'];
  I.SIDES = ['left', 'middle', 'right'];                                   // một phần ba sân đôi, nhìn về phía lưới
  I.side = function (s) { return s.y == null ? null : I.SIDES[Math.min(2, Math.max(0, Math.floor(s.y / (S.WIDTH / 3))))]; };

  /** Cùng quãng buổi và cùng luật chấm với TD.advice.lost. Mỗi ô so với các cú còn lại của chính loại cú ấy, trong từng buổi. Ô đậm: p đã nhân với số ô của mọi loại cú. */
  I.spots = function (sessions) {
    var recent = TD.advice.recent(sessions), out = [], tests;
    HANDS.forEach(function (hand) {
      function mine(s) { return I.hand({ s: s }) === hand; }
      if (recent.some(mine) || !recent.length && hand === 'right') GROUND.forEach(function (kind) { out.push(court(hand, kind, recent.filter(mine), sessions.filter(mine))); });
    });
    tests = out.reduce(function (n, k) { return n + k.cells.filter(function (c) { return c.d != null; }).length; }, 0);
    out.forEach(function (k) { k.cells.forEach(function (c) { c.p = c.d == null ? 1 : Math.min(1, c.p * tests); c.bold = c.p < I.HINT; }); });
    return out;
  };
  function court(hand, kind, recent, sessions) {
    function placed(q) { return q.kind === kind && q.depth != null && q.y != null; }
    var played = recent.map(function (s) { return I.known(s).filter(placed); }).filter(function (q) { return q.length; }), all = [].concat.apply([], played), cells = [];
    var why = lacking();
    /** Chấm dở nhiều buổi thì vài buổi tình cờ qua mức 80% chính là những buổi chấm nhiều cú hỏng: dưới ba buổi như thế thì không ghi tỉ lệ. */
    function lacking() {
      if (played.length < I.HINT_SESSIONS && I.halfScored(sessions, [kind])) return 'scored';
      if (all.length >= I.MIN) return null;
      return sessions.some(function (s) { return s.strokes.some(placed); }) || !recent.some(function (s) { return I.known(s).some(function (q) { return q.kind === kind; }); }) ? 'results' : 'video';
    }
    S.ZONES.forEach(function (zone) { I.SIDES.forEach(function (side) {
      function here(s) { return S.zone(s) === zone && I.side(s) === side; }
      var r = I.missRate(all.filter(here)), c = { zone: zone, side: side, n: r.n, k: r.k, rate: null, ci: null, d: null, p: 1, bold: false }, q;
      cells.push(c);
      if (why || r.n < I.MIN) return;
      c.rate = r.rate; c.ci = r.ci;
      if (all.length - r.n < I.MIN) return;
      q = I.pool(played.map(function (p) { return I.slope(p.map(function (s) { return { g: 0, x: here(s) ? 1 : 0, y: I.miss(s), by: [s.t] }; })); }));
      c.d = q.d; c.p = q.sessions < I.HINT_SESSIONS ? 1 : q.p;
    }); });
    var deep = [].concat.apply([], recent.map(function (s) { return I.known(s).filter(function (q) { return q.kind === kind && q.depth != null; }); }));
    var zones = S.ZONES.map(function (zone) { var r = I.missRate(deep.filter(function (s) { return S.zone(s) === zone; })); return { zone: zone, n: r.n, k: r.k, rate: why || r.n < I.MIN ? null : r.rate }; });
    return Object.assign(I.missRate(all), { hand: hand, kind: kind, cells: cells, zones: zones, why: why }, why ? { rate: null, ci: null } : null);
  }

  /** Đường cổ tay trung bình của buổi cách mọi khi bao xa, cùng dạng với các dòng khác. */
  function paths(session, sessions) {
    return I.mains(session, TD.ways(sessions)).filter(function (r) { return r.way; }).map(function (r) {
      var c = TD.compare.bySession(r.way.strokes, session);
      if (c.value == null) return null;
      return Object.assign(I.compared({ id: 'path', kind: r.kind, way: r.way, better: null, now: { value: c.value, n: c.n }, past: c.past }, { verdict: c.verdict === 'different' ? 'high' : c.verdict, low: null, high: c.high }), { at: c.at, shift: c.shift });
    }).filter(Boolean).map(function (r) { if (r.verdict === 'least') r.verdict = 'usual'; return r; });   // gần mọi khi nhất không phải là điều khác
  }
  I.unlike = function (session, sessions) {
    var rows = I.history(session, sessions);
    rows = rows.concat(paths(session, sessions));
    return { same: I.earlier(session, sessions).length, rows: rows, odd: rows.filter(function (r) { return ODD.indexOf(r.verdict) >= 0; }).sort(function (a, b) { return ODD.indexOf(a.verdict) - ODD.indexOf(b.verdict); }) };
  };

  /** Một buổi có ít pha hỏng nên chỉ kể lại; usual là phần thường gặp ở các buổi cùng bài trước đó. */
  I.breaks = function (session, sessions) {
    var fed = I.fed(session) === true, all = I.rallies(session), usual = 0, past = {};
    function broken(list) { return list.filter(function (r) { return r.end; }).map(function (r) { return { i: r.i, strokes: r.strokes, last: r.strokes[r.strokes.length - 1], end: r.end }; }); }
    if (fed) return { fed: true, rallies: all.length, broken: [], first: 0, ends: [] };
    I.earlier(session, sessions).forEach(function (s) { if (I.fed(s) !== true) broken(I.rallies(s)).forEach(function (r) { past[r.last.kind] = (past[r.last.kind] || 0) + 1; usual++; }); });
    var now = broken(all), n = S.countBy(now.map(function (r) { return r.last; }), 'kind');
    return { fed: false, rallies: all.length, broken: now, first: now.filter(function (r) { return r.strokes.length === 1; }).length,
      ends: TD.KINDS.filter(function (k) { return n[k]; }).map(function (k) { return { kind: k, n: n[k], share: n[k] / now.length, usual: usual < I.MIN ? null : (past[k] || 0) / usual }; }).sort(function (a, b) { return b.n - a.n; }) };
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
