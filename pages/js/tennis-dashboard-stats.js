/* pages/js/tennis-dashboard-stats.js — phép đếm của Tennis Dashboard, không đụng DOM; pages/tools/verify-tennis-dashboard.py kiểm bằng số tính tay.
   Chỉ đếm và mô tả. Kết luận (hỏng khi chạy, cuối buổi, thử nghiệm) lấy từ answers trong file, không tính lại ở đây. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, S = TD.stats = {};
  S.MIN = 30;                                                             // TennisConfig.swingMinStrokes, positionMinStrokes: ít hơn thì ghi "chưa rõ"
  S.STAND = 1; S.RUN = 2;                                                 // m/s: dưới 1 là đứng, từ 2 là chạy
  S.LENGTH = 23.77; S.WIDTH = 10.97;

  /** Nội suy tuyến tính trên mảng đã xếp, như Stats.quantile của app. */
  S.quantile = function (sorted, q) {
    if (!sorted.length) return null;
    var p = q * (sorted.length - 1), lo = Math.floor(p), hi = Math.min(lo + 1, sorted.length - 1);
    return sorted[lo] + (p - lo) * (sorted[hi] - sorted[lo]);
  };
  S.spread = function (values) {
    var v = values.filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
    return { n: v.length, q1: S.quantile(v, .25), mid: S.quantile(v, .5), q3: S.quantile(v, .75), lo: v.length ? v[0] : null, hi: v.length ? v[v.length - 1] : null, clear: v.length >= S.MIN };
  };
  /** Khoảng tin cậy 95% của một tỉ lệ (Wilson): không vượt 0 và 1, dùng được khi ít cú. */
  S.wilson = function (k, n) {
    if (!n) return null;
    var z = 1.959964, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
    return [Math.max(0, c - h), Math.min(1, c + h)];
  };
  /** Vào sân trên số cú rõ kết quả (vào, lưới, ngoài). */
  S.results = function (strokes) {
    var r = { n: strokes.length, in: 0, net: 0, out: 0, unsure: 0, missing: 0 };
    strokes.forEach(function (s) { r[s.outcome]++; });
    r.known = r.in + r.net + r.out; r.rate = r.known ? r.in / r.known : null; r.ci = S.wilson(r.in, r.known); r.clear = r.known >= S.MIN;
    return r;
  };
  S.countBy = function (strokes, key) { var o = {}; strokes.forEach(function (s) { o[s[key]] = (o[s[key]] || 0) + 1; }); return o; };
  S.group = function (strokes, fn) { var m = new Map(); strokes.forEach(function (s) { var k = fn(s); if (k == null) return; if (!m.has(k)) m.set(k, []); m.get(k).push(s); }); return m; };

  S.monday = function (ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
  /** rows: [{session, strokes}] → mọi tuần liền nhau từ tuần đầu tới tuần cuối, kể cả tuần không đánh. */
  S.weeks = function (rows) {
    if (!rows.length) return [];
    var at = rows.map(function (r) { return S.monday(r.session.start); }), out = [], map = {}, d = new Date(Math.min.apply(null, at)), end = Math.max.apply(null, at);
    for (; d.getTime() <= end; d.setDate(d.getDate() + 7)) out.push(map[d.getTime()] = { start: d.getTime(), sessions: 0, n: 0, kinds: {} });
    rows.forEach(function (r, i) { var w = map[at[i]]; w.sessions++; w.n += r.strokes.length; r.strokes.forEach(function (s) { w.kinds[s.kind] = (w.kinds[s.kind] || 0) + 1; }); });
    return out;
  };

  S.ZONES = ['inside', 'near', 'mid', 'far'];
  S.zone = function (s) { return s.depth == null ? null : s.depth < 0 ? 'inside' : s.depth < 1 ? 'near' : s.depth < 2 ? 'mid' : 'far'; };
  S.movement = function (run) { return run == null ? null : run < S.STAND ? 'standing' : run < S.RUN ? 'between' : 'running'; };

  /** Ô 1 m như HeatMap.swift: x là mét từ vạch cuối (âm: sau vạch), y là mét từ biên đôi. */
  S.X = [-6, 12]; S.Y = [-3, 14];
  S.heat = function (strokes) {
    var m = {}, max = 0, n = 0, outside = 0;
    strokes.forEach(function (s) {
      if (s.x == null) return;
      n++;
      var x = Math.floor(s.x), y = Math.floor(s.y), k = x + '/' + y;
      if (x < S.X[0] || x >= S.X[1] || y < S.Y[0] || y >= S.Y[1]) { outside++; return; }
      m[k] = (m[k] || 0) + 1; max = Math.max(max, m[k]);
    });
    return { n: n, without: strokes.length - n, outside: outside, max: max, cells: Object.keys(m).map(function (k) { var a = k.split('/'); return { x: +a[0], y: +a[1], n: m[k] }; }) };
  };
  /** Hai đầu sân gộp về một nửa, như HeatMap.fold. */
  S.fold = function (x, y) { return x <= S.LENGTH / 2 ? [x, y] : [S.LENGTH - x, S.WIDTH - y]; };

  /** Tốc độ chạy từ track: quãng giữa hai điểm chia cho bước giờ; chỗ đứt là NaN. seen: phần của cả buổi (giây, duration_s) có thấy người; không biết buổi dài bao lâu thì null. */
  S.speed = function (t, whole) {
    var v = new Float32Array(t.x.length), metres = 0, seen = 0;
    function spot(i) { var at = t.from + i * t.step; if (!isNaN(t.x[i]) && at >= 0 && at < whole) seen++; }
    v[0] = NaN; spot(0);
    for (var i = 1; i < v.length; i++) {
      spot(i);
      var d = Math.hypot(t.x[i] - t.x[i - 1], t.y[i] - t.y[i - 1]);
      v[i] = d / t.step; if (!isNaN(d)) metres += d;
    }
    return { v: v, metres: metres, seen: whole > 0 ? Math.min(1, seen * t.step / whole) : null };
  };

  /** Trung vị và nửa giữa của các đường cong cổ tay, từng điểm một. list: các cú có .s (buổi). */
  S.band = function (list) {
    var first = list[0], n = first ? first.s.curves.n : 0, out = { n: list.length, mid: [], q1: [], q3: [] };
    for (var k = 0; k < n; k++) {
      var v = [];
      for (var j = 0; j < list.length; j++) { var c = list[j].s.curves; if (k < c.n) { var y = c.v[list[j].i * c.n + k]; if (y >= 0) v.push(y); } }
      v.sort(function (a, b) { return a - b; });
      out.mid.push(S.quantile(v, .5)); out.q1.push(S.quantile(v, .25)); out.q3.push(S.quantile(v, .75));
    }
    return out;
  };

  /** f: {from, to (ms, to là hết ngày), drill (null: mọi bài; '': chưa đặt tên), kinds, outcomes (mảng; rỗng: tất cả)}. */
  S.inScope = function (session, f) { return (f.from == null || session.start >= f.from) && (f.to == null || session.start < f.to) && (f.drill == null || (session.drill || '') === f.drill); };
  S.passes = function (s, f) { return (!f.kinds.length || f.kinds.indexOf(s.kind) >= 0) && (!f.outcomes.length || f.outcomes.indexOf(s.outcome) >= 0); };
  S.filter = function (session, f) { return !f.kinds.length && !f.outcomes.length ? session.strokes : session.strokes.filter(function (s) { return S.passes(s, f); }); };

  S.csv = function (strokes) {
    var head = ['session_id', 'started_at', 'drill', 'stroke_id', 't_s', 'kind', 'outcome', 'swing_dps', 'run_mps', 'depth_m', 'x_m', 'y_m', 'model_kind', 'confidence', 'corrected', 'marked', 'bpm'];
    function cell(v) { if (v == null) return ''; var s = String(v); if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
    return [head].concat(strokes.map(function (s) {
      return [s.s.id, new Date(s.s.start).toISOString(), s.s.drill, s.id, s.t, s.kind, s.outcome === 'missing' ? null : s.outcome, s.swing, s.run, s.depth, s.x, s.y, s.model, s.conf, s.corrected, s.marked, s.bpm];
    })).map(function (r) { return r.map(cell).join(','); }).join('\r\n') + '\r\n';
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
