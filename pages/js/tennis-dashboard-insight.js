/* pages/js/tennis-dashboard-insight.js — nền thống kê của Tennis Dashboard, không đụng DOM; chạy được bằng Node. Luật và các số mô phỏng: tennis-tracking/docs/SPEC.md, mục 7 "Phần trang web tự tính".
   Mọi phép so đều làm TRONG từng buổi trước (cùng loại cú khi cần), rồi mới hỏi các buổi có nói giống nhau không: một buổi là một mẫu.
   TD.insight: slope, pool, between, grade; looked(các buổi, đếm, ít nhất), waits: chỉ tính ở các mốc; known(buổi): cú dùng được; rallies(buổi), fed, roles; home(các buổi), recoveries(buổi, chỗ đứng); MEASURES, history(buổi, mọi buổi): một buổi so với các buổi cùng bài. TD.ways(các buổi): kiểu của từng cú.
   Dùng ở: advice.js (mất bóng ở đâu), ask.js (tám câu), facts.js (Overview, Session), compare.js. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, S = TD.stats, I = TD.insight = {}, DAY = 864e5, GROUND = ['forehand', 'backhand'];
  I.CLEAR = .001; I.HINT = .05;                                            // mức p. Trang tính lại sau mỗi buổi và hỏi tám câu, nên "đủ chắc" phải khắt khe hơn 0.05 nhiều
  I.CLEAR_SESSIONS = 6; I.HINT_SESSIONS = 3;
  I.MIN = 30;                                                              // như TD.stats.MIN
  I.LOOK = 240; I.ENOUGH = 960;                                            // cú. Tính lại sau từng buổi thì câu “Đủ chắc” hay bị rút lại: chỉ tính khi có 240, 480, 960 cú, rồi cứ thêm 960. Dưới ENOUGH mà không thấy gì thì là chưa biết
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
  I.critical = function (p, df) { var lo = 0, hi = 1e4; if (!(df > 0)) return Infinity; while (hi < 1e300 && I.tail(hi, df) > p) hi *= 2; for (var i = 0; i < 1100 && hi - lo > 1e-12 * hi; i++) { var m = (lo + hi) / 2; if (I.tail(m, df) > p) lo = m; else hi = m; } return (lo + hi) / 2; };

  I.SAME = 1e-9;                                                           // sai số nhỏ hơn chừng này là số lẻ của máy: mọi buổi nói y hệt nhau thì không tính được mức chắc
  function result(d, se, df, level) { var t = I.critical(level || .05, df); return { d: d, se: se, lo: d - t * se, hi: d + t * se, p: se > I.SAME ? I.tail(d / se, df) : 1 }; }
  /** Hiệu của hai tỉ lệ không thể quá ±1; ln quá ±1 cũng vậy. Khoảng chạm tới đó là các buổi quá ít hay quá lệch nhau: thôi nêu khoảng, mức chắc vẫn theo p. times: nhân với bao nhiêu thì ra con số sẽ nói. */
  I.bounded = function (r, times) { var k = Math.abs(times == null ? 1 : times); if (r.lo != null && !(r.lo * k >= -1 && r.hi * k <= 1)) r.lo = r.hi = null; return r; };
  /** parts: [{d, w, n}], mỗi buổi một. Trung bình có trọng số; sai số đo bằng chính độ lệch giữa các buổi. lo–hi là khoảng 95%, hay 1 − level. n, sessions: chỉ các cú, các buổi có góp vào phép so. */
  I.pool = function (parts, level) {
    var use = parts.filter(function (q) { return q.w > 0; }), n = use.length, w = 0, d = 0, w2 = 0, v = 0, same = 0, strokes = 0;
    use.forEach(function (q) { w += q.w; d += q.w * q.d; w2 += q.w * q.w; strokes += q.n || 0; });
    if (!n) return { d: null, lo: null, hi: null, p: 1, n: 0, sessions: 0, same: 0 };
    d /= w;
    use.forEach(function (q) { v += q.w * q.w * (q.d - d) * (q.d - d); if (q.d * d > 0) same++; });
    var r = n < 2 ? { d: d, lo: null, hi: null, p: 1 } : result(d, Math.sqrt(v * n / (n - 1)) / w, w * w / w2 - 1, level);
    r.n = strokes; r.sessions = n; r.same = same;
    return r;
  };
  I.grade = function (r) { return r.sessions < I.HINT_SESSIONS ? 'few' : r.p < I.CLEAR && r.sessions >= I.CLEAR_SESSIONS ? 'clear' : r.p < I.HINT ? 'hint' : 'none'; };

  /** Các buổi tới mốc gần nhất đã qua. count(buổi): số cú dùng được; least: cần ít nhất mấy buổi có cú như vậy. → {sessions, at: số cú tới mốc, have: đang có, next: mốc tới, until: giờ của buổi cuối đem tính}; chưa tới mốc đầu thì sessions là mọi buổi, at 0, until null. */
  I.looked = function (sessions, count, least) {
    var at = 0, have = 0, seen = 0, end = 0, next = I.LOOK;
    sessions.forEach(function (s, i) {
      var n = count(s);
      have += n; if (n) seen++;
      if (have < next || seen < (least || I.HINT_SESSIONS)) return;
      at = have; end = i + 1;
      while (next <= have) next += Math.min(next, I.ENOUGH);
    });
    return { sessions: end ? sessions.slice(0, end) : sessions, at: at, have: have, next: next, until: end ? sessions[end - 1].start : null };
  };
  /** Trả lời a ở mốc look đã nói được chưa. Trước mốc đầu, hay không thấy gì mà chưa đủ ENOUGH cú: chưa. */
  I.waits = function (a, look) { return a.grade !== 'few' && (!look.at || a.grade === 'none' && look.have < I.ENOUGH); };

  /* ---------- trong một buổi ---------- */
  I.miss = function (s) { return s.outcome === 'in' ? 0 : s.outcome === 'net' || s.outcome === 'out' ? 1 : null; };
  I.SCORED = .8;                                                           // chỉ chấm vài cú, thường là cú hỏng đáng nhớ, thì tỉ lệ sai: loại cú nào của buổi chấm chưa tới 80% thì bỏ
  /** Có kết quả, hoặc có hình để chấm: tỉ lệ đã chấm chỉ tính trên các cú này. File cũ không ghi cú nào có hình thì tính mọi cú. */
  I.due = function (s) { return s.outcome !== 'missing' || s.filmed !== false; };
  var knownOf = new WeakMap();
  /** Các cú rõ kết quả dùng được cho mọi phép tính về vào, hỏng. */
  I.known = function (session) {
    var got = knownOf.get(session), scored = {}, all;
    if (got) return got;
    all = S.countBy(session.strokes.filter(I.due), 'kind');
    session.strokes.forEach(function (s) { if (s.outcome !== 'missing') scored[s.kind] = (scored[s.kind] || 0) + 1; });
    knownOf.set(session, got = session.strokes.filter(function (s) { return I.miss(s) != null && scored[s.kind] >= I.SCORED * all[s.kind]; }));
    return got;
  };
  /** Chấm dở: từ ba buổi trở lên có loại cú trong `kinds` mới chấm một phần (dưới 80%) nên bị bỏ, và không ít hơn số buổi chấm đủ: chấm đủ nhiều hơn thì cái thiếu là thứ khác. */
  I.halfScored = function (sessions, kinds) {
    var half = 0, full = 0;
    sessions.forEach(function (s) {
      var used = new Set(I.known(s)), own = s.strokes.filter(function (q) { return kinds.indexOf(q.kind) >= 0 && I.miss(q) != null; });
      if (own.some(function (q) { return !used.has(q); })) half++; else if (own.length) full++;
    });
    return half >= I.HINT_SESSIONS && half >= full;
  };
  /** rows: [{g: nhóm, x, y, by}] → {d: y đổi bao nhiêu khi x tăng 1, so trong từng nhóm; w: lượng thông tin; n: số cú thuộc nhóm có x khác nhau, tức là có góp vào phép so}. by: những thứ khác có thể lẫn vào (giờ trong buổi, chỗ đứng), phần theo chúng được trừ khỏi x và y; null là không biết. */
  I.slope = function (rows) {
    var k = rows.length && rows[0].by ? rows[0].by.length : 0, cols = [], j, c, q, xx, xy, moves = new Set(), n = 0;
    function column(of) {                                                   // trừ trung bình của nhóm
      var m = new Map(), v = rows.map(of);
      rows.forEach(function (r, i) { var g = m.get(r.g); if (!g) m.set(r.g, g = [0, 0]); if (v[i] != null) { g[0]++; g[1] += v[i]; } });
      return v.map(function (a, i) { var g = m.get(rows[i].g); return a == null ? 0 : a - g[1] / g[0]; });
    }
    function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
    for (j = 0; j < k; j++) cols.push(column(function (r) { return r.by[j]; }));
    cols.push(column(function (r) { return r.x; }), column(function (r) { return r.y; }));
    cols[k].forEach(function (v, i) { if (Math.abs(v) > 1e-9) moves.add(rows[i].g); });
    rows.forEach(function (r) { if (moves.has(r.g)) n++; });
    for (j = 0; j < k; j++) if ((q = dot(cols[j], cols[j])) > 1e-9) for (c = j + 1; c < cols.length; c++) { var b = dot(cols[j], cols[c]) / q; cols[c] = cols[c].map(function (v, i) { return v - b * cols[j][i]; }); }
    xx = dot(cols[k], cols[k]); xy = dot(cols[k], cols[k + 1]);
    return xx > 1e-9 ? { d: xy / xx, w: xx, n: n } : { d: 0, w: 0, n: 0 };
  };
  /** Số giả ngẫu nhiên có hạt giống: mở lại trang vẫn ra cùng câu trả lời. */
  I.random = function (seed) { return function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  I.shuffle = function (a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } };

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
  /** Tay cầm vợt của một buổi, của một cú. Thuận tay của tay trái và của tay phải là hai cú khác nhau, không gộp. */
  function handOf(session) { return session && session.hand === 'left' ? 'left' : 'right'; }
  I.hand = function (s) { return handOf(s.s); };
  function drillOf(s) { return s.drill || ''; }
  function byDrill(sessions) { return S.group(sessions, drillOf); }
  function homes(sessions) { var m = new Map(); byDrill(sessions).forEach(function (list, d) { m.set(d, I.home(list)); }); return m; }

  /* ---------- một con số mỗi buổi ---------- */
  function rate(kind) { return function (s) { var q = I.known(s).filter(function (k) { return !kind || k.kind === kind; }), k = q.filter(function (x) { return x.outcome === 'in'; }).length; return q.length ? { value: k / q.length, n: q.length } : null; }; }
  I.noise = {
    /** Như BQ6 của app. */
    share: function (now, past) { var p = Math.min(.99, Math.max(.01, median(past.map(function (h) { return h.value; })))), N = past.reduce(function (a, h) { return a + h.n; }, 0); return Math.sqrt(p * (1 - p) * (1 / now.n + 1 / N)); },
    middle: function (now, past) { var N = past.reduce(function (a, h) { return a + h.n; }, 0); return 1.2533 * now.iqr / 1.349 * Math.sqrt(1 / now.n + 1 / N); },
    spread: function (now) { return 1.17 * now.value / Math.sqrt(now.n); },   // sai số của độ rộng nửa giữa, khi các cú phân bố chuẩn
    none: function () { return 0; }
  };
  /** Tốc độ xoay lúc vào bóng, chỉ trong kiểu chính: trộn cú căng với cú cắt thì con số nói tỉ lệ hai kiểu, không nói tay. */
  function turns(s, ctx) { return S.spread(!ctx.main ? [] : s.strokes.filter(function (k) { return ctx.ways.of.get(k) === ctx.main; }).map(TD.wrist.turn)); }
  /** kinds: true là hai loại cú nhiều nhất của buổi, mảng là đúng các loại ấy. better: 'up' cao hơn là tốt, 'down' thấp hơn là tốt, null: không có hướng tốt, chỉ báo khác thường. least: mỗi buổi cần bao nhiêu (thường là MIN). of(buổi, {kind, main: kiểu chính của loại cú ấy, ways, home}) → {value, n} hoặc null. */
  I.MEASURES = [
    { id: 'in', kinds: true, better: 'up', noise: 'share', of: function (s, ctx) { return rate(ctx.kind)(s); } },
    { id: 'main', kinds: true, better: null, noise: 'share', of: function (s, ctx) { var q = s.strokes.filter(function (k) { return k.kind === ctx.kind && k.snap != null && ctx.ways.of.has(k); }); return q.length && ctx.main && ctx.ways.state(ctx.kind, handOf(s)) === 'split' ? { value: q.filter(function (k) { return ctx.ways.of.get(k) === ctx.main; }).length / q.length, n: q.length } : null; } },
    { id: 'even', kinds: true, better: 'down', noise: 'spread', least: 15, of: function (s, ctx) { var q = turns(s, ctx); return q.n && q.mid > 0 ? { value: (q.q3 - q.q1) / 2 / q.mid, n: q.n } : null; } },
    { id: 'swing', kinds: true, better: null, noise: 'middle', least: 15, of: function (s, ctx) { var q = turns(s, ctx); return q.n ? { value: q.mid, n: q.n, iqr: q.q3 - q.q1 } : null; } },
    // Đúng con số và công thức của app (BQ6, "Tốc độ vung"): đỉnh tốc độ của mọi cú thuận, hay trái, không chia kiểu. `swing` là lúc vào bóng, chỉ trong kiểu chính.
    { id: 'peak', kinds: GROUND, better: null, noise: 'middle', of: function (s, ctx) { var q = S.spread(s.strokes.filter(function (k) { return k.kind === ctx.kind; }).map(function (k) { return k.swing; })); return q.clear ? { value: q.mid, n: q.n, iqr: q.q3 - q.q1 } : null; } },
    { id: 'depth', better: null, noise: 'middle', of: function (s) { var q = S.spread(s.strokes.filter(function (k) { return k.kind === 'forehand' || k.kind === 'backhand'; }).map(function (k) { return k.depth; })); return q.n ? { value: q.mid, n: q.n, iqr: q.q3 - q.q1 } : null; } },
    { id: 'back', better: 'up', noise: 'share', of: function (s, ctx) { var q = I.recoveries(s, ctx.home); return q.length ? { value: q.filter(function (r) { return r.back; }).length / q.length, n: q.length } : null; } },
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
  /** Các buổi cùng bài tập, cùng tay cầm vợt, trước buổi này. */
  I.earlier = function (session, sessions) { return sessions.filter(function (s) { return drillOf(s) === drillOf(session) && handOf(s) === handOf(session) && s !== session && (s.start < session.start || s.start === session.start && s.id < session.id); }); };
  /** Một buổi so với mọi buổi CÙNG BÀI TẬP trước nó. → [{id, kind, way: kiểu chính, better, now: {value, n}, past: [{session, value, n}], above, q1, mid, q3, low, high, verdict: usual | better | worse | high | low | best | worst | most | least | not_enough | thin}]. best, worst (most, least khi không có hướng tốt): cao hay thấp hơn MỌI buổi trước nhưng chưa ra khỏi khoảng thường gặp. Buổi nào có quá ít cú cho con số ấy thì không so. */
  var counted = new WeakMap();
  /** Con số của một buổi, chỉ tính một lần: danh sách buổi hỏi từng buổi một. `back` tuỳ chỗ chờ của các buổi đem so nên không giữ. */
  function once(m, s, ctx) {
    if (m.id === 'back') return m.of(s, ctx);
    var got = counted.get(s), key = m.id + '/' + ctx.kind;
    if (!got || got.ways !== ctx.ways) counted.set(s, got = { ways: ctx.ways });
    return key in got ? got[key] : (got[key] = m.of(s, ctx));
  }
  /** Hai loại cú nhiều nhất của một buổi, kèm kiểu chính của loại ấy ở tay cầm vợt hôm đó (null: không có đường cổ tay). → [{kind, way}] */
  I.mains = function (session, ways) {
    var counts = S.countBy(session.strokes, 'kind');
    return TD.KINDS.filter(function (k) { return k !== 'unknown' && counts[k] >= I.MIN; }).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 2).map(function (kind) {
      var own = ways.kinds.filter(function (k) { return k.kind === kind && k.hand === handOf(session) && k.groups.length; })[0];
      return { kind: kind, way: own ? own.groups[0] : null };
    });
  };
  I.history = function (session, sessions) {
    var same = I.earlier(session, sessions), home = I.home(same.concat([session])), rows = [], ways = TD.ways(sessions), mains = I.mains(session, ways);
    I.MEASURES.forEach(function (m) {
      (m.kinds === true ? mains : (m.kinds || [null]).map(function (kind) { return { kind: kind, way: null }; })).forEach(function (own) {
        var kind = own.kind, ctx = { kind: kind, main: own.way, ways: ways, home: home }, least = m.least || I.MIN, now = once(m, session, ctx), past, v, u;
        if (!now) return;
        past = same.map(function (s) { var r = once(m, s, ctx); return r && r.n >= least ? { session: s, value: r.value, n: r.n } : null; }).filter(Boolean);
        v = past.map(function (h) { return h.value; });
        u = now.n < least || !session.drill ? { verdict: now.n < least ? 'thin' : 'not_enough', low: null, high: null } : m.noise === 'share' ? I.unusualShare(now, past) : I.unusual(now.value, past.length ? I.noise[m.noise](now, past) : 0, v);
        rows.push(compared({ id: m.id, kind: kind, way: ctx.main, better: m.better, now: now, past: past }, u));
      });
    });
    return rows;
  };
  function compared(row, u) {
    var v = row.past.map(function (h) { return h.value; }), q = S.spread(v), over = v.filter(function (x) { return x < row.now.value; }).length, up = row.better === 'up';
    var top = u.verdict === 'usual' && (over === v.length ? 1 : v.every(function (x) { return x > row.now.value; }) ? -1 : 0), verdict = u.verdict;
    if (top) verdict = !row.better ? top > 0 ? 'most' : 'least' : (top > 0) === up ? 'best' : 'worst';
    else if (row.better && (verdict === 'low' || verdict === 'high')) verdict = (verdict === 'high') === up ? 'better' : 'worse';
    return Object.assign(row, { above: over, q1: q.q1, mid: q.mid, q3: q.q3, low: u.low, high: u.high, verdict: verdict });
  }
  I.compared = compared;
  /** Hai nhóm buổi khác nhau bao nhiêu, chỉ so trong cùng một khối (bài tập, tập hay đấu). points: [{value, late: sau hay trước, block, n: số cú}]; mỗi buổi là một mẫu. extra: phần sai số chung không nằm trong độ lệch giữa các buổi; khoảng là 95%, hay 1 − level. → {d, se, lo, hi, p, now, before: số buổi mỗi bên, n: số cú}, chỉ đếm khối có đủ hai bên */
  I.between = function (points, extra, level) {
    var w = 0, d = 0, ss = 0, df = 0, k = 0, now = 0, old = 0, n = 0;
    S.group(points, function (p) { return p.block; }).forEach(function (list) {
      var a = list.filter(function (p) { return p.late; }).map(function (p) { return p.value; }), b = list.filter(function (p) { return !p.late; }).map(function (p) { return p.value; });
      if (!a.length || !b.length) return;
      function mean(v) { return v.reduce(function (x, y) { return x + y; }, 0) / v.length; }
      var ma = mean(a), mb = mean(b), u = a.length * b.length / (a.length + b.length);
      a.forEach(function (v) { ss += (v - ma) * (v - ma); }); b.forEach(function (v) { ss += (v - mb) * (v - mb); });
      df += a.length + b.length - 2; w += u; d += u * (ma - mb); k += u; now += a.length; old += b.length;
      list.forEach(function (p) { n += p.n || 0; });
    });
    var r = w && df > 0 ? result(d / w, Math.sqrt(ss / df / k + (extra || 0)), df, level) : { d: null, se: null, lo: null, hi: null, p: 1 };
    r.now = now; r.before = old; r.n = n;
    return r;
  };
  I.age = function (session, last) { var age = (last - session.start) / DAY; return age < I.DAYS ? 'now' : age < I.DAYS + I.BEFORE ? 'before' : 'older'; };

  /* ---------- dùng chung cho các câu hỏi ---------- */
  I.missRate = function (q) { var k = q.filter(function (s) { return I.miss(s) === 1; }).length; return { n: q.length, k: k, rate: q.length ? k / q.length : null, ci: S.wilson(k, q.length) }; };
  I.median = median;
  function serve(s) { return s.kind === 'overhead'; }
  /** Vai của cú trong pha, chỉ so các cú cùng vai: cú mở đầu (bóng tự thả, trả giao) thường nhẹ và dễ hơn cú giữa pha; quả giao thứ hai nhẹ và ít hỏng hơn quả một. → Map cú → 'first' | 'second' | 'later' */
  var played = new WeakMap();
  I.roles = function (session) {
    var m = played.get(session), last = null;
    if (m) return m;
    played.set(session, m = new Map());
    I.rallies(session).forEach(function (r) { r.strokes.forEach(function (s, i) {
      m.set(s, i ? 'later' : serve(s) && last && serve(last) && I.miss(last) === 1 && m.get(last) === 'first' && s.t - last.t <= 60 ? 'second' : 'first'); last = s;
    }); });
    return m;
  };
  /** Kiểu của từng cú, từ TD.groups trên mọi buổi. of: Map(cú → Group | 'odd' | 'blind'); kinds: các mục của TD.groups; split(cú): nhóm khi loại cú ấy đã tách rõ, không thì null; stratum(cú): chữ để chỉ so các cú cùng kiểu; state(loại, tay): split | one | unsure | few | none; không nói tay nào thì lấy mức kém rõ nhất. */
  var waysOf = new WeakMap(), ORDER = ['none', 'unsure', 'few', 'one', 'split'];
  TD.ways = function (sessions) {
    var kinds = TD.groups(sessions), got = waysOf.get(kinds);
    if (got) return got;
    var of = TD.groupOf(sessions), state = new Map();
    kinds.forEach(function (k) { state.set(k.hand + k.kind, k.state); });
    got = {
      kinds: kinds, of: of,
      split: function (s) { var g = of.get(s); return g && g.id && state.get(g.hand + g.kind) === 'split' ? g : null; },
      way: function (s) { var g = of.get(s); return g && g.id && state.get(g.hand + g.kind) !== 'few' ? g : null; },
      stratum: function (s) { var g = of.get(s); return I.hand(s) + s.kind + (g ? g.letter || g : ''); },
      state: function (kind, hand) { return kinds.filter(function (k) { return k.kind === kind && (!hand || k.hand === hand); }).reduce(function (a, k) { return a == null || ORDER.indexOf(k.state) < ORDER.indexOf(a) ? k.state : a; }, null) || 'none'; }
    };
    waysOf.set(kinds, got);
    return got;
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
