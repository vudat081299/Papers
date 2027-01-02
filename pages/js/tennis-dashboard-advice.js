/* pages/js/tennis-dashboard-advice.js — mất nhiều bóng nhất ở đâu, buổi tới tập gì, ba cú nên xem lại, tỉ lệ vào sân của một buổi. Thuần tính toán, chạy được bằng Node.
   App iPhone và Python nói cùng những điều này: luật ở tennis-tracking/docs/SPEC.md, mục 4 "Lời khuyên"; đáp án chung ở fixtures/advice.json. Đổi ở đây thì đổi cả losses.py và Swift.
   A.lost(các buổi, ways) → {grade, why, need, look, d, lo, hi, p, sessions, same, n, k, tests, top, plot: {cells, zones, total, hands: {right, left}: như total, của từng tay}}; why khi few: results | cells | sessions | strokes (có so mà chưa đủ cú để biết); need: còn thiếu chừng mấy cú rõ kết quả để biết là có hay không; look: như I.looked, bỏ sessions; ô = {key, scope: kind | zone | way, hand, kind, zone, way, n, k, rate, ci, d, score}; n: mọi cú trong quãng, used: số cú góp vào phép so của top. top thêm extra (bóng mất thêm), per_session, share. A.recent(các buổi) → các buổi đem tính, tới mốc gần nhất. A.next(lost) → {do: cell | keep | record, need, try, hand, kind, zone, way}; keep: đã đủ cú mà không thấy chỗ nào khác, record: còn thiếu. A.review(buổi, lost, các buổi, can, ways) → [{s, reason}]. A.rates(buổi) → [{kind, n, known, in, rate}].
   ways: như TD.ways(các buổi); để trống thì tự lấy. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, S = TD.stats, I = TD.insight, A = TD.advice = {};
  A.SESSIONS = 40;                                                         // các buổi gần nhất có kết quả: chỗ yếu của năm ngoái không phải việc của buổi tới
  A.WHOLE = 1.25;                                                          // cả một loại cú chỉ được nêu khi mất nhiều hơn hẳn chỗ hẹp nhất của nó
  A.PART = .8;                                                             // ô chiếm quá từng này số cú của loại (hay của tất cả) thì không còn gì để so
  A.GROUND = ['forehand', 'backhand', 'forehand_volley', 'backhand_volley'];   // giao bóng, đập: hỏng quả giao một chưa mất điểm, mà máy chưa biết quả nào là quả một
  A.REVIEW = 3;
  var HANDS = ['right', 'left'];                                           // cầm vợt tay nào là một người chơi khác: không gộp, không so tay này với tay kia

  function grounds(session) { return I.known(session).filter(function (q) { return A.GROUND.indexOf(q.kind) >= 0; }); }
  A.look = function (sessions) { return I.looked(sessions, function (s) { return grounds(s).length; }); };
  /** Các buổi đem tính. Hình đứng đâu thì hỏng (I.spots) dùng đúng quãng này, để hình và lời khuyên không nói hai chuyện. */
  A.recent = function (sessions) { return recent(A.look(sessions)); };
  function recent(look) { return look.sessions.filter(function (s) { return grounds(s).length; }).slice(-A.SESSIONS); }

  A.lost = function (sessions, ways) {
    var look = A.look(sessions), a = compared(recent(look), ways || TD.ways(sessions));
    a.look = { at: look.at, have: look.have, next: look.next, until: look.until };
    if (I.waits(a, look)) { a.grade = 'few'; a.why = 'strokes'; }
    a.need = a.grade === 'few' ? Math.max(0, I.ENOUGH - look.have) : 0;
    return a;
  };
  function compared(sessions, ways) {
    var played = sessions.map(grounds);
    var all = [].concat.apply([], played), seen = all.filter(function (s) { return s.depth != null; }), zones = seen.length >= all.length / 2, cells = [], total, big, real = 0, top;
    if (zones) { all = seen; played = played.map(function (q) { return q.filter(function (s) { return s.depth != null; }); }); }
    total = I.missRate(all);
    var plot = { cells: cells, zones: zones, total: total, hands: {} };
    if (all.length < 2 * I.MIN || !total.k) return { id: 'lost', grade: 'few', why: 'results', d: null, lo: null, hi: null, p: 1, sessions: 0, same: 0, n: all.length, k: total.k, tests: 0, top: null, plot: plot };
    HANDS.forEach(function (hand) {
      var mine = all.filter(function (s) { return I.hand(s) === hand; });
      plot.hands[hand] = I.missRate(mine);
      A.GROUND.forEach(function (kind) { split(hand, kind, mine); });
    });
    function split(hand, kind, mine) {
      var own = mine.filter(function (s) { return s.kind === kind; });
      function add(scope, zone, way, list) {
        if (list.length >= I.MIN && list.length <= A.PART * mine.length && (scope === 'kind' || list.length <= A.PART * own.length)) cells.push(Object.assign(I.missRate(list), { key: [hand, kind, zone || '', way ? way.id : ''].join('/'), scope: scope, hand: hand, kind: kind, zone: zone, way: way, mine: new Set(list) }));
      }
      add('kind', null, null, own);
      if (zones) S.ZONES.forEach(function (z) { add('zone', z, null, own.filter(function (s) { return S.zone(s) === z; })); });
      Array.from(S.group(own, ways.split)).sort(function (a, b) { return a[0].id < b[0].id ? -1 : 1; }).forEach(function (w) { add('way', null, w[0], w[1]); });
    }
    if (cells.length < 2) return { id: 'lost', grade: 'few', why: 'cells', d: null, lo: null, hi: null, p: 1, sessions: 0, same: 0, n: all.length, k: total.k, tests: cells.length, top: null, plot: plot };
    cells.forEach(function (c) {
      c.r = I.pool(played.map(function (list) { return I.slope(list.map(function (s) { return { g: 0, x: c.mine.has(s) ? 1 : 0, y: I.miss(s), by: [s.t] }; })); }), .05 / cells.length);
      c.r.p = c.r.d > 0 ? Math.min(1, c.r.p * cells.length) : 1;
      if (c.r.se != null) real += (c.r.d * c.r.d - c.r.se * c.r.se) / cells.length;
      delete c.mine;
    });
    // Ô được nêu là ô nổi nhất, nên con số của nó kéo về 0 theo mức các ô khác nhau thật; không thì luôn lớn hơn thật.
    real = Math.max(real, 1e-6);
    cells.forEach(function (c) { c.d = c.r.se == null ? 0 : c.r.d * real / (real + c.r.se * c.r.se); c.score = c.n * c.d; });
    // Trong những ô đã qua phép thử thì lấy ô mất nhiều bóng nhất. Cả một loại cú chỉ thắng ô hẹp của chính nó khi mất nhiều hơn hẳn.
    big = cells.filter(function (c) { return c.r.p < I.HINT; });
    if (!big.length) big = cells;
    top = big.filter(function (c) { return c.scope !== 'kind' || big.every(function (q) { return q.scope === 'kind' || q.hand !== c.hand || q.kind !== c.kind || c.score > A.WHOLE * q.score; }); }).reduce(function (a, c) { return c.score > a.score ? c : a; });
    var r = top.r;
    if (r.lo != null) r.d = Math.max(r.lo, top.d);
    cells.forEach(function (c) { if (c !== top) delete c.r; }); delete top.r;
    Object.assign(top, { d: r.d, extra: top.n * (r.d || 0), share: top.k / total.k }); top.per_session = r.sessions ? top.extra / r.sessions : 0;
    return Object.assign({ id: 'lost', grade: I.grade(r), why: r.sessions < I.HINT_SESSIONS ? 'sessions' : null }, r, { n: all.length, used: r.n, k: total.k, tests: cells.length, top: top, plot: plot });
  }

  /** Một điều để thử, không phải lời hứa: có giúp không thì phải bốc thăm hai cách mới biết. */
  var TRY = { inside: 'early', near: 'back', mid: 'closer', far: 'closer' };
  A.next = function (lost) {
    var top = lost.top, found = lost.grade === 'clear' || lost.grade === 'hint';
    if (!found) return { do: lost.grade === 'few' ? 'record' : 'keep', need: lost.need, try: null, hand: null, kind: null, zone: null, way: null };
    return { do: 'cell', need: 0, try: top.scope === 'zone' ? TRY[top.zone] : top.scope === 'way' ? 'other_way' : 'margin', hand: top.hand, kind: top.kind, zone: top.zone, way: top.way };
  };

  /** Mỗi lý do góp một cú, theo thứ tự; hết lượt mà chưa đủ ba thì quay lại lý do đầu. Buổi chưa chấm cú nào: cú đánh dấu và cú lạ vẫn nêu được. can(cú): xem lại được không. */
  A.review = function (session, lost, sessions, can, ways) {
    ways = ways || TD.ways(sessions);
    var found = lost && (lost.grade === 'clear' || lost.grade === 'hint') ? lost.top : null, list = session.strokes.filter(can || function () { return true; }).slice().reverse(), raw = !session.strokes.some(function (s) { return I.miss(s) != null; });
    var bad = list.filter(function (s) { return I.miss(s) === 1; }), used = new Set(), out = [], more = true;
    function speed(s) { return s.run == null ? 0 : Math.round(s.run * 100) / 100; }
    function there(s) { return !!found && s.kind === found.kind && I.hand(s) === found.hand && (!found.zone || S.zone(s) === found.zone) && (!found.way || ways.split(s) === found.way); }
    var queues = [
      ['marked', list.filter(function (s) { return s.marked && I.miss(s) === 1; }).concat(list.filter(function (s) { return s.marked && I.miss(s) !== 1; }))],
      ['lost', bad.filter(there)],
      ['pair', []],
      ['odd', (raw ? list : bad).filter(function (s) { return ways.of.get(s) === 'odd' && (s.kind === 'forehand' || s.kind === 'backhand'); })],
      ['running', bad.filter(function (s) { return speed(s) >= S.RUN; }).sort(function (a, b) { return speed(b) - speed(a) || b.t - a.t; })],
      ['miss', bad]
    ];
    while (more && out.length < A.REVIEW) {
      more = false;
      queues.forEach(function (q) {
        var s = q[1].filter(function (k) { return !used.has(k); })[0];
        if (!s || out.length >= A.REVIEW || q[0] === 'miss' && more) return;
        used.add(s); out.push({ s: s, reason: q[0] }); more = true;
        // Cú vào ở cùng chỗ ấy, gần giờ nhất: có hai cú cạnh nhau mới thấy khác ở đâu. Chỉ một lần.
        if (q[0] === 'lost') queues[2][1] = out.some(function (r) { return r.reason === 'pair'; }) ? [] : list.filter(function (k) { return k.outcome === 'in' && there(k); }).sort(function (a, b) { return Math.abs(a.t - s.t) - Math.abs(b.t - s.t) || a.t - b.t; }).slice(0, 1);
      });
    }
    return out;
  };

  /** Không bao giờ gộp các loại cú vào một tỉ lệ. Loại có nhiều cú rõ kết quả nhất đứng đầu: đó là con số của buổi. */
  A.rates = function (session) {
    var by = S.group(session.strokes, function (s) { return s.kind; });
    return TD.KINDS.filter(function (k) { return k !== 'unknown' && by.has(k); }).map(function (kind) {
      var list = by.get(kind), r = S.results(list), enough = r.known >= I.MIN && list.length - r.missing >= I.SCORED * list.filter(I.due).length;
      return { kind: kind, n: list.length, known: r.known, in: r.in, rate: enough ? r.rate : null };
    }).filter(function (r) { return r.known; }).sort(function (a, b) { return b.known - a.known || TD.KINDS.indexOf(a.kind) - TD.KINDS.indexOf(b.kind); });
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
