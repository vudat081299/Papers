/* pages/js/tennis-dashboard-parse.js — đọc file xuất của Tennis Tracking (tennis-tracking/docs/SPEC.md, mục 7), kiểm, gói gọn, gộp nhiều file.
   TD.read(chữ, tên) → {name, at, source, synthetic, sessions, answers, skipped: {sessions, strokes}, bad: [{n, start, why}]}; bad: buổi bị bỏ, thứ n trong file, why: date, long, many, broken. File hỏng thì ném Error có .code: empty, binary, json, kind, schema, version, none, broken.
   TD.open(File) → Promise của kết quả trên. TD.row(một buổi, giờ) → buổi hoặc null, TD.answers(answers, giờ, các id): như trong file, cho dữ liệu lấy từ tài khoản.
   TD.measures(buổi, kênh) → true, false, hoặc null khi file không ghi thiết bị. TD.filmOnly(buổi): quay không cần Watch. TD.merge(kho, file) → {added, updated, same}; kho = {sessions: Map, answers}. TD.gone(kho) → các buổi vắng mặt trong lần xuất mọi buổi mới nhất của chính người ấy.
   TD.stranger(kho, file) → null khi chắc là cùng người chơi, 'code' khi khác mã, 'blank' khi không biết của ai; TD.same(kho, file) ghi nhớ hai bên là một người. TD.READER: số phiên bản bộ đọc, tăng mỗi khi hàm session giữ thêm hay đổi một trường, để buổi đã lưu được đọc lại. Không đụng DOM, chạy được bằng Node. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};
  TD.SCHEMA = 6;
  TD.READER = 6;
  // Số ngoài các mức này chắc chắn là hỏng, và đủ làm treo trang: DAY giây một buổi, MANY cú, LONG điểm một đường cong, năm trong YEARS
  var DAY = 86400, MANY = 20000, LONG = 1000, YEARS = [Date.UTC(2000, 0), Date.UTC(2100, 0)];
  TD.KINDS = ['forehand', 'backhand', 'forehand_volley', 'backhand_volley', 'overhead', 'unknown'];
  TD.OUTCOMES = ['in', 'net', 'out', 'unsure', 'missing'];
  var SYNC = ['ok', 'unverified', 'failed'];

  function fail(code, info) { var e = new Error('tennis-dashboard: ' + code); e.code = code; e.info = info || {}; return e; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function within(v, lo, hi) { return num(v) != null && v >= lo && v <= hi ? v : null; }
  function clock(v) { return within(v, -60, DAY); }                          // giây trong buổi; đồng hồ hai máy lệch nhau một chút thì có số âm nhỏ
  function text(v) { return typeof v === 'string' && v.trim() ? v.trim() : null; }
  function list(v) { return Array.isArray(v) ? v : []; }

  /** Hướng dài 1: ba số phải, trước, lên. */
  function facing(v) { return Array.isArray(v) && v.length === 3 && v.every(function (x) { return within(x, -1, 1) != null; }) && Math.abs(Math.hypot(v[0], v[1], v[2]) - 1) < .05 ? v : null; }

  /** Đường cong của mọi cú một buổi nằm chung một mảng số nguyên, −1 là chỗ trống: nhẹ gấp nhiều lần mảng lồng nhau. */
  function curves(raw) {
    var n = 0;
    raw = raw.map(function (s) { return Array.isArray(s.curve) && s.curve.length <= LONG ? s : {}; });
    raw.forEach(function (s) { if (Array.isArray(s.curve)) n = Math.max(n, s.curve.length); });
    if (!n) return null;
    var out = new Int16Array(raw.length * n).fill(-1);
    raw.forEach(function (s, i) {
      if (Array.isArray(s.curve)) for (var k = 0; k < s.curve.length; k++) { var v = num(s.curve[k]); if (v != null && v >= 0) out[i * n + k] = Math.min(32767, Math.round(v)); }
    });
    return { n: n, v: out };
  }
  /** Đường cổ tay (TD.wrist) của mọi cú một buổi: chung một mảng, mét và g. */
  function wrists(raw, from, step) {
    var zero = num(from) != null && num(step) > 0 ? Math.round(-from / step) : -1, a = TD.wrist && zero >= 0 && zero <= LONG ? raw.map(function (s) { return TD.wrist.unpack(typeof s.wrist === 'string' && s.wrist.length > 100 * LONG ? null : s.wrist, zero); }) : [], n = 0, out;
    a.forEach(function (b) { if (b) n = Math.max(n, b.pull.length); });
    if (n < 2) return null;
    out = { n: n, from: from, step: step, zero: zero, has: new Uint8Array(raw.length), p: new Float32Array(3 * n * raw.length), pull: new Float32Array(n * raw.length) };
    a.forEach(function (b, i) { if (b && b.pull.length === n) { out.has[i] = 1; out.p.set(b.p, 3 * n * i); out.pull.set(b.pull, n * i); } });
    return out;
  }
  function track(t) {
    if (!t || !Array.isArray(t.x) || !Array.isArray(t.y) || within(t.step_s, .01, 60) == null || t.from_s != null && clock(t.from_s) == null) return null;
    var n = Math.min(t.x.length, t.y.length, Math.ceil(DAY / t.step_s)), x = new Float32Array(n), y = new Float32Array(n), any = false;
    for (var i = 0; i < n; i++) { var a = within(t.x[i], -100, 100), b = within(t.y[i], -100, 100), ok = a != null && b != null; x[i] = ok ? a : NaN; y[i] = ok ? b : NaN; any = any || ok; }
    return any ? { step: t.step_s, from: num(t.from_s) || 0, x: x, y: y } : null;
  }

  /** Trường thiếu hay null là không có số đo: để null, không bao giờ thành 0. */
  function heart(h) {
    if (!h || !Array.isArray(h.t) || !Array.isArray(h.bpm)) return null;
    var r = h.t.map(function (t, i) { return [clock(t), within(h.bpm[i], 0, 300)]; }).filter(function (p) { return p[0] != null && p[1] != null; }).sort(function (a, b) { return a[0] - b[0]; });
    return r.length ? { t: r.map(function (p) { return p[0]; }), bpm: r.map(function (p) { return p[1]; }) } : null;
  }
  function plays(p) {
    return Array.isArray(p) ? p.filter(function (x) { return x && clock(x.start_s) != null && clock(x.end_s) > x.start_s; }).map(function (x) { return { from: x.start_s, to: x.end_s, sure: x.sure !== false }; }).sort(function (a, b) { return a.from - b.from; }) : null;
  }
  function device(d) {
    return { kind: text(d.kind) || 'other', maker: text(d.maker), model: text(d.model), os: text(d.os), placement: text(d.placement), note: text(d.note),
      channels: list(d.channels).filter(function (c) { return c && text(c.name); }).map(function (c) { return { name: c.name, unit: text(c.unit), rate: num(c.rate_hz), limit: num(c.limit) }; }) };
  }

  /** Buổi đọc được, hoặc null và ghi lý do vào skip.bad. Một buổi hỏng không kéo theo các buổi khác. */
  function session(raw, at, skip, n) {
    var start = raw && typeof raw === 'object' ? Date.parse(raw.started_at) : NaN, why;
    if (!raw || !text(raw.session_id) || isNaN(start) || !Array.isArray(raw.strokes)) why = 'broken';
    else if (within(start, YEARS[0], YEARS[1]) == null) why = 'date';
    else if (raw.duration_s > DAY || raw.film_s > DAY) why = 'long';
    else if (raw.strokes.length > MANY) why = 'many';
    else try { return build(raw, at, skip, start); } catch (e) { why = 'broken'; }
    skip.sessions++;
    if (skip.bad) skip.bad.push({ n: n + 1, start: within(start, YEARS[0], YEARS[1]), why: why });
    return null;
  }
  function build(raw, at, skip, start) {
    var good = raw.strokes.filter(function (s) { return s && typeof s === 'object' && clock(s.t) != null && s.kind !== 'none'; });
    skip.strokes += raw.strokes.length - good.length;
    good.sort(function (a, b) { return a.t - b.t; });
    var swing = raw.measures_swing !== false, last = good.length ? good[good.length - 1].t : 0, film = within(raw.film_s, 0, DAY), ball = plays(raw.plays);
    return {
      id: raw.session_id, who: text(raw.player_id), reader: TD.READER, start: start, drill: text(raw.drill), hand: text(raw.racket_hand), wrist: text(raw.watch_wrist), watch: text(raw.watch_model), phone: text(raw.phone_model),
      synthetic: raw.synthetic === true, duration: Math.max(within(raw.duration_s, 0, DAY) == null ? Math.max(film || 0, ball && ball.length ? ball[ball.length - 1].to : 0) : raw.duration_s, last), recorded: within(raw.duration_s, 0, DAY), gap: within(raw.gap_s, 0, DAY) || 0, swing: swing, sync: SYNC.indexOf(raw.sync_status) < 0 ? null : raw.sync_status,
      devices: list(raw.devices).filter(function (d) { return d && typeof d === 'object'; }).map(device), heart: heart(raw.heart), kcal: within(raw.energy_kcal, 0, 20000), metres: within(raw.distance_watch_m, 0, 200000), plays: ball, film: film, paused: film == null ? null : within(raw.film_paused_s, 0, film),
      at: at, curves: swing ? curves(good) : null, curveFrom: within(raw.curve_from_s, -60, 0) == null ? -1 : raw.curve_from_s, curveStep: within(raw.curve_step_s, .001, 1) || .02, wrists: swing ? wrists(good, raw.wrist_from_s, raw.wrist_step_s) : null, track: track(raw.track),
      blocks: list(raw.blocks).filter(function (b) { return b && clock(b.start_s) != null && clock(b.end_s) != null; }).map(function (b) { return { trial: text(b.trial_id), drill: text(b.drill), arm: text(b.arm), from: b.start_s, to: b.end_s }; }),
      strokes: good.map(function (s, i) {
        var x = within(s.x, -100, 100), y = within(s.y, -100, 100), seen = x != null && y != null;
        return {
          i: i, id: String(s.id == null ? i : s.id), t: s.t, kind: TD.KINDS.indexOf(s.kind) < 0 ? 'unknown' : s.kind, model: text(s.model_kind), conf: within(s.confidence, 0, 1), corrected: s.corrected === true, marked: s.marked === true,
          outcome: TD.OUTCOMES.indexOf(s.outcome) < 0 ? 'missing' : s.outcome, filmed: s.filmed !== false, swing: swing ? within(s.swing_dps, 0, 20000) : null, snap: within(s.snap_s, -10, 10), height: within(s.height_deg, -360, 360), roll: within(s.roll_deg, -360, 360), face: facing(s.face), top: facing(s.top), bpm: within(s.bpm, 1, 300), run: within(s.run_mps, 0, 50), depth: within(s.depth_m, -100, 100), x: seen ? x : null, y: seen ? y : null
        };
      })
    };
  }

  /** Nhịp tim tối đa dùng để chia vùng: số nguyên 120…230, ngoài mức ấy thì null. */
  TD.heartMax = function (v) { return within(v, 120, 230) != null && v % 1 === 0 ? v : null; };
  TD.row = function (raw, at) { return session(raw, at, { sessions: 0, strokes: 0 }); };
  TD.answers = function (a, at, ids) { return a && typeof a === 'object' ? { at: at, ids: ids, miss: a.miss || null, fatigue: a.fatigue || null, trials: list(a.trials).filter(Boolean), hrMax: TD.heartMax(a.hr_max_bpm) } : null; };
  TD.measures = function (s, name) { return s.devices && s.devices.length ? s.devices.some(function (d) { return d.channels.some(function (c) { return c.name === name; }); }) : null; };
  TD.filmOnly = function (s) { return !s.strokes.length && TD.measures(s, 'rotation') === false && TD.measures(s, 'acceleration') === false; };

  TD.read = function (src, name) {
    var at, data, skip = { sessions: 0, strokes: 0, bad: [] }, codes, mark, out;
    if (!src || !src.trim()) throw fail('empty');
    if (/^(PK\u0003|%PDF|bplist)/.test(src) || src.slice(0, 200).indexOf('\u0000') >= 0) throw fail('binary');
    try { data = JSON.parse(src.replace(/^\ufeff/, '')); } catch (e) { throw fail(/^\s*[[{]/.test(src.replace(/^\ufeff/, '')) ? 'json' : 'binary'); }
    if (!data || typeof data !== 'object' || data.kind !== 'tennis-tracking-export') throw fail('kind');
    if (num(data.schema) == null) throw fail('schema');
    if (data.schema > TD.SCHEMA) throw fail('version', { theirs: data.schema, ours: TD.SCHEMA });
    if (!Array.isArray(data.sessions)) throw fail('schema');
    if (!data.sessions.length) throw fail('none');
    at = Date.parse(data.exported_at) || 0;
    var ss = data.sessions.map(function (s, i) { return session(s, at, skip, i); }).filter(Boolean);
    if (!ss.length) throw skip.bad.every(function (b) { return b.why === 'broken'; }) ? fail('broken') : fail('odd', { bad: skip.bad });
    codes = codesOf(ss); mark = at + '/' + ss.map(function (s) { return s.id; }).sort()[0];
    ss.forEach(function (s) { s.from = mark; });
    out = { name: name || '', at: at, source: text(data.source), synthetic: data.synthetic === true, sessions: ss, skipped: { sessions: skip.sessions, strokes: skip.strokes }, bad: skip.bad,
      answers: TD.answers(data.answers, at, data.sessions.map(function (s) { return s && s.session_id; }).filter(Boolean)) };
    if (out.answers) { out.answers.who = codes.length === 1 ? codes[0] : null; out.answers.from = mark; out.answers.kin = []; }
    return out;
  };
  TD.open = function (file) {
    if (!file.size) return Promise.reject(fail('empty'));
    if (file.size > 4e8) return Promise.reject(fail('size'));
    return file.slice(0, 64).text().then(function (head) {
      if (!/^\ufeff?\s*[[{]/.test(head)) throw fail(head.trim() ? 'binary' : 'empty');          // video, zip, ảnh: khỏi đọc cả file
      return file.text();
    }, function () { throw fail('unreadable'); }).then(function (s) { return TD.read(s, file.name); });
  };

  /* ---------- của ai ---------- */
  function codesOf(sessions) { return sessions.map(function (s) { return s.who; }).filter(function (w, i, all) { return w && all.indexOf(w) === i; }); }
  function allCodes(box, file) { return codesOf(Array.from(box.sessions.values()).concat(file.sessions)); }
  TD.stranger = function (box, file) {
    var codes = allCodes(box, file), known = box.same || [], here = codesOf(Array.from(box.sessions.values())).concat(known);
    if (codes.length > 1 && !codes.every(function (c) { return known.indexOf(c) >= 0; })) return 'code';
    if (!box.sessions.size || file.sessions.some(function (s) { return box.sessions.has(s.id) || s.who && here.indexOf(s.who) >= 0; })) return null;
    return 'blank';
  };
  TD.same = function (box, file) { box.same = allCodes(box, file).concat(box.same || []).filter(function (c, i, all) { return all.indexOf(c) === i; }); };
  /** Các lần xuất trước chắc chắn từ cùng một máy với file: file mang lại đúng buổi của chúng. Cho buổi chưa có mã người chơi. */
  function kin(box, file) {
    var had = box.answers, seen = file.sessions.map(function (s) { return box.sessions.has(s.id) ? box.sessions.get(s.id).from : null; }).filter(Boolean),
      line = had ? (had.kin || []).concat(had.from || []) : [];
    return seen.concat(line.some(function (m) { return seen.indexOf(m) >= 0; }) ? line : []).filter(function (m, i, all) { return all.indexOf(m) === i; });
  }

  /** Trùng session_id thì bản xuất sau thắng; cùng bản xuất mà bộ đọc đã đổi thì lấy bản vừa đọc. answers lấy ở lần xuất mới nhất có answers. */
  TD.merge = function (box, file) {
    var r = { added: 0, updated: 0, same: 0, put: [] }, old = file.answers && kin(box, file);
    file.sessions.forEach(function (s) {
      var old = box.sessions.get(s.id);
      if (old && (old.at > s.at || old.at === s.at && old.reader === TD.READER)) { r.same++; return; }
      if (old) r.updated++; else r.added++;
      box.sessions.set(s.id, s); r.put.push(s);
    });
    if (file.answers && (!box.answers || file.answers.at >= box.answers.at)) { box.answers = Object.assign({}, file.answers, { kin: old }); r.answers = true; }
    return r;
  };
  /** File có answers là file mọi buổi. Buổi xuất trước đó, của cùng người, mà không có trong file: đã xoá trong app, hoặc app chưa đọc được. Buổi không chắc của ai thì không nêu. */
  TD.gone = function (box) {
    var a = box.answers;
    return a && a.ids ? TD.sorted(box).filter(function (s) { 
      return s.at <= a.at && a.ids.indexOf(s.id) < 0 && (s.who && a.who ? s.who === a.who : (a.kin || []).indexOf(s.from) >= 0);
    }) : [];
  };
  TD.sorted = function (box) { return Array.from(box.sessions.values()).sort(function (a, b) { return a.start - b.start || (a.id < b.id ? -1 : 1); }); };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
