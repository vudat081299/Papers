/* pages/js/tennis-dashboard-insight.js — phần thống kê của trang Progress và Questions, không đụng DOM; chạy được bằng Node. Luật và các số mô phỏng: tennis-tracking/docs/SPEC.md, mục 7 "Phần trang web tự tính".
   Mọi phép so đều làm TRONG từng buổi trước (cùng loại cú khi cần), rồi mới hỏi các buổi có nói giống nhau không: một buổi là một mẫu.
   TD.insight: ASK [mã tám câu], ask(mã, các buổi) → trả lời; MEASURES, history(buổi, mọi buổi) → các dòng của Progress; rallies(buổi), recoveries(buổi, chỗ đứng), home(các buổi).
   Trả lời: {id, grade: clear | hint | none | few, why, d, lo, hi, p, sessions, n, plot, …}; d là hiệu tỉ lệ hỏng (0.1 = 10 điểm %), lo–hi là khoảng 95%. why: thiếu gì khi grade là few; fewer (rally): cú về sau hỏng ít dần, không tính là kết luận; span (speed): nhân với d ra hiệu giữa nhóm mạnh nhất và nhẹ nhất. Các buổi: mọi buổi, không lọc, cũ trước. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, S = TD.stats, I = TD.insight = {}, DAY = 864e5;
  I.CLEAR = .001; I.HINT = .05;                                            // mức p. Trang tính lại sau mỗi buổi và hỏi tám câu, nên "đủ chắc" phải khắt khe hơn 0.05 nhiều
  I.CLEAR_SESSIONS = 6; I.HINT_SESSIONS = 3;
  I.MIN = 30;                                                              // như TD.stats.MIN
  I.RALLY_GAP = 5;                                                         // giây giữa hai cú của chính người chơi. Buổi đánh thật: đông nhất ở 3–3.5 s, thưa hẳn sau 5 s
  I.HOME_M = 1.5;                                                          // mét quanh chỗ hay đứng chờ
  I.DAYS = 30; I.BEFORE = 90;                                              // "tháng này" và quãng trước nó để so
  I.HISTORY = 10;                                                          // TennisConfig.unusualMinHistory
  I.SHUFFLES = 2000;

  /* ---------- Student ---------- */
  function gammaLn(x) { var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .001208650973866179, -5.395239384953e-6], y = x, t = x + 5.5, s = 1.000000000190015; t -= (x + .5) * Math.log(t); c.forEach(function (v) { s += v / ++y; }); return -t + Math.log(2.5066282746310005 * s / x); }
  function beta(x, a, b) {                                                  // hàm beta không đầy đủ chuẩn hoá, liên phân số Lentz
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    if (x > (a + 1) / (a + b + 2)) return 1 - beta(1 - x, b, a);
    var c = 1, d = 1 / (1 - (a + b) * x / (a + 1) || 1e-300), h = d;
    for (var m = 1; m < 200; m++) {
      var e = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m)), k;
      d = 1 / (1 + e * d || 1e-300); c = 1 + e / c || 1e-300; h *= d * c;
      e = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1));
      d = 1 / (1 + e * d || 1e-300); c = 1 + e / c || 1e-300; k = d * c; h *= k;
      if (Math.abs(k - 1) < 1e-12) break;
    }
    return Math.exp(gammaLn(a + b) - gammaLn(a) - gammaLn(b) + a * Math.log(x) + b * Math.log(1 - x)) * h / a;
  }
  /** Xác suất hai phía của Student. */
  I.tail = function (t, df) { return !(df > 0) ? 1 : isFinite(t) ? beta(df / (df + t * t), df / 2, .5) : 0; };
  I.critical = function (p, df) { var lo = 0, hi = 1e4; if (!(df > 0)) return Infinity; for (var i = 0; i < 80; i++) { var m = (lo + hi) / 2; if (I.tail(m, df) > p) lo = m; else hi = m; } return (lo + hi) / 2; };

  function result(d, se, df, level) { var t = I.critical(level || .05, df); return { d: d, se: se, lo: d - t * se, hi: d + t * se, p: se > 0 ? I.tail(d / se, df) : 1 }; }
  /** parts: [{d, w}], mỗi buổi một. Trung bình có trọng số; sai số đo bằng chính độ lệch giữa các buổi. lo–hi là khoảng 95%, hay 1 − level. */
  I.pool = function (parts, level) {
    var use = parts.filter(function (q) { return q.w > 0; }), n = use.length, w = 0, d = 0, w2 = 0, v = 0, same = 0;
    use.forEach(function (q) { w += q.w; d += q.w * q.d; w2 += q.w * q.w; });
    if (!n) return { d: null, lo: null, hi: null, p: 1, sessions: 0, same: 0 };
    d /= w;
    use.forEach(function (q) { v += q.w * q.w * (q.d - d) * (q.d - d); if (q.d * d > 0) same++; });
    var r = n < 2 ? { d: d, lo: null, hi: null, p: 1 } : result(d, Math.sqrt(v * n / (n - 1)) / w, w * w / w2 - 1, level);
    r.sessions = n; r.same = same;
    return r;
  };
  I.grade = function (r) { return r.sessions < I.HINT_SESSIONS ? 'few' : r.p < I.CLEAR && r.sessions >= I.CLEAR_SESSIONS ? 'clear' : r.p < I.HINT ? 'hint' : 'none'; };

  /* ---------- trong một buổi ---------- */
  I.miss = function (s) { return s.outcome === 'in' ? 0 : s.outcome === 'net' || s.outcome === 'out' ? 1 : null; };
  function known(session) { return session.strokes.filter(function (s) { return I.miss(s) != null; }); }
  /** rows: [{g: nhóm, x, y, by}] → {d: y đổi bao nhiêu khi x tăng 1, so trong từng nhóm; w: lượng thông tin}. by: những thứ khác có thể lẫn vào (giờ trong buổi, chỗ đứng), phần theo chúng được trừ khỏi x và y; null là không biết. */
  I.slope = function (rows) {
    var k = rows.length && rows[0].by ? rows[0].by.length : 0, cols = [], j, c, q, xx, xy;
    function column(of) {                                                   // trừ trung bình của nhóm
      var m = new Map(), v = rows.map(of);
      rows.forEach(function (r, i) { var g = m.get(r.g); if (!g) m.set(r.g, g = [0, 0]); if (v[i] != null) { g[0]++; g[1] += v[i]; } });
      return v.map(function (a, i) { var g = m.get(rows[i].g); return a == null ? 0 : a - g[1] / g[0]; });
    }
    function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
    for (j = 0; j < k; j++) cols.push(column(function (r) { return r.by[j]; }));
    cols.push(column(function (r) { return r.x; }), column(function (r) { return r.y; }));
    for (j = 0; j < k; j++) if ((q = dot(cols[j], cols[j])) > 1e-9) for (c = j + 1; c < cols.length; c++) { var b = dot(cols[j], cols[c]) / q; cols[c] = cols[c].map(function (v, i) { return v - b * cols[j][i]; }); }
    xx = dot(cols[k], cols[k]); xy = dot(cols[k], cols[k + 1]);
    return xx > 1e-9 ? { d: xy / xx, w: xx } : { d: 0, w: 0 };
  };
  /** Số giả ngẫu nhiên có hạt giống: mở lại trang vẫn ra cùng câu trả lời. */
  I.random = function (seed) { return function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } }

  /* ---------- pha bóng ---------- */
  /** Bóng mớm, máy bắn bóng: vừa hỏng là có bóng tiếp ngay. Dưới 10 cú hỏng thì chưa biết (null). */
  I.fed = function (session) {
    var q = session.strokes, n = 0, soon = 0;
    for (var i = 0; i < q.length - 1; i++) if (I.miss(q[i]) === 1) { n++; if (q[i + 1].t - q[i].t <= I.RALLY_GAP) soon++; }
    return n < 10 ? null : soon > n / 2;
  };
  function split(strokes, fed, missOf) {
    var out = [], now = null;
    strokes.forEach(function (s, i) {
      var last = i ? strokes[i - 1] : null;
      if (!last || s.t - last.t > I.RALLY_GAP || !fed && missOf(last, i - 1) === 1) out.push(now = []);
      now.push(s);
    });
    return out;
  }
  /** Pha: các cú liền nhau của người chơi, cách nhau không quá 5 giây; cú hỏng kết thúc pha. Buổi mớm bóng: chỉ cắt theo giờ (một loạt bóng). */
  I.rallies = function (session) {
    var fed = I.fed(session) === true;
    return split(session.strokes, fed, I.miss).map(function (q, i) { var last = q[q.length - 1]; return { i: i, from: q[0].t, to: last.t, strokes: q, fed: fed, end: I.miss(last) === 1 ? last.outcome : null }; });
  };

  /* ---------- về vị trí ---------- */
  function place(track, t) {
    var q = (t - track.from) / track.step, i = Math.floor(q), w = q - i;
    if (i < 0 || i >= track.x.length || w > 0 && i + 1 >= track.x.length) return null;
    var x = w ? track.x[i] * (1 - w) + track.x[i + 1] * w : track.x[i], y = w ? track.y[i] * (1 - w) + track.y[i + 1] * w : track.y[i];
    return isNaN(x) || isNaN(y) || x > S.LENGTH / 2 ? null : [x, y];        // nửa sân xa máy: vị trí lệch hàng mét, không dùng
  }
  I.place = function (session, t) { return session.track ? place(session.track, t) : null; };
  /** Giữa hai cú liền nhau trong một pha: gần đúng lúc đối thủ chạm bóng. Bỏ cặp mà cú sau đánh trên lưới. */
  function halfways(session) {
    var out = [];
    if (!session.track || I.fed(session) === true) return out;
    I.rallies(session).forEach(function (r) {
      for (var i = 0; i < r.strokes.length - 1; i++) {
        var a = r.strokes[i], b = r.strokes[i + 1], p = place(session.track, (a.t + b.t) / 2);
        if (p && b.kind !== 'forehand_volley' && b.kind !== 'backhand_volley' && b.kind !== 'overhead' && !(b.depth != null && b.depth < -2)) out.push({ from: a, to: b, at: p });
      }
    });
    return out;
  }
  function median(v) { v = v.slice().sort(function (a, b) { return a - b; }); return S.quantile(v, .5); }
  /** Chỗ hay đứng chờ: trung vị của mọi lần nửa chừng trong các buổi (đưa vào các buổi cùng bài tập). */
  I.home = function (sessions) {
    var all = [].concat.apply([], sessions.map(halfways));
    return all.length < I.MIN ? null : [median(all.map(function (q) { return q.at[0]; })), median(all.map(function (q) { return q.at[1]; }))];
  };
  /** off: cách chỗ chờ bao xa ở giữa hai cú; pulled: lúc đánh cú trước đã bị kéo ra bao xa (null: không thấy). */
  I.recoveries = function (session, home) {
    function far(p) { return Math.hypot(p[0] - home[0], p[1] - home[1]); }
    return home ? halfways(session).map(function (q) { var p = place(session.track, q.from.t); q.off = far(q.at); q.back = q.off <= I.HOME_M; q.pulled = p && far(p); return q; }) : [];
  };
  function drillOf(s) { return s.drill || ''; }
  function byDrill(sessions) { return S.group(sessions, drillOf); }
  function homes(sessions) { var m = new Map(); byDrill(sessions).forEach(function (list, d) { m.set(d, I.home(list)); }); return m; }

  /* ---------- một con số mỗi buổi ---------- */
  function rate(kind) { return function (s) { var q = known(s).filter(function (k) { return !kind || k.kind === kind; }), k = q.filter(function (x) { return x.outcome === 'in'; }).length; return q.length ? { value: k / q.length, n: q.length } : null; }; }
  function swings(s, kind) { return S.spread(s.strokes.filter(function (k) { return k.kind === kind; }).map(function (k) { return k.swing; })); }
  I.noise = {
    /** Như BQ6 của app. */
    share: function (now, past) { var p = Math.min(.99, Math.max(.01, median(past.map(function (h) { return h.value; })))), N = past.reduce(function (a, h) { return a + h.n; }, 0); return Math.sqrt(p * (1 - p) * (1 / now.n + 1 / N)); },
    middle: function (now, past) { var N = past.reduce(function (a, h) { return a + h.n; }, 0); return 1.2533 * now.iqr / 1.349 * Math.sqrt(1 / now.n + 1 / N); },
    spread: function (now) { return 1.17 * now.value / Math.sqrt(now.n); },   // sai số của độ rộng nửa giữa, khi các cú phân bố chuẩn
    none: function () { return 0; }
  };
  /** better: 'up' cao hơn là tốt, 'down' thấp hơn là tốt, null: không có hướng tốt, chỉ báo khác thường. */
  I.MEASURES = [
    { id: 'in', kinds: true, better: 'up', noise: 'share', of: function (s, k) { return rate(k)(s); } },
    { id: 'even', kinds: true, better: 'down', noise: 'spread', of: function (s, k) { var q = swings(s, k); return q.n && q.mid > 0 ? { value: (q.q3 - q.q1) / 2 / q.mid, n: q.n } : null; } },
    { id: 'back', better: 'up', noise: 'share', of: function (s, k, home) { var q = I.recoveries(s, home); return q.length ? { value: q.filter(function (r) { return r.back; }).length / q.length, n: q.length } : null; } },
    { id: 'swing', kinds: true, better: null, noise: 'middle', of: function (s, k) { var q = swings(s, k); return q.n ? { value: q.mid, n: q.n, iqr: q.q3 - q.q1 } : null; } },
    { id: 'run', better: null, noise: 'none', of: function (s) { if (!s.track || !s.recorded) return null; var q = S.speed(s.track, s.recorded), min = q.seen * s.recorded / 60; return min >= 5 ? { value: q.metres / min, n: s.strokes.length } : null; } },
    { id: 'heart', better: null, noise: 'none', of: function (s) { return s.heart && s.heart.bpm.length >= 30 ? { value: median(s.heart.bpm), n: s.heart.bpm.length } : null; } }
  ];
  /** BQ6 của app (fixtures/unusual.json). */
  I.unusual = function (value, noise, past) {
    if (past.length < I.HISTORY) return { verdict: 'not_enough', low: null, high: null };
    var m = median(past), mad = median(past.map(function (v) { return Math.abs(v - m); })), band = Math.max(3 * 1.4826 * mad, 2 * noise);
    return { verdict: value - m < -band ? 'low' : value - m > band ? 'high' : 'usual', low: m - band, high: m + band };
  };
  /** Cùng luật, cho một tỉ lệ, tính trên thang logit. Tính thẳng trên phần trăm thì ai vào sân 75% trở lên có mốc trên vượt 100%: chỉ bị báo kém, không bao giờ được báo tốt. */
  I.unusualShare = function (now, past) {
    function logit(h) { return Math.log((h.value * h.n + .5) / ((1 - h.value) * h.n + .5)); }
    function share(x) { return x == null ? null : Math.min(1, Math.max(0, ((now.n + 1) / (1 + Math.exp(-x)) - .5) / now.n)); }
    var p = past.length ? Math.min(.99, Math.max(.01, median(past.map(function (h) { return h.value; })))) : .5, u = I.unusual(logit(now), past.length ? I.noise.share(now, past) / (p * (1 - p)) : 0, past.map(logit));
    return { verdict: u.verdict, low: share(u.low), high: share(u.high) };
  };
  /** Một buổi so với mọi buổi CÙNG BÀI TẬP trước nó. → [{id, kind, better, now: {value, n}, past: [{session, value, n}], above, q1, mid, q3, verdict: usual | better | worse | high | low | best | worst | most | least | not_enough | thin}]. best, worst (most, least khi không có hướng tốt): cao hay thấp hơn MỌI buổi trước nhưng chưa ra khỏi khoảng thường gặp. Con số nào của buổi này, hay của buổi trước, dưới 30 cú thì không so. */
  I.history = function (session, sessions) {
    var same = sessions.filter(function (s) { return drillOf(s) === drillOf(session) && s !== session && (s.start < session.start || s.start === session.start && s.id < session.id); }), home = I.home(same.concat([session])), counts = S.countBy(session.strokes, 'kind'), rows = [];
    var kinds = TD.KINDS.filter(function (k) { return k !== 'unknown' && counts[k] >= I.MIN; }).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 2);
    I.MEASURES.forEach(function (m) {
      (m.kinds ? kinds : [null]).forEach(function (kind) {
        var now = m.of(session, kind, home), past, v, u, q;
        if (!now) return;
        past = same.map(function (s) { var r = m.of(s, kind, home); return r && r.n >= I.MIN ? { session: s, value: r.value, n: r.n } : null; }).filter(Boolean);
        v = past.map(function (h) { return h.value; }); q = S.spread(v);
        u = now.n < I.MIN || !session.drill ? { verdict: now.n < I.MIN ? 'thin' : 'not_enough', low: null, high: null } : m.noise === 'share' ? I.unusualShare(now, past) : I.unusual(now.value, past.length ? I.noise[m.noise](now, past) : 0, v);
        var over = v.filter(function (x) { return x < now.value; }).length, top = u.verdict === 'usual' && (over === v.length ? 1 : v.every(function (x) { return x > now.value; }) ? -1 : 0);
        if (top) u.verdict = !m.better ? top > 0 ? 'most' : 'least' : (top > 0) === (m.better === 'up') ? 'best' : 'worst';
        rows.push({ id: m.id, kind: kind, better: m.better, now: now, past: past, above: over, q1: q.q1, mid: q.mid, q3: q.q3, low: u.low, high: u.high,
          verdict: !m.better || u.verdict !== 'low' && u.verdict !== 'high' ? u.verdict : (u.verdict === 'high') === (m.better === 'up') ? 'better' : 'worse' });
      });
    });
    return rows;
  };
  /** 30 ngày gần nhất so với 90 ngày trước đó, chỉ so các buổi cùng bài tập. of(buổi) → {value, n} hoặc null. */
  I.month = function (sessions, of) {
    var end = sessions.length ? sessions[sessions.length - 1].start : 0, w = 0, d = 0, ss = 0, df = 0, k = 0, now = 0, old = 0, points = [];
    byDrill(sessions.filter(function (s) { return s.drill; })).forEach(function (list, drill) {
      var a = [], b = [];
      list.forEach(function (s) {
        var r = of(s), age = (end - s.start) / DAY;
        if (!r || r.n < I.MIN) return;
        var late = age < I.DAYS;
        points.push({ session: s, drill: drill, value: r.value, n: r.n, part: late ? 'now' : age < I.DAYS + I.BEFORE ? 'before' : 'older' });
        if (late) a.push(r.value); else if (age < I.DAYS + I.BEFORE) b.push(r.value);
      });
      if (!a.length || !b.length) return;
      function mean(v) { return v.reduce(function (x, y) { return x + y; }, 0) / v.length; }
      var ma = mean(a), mb = mean(b), u = a.length * b.length / (a.length + b.length);
      a.forEach(function (v) { ss += (v - ma) * (v - ma); }); b.forEach(function (v) { ss += (v - mb) * (v - mb); });
      df += a.length + b.length - 2; w += u; d += u * (ma - mb); k += u; now += a.length; old += b.length;
    });
    var r = w && df > 0 ? result(d / w, Math.sqrt(ss / df / k), df) : { d: null, lo: null, hi: null, p: 1 };
    r.now = now; r.before = old; r.sessions = Math.min(now, old) < 2 ? 0 : now + old; r.points = points.sort(function (a, b) { return a.session.start - b.session.start; });
    return r;
  };

  /* ---------- tám câu hỏi ---------- */
  function answer(id, r, more) { return Object.assign({ id: id, grade: I.grade(r), why: null }, r, more); }
  function few(id, why, more) { return Object.assign({ id: id, grade: 'few', why: why, d: null, lo: null, hi: null, p: 1, sessions: 0, same: 0, n: 0, plot: null }, more); }
  function flat(sessions) { return [].concat.apply([], sessions.map(known)); }
  function missRate(q) { var k = q.filter(function (s) { return I.miss(s) === 1; }).length; return { n: q.length, k: k, rate: q.length ? k / q.length : null, ci: S.wilson(k, q.length) }; }
  function mostKind(strokes) { var n = S.countBy(strokes, 'kind'); return TD.KINDS.filter(function (k) { return k !== 'unknown' && n[k]; }).sort(function (a, b) { return n[b] - n[a]; })[0] || null; }

  function serve(s) { return s.kind === 'overhead'; }
  /** Vai của cú trong pha, chỉ so các cú cùng vai: cú mở đầu (bóng tự thả, trả giao) thường nhẹ và dễ hơn cú giữa pha; quả giao thứ hai nhẹ và ít hỏng hơn quả một. → Map cú → 'first' | 'second' | 'later' */
  function roles(session) {
    var m = new Map(), last = null;
    I.rallies(session).forEach(function (r) { r.strokes.forEach(function (s, i) {
      m.set(s, i ? 'later' : serve(s) && last && serve(last) && I.miss(last) === 1 && m.get(last) === 'first' && s.t - last.t <= 60 ? 'second' : 'first'); last = s;
    }); });
    return m;
  }

  var Q = {};
  /** 1. Loại cú × chỗ đứng nào làm mất nhiều bóng nhất: xếp theo số bóng hỏng DƯ so với các cú còn lại, sau khi kéo ô ít cú về mức chung. */
  Q.lost = function (sessions) {
    var all = flat(sessions).filter(function (s) { return s.kind !== 'unknown'; }), seen = all.filter(function (s) { return s.depth != null; }), zones = seen.length >= all.length / 2;
    var use = zones ? seen : all, total = missRate(use), cells, big, a = 0, prior, top;
    if (use.length < 2 * I.MIN || !total.k) return few('lost', 'results', { n: use.length });
    function key(s) { return s.kind + (zones ? '/' + S.zone(s) : ''); }
    cells = Array.from(S.group(use, key)).map(function (c) { var r = missRate(c[1]), one = c[1][0]; r.key = c[0]; r.kind = one.kind; r.zone = zones ? S.zone(one) : null; return r; });
    big = cells.filter(function (c) { return c.n >= I.MIN; });
    // Độ khác nhau thật giữa các ô (phương sai quan sát trừ phần may rủi) quyết định ô ít cú bị kéo về bao nhiêu.
    big.forEach(function (c) { a += (c.rate - total.rate) * (c.rate - total.rate) - total.rate * (1 - total.rate) / c.n; });
    a = big.length > 1 ? a / big.length : 0;
    prior = Math.min(2000, Math.max(10, a > 0 ? total.rate * (1 - total.rate) / a : 2000));
    cells.forEach(function (c) { var rest = (total.k - c.k) / Math.max(1, total.n - c.n); c.shrunk = (c.k + prior * total.rate) / (c.n + prior); c.extra = c.n * (c.shrunk - rest); c.share = c.k / total.k; });   // extra: để xếp hạng
    top = big.slice().sort(function (x, y) { return y.extra - x.extra; })[0];
    if (big.length < 2) return few('lost', 'cells', { n: use.length, plot: { cells: cells, zones: zones, total: total } });
    var mine = new Set(use), rows = sessions.map(function (s) { return known(s).filter(function (q) { return mine.has(q); }); }), r, real = 0;
    big.forEach(function (c) {                                              // mỗi ô khác phần còn lại bao nhiêu, đo giữa các buổi
      var q = I.pool(rows.map(function (list) { return I.slope(list.map(function (s) { return { g: 0, x: key(s) === c.key ? 1 : 0, y: I.miss(s), by: [s.t] }; })); }), .05 / big.length);
      real += ((q.d || 0) * (q.d || 0) - (q.se || 0) * (q.se || 0)) / big.length;
      if (c === top) r = q;
    });
    // Ô này được chọn vì nó nổi nhất: phải đòi chắc hơn (p và khoảng tính cho mọi ô cùng lúc), và con số nói ra phải kéo về 0, không thì luôn lớn hơn thật.
    r.p = r.d > 0 ? Math.min(1, r.p * big.length) : 1;
    if (r.lo != null) r.d = Math.max(r.lo, r.d * Math.max(0, real) / (Math.max(0, real) + r.se * r.se || 1));
    top.extra = top.n * r.d;
    return answer('lost', r, { n: use.length, top: top, plot: { cells: cells, zones: zones, total: total } });
  };
  /** 2. Tháng này có khá lên không: tỉ lệ vào sân. */
  Q.month = function (sessions) {
    var r = I.month(sessions, rate(null)), n = r.points.reduce(function (a, p) { return a + p.n; }, 0);
    return r.sessions ? answer('month', r, { n: n, plot: { points: r.points } }) : few('month', !r.points.length ? 'results' : 'months', { n: n, plot: { points: r.points } });
  };
  /** 3. Cú có đều không: nửa giữa của tốc độ vung rộng ±bao nhiêu % quanh trung vị; so tháng này với trước. d < 0 là đều hơn. */
  Q.even = function (sessions) {
    var kind = mostKind([].concat.apply([], sessions.map(function (s) { return s.strokes.filter(function (q) { return q.swing != null; }); }))), m = I.MEASURES[1], per, r, late;
    if (!kind) return few('even', 'swing');
    r = I.month(sessions, function (s) { return m.of(s, kind); });
    per = sessions.map(function (s) { var q = swings(s, kind); return q.n >= I.MIN && q.mid > 0 ? { session: s, mid: q.mid, value: (q.q3 - q.q1) / 2 / q.mid, n: q.n, off: s.strokes.filter(function (k) { return k.kind === kind && k.swing != null; }).map(function (k) { return { s: k, v: k.swing / q.mid - 1 }; }) } : null; }).filter(Boolean);
    late = per.slice(-5);
    var more = { kind: kind, n: per.reduce(function (a, p) { return a + p.n; }, 0), value: late.length ? median(late.map(function (p) { return p.value; })) : null, plot: { sessions: per } };
    return !per.length ? few('even', 'strokes', { kind: kind }) : r.sessions ? answer('even', r, more) : few('even', 'months', more);
  };
  /** 4. Vung mạnh hơn (so với tốc độ thường của loại cú ấy, trong buổi ấy) có hỏng nhiều hơn không. d: cho mỗi độ lệch chuẩn. */
  Q.speed = function (sessions) {
    var all = [], r = I.pool(sessions.map(function (session) {
      var rows = [], role = roles(session);
      S.group(known(session).filter(function (s) { return s.swing != null && s.kind !== 'unknown'; }), function (s) { return s.kind; }).forEach(function (list, kind) {
        if (list.length < 10) return;
        var v = list.map(function (s) { return s.swing; }), m = v.reduce(function (a, b) { return a + b; }, 0) / v.length, sd = Math.sqrt(v.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / v.length), mid = median(v);
        if (!(sd > 0)) return;
        list.forEach(function (s) { rows.push({ g: kind + role.get(s), x: (s.swing - m) / sd, y: I.miss(s), by: [s.t, s.depth] }); all.push({ s: s, off: s.swing / mid - 1, z: (s.swing - m) / sd }); });
      });
      return I.slope(rows);
    }));
    if (all.length < 5 * I.MIN) return few('speed', sessions.some(function (s) { return s.swing; }) ? 'results' : 'swing', { n: all.length });
    all.sort(function (a, b) { return a.z - b.z; });
    function strength(q) { return q.reduce(function (s, p) { return s + p.z; }, 0) / q.length; }
    var fifth = Math.round(all.length / 5);                                  // span: nhóm mạnh nhất hơn nhóm nhẹ nhất bao nhiêu độ lệch chuẩn
    return answer('speed', r, { n: all.length, span: strength(all.slice(-fifth)) - strength(all.slice(0, fifth)), plot: { bins: [0, 1, 2, 3, 4].map(function (i) { var part = all.slice(Math.round(all.length * i / 5), Math.round(all.length * (i + 1) / 5)), q = missRate(part.map(function (p) { return p.s; })); q.off = median(part.map(function (p) { return p.off; })); return q; }) } });
  };
  /** So với cú trước trong cùng buổi thì phép đếm tự lệch một chút, kể cả khi kết quả hoàn toàn ngẫu nhiên. Đo phần lệch ấy bằng 60 buổi giả rồi trừ đi.
      fake(số ngẫu nhiên) → các dòng của một buổi giả. Buổi đã đọc thì không đổi nữa, nên chỉ tính một lần. */
  var seen = new WeakMap(), FAKES = 60;
  function corrected(name, session, rows, fake) {
    var kept = seen.get(session), r, rnd, sum = 0;
    if (!kept) seen.set(session, kept = {});
    if (kept[name]) return kept[name];
    r = I.slope(rows); rnd = I.random(rows.length * 7919 + 17);
    if (r.w) { for (var k = 0, q; k < FAKES; k++) { q = I.slope(fake(rnd)); sum += q.d * q.w; } r.d -= sum / FAKES / r.w; }   // d·w là phần mỗi buổi góp vào trung bình chung
    return kept[name] = r;
  }
  /** 5. Càng về sau trong pha có càng hỏng không, tính từ cú thứ hai. d: cho mỗi cú thêm; từ cú thứ 6 gộp làm một. */
  Q.rally = function (sessions) {
    var fed = 0, by = [[], [], [], [], [], []], count = 0, a;
    var r = I.pool(sessions.map(function (session) {
      var f = I.fed(session), rows = [], miss = {}, n = {}, stays = 0, goes = 0;
      if (f === true) fed++;
      if (f !== false) return { d: 0, w: 0 };
      I.rallies(session).forEach(function (rally) { rally.strokes.forEach(function (s, i) {
        var y = I.miss(s), x = Math.min(i, 5);
        if (y !== 1) { stays++; if (i < rally.strokes.length - 1) goes++; }
        if (y == null || serve(s)) return;
        by[x].push(s); rows.push({ g: s.kind, x: x, y: y, by: [s.t] }); n[s.kind] = (n[s.kind] || 0) + 1; miss[s.kind] = (miss[s.kind] || 0) + y;
        if (x) count++;
      }); });
      function later(q) { return q.filter(function (k) { return k.x > 0; }); }
      return corrected('rally', session, later(rows), function (rnd) {        // buổi giả: tỉ lệ hỏng của từng loại cú không phụ thuộc cú thứ mấy
        var x = 0;
        return later(rows.map(function (q) { var y = rnd() < miss[q.g] / n[q.g] ? 1 : 0, out = { g: q.g, x: Math.min(x, 5), y: y, by: q.by }; x = !y && rnd() < goes / stays ? x + 1 : 0; return out; }));
      });
    }));
    if (count < 5 * I.MIN) return few('rally', fed && fed >= sessions.length / 2 ? 'fed' : 'results', { n: count, fed: fed });
    a = answer('rally', r, { n: count, fed: fed, plot: { bins: by.map(missRate) } });
    if (a.fewer = r.d < 0 && r.p < I.HINT) a.grade = 'none';                 // pha bóng dễ mới kéo dài được, nên hỏng ít dần là điều phải thấy dù người chơi không có thói quen gì
    return a;
  };
  /** 6. Có về vị trí kịp không, và cú đánh sau lần chưa kịp có hỏng nhiều hơn không. */
  Q.back = function (sessions) {
    var home = homes(sessions), all = [], r;
    r = I.pool(sessions.map(function (s) {
      var q = I.recoveries(s, home.get(drillOf(s)));
      all = all.concat(q);
      return I.slope(q.filter(function (p) { return I.miss(p.to) != null; }).map(function (p) { return { g: p.to.kind, x: p.back ? 0 : 1, y: I.miss(p.to), by: [p.to.t, p.pulled] }; }));
    }));
    if (all.length < I.MIN) return few('back', sessions.some(function (s) { return s.track; }) ? 'pairs' : 'video', { n: all.length });
    function next(back) { return missRate(all.filter(function (p) { return p.back === back && I.miss(p.to) != null; }).map(function (p) { return p.to; })); }
    var a = answer('back', r, { n: all.length, share: all.filter(function (p) { return p.back; }).length / all.length, plot: { points: all, homes: home, back: next(true), late: next(false) } });
    if (Math.min(a.plot.back.n, a.plot.late.n) < I.MIN) { a.grade = 'few'; a.why = 'pairs'; }
    return a;
  };
  /** 7. Cú ngay sau một cú hỏng (trong 60 giây) có dễ hỏng theo không.
      Hỏng là hết pha, nên cú sau nó luôn mở đầu một pha: chỉ so với những cú mở đầu khác, tức sau pha kết thúc mà mình không hỏng. Bóng mớm thì mọi cú như nhau. */
  Q.after = function (sessions) {
    var bad = [], good = [], r = I.pool(sessions.map(function (session) {
      var f = I.fed(session), units, near, rows;
      if (f == null) return { d: 0, w: 0 };
      units = (f ? session.strokes.map(function (s) { return [s]; }) : I.rallies(session).map(function (q) { return q.strokes; })).map(function (q) { return { s: q[0], first: I.miss(q[0]), last: I.miss(q[q.length - 1]), end: q[q.length - 1].t }; });
      near = units.map(function (u, i) { return i > 0 && u.s.t - units[i - 1].end <= 60; });
      rows = function (list) { var out = []; list.forEach(function (u, i) { if (near[i] && u.first != null && list[i - 1].last != null && !serve(u.s)) out.push({ g: u.s.kind, x: list[i - 1].last, y: u.first, by: [units[i].s.t] }); }); return out; };
      units.forEach(function (u, i) { if (near[i] && u.first != null && units[i - 1].last != null && !serve(u.s)) (units[i - 1].last ? bad : good).push(u.s); });
      return corrected('after', session, rows(units), function (rnd) {        // buổi giả: xáo thứ tự các pha, pha mở bằng giao bóng ở nguyên chỗ
        var z = units.filter(function (u) { return !serve(u.s); }), k = 0;
        shuffle(z, rnd);
        return rows(units.map(function (u) { return serve(u.s) ? u : z[k++]; }));
      });
    }));
    return Math.min(bad.length, good.length) < I.MIN ? few('after', 'results', { n: bad.length + good.length }) : answer('after', r, { n: bad.length + good.length, plot: { miss: missRate(bad), in: missRate(good) } });
  };
  /** 8. Cẳng tay của cú vào và cú hỏng khác nhau ở đoạn nào. Xáo kết quả trong từng buổi, giữ khác biệt lớn nhất trên cả đường: một phép thử cho mọi thời điểm. */
  Q.path = function (sessions) {
    var A = TD.arm, all = flat(sessions).filter(A.has), kind = mostKind(all), form, groups = [], n = 0, P, F, y, k, c, i, g, own = new Map();
    if (!all.length) return few('path', sessions.some(function (s) { return s.arms; }) ? 'results' : 'arm');
    all = all.filter(function (s) { return s.kind === kind; }); form = all[0].s.arms;
    all = all.filter(function (s) { var a = s.s.arms; return a.n === form.n && a.from === form.from && a.step === form.step; });
    S.group(all, function (s) { return s.s; }).forEach(function (q, session) { var role = roles(session); S.group(q, function (s) { return role.get(s); }).forEach(function (list) { var m = missRate(list).k; if (m && m < list.length) { groups.push(list); own.set(session, null); } }); });
    var use = [].concat.apply([], groups), count = missRate(use);
    if (Math.min(count.k, count.n - count.k) < I.MIN || own.size < I.HINT_SESSIONS) return few('path', 'results', { kind: kind, n: use.length, sessions: own.size });
    P = Math.ceil(form.n / 2) * 3; F = new Float32Array(use.length * P); y = new Uint8Array(use.length);   // mỗi 0.04 giây một điểm là đủ
    var spread = new Float64Array(P / 3), info = 0;
    groups.forEach(function (list) {
      var m = new Float64Array(P), from = n, bad = 0, mine = own.get(list[0].s) || { w: 0, b: new Float64Array(P) };
      list.forEach(function (s) { var v = A.path(s).hand; y[n] = I.miss(s); bad += y[n]; for (k = 0; k < P; k++) { F[n * P + k] = v[Math.floor(k / 3) * 6 + k % 3]; m[k] += F[n * P + k]; } n++; });
      for (i = from; i < n; i++) for (k = 0; k < P; k++) { F[i * P + k] -= m[k] / list.length; spread[Math.floor(k / 3)] += F[i * P + k] * F[i * P + k]; }
      for (i = from; i < n; i++) if (y[i]) for (k = 0; k < P; k++) mine.b[k] += F[i * P + k];
      mine.w += bad * (list.length - bad) / list.length; own.set(list[0].s, mine);
    });
    own.forEach(function (o) { info += o.w; });
    function gap(labels) { var b = new Float64Array(P); for (i = 0; i < n; i++) if (labels[i]) for (k = 0, c = i * P; k < P; k++) b[k] += F[c + k]; return b; }
    function sizes(b) { var out = []; for (k = 0; k < P; k += 3) out.push((b[k] * b[k] + b[k + 1] * b[k + 1] + b[k + 2] * b[k + 2]) / (spread[k / 3] || 1)); return out; }
    var real = gap(y), size = sizes(real), best = Math.max.apply(null, size), rnd = I.random(n * 31 + 7), z = Array.from(y), tops = [], over = 0;
    for (var round = 0; round < I.SHUFFLES; round++) {
      for (g = 0, i = 0; g < groups.length; g++) { var part = z.slice(i, i + groups[g].length); shuffle(part, rnd); for (k = 0; k < part.length; k++) z[i++] = part[k]; }
      var t = Math.max.apply(null, sizes(gap(z)));
      tops.push(t); if (t >= best - 1e-12) over++;
    }
    tops.sort(function (a, b) { return a - b; });
    // Phép xáo chỉ nói các cú trong những buổi này khác nhau. Còn phải hỏi các buổi có nói giống nhau không: lấy lúc và hướng lệch nhất ở mọi buổi KHÁC, rồi đo buổi này theo đúng lúc và hướng ấy.
    var r = I.pool(Array.from(own.values()).map(function (o) {
      var rest = real.map(function (v, j) { return v - o.b[j]; }), size = sizes(rest), a = 3 * size.indexOf(Math.max.apply(null, size)), long = Math.hypot(rest[a], rest[a + 1], rest[a + 2]) || 1;
      return { d: (o.b[a] * rest[a] + o.b[a + 1] * rest[a + 1] + o.b[a + 2] * rest[a + 2]) / long / o.w, w: o.w };
    }));
    r.p = r.d > 0 ? Math.max(r.p, (over + 1) / (I.SHUFFLES + 1)) : 1;
    function degrees(v) { return v == null ? null : 2 * Math.asin(Math.max(-1, Math.min(1, v / 2))) * 180 / Math.PI; }
    var bar = S.quantile(tops, .95), parts = [], at = size.indexOf(best);
    size.forEach(function (v, j) { var s = form.from + j * 2 * form.step, last = parts[parts.length - 1]; if (v <= bar) return; if (last && s - last.to < 2 * form.step + 1e-6) last.to = s; else parts.push({ from: s, to: s }); });
    var ins = use.filter(function (s) { return !I.miss(s); }), outs = use.filter(function (s) { return I.miss(s); }), a = A.mean(ins), b = A.mean(outs), d = [0, 1, 2].map(function (j) { return real[3 * at + j] / info; });
    return answer('path', r, { kind: kind, n: use.length, at: form.from + at * 2 * form.step, degrees: degrees(r.d), low: degrees(r.lo), high: degrees(r.hi), shift: d, parts: parts, plot: { in: a, miss: b, ins: ins, misses: outs, apart: A.apart(a, b) } });
  };

  I.ASK = ['lost', 'month', 'even', 'speed', 'rally', 'back', 'after', 'path'];
  I.ask = function (id, sessions) { return Q[id](sessions); };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
