/* pages/js/tennis-dashboard-ask.js — tám câu của trang Questions, không đụng DOM; chạy được bằng Node. Luật và các số mô phỏng: tennis-tracking/docs/SPEC.md, mục 7 "Phần trang web tự tính".
   Mọi phép so làm TRONG từng buổi và trong cùng kiểu cú (TD.ways) trước, rồi mới hỏi các buổi có nói giống nhau không: một buổi là một mẫu. Các buổi: mọi buổi, không lọc, cũ trước.
   I.ASK [mã]. I.ask(mã hay 'path', các buổi, {trials, trial: mã phiên thử, change: {since, kind, hand}, contexts: {bài: practice | match}})
     → {id, grade: clear | hint | none | few, why, need, look, mixed, early, hands, d, lo, hi, p, sessions, same, n, plot, …}
   I.order({mã: trả lời}) → [mã]. I.context(buổi, contexts) → practice | match | null.
   Chỉ tính ở các mốc (I.looked), nên một câu đã “Đủ chắc” không bị rút lại sau mỗi buổi; look: tính tới đâu, lần tới khi nào; null: câu không có mốc. Kiểu cú (TD.ways) thì luôn gom trên mọi buổi.
   why: thiếu gì; strokes, played: chưa đủ cú để biết, còn thiếu chừng need cú. n, sessions: chỉ các cú, các buổi có góp vào phép so; khi few thì n là số cú dùng được. hands: người chơi có buổi cầm vợt cả hai tay, chữ phải ghi tay nào.
   mixed: kiểu cú chưa tách rõ (unsure | few | none); khi ấy không bao giờ là clear. early: phần không cần kết quả đã nói được.
   d là hiệu tỉ lệ hỏng (0.1 = 10 điểm %), trừ month, trial (vào sân), change (đơn vị của measure), tired khi measure không phải miss. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, S = TD.stats, I = TD.insight, W = TD.wrist, Q = {}, hand = I.hand;
  I.WAY = 15;                                                              // cú cùng kiểu trong một buổi, để con số của buổi còn tin được
  I.SIDE = 3;                                                              // buổi mỗi phía ngày bắt đầu sửa
  I.SPAN = 20 * 60;                                                        // giây: buổi ngắn hơn không nói được gì về lúc đuối
  I.LONGS = 4;                                                             // buổi dài cùng một bài
  I.BIN = 10 * 60;
  I.LONG = 1500;                                                           // web_wrist_max_strokes: buổi quá chừng này cú thì file không có đường cổ tay
  var GROUND = ['forehand', 'backhand'];

  function ground(s) { return GROUND.indexOf(s.kind) >= 0; }
  function flat(list) { return [].concat.apply([], list); }
  function mean(v) { return v.reduce(function (a, b) { return a + b; }, 0) / v.length; }
  function few(id, why, more) {
    return Object.assign({ id: id, grade: 'few', why: why, mixed: null, early: false, d: null, lo: null, hi: null, p: 1, sessions: 0, same: 0, n: 0, plot: null }, more);
  }
  /** weak: hai kiểu còn lẫn vào nhau, hay một bên quá ít buổi. Khi ấy khác biệt nhiều nhất chỉ là gợi ý. */
  function capped(grade, weak) { return weak && grade === 'clear' ? 'hint' : grade; }
  function answer(id, r, more) {
    var a = Object.assign({ id: id, grade: I.grade(r), why: null, mixed: null, early: false }, r, more);
    if (a.grade === 'few') a.why = 'sessions';
    a.grade = capped(a.grade, a.mixed);
    return a;
  }
  /** Loại cú của từng tay: thuận tay của tay trái và của tay phải không bao giờ gộp. */
  function own(s) { return hand(s) + s.kind; }
  /** Các tay và loại cú có đủ cú: [{hand, kind}]. */
  function used(strokes) {
    return Array.from(S.group(strokes.filter(ground), own).values()).filter(function (q) { return q.length >= I.MIN; }).map(function (q) { return { hand: hand(q[0]), kind: q[0].kind }; });
  }
  /** Các loại cú ấy đã tách rõ kiểu chưa: null là rồi, không thì mức kém rõ nhất. */
  function mixed(ways, kinds) {
    var states = kinds.map(function (k) { return ways.state(k.kind, k.hand); });
    return ['none', 'few', 'unsure'].filter(function (s) { return states.indexOf(s) >= 0; })[0] || null;
  }
  function results(sessions) { return sessions.some(function (s) { return I.known(s).length; }); }
  /** I.pool, bỏ khoảng quá rộng. Lời khuyên (`lost`) dùng khoảng thô để co con số, nên không bỏ ở I.pool. */
  function pool(parts, level) { return I.bounded(I.pool(parts, level)); }
  /** p khi làm nhiều phép thử cùng lúc. */
  function times(r, tests) { r.p = Math.min(1, r.p * tests); return r; }

  /** Tự tìm mốc của mình, vì cùng phép tính với iPhone: sessions là mọi buổi. */
  Q.lost = function (sessions, o, ways) {
    var a = Object.assign({ mixed: null, early: false }, TD.advice.lost(sessions, ways));
    if (a.grade !== 'few') a.n = a.used;
    return a;
  };

  /* ---------- mấy kiểu, kiểu nào vào nhiều ---------- */
  /** Nửa giữa của tốc độ xoay lúc vào bóng rộng ±bao nhiêu phần quanh trung vị, trong một kiểu, mỗi buổi. */
  function steady(strokes) {
    return Array.from(S.group(strokes, function (s) { return s.s; })).map(function (e) {
      var q = S.spread(e[1].map(W.turn));
      return q.n >= I.WAY && q.mid > 0 ? { session: e[0], value: (q.q3 - q.q1) / 2 / q.mid, n: q.n } : null;
    }).filter(Boolean).sort(function (a, b) { return a.session.start - b.session.start; });
  }
  /** Thuận và trái tay có đường cổ tay để gom. */
  function grouped(ways) { return ways.kinds.filter(function (k) { return ground(k) && k.groups.length; }); }
  I.steady = function (sessions) { return grouped(TD.ways(sessions)).map(function (k) { return { way: k.groups[0], sessions: steady(k.groups[0].strokes) }; }); };
  function level(list) { return list.length ? I.median(list.map(function (p) { return p.value; })) : null; }

  /** Một kiểu với các kiểu kia của cùng loại cú, trong từng buổi và từng vai. */
  function against(kind, way, tests) {
    var by = S.group(flat(kind.ways.map(function (w) { return w.known; })), function (s) { return s.s; }), mine = new Set(way.known);
    return times(pool(Array.from(by).map(function (e) {
      var role = I.roles(e[0]);
      return I.slope(e[1].map(function (s) { return { g: role.get(s), x: mine.has(s) ? 1 : 0, y: I.miss(s), by: [s.t, s.depth, s.run] }; }));
    }), .05 / tests), tests);
  }
  /** Cùng hiệu ấy, nhìn từ phía kia. */
  function flipped(r) { return Object.assign({}, r, { d: -r.d, lo: r.hi == null ? null : -r.hi, hi: r.lo == null ? null : -r.lo }); }
  Q.ways = function (sessions, o, ways) {
    var known = new Set(flat(sessions.map(I.known))), pairs = [], best = null, n = 0;
    var kinds = grouped(ways).map(function (k) {
      var each = k.groups.map(function (g) {
        var q = g.strokes.filter(function (s) { return known.has(s); });
        return { way: g, n: g.strokes.length, share: g.strokes.length / k.n, steady: level(steady(g.strokes)), miss: I.missRate(q), known: q };
      });
      return { hand: k.hand, kind: k.kind, state: k.state, n: k.n, odd: k.odd.length, blind: k.blind.length, main: k.groups[0], steady: each[0].steady, ways: each };
    });
    if (!kinds.length) return few('ways', 'wrist');
    kinds.forEach(function (k) {
      var total = k.ways.reduce(function (a, w) { return a + w.known.length; }, 0), fit = k.ways.filter(function (w) { return w.known.length >= I.MIN && total - w.known.length >= I.MIN; });
      n += total;
      if (k.state !== 'split' && k.state !== 'unsure') return;
      if (k.ways.length === 2) fit = fit.slice(0, 1);                      // hai kiểu là một phép so
      fit.forEach(function (w) { pairs.push({ k: k, w: w }); });
    });
    var more = { early: kinds.some(function (k) { return k.state === 'split' || k.state === 'one'; }), tests: pairs.length, top: null, plot: { kinds: kinds } };
    if (!pairs.length) {
      if (kinds.every(function (k) { return k.state === 'one'; })) return few('ways', 'ways', Object.assign(more, { n: n, grade: 'none' }));
      return few('ways', kinds.some(function (k) { return k.state === 'split' || k.state === 'unsure'; }) ? 'results' : 'ways', Object.assign(more, { n: n }));
    }
    pairs.forEach(function (t) { t.r = against(t.k, t.w, pairs.length); if (!best || t.r.p < best.r.p) best = t; });
    var r = best.r, w = best.w;
    if (best.k.ways.length === 2 && r.d > 0) { w = best.k.ways.filter(function (x) { return x !== w; })[0]; r = flipped(r); }   // nói về kiểu vào nhiều hơn
    return answer('ways', r, Object.assign(more, { mixed: best.k.state === 'unsure' ? 'unsure' : null, top: { hand: best.k.hand, kind: best.k.kind, way: w.way } }));
  };

  /* ---------- cú đang sửa ---------- */
  var MATCH = /trận|đấu|giải|match|game|\bset\b/i;
  /** Buổi tập hay buổi đấu: đoán từ tên bài tập, người xem sửa được. Không đặt tên bài thì không biết. */
  I.context = function (session, contexts) { var d = session.drill; return !d ? null : contexts && contexts[d] || (MATCH.test(d) ? 'match' : 'practice'); };
  var UNIT = { share: '', speed: 'm/s', lift: '°', way: 'm', height: '°' }, measured = new WeakMap();
  function measure(s) { var m = measured.get(s); if (!m) measured.set(s, m = W.measure(W.path(s))); return m; }

  /** Mọi số đo của một loại cú, mỗi buổi một con số: phần mỗi kiểu, rồi bốn số của kiểu chính. */
  function measures(k, sessions, since, contexts) {
    var each = k.groups.map(function (g) { return S.group(g.strokes, function (s) { return s.s; }); }), odd = S.group(k.odd, function (s) { return s.s; }), list = [];
    function points(of) {
      return sessions.map(function (s) {
        var q = of(s);
        return q && q.n >= I.WAY ? { session: s, context: I.context(s, contexts), late: since != null && s.start >= since, block: s.drill, value: q.value, n: q.n } : null;
      }).filter(Boolean);
    }
    function count(m, s) { return (m.get(s) || []).length; }
    if (k.state === 'split') k.groups.slice(0, k.groups.length === 2 ? 1 : undefined).forEach(function (g, i) {
      list.push({ id: 'share', way: g, points: points(function (s) {
        var n = each.reduce(function (a, m) { return a + count(m, s); }, count(odd, s));
        return { value: count(each[i], s) / n, n: n };
      }) });
    });
    ['speed', 'lift', 'way', 'height'].forEach(function (id) {
      list.push({ id: id, way: k.groups[0], points: points(function (s) {
        var v = (each[0].get(s) || []).map(function (q) { return id === 'height' ? q.height : measure(q)[id]; }).filter(function (x) { return x != null; });
        return { value: mean(v), n: v.length };
      }) });
    });
    return list;
  }
  /** Trước và sau ngày bắt đầu sửa, chỉ buổi tập hoặc chỉ buổi đấu. Thiếu buổi ở một bên thì sessions là 0. */
  function beforeAfter(points, context, level) {
    var r = I.between(points.filter(function (p) { return p.context === context; }), 0, level), least = Math.min(r.now, r.before);
    r.sessions = least < I.SIDE ? 0 : r.now + r.before; r.thin = least < I.CLEAR_SESSIONS;
    return r;
  }
  /** Vào trận có giữ được không. held: true khi buổi đấu cũng đổi cùng chiều; false khi buổi đấu đổi ít hơn lúc tập, rõ hơn may rủi của cả hai phép đo; null khi chưa rõ. grade: mức chắc của chính điều ấy. */
  function inMatches(top, found) {
    var m = beforeAfter(top.points, 'match'), up = top.d > 0 ? 1 : -1, held = null, grade, less = { p: 1, sessions: Math.min(top.sessions, m.sessions) };
    // Số đo được chọn vì đổi nhiều nhất nên lúc tập trông đổi nhiều hơn thật: kéo bớt về 0 trước khi so.
    var gap = m.sessions ? Math.abs(top.d) * Math.max(0, 1 - Math.pow(top.se / top.d, 2)) - m.d * up : 0;
    if (gap > 0) less.p = I.tail(gap / Math.hypot(top.se, m.se), less.sessions - 2);
    if (found && m.sessions) held = less.p < I.HINT ? false : m.p < I.HINT && m.d * up > 0 ? true : null;
    grade = !m.sessions ? 'few' : held == null ? 'none' : capped(I.grade(held ? m : less), m.thin);
    return { held: held, match: { grade: grade, why: m.sessions ? null : 'matches', d: m.d, lo: m.lo, hi: m.hi, p: m.p, now: m.now, before: m.before } };
  }
  Q.change = function (sessions, o, ways) {
    var ask = o.change || {}, since = ask.since == null ? null : ask.since, list, top, a;
    var k = grouped(ways).filter(function (q) { return (!ask.kind || q.kind === ask.kind) && (!ask.hand || q.hand === ask.hand); })[0];
    if (!k) return few('change', 'wrist');
    list = measures(k, sessions, since, o.contexts);
    // Một phép thử cho mỗi số đo: p nhân lên, khoảng nới ra theo.
    list.forEach(function (m) { Object.assign(m, (m.id === 'share' ? I.bounded : Object)(times(beforeAfter(m.points, 'practice', .05 / list.length), list.length)), { unit: UNIT[m.id] }); });
    var more = { early: true, kind: k.kind, hand: k.hand, since: since, tests: list.length, mixed: mixed(ways, [k]), plot: { measures: list } };
    if (since == null || !list.some(function (m) { return m.sessions; })) return few('change', since == null ? 'since' : 'sides', Object.assign(more, { n: k.n }));
    list.sort(function (a, b) { return !a.sessions - !b.sessions || a.p - b.p; });
    top = list[0];
    function side(late) { var v = top.points.filter(function (p) { return p.context === 'practice' && p.late === late; }); return v.length ? mean(v.map(function (p) { return p.value; })) : null; }
    a = answer('change', { d: top.d, lo: top.lo, hi: top.hi, p: top.p, n: top.n, sessions: top.sessions, same: null }, Object.assign(more, { measure: { id: top.id, way: top.way }, unit: top.unit, before: side(false), after: side(true) }));
    a.grade = capped(a.grade, top.thin);
    return Object.assign(a, inMatches(top, a.grade === 'clear' || a.grade === 'hint'));
  };

  /* ---------- khi phải chạy ---------- */
  function running(s) { var m = S.movement(s.run); return m === 'running' ? 1 : m === 'standing' ? 0 : null; }
  /** Hiệu của hai trung bình gộp, sai số đo bằng cách lần lượt bỏ từng buổi. */
  function differs(a, b, tests) {
    var n = a.length;
    function at(q, skip) { var w = 0, d = 0; q.forEach(function (p, i) { if (i !== skip) { w += p.w; d += p.w * p.d; } }); return w ? d / w : 0; }
    var d = at(a) - at(b), v = a.map(function (_, i) { return at(a, i) - at(b, i); }), m = mean(v), t = I.critical(.05 / tests, n - 1);
    var se = Math.sqrt((n - 1) / n * v.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0));
    return I.bounded({ d: d, lo: d - t * se, hi: d + t * se, p: se > I.SAME ? Math.min(1, tests * I.tail(d / se, n - 1)) : 1, sessions: n });
  }
  /** Khi chạy có bớt đánh kiểu chính không: không cần kết quả. */
  function leavesMain(split, main, ways) {
    var sides = [0, 1].map(function (x) { return split.filter(function (q) { return running(q) === x; }).length; }), r;
    if (Math.min(sides[0], sides[1]) < I.MIN) return null;
    r = pool(Array.from(S.group(split, function (q) { return q.s; })).map(function (e) {
      var role = I.roles(e[0]);
      return I.slope(e[1].map(function (q) { return { g: own(q) + role.get(q), x: running(q), y: main.has(ways.of.get(q)) ? 0 : 1, by: [q.t, q.depth] }; }));
    }));
    r.grade = I.grade(r);
    return r;
  }
  Q.chase = function (sessions, o, ways) {
    var stand = [], run = [], one = [], same = [];
    var all = flat(sessions.map(function (s) { return s.strokes.filter(function (q) { return ground(q) && running(q) != null; }); }));
    if (!all.length) return few('chase', 'video');
    sessions.forEach(function (s) {
      var role = I.roles(s), list = I.known(s).filter(function (q) { return ground(q) && running(q) != null; }), a, b;
      function rows(g) { return list.map(function (q) { return { g: g(q) + role.get(q), x: running(q), y: I.miss(q), by: [q.t, q.depth] }; }); }
      list.forEach(function (q) { (running(q) ? run : stand).push(q); });
      a = I.slope(rows(own)); b = I.slope(rows(ways.stratum));
      if (a.w) { one.push(a); same.push(b); }
    });
    var split = all.filter(function (q) { return ways.split(q); }), main = new Set(ways.kinds.map(function (k) { return k.groups[0]; })), kinds = used(all), shift = leavesMain(split, main, ways);
    function other(k, x) {
      var q = split.filter(function (s) { return s.kind === k.kind && hand(s) === k.hand && running(s) === x; });
      return q.length ? q.filter(function (s) { return !main.has(ways.of.get(s)); }).length / q.length : null;
    }
    var plot = { stand: I.missRate(stand), run: I.missRate(run), kinds: kinds.map(function (k) {
      function of(q) { return I.missRate(q.filter(function (s) { return s.kind === k.kind && hand(s) === k.hand; })); }
      return { hand: k.hand, kind: k.kind, stand: of(stand), run: of(run), other: [other(k, 0), other(k, 1)] };
    }) };
    var more = { early: !!shift && shift.grade !== 'few', shift: shift, parts: null, plot: plot }, lack = mixed(ways, kinds);
    if (Math.min(stand.length, run.length) < I.MIN) return few('chase', results(sessions) ? 'running' : 'results', Object.assign(more, { n: stand.length + run.length }));
    var rest = times(pool(same, .025), 2);
    if (!lack && rest.sessions >= I.HINT_SESSIONS) {                       // ít buổi có cùng một kiểu ở cả hai bên thì phần còn lại không phải là do đổi kiểu
      var style = differs(one, same, 2);
      style.grade = I.grade(style); rest.grade = I.grade(rest); more.parts = { style: style, same: rest };
    }
    var a = answer('chase', pool(one), more);
    a.mixed = lack;                                                        // hiệu chung không bị lẫn kiểu làm sai, chỉ là không chia được làm hai phần
    return a;
  };

  /* ---------- sức vung ---------- */
  /** Sức vung của từng cú so với chính kiểu ấy: Map(cú → log(tốc độ xoay lúc vào bóng / trung vị của kiểu trên mọi buổi)). */
  function efforts(sessions, ways) {
    var out = new Map();
    S.group(flat(sessions.map(function (s) { return s.strokes.filter(function (q) { return ground(q) && ways.way(q); }); })), ways.stratum).forEach(function (list) {
      var v = list.map(W.turn), m = I.median(v.filter(function (x) { return x > 0; }));
      list.forEach(function (s, i) { if (v[i] > 0) out.set(s, Math.log(v[i] / m)); });
    });
    return out;
  }
  /** Mỗi cú có kết quả vung mạnh hay nhẹ so với các cú cùng kiểu trong buổi. → [{s, g, off: lệch bao nhiêu phần, z: lệch mấy độ lệch chuẩn}] */
  function strengths(session, ways) {
    var out = [], known = new Set(I.known(session));
    S.group(session.strokes.filter(function (s) { return ground(s) && ways.way(s); }), ways.stratum).forEach(function (list, g) {
      var v = list.map(W.turn), use = v.filter(function (x) { return x != null; }), m, sd, mid;
      if (use.length < 10) return;
      m = mean(use); sd = Math.sqrt(mean(use.map(function (x) { return (x - m) * (x - m); }))); mid = I.median(use);
      if (sd > 0) list.forEach(function (s, i) { if (v[i] != null && known.has(s)) out.push({ s: s, g: g, off: v[i] / mid - 1, z: (v[i] - m) / sd }); });
    });
    return out;
  }
  function noPower(sessions, ways, n) {
    if (!sessions.some(function (s) { return s.swing; })) return 'swing';
    return !grouped(ways).length ? 'wrist' : results(sessions) && !n ? 'ways' : 'results';
  }
  Q.power = function (sessions, o, ways) {
    var each = sessions.map(function (s) { return strengths(s, ways); }), all = flat(each).sort(function (a, b) { return a.z - b.z; }), kinds, bins;
    if (all.length < 5 * I.MIN) return few('power', noPower(sessions, ways, all.length), { n: all.length });
    var r = I.pool(each.map(function (list, i) {
      var role = I.roles(sessions[i]);
      return I.slope(list.map(function (p) { return { g: p.g + role.get(p.s), x: p.z, y: I.miss(p.s), by: [p.s.t, p.s.depth] }; }));
    }));
    bins = [0, 1, 2, 3, 4].map(function (i) { return all.slice(Math.round(all.length * i / 5), Math.round(all.length * (i + 1) / 5)); });
    kinds = used(all.map(function (p) { return p.s; }));
    function strength(q) { return mean(q.map(function (p) { return p.z; })); }
    var span = strength(bins[4]) - strength(bins[0]);
    return answer('power', I.bounded(r, span), { mixed: mixed(ways, kinds), kinds: kinds, span: span, plot: { bins: bins.map(function (part) {
      return Object.assign(I.missRate(part.map(function (p) { return p.s; })), { off: I.median(part.map(function (p) { return p.off; })) });
    }) } });
  };

  /* ---------- tháng này ---------- */
  var SOFT = 5;                                                            // kiểu có ít cú trong một buổi: kéo tỉ lệ về mức thường của nó
  /** Vào sân của mỗi buổi khi giữ nguyên tỉ lệ các kiểu cú của bài ấy và cùng sức vung: đổi sang nhiều cú an toàn, hay vung nhẹ đi, không được tính là khá lên.
      keep(cú): cú nào được tính; least: mỗi buổi cần bao nhiêu cú. → [{session, drill, block: tay và bài, part, n, raw, fixed, effort, value}] */
  function monthly(sessions, ways, effort, slope, keep, least) {
    var last = sessions.length ? sessions[sessions.length - 1].start : 0, points = [];
    S.group(sessions.filter(function (s) { return s.drill; }), function (s) { return hand({ s: s }) + s.drill; }).forEach(function (list, block) {
      var rows = list.map(function (s) { return { session: s, part: I.age(s, last), q: I.known(s).filter(keep) }; }).filter(function (p) { return p.q.length >= least; }), usual = {}, total = 0;
      rows.forEach(function (p) {
        if (p.part !== 'older') p.q.forEach(function (s) { var g = ways.stratum(s), u = usual[g] || (usual[g] = [0, 0]); u[0]++; u[1] += 1 - I.miss(s); total++; });
      });
      rows.forEach(function (p) {
        var by = S.group(p.q, ways.stratum), fixed = 0, x = 0;
        Object.keys(usual).forEach(function (g) {
          var u = usual[g], q = by.get(g) || [], k = q.filter(function (s) { return !I.miss(s); }).length, e = q.reduce(function (a, s) { return a + (effort.get(s) || 0); }, 0);
          fixed += u[0] / total * (k + SOFT * u[1] / u[0]) / (q.length + SOFT); x += u[0] / total * e / (q.length + SOFT);
        });
        points.push({ session: p.session, drill: p.session.drill, block: block, part: p.part, n: p.q.length, raw: 1 - I.missRate(p.q).rate, fixed: fixed, effort: x, value: fixed + slope * x });
      });
    });
    return points.sort(function (a, b) { return a.session.start - b.session.start; });
  }
  Q.month = function (sessions, o, ways) {
    var effort = efforts(sessions, ways), rows = [];
    // Vung mạnh hơn thì hỏng thêm bao nhiêu, đo trong từng buổi.
    var hard = I.pool(sessions.map(function (s) {
      var role = I.roles(s);
      return I.slope(I.known(s).filter(function (q) { return effort.has(q); }).map(function (q) { return { g: ways.stratum(q) + role.get(q), x: effort.get(q), y: I.miss(q), by: [q.t, q.depth] }; }));
    }));
    var swung = hard.sessions >= I.HINT_SESSIONS && hard.se != null, slope = swung ? hard.d : 0;
    function sides(points, key, extra, level) {
      return I.bounded(I.between(points.filter(function (p) { return p.part !== 'older'; }).map(function (p) { return { value: p[key], late: p.part === 'now', block: p.block, n: p.n }; }), extra, level));
    }
    /** Độ dốc theo sức vung cũng chỉ là ước lượng: sai số của nó cộng vào. */
    function change(points, level) { var soft = swung ? sides(points, 'effort').d : 0; return sides(points, 'value', soft * soft * (hard.se || 0) * (hard.se || 0), level); }
    var points = monthly(sessions, ways, effort, slope, function (s) { return s.kind !== 'unknown'; }, I.MIN), n = points.reduce(function (a, p) { return a + p.n; }, 0), plot = { points: points, rows: rows };
    if (!points.length) return few('month', results(sessions) && !sessions.some(function (s) { return s.drill && I.known(s).length; }) ? 'drill' : 'results', { n: n, plot: plot });
    // Từng bài × tay × loại cú: chỉ hàng có từ hai buổi mỗi bên, p và khoảng tính cho mọi hàng cùng lúc.
    S.group(flat(points.map(function (p) { return I.known(p.session); })).filter(function (s) { return s.kind !== 'unknown'; }), own).forEach(function (list, key) {
      S.group(monthly(sessions, ways, effort, slope, function (s) { return own(s) === key; }, I.WAY), function (p) { return p.block; }).forEach(function (part) {
        var r = change(part);
        if (Math.min(r.now, r.before) >= 2) rows.push({ drill: part[0].drill, hand: hand(list[0]), kind: list[0].kind, points: part, n: r.n });
      });
    });
    rows.forEach(function (row) {
      var r = times(change(row.points, .05 / rows.length), rows.length), lack = mixed(ways, ground(row) ? [row] : []);
      r.sessions = r.now + r.before;
      Object.assign(row, { d: r.d, lo: r.lo, hi: r.hi, p: r.p, now: r.now, before: r.before, mixed: lack, grade: capped(I.grade(r), lack) });
    });
    rows.sort(function (a, b) { return b.n - a.n; });
    var r = change(points), soft = sides(points, 'effort'), raw = sides(points, 'raw'), fixed = sides(points, 'fixed');
    if (Math.min(r.now, r.before) < 2) return few('month', 'months', { n: n, plot: plot });
    r.sessions = r.now + r.before; r.same = null;
    return answer('month', r, {
      mixed: mixed(ways, used(flat(points.map(function (p) { return I.known(p.session); })))), raw: raw.d, mix: raw.d - fixed.d, effort: swung ? fixed.d - r.d : null,
      softer: swung && soft.lo != null ? { d: Math.exp(soft.d) - 1, lo: Math.exp(soft.lo) - 1, hi: Math.exp(soft.hi) - 1 } : null, plot: plot
    });
  };

  /* ---------- tập tới lúc nào thì đuối ---------- */
  /** Ba dấu hiệu đuối. worse: chiều nào là đuối. */
  function signs(ways) {
    var main = new Set(ways.kinds.map(function (k) { return k.groups[0]; }));
    return [
      { id: 'miss', worse: 1, rows: function (s, role) { return I.known(s).filter(ground).map(function (q) { return { g: own(q) + role.get(q), y: I.miss(q), t: q.t }; }); } },
      { id: 'turn', worse: -1, rows: function (s, role) {
        return s.strokes.filter(function (q) { return ground(q) && ways.way(q) && W.turn(q) > 0; }).map(function (q) { return { g: ways.stratum(q) + role.get(q), y: Math.log(W.turn(q)), t: q.t }; });
      } },
      { id: 'main', worse: -1, rows: function (s, role) {
        return s.strokes.filter(function (q) { return ground(q) && ways.split(q); }).map(function (q) { return { g: own(q) + role.get(q), y: main.has(ways.of.get(q)) ? 1 : 0, t: q.t }; });
      } }
    ];
  }
  /** Mỗi 10 phút so với 10 phút đầu của chính buổi ấy. */
  function tenMinutes(list, got) {
    var end = Math.max.apply(null, list.map(function (s) { return s.strokes[s.strokes.length - 1].t; }));
    return Array.from({ length: Math.min(12, Math.ceil(end / I.BIN)) }, function (_, b) {
      function here(q) { return ground(q) && Math.floor(q.t / I.BIN) === b; }
      var bin = { from: b * 10, to: b * 10 + 10, n: flat(list.map(function (s) { return s.strokes.filter(here); })).length, miss: I.missRate(flat(list.map(function (s) { return I.known(s).filter(here); }))), change: {} };
      got.forEach(function (m) {
        var r = b ? pool(m.rows.map(function (rows) {
          return I.slope(rows.filter(function (q) { return q.bin === 0 || q.bin === b; }).map(function (q) { return { g: q.g, x: q.bin ? 1 : 0, y: q.y }; }));
        })) : { d: 0, lo: 0, hi: 0, p: 1, sessions: list.length };
        bin.change[m.id] = r.sessions < I.HINT_SESSIONS ? null : { d: r.d, lo: r.lo, hi: r.hi, p: r.p };
      });
      return bin;
    });
  }
  /** Phút sớm nhất đã khác hẳn 10 phút đầu mà mọi quãng sau vẫn cùng chiều. */
  function fadesFrom(bins, sign) {
    var from = null, b, c;
    for (b = bins.length - 1; b > 0; b--) {
      c = bins[b].change[sign.id];
      if (!c) continue;
      if (!(c.d * sign.worse > 0)) break;
      if (c.p < I.HINT) from = bins[b].from;
    }
    return from;
  }
  /** Các buổi dài của bài có nhiều buổi dài nhất. */
  function longest(sessions) {
    var long = sessions.filter(function (s) { var q = s.strokes; return s.drill && q.length && q[q.length - 1].t - q[0].t >= I.SPAN; });
    return Array.from(S.group(long, function (s) { return s.drill; }).values()).sort(function (a, b) { return b.length - a.length; })[0];
  }
  Q.tired = function (sessions, o, ways) {
    var list = longest(sessions), drill = list && list[0].drill, best = null, bins, a;
    if (!list) return few('tired', 'short');
    if (list.length < I.LONGS) return few('tired', 'short', { drill: drill, sessions: list.length });
    var all = signs(ways), got = all.map(function (m) {
      var rows = list.map(function (s) { return m.rows(s, I.roles(s)).map(function (r) { r.bin = Math.floor(r.t / I.BIN); r.x = r.t / 600; return r; }); }), n = flat(rows).length;
      return n < 5 * I.MIN ? null : { id: m.id, worse: m.worse, n: n, rows: rows, r: pool(rows.map(I.slope), .05 / all.length) };
    }).filter(Boolean);
    if (!got.length) return few('tired', results(sessions) || ways.kinds.length ? 'sessions' : 'results', { drill: drill });
    got.forEach(function (m) {
      times(m.r, got.length); if (!(m.r.d * m.worse > 0)) m.r.p = 1;       // chỉ hỏi có đuối không: càng về sau càng khá thì không phải câu trả lời
      if (!best || m.r.p < best.r.p) best = m;
    });
    bins = tenMinutes(list, got);
    a = answer('tired', best.r, {
      drill: drill, measure: best.id, worse: best.r.d * best.worse > 0, early: got.some(function (m) { return m.id !== 'miss'; }), tests: got.length,
      mixed: best.id === 'miss' ? null : mixed(ways, used(flat(list.map(function (s) { return s.strokes; })))),
      plot: { bins: bins, measures: got.map(function (m) { return { id: m.id, n: m.n, grade: I.grade(m.r), worse: m.r.d * m.worse > 0, d: m.r.d, lo: m.r.lo, hi: m.r.hi, p: m.r.p }; }) }
    });
    a.from = a.grade === 'clear' || a.grade === 'hint' ? fadesFrom(bins, best) : null;
    return a;
  };

  /* ---------- cách mới có đỡ hỏng không ---------- */
  function inTrial(b, t) { return b.trial === t.trial_id; }
  function blocksOf(sessions, t) {
    return flat(sessions.map(function (s) {
      return s.blocks.filter(function (b) { return inTrial(b, t) && b.arm; }).map(function (b) {
        var q = s.strokes.filter(function (k) { return k.t >= b.from && k.t <= b.to && I.miss(k) != null; });
        return { session: s, arm: b.arm, n: q.length, in: q.filter(function (k) { return k.outcome === 'in'; }).length };
      });
    })).filter(function (b) { return b.n; });
  }
  /** Kết luận lấy nguyên của app (BQ7). Chưa đánh đủ lượt thì không đưa kết quả từng lượt ra: xem sớm rồi dừng lúc đẹp sẽ thấy tác dụng không có thật. */
  Q.trial = function (sessions, o) {
    if (!o.trials) return few('trial', 'answers');
    var list = o.trials.map(function (t) {
      var mine = sessions.filter(function (s) { return s.blocks && s.blocks.some(function (b) { return inTrial(b, t); }); });
      return { t: t, own: mine, last: mine.length ? mine[mine.length - 1].start : 0, done: t.verdict !== 'not_enough' };
    }).sort(function (a, b) { return b.done - a.done || b.last - a.last; });
    var x = list.filter(function (q) { return q.t.trial_id === o.trial; })[0] || list[0], t = x && x.t, more;
    if (!x) return few('trial', 'trial');
    more = {
      trial: { id: t.trial_id, title: t.title, verdict: t.verdict, done: t.blocks_done, planned: t.blocks_planned },
      all: list.map(function (q) { return { id: q.t.trial_id, title: q.t.title }; }), sessions: x.own.length, n: t.blocks_done
    };
    if (!x.done) return few('trial', 'blocks', more);
    return few('trial', null, Object.assign(more, {
      grade: t.p != null && t.p < I.CLEAR ? 'clear' : t.verdict === 'works' || t.verdict === 'worse' ? 'hint' : 'none', d: t.diff, p: t.p, plot: { blocks: blocksOf(x.own, t) }
    }));
  };

  /** Lớp hai của `ways`: cú vào và cú hỏng của một kiểu khác nhau ở đoạn nào (tennis-dashboard-compare.js). Tính lâu nên không nằm trong tám câu. */
  Q.path = function (sessions, o, ways) { var a = Object.assign({ mixed: null, early: false }, TD.compare.question(ways.kinds, sessions), { id: 'path' }); a.grade = capped(a.grade, a.mixed); return a; };

  /** Cùng là thiếu, nhưng việc phải làm khác nhau: chấm nốt, đặt tên bài, hay chỉ là buổi quá dài. */
  function exactly(why, sessions) {
    var played = sessions.filter(function (s) { return s.strokes.length; }), named = played.filter(function (s) { return s.drill; }).length;
    if (['results', 'sessions', 'running', 'months'].indexOf(why) >= 0 && I.halfScored(sessions, TD.KINDS)) return 'scored';
    if (why === 'wrist' && played.some(function (s) { return s.strokes.length >= I.LONG; })) return 'long';
    if ((why === 'months' || why === 'sides' || why === 'short') && named < played.length - named) return 'drill';
    return why;
  }
  /** Mốc của từng câu. `month`, `change` không có mốc: chúng hỏi về quãng vừa qua, chỉ có vài buổi, đợi mốc thì câu trả lời là của tháng trước. `trial` theo mốc của app. */
  function lookOf(id, sessions) {
    var list;
    if (id === 'ways' || id === 'chase' || id === 'power' || id === 'path') return TD.advice.look(sessions);
    if (id === 'tired' && (list = longest(sessions))) return I.looked(sessions, function (s) { return list.indexOf(s) < 0 ? 0 : s.strokes.filter(ground).length; }, I.LONGS);
    return null;
  }
  /** Đem câu a về đúng mốc: chưa tới mốc đầu, hay chưa đủ cú để nói “không thấy khác”, thì là chưa đủ dữ liệu. `tired` không cần kết quả, đếm cú thường, nên chỉ đợi mốc đầu. */
  function settle(a, look) {
    var free = a.id === 'tired', waits = free ? !look.at && a.grade !== 'few' : I.waits(a, look);
    a.look = { at: look.at, have: look.have, next: look.next, until: look.until };
    a.need = Math.max(0, (free ? I.LOOK : I.ENOUGH) - look.have);
    if (waits) { a.grade = 'few'; a.why = free ? 'played' : 'strokes'; }
    return a;
  }
  I.ASK = ['lost', 'ways', 'change', 'chase', 'month', 'trial', 'power', 'tired'];
  I.ask = function (id, sessions, o) {
    var ways = TD.ways(sessions), look = lookOf(id, sessions), a = Q[id](look ? look.sessions : sessions, o || {}, ways), hands = new Set(sessions.filter(function (s) { return s.strokes.length; }).map(function (s) { return hand({ s: s }); }));
    if (look) settle(a, look);
    if (a.need == null) a.need = 0;
    a.hands = hands.size > 1; a.why = exactly(a.why, sessions);
    return a;
  };
  /** Chưa đủ kết quả thì những câu không cần bấm kết quả đứng trước. answers: {mã: trả lời}. */
  I.order = function (answers) {
    var lost = answers.lost, waits = !lost || lost.grade === 'few';
    function early(id) { return !!answers[id] && answers[id].early; }
    return !waits ? I.ASK.slice() : I.ASK.filter(early).concat(I.ASK.filter(function (id) { return !early(id); }));
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
