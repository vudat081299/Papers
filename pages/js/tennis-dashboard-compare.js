/* pages/js/tennis-dashboard-compare.js — hai đường cổ tay trong MỘT nhóm cú khác nhau ở đâu (tennis-tracking/docs/SPEC.md, mục 7). Thuần tính toán, chạy được bằng Node.
   Chỉ đưa vào các cú của một nhóm (TD.groups): trộn nhóm thì khác biệt tìm ra chỉ là khác nhóm.
   C.byResult(các cú): cú vào và cú hỏng. C.byTime(các cú): một phần ba đầu và một phần ba cuối mỗi buổi. → {grade, why, p, sessions, same, n, d, lo, hi, at, phase, shift, parts, measure, plot: {a, b, as, bs, apart}}
     d, lo, hi: mét ở lúc `at` (giây so với lúc giật). shift: b trừ a, [phải, trước, lên], mét. phase: into | after. parts: [{from, to}] các đoạn khác nhau. measure: {speed, lift, way}: [a, b], trung vị. why khi few: wrist | results | strokes.
   C.bySession(các cú, buổi) → {verdict: usual | different | not_enough | thin, value, low, high, past: [{session, value, n}], at, shift, plot}: buổi này so với các buổi trước cùng bài tập.
   C.question(mọi buổi): câu `path` của trang Questions, trên nhóm có nhiều cú biết kết quả nhất. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, W = TD.wrist, S = TD.stats, I = TD.insight, C = TD.compare = {};
  C.SESSION = 15;                                                          // cú cùng nhóm trong một buổi, để đường trung bình của buổi còn tin được

  function few(why, more) { return Object.assign({ grade: 'few', why: why, d: null, lo: null, hi: null, p: 1, sessions: 0, same: 0, n: 0, plot: null }, more); }
  /** Các điểm đem so: đoạn vào và đoạn sau, 0.04 giây một điểm. Bỏ lúc giật: ở đó mọi đường trùng nhau do cách đặt. */
  function spots(p) { var out = [], hop = Math.round(.04 / p.step); for (var k = W.index(p, W.INTO); k <= W.index(p, W.AFTER); k += hop) if (k !== p.zero) out.push(k); return out; }
  function middles(a, b) {
    var one = a.map(function (s) { return W.measure(W.path(s)); }), two = b.map(function (s) { return W.measure(W.path(s)); }), out = {};
    ['speed', 'lift', 'way'].forEach(function (key) { out[key] = [one, two].map(function (q) { return S.spread(q.map(function (m) { return m[key]; })).mid; }); });
    return out;
  }
  function gapAt(a, b, k) { return [0, 1, 2].map(function (c) { return b.p[3 * k + c] - a.p[3 * k + c]; }); }

  /** label(cú) → 0, 1, hoặc null khi không dùng. So trong từng buổi và từng vai của cú, rồi hỏi các buổi có nói giống nhau không. */
  function split(strokes, label) {
    var use = strokes.filter(function (s) { return W.has(s) && s.snap != null && label(s) != null; }), rows = [], own = new Map(), n = 0, k, i, g;
    if (!strokes.some(W.has)) return few('wrist');
    S.group(use, function (s) { return s.s; }).forEach(function (q, session) {
      var role = I.roles(session);
      S.group(q, function (s) { return role.get(s); }).forEach(function (list) { var bad = list.filter(function (s) { return label(s) === 1; }).length; if (bad && bad < list.length) { rows.push(list); own.set(session, null); } });
    });
    use = [].concat.apply([], rows);
    var as = use.filter(function (s) { return label(s) === 0; }), bs = use.filter(function (s) { return label(s) === 1; });
    if (Math.min(as.length, bs.length) < I.MIN || own.size < I.HINT_SESSIONS) return few('results', { n: use.length, sessions: own.size });
    var form = W.path(use[0]), at = spots(form), T = at.length, P = 3 * T, F = new Float32Array(use.length * P), y = new Uint8Array(use.length), spread = new Float64Array(T), info = 0;
    rows.forEach(function (list) {
      var m = new Float64Array(P), from = n, bad = 0, mine = own.get(list[0].s) || { w: 0, b: new Float64Array(P) };
      list.forEach(function (s) { var v = W.path(s).p; y[n] = label(s); bad += y[n]; for (k = 0; k < P; k++) { F[n * P + k] = v[3 * at[Math.floor(k / 3)] + k % 3]; m[k] += F[n * P + k]; } n++; });
      for (i = from; i < n; i++) for (k = 0; k < P; k++) { F[i * P + k] -= m[k] / list.length; spread[Math.floor(k / 3)] += F[i * P + k] * F[i * P + k]; if (y[i]) mine.b[k] += F[i * P + k]; }
      mine.w += bad * (list.length - bad) / list.length; own.set(list[0].s, mine);
    });
    own.forEach(function (o) { info += o.w; });
    function gap(labels) { var b = new Float64Array(P), c; for (i = 0; i < n; i++) if (labels[i]) for (k = 0, c = i * P; k < P; k++) b[k] += F[c + k]; return b; }
    function sizes(b) { var out = []; for (k = 0; k < P; k += 3) out.push((b[k] * b[k] + b[k + 1] * b[k + 1] + b[k + 2] * b[k + 2]) / (spread[k / 3] || 1)); return out; }
    var real = gap(y), size = sizes(real), best = Math.max.apply(null, size), rnd = I.random(n * 31 + 7), z = Array.from(y), tops = [], over = 0;
    for (var round = 0; round < I.SHUFFLES; round++) {
      for (g = 0, i = 0; g < rows.length; g++) { var part = z.slice(i, i + rows[g].length); I.shuffle(part, rnd); for (k = 0; k < part.length; k++) z[i++] = part[k]; }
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
    var bar = S.quantile(tops, .95), parts = [], top = size.indexOf(best), a = W.mean(as), b = W.mean(bs), hop = .04;
    function second(j) { return form.from + at[j] * form.step; }
    size.forEach(function (v, j) { var s = second(j), last = parts[parts.length - 1]; if (v <= bar) return; if (last && s - last.to < hop + 1e-6) last.to = s; else parts.push({ from: s, to: s }); });
    return Object.assign({ grade: I.grade(r), why: null }, r, { n: use.length, at: second(top), phase: second(top) < 0 ? 'into' : 'after', shift: [0, 1, 2].map(function (j) { return real[3 * top + j] / info; }), parts: parts, measure: middles(as, bs), plot: { a: a, b: b, as: as, bs: bs, apart: W.apart(a, b) } });
  }
  C.byResult = function (strokes) { return split(strokes, I.miss); };
  C.byTime = function (strokes) {
    var third = new Map();
    S.group(strokes, function (s) { return s.s; }).forEach(function (q) { var list = q.slice().sort(function (a, b) { return a.t - b.t; }), k = Math.floor(list.length / 3); list.forEach(function (s, i) { third.set(s, i < k ? 0 : i >= list.length - k ? 1 : null); }); });
    return split(strokes, function (s) { return third.get(s); });
  };
  /** kinds: các mục của TD.groups; sessions: chỉ lấy cú của các buổi này. */
  C.question = function (kinds, sessions) {
    var best = null, any = false, within = new Set(sessions);
    kinds.forEach(function (k) { if (k.kind !== 'unknown') k.groups.forEach(function (g) {
      var list = g.strokes.filter(function (s) { return within.has(s.s); }), n = list.filter(function (s) { return I.miss(s) != null; }).length;
      any = true; if (!best || n > best.n) best = { g: g, list: list, n: n, state: k.state };
    }); });
    if (!any) return few('wrist');
    return Object.assign(C.byResult(best.list), { kind: best.g.kind, hand: best.g.hand, group: best.g, mixed: best.state === 'split' || best.state === 'one' ? null : best.state });
  };

  /** Đường trung bình của một buổi cách đường trung bình của các buổi khác bao xa (căn trung bình bình phương trên đoạn vào và đoạn sau), so với các buổi trước cách nhau bao xa. */
  var days = new WeakMap();                                                // danh sách buổi hỏi từng buổi một: đường trung bình của mỗi buổi chỉ tính một lần cho mỗi nhóm
  function means(strokes) {
    var got = days.get(strokes);
    if (!got) {
      got = [];
      S.group(strokes.filter(function (s) { return W.has(s) && s.snap != null; }), function (s) { return s.s; }).forEach(function (list, s) { got.push({ session: s, n: list.length, mean: list.length >= C.SESSION ? W.mean(list) : null }); });
      days.set(strokes, got);
    }
    return got;
  }
  C.bySession = function (strokes, session) {
    var every = means(strokes), mine = every.filter(function (h) { return h.session === session; })[0] || { n: 0 }, at;
    var past = every.filter(function (h) { var s = h.session; return s !== session && s.drill && s.drill === session.drill && s.start < session.start && h.mean; }).map(function (h) { return { session: h.session, n: h.n, mean: h.mean }; });
    if (!mine.mean) return { verdict: 'thin', n: mine.n, past: [], plot: null };
    var now = mine.mean;
    at = spots(now);
    function all(list) { var m = Object.assign({}, list[0].mean, { p: new Float32Array(list[0].mean.p.length), pull: new Float32Array(now.n) }); list.forEach(function (h) { h.mean.p.forEach(function (v, k) { m.p[k] += v / list.length; }); h.mean.pull.forEach(function (v, k) { m.pull[k] += v / list.length; }); }); return m; }
    function away(a, b) { return Math.sqrt(at.reduce(function (sum, k) { var v = gapAt(a, b, k); return sum + v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; }, 0) / at.length); }
    if (past.length < 2) return { verdict: 'not_enough', n: mine.n, past: past, plot: past.length ? { a: past[0].mean, b: now, apart: W.apart(past[0].mean, now) } : null };
    past.forEach(function (h) { h.value = away(all(past.filter(function (o) { return o !== h; })), h.mean); });
    var usual = all(past), value = away(usual, now), u = I.unusual(value, 0, past.map(function (h) { return h.value; })), apart = W.apart(usual, now), top = at.reduce(function (a, b) { return apart[b] > apart[a] ? b : a; });
    return { verdict: u.verdict === 'high' ? 'different' : u.verdict === 'low' ? 'usual' : u.verdict, n: mine.n, value: value, low: u.low, high: u.high, past: past, at: now.from + top * now.step, shift: gapAt(usual, now, top), plot: { a: usual, b: now, apart: apart } };
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
