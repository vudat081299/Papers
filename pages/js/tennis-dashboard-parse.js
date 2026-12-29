/* pages/js/tennis-dashboard-parse.js — đọc file xuất của Tennis Tracking (tennis-tracking/docs/SPEC.md, mục 7), kiểm, gói gọn, gộp nhiều file.
   TD.read(chữ, tên) → {name, at, source, synthetic, sessions, answers, skipped: {sessions, strokes}}; hỏng thì ném Error có .code: empty, binary, json, kind, schema, version, none, broken.
   TD.open(File) → Promise của kết quả trên. TD.row(một buổi, giờ) → buổi hoặc null, TD.answers(answers, giờ, các id): như trong file, cho dữ liệu lấy từ tài khoản.
   TD.measures(buổi, kênh) → true, false, hoặc null khi file không ghi thiết bị. TD.filmOnly(buổi): quay không cần Watch. TD.merge(kho, file) → {added, updated, same}; kho = {sessions: Map, answers}. TD.gone(kho) → các buổi vắng mặt trong lần xuất mọi buổi mới nhất. Không đụng DOM, chạy được bằng Node. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};
  TD.SCHEMA = 1;
  TD.KINDS = ['forehand', 'backhand', 'forehand_volley', 'backhand_volley', 'overhead', 'unknown'];
  TD.OUTCOMES = ['in', 'net', 'out', 'unsure', 'missing'];
  var SYNC = ['ok', 'unverified', 'failed'];

  function fail(code, info) { var e = new Error('tennis-dashboard: ' + code); e.code = code; e.info = info || {}; return e; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function text(v) { return typeof v === 'string' && v.trim() ? v.trim() : null; }
  function list(v) { return Array.isArray(v) ? v : []; }

  /** Đường cong của mọi cú một buổi nằm chung một mảng số nguyên, −1 là chỗ trống: nhẹ gấp nhiều lần mảng lồng nhau. */
  function curves(raw) {
    var n = 0;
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
    var zero = num(from) != null && num(step) > 0 ? Math.round(-from / step) : -1, a = TD.wrist && zero >= 0 ? raw.map(function (s) { return TD.wrist.unpack(s.wrist, zero); }) : [], n = 0, out;
    a.forEach(function (b) { if (b) n = Math.max(n, b.pull.length); });
    if (n < 2) return null;
    out = { n: n, from: from, step: step, zero: zero, has: new Uint8Array(raw.length), p: new Float32Array(3 * n * raw.length), pull: new Float32Array(n * raw.length) };
    a.forEach(function (b, i) { if (b && b.pull.length === n) { out.has[i] = 1; out.p.set(b.p, 3 * n * i); out.pull.set(b.pull, n * i); } });
    return out;
  }
  function track(t) {
    if (!t || !Array.isArray(t.x) || !Array.isArray(t.y) || !(num(t.step_s) > 0)) return null;
    var n = Math.min(t.x.length, t.y.length), x = new Float32Array(n), y = new Float32Array(n), any = false;
    for (var i = 0; i < n; i++) { var a = num(t.x[i]), b = num(t.y[i]), ok = a != null && b != null; x[i] = ok ? a : NaN; y[i] = ok ? b : NaN; any = any || ok; }
    return any ? { step: t.step_s, from: num(t.from_s) || 0, x: x, y: y } : null;
  }

  /** Trường thiếu hay null là không có số đo: để null, không bao giờ thành 0. */
  function heart(h) {
    if (!h || !Array.isArray(h.t) || !Array.isArray(h.bpm)) return null;
    var r = h.t.map(function (t, i) { return [num(t), num(h.bpm[i])]; }).filter(function (p) { return p[0] != null && p[1] > 0; }).sort(function (a, b) { return a[0] - b[0]; });
    return r.length ? { t: r.map(function (p) { return p[0]; }), bpm: r.map(function (p) { return p[1]; }) } : null;
  }
  function plays(p) {
    return Array.isArray(p) ? p.filter(function (x) { return x && num(x.start_s) != null && num(x.end_s) > x.start_s; }).map(function (x) { return { from: x.start_s, to: x.end_s, sure: x.sure !== false }; }).sort(function (a, b) { return a.from - b.from; }) : null;
  }
  function device(d) {
    return { kind: text(d.kind) || 'other', maker: text(d.maker), model: text(d.model), os: text(d.os), placement: text(d.placement), note: text(d.note),
      channels: list(d.channels).filter(function (c) { return c && text(c.name); }).map(function (c) { return { name: c.name, unit: text(c.unit), rate: num(c.rate_hz), limit: num(c.limit) }; }) };
  }

  function session(raw, at, skip) {
    var start = raw && typeof raw === 'object' ? Date.parse(raw.started_at) : NaN;
    if (!raw || !text(raw.session_id) || isNaN(start) || !Array.isArray(raw.strokes)) { skip.sessions++; return null; }
    var good = raw.strokes.filter(function (s) { return s && typeof s === 'object' && num(s.t) != null && s.kind !== 'none'; });
    skip.strokes += raw.strokes.length - good.length;
    good.sort(function (a, b) { return a.t - b.t; });
    var swing = raw.measures_swing !== false, last = good.length ? good[good.length - 1].t : 0, film = num(raw.film_s), ball = plays(raw.plays);
    return {
      id: raw.session_id, start: start, drill: text(raw.drill), hand: text(raw.racket_hand), wrist: text(raw.watch_wrist), watch: text(raw.watch_model), phone: text(raw.phone_model),
      synthetic: raw.synthetic === true, duration: Math.max(num(raw.duration_s) == null ? Math.max(film || 0, ball && ball.length ? ball[ball.length - 1].to : 0) : raw.duration_s, last), recorded: num(raw.duration_s), gap: num(raw.gap_s) || 0, swing: swing, sync: SYNC.indexOf(raw.sync_status) < 0 ? null : raw.sync_status,
      devices: list(raw.devices).filter(function (d) { return d && typeof d === 'object'; }).map(device), heart: heart(raw.heart), kcal: num(raw.energy_kcal), plays: ball, film: film,
      at: at, curves: swing ? curves(good) : null, curveFrom: num(raw.curve_from_s) == null ? -1 : raw.curve_from_s, curveStep: num(raw.curve_step_s) || .02, wrists: swing ? wrists(good, raw.wrist_from_s, raw.wrist_step_s) : null, track: track(raw.track),
      blocks: list(raw.blocks).filter(function (b) { return b && num(b.start_s) != null && num(b.end_s) != null; }).map(function (b) { return { trial: text(b.trial_id), drill: text(b.drill), arm: text(b.arm), from: b.start_s, to: b.end_s }; }),
      strokes: good.map(function (s, i) {
        var x = num(s.x), y = num(s.y), seen = x != null && y != null;
        return {
          i: i, id: String(s.id == null ? i : s.id), t: s.t, kind: TD.KINDS.indexOf(s.kind) < 0 ? 'unknown' : s.kind, model: text(s.model_kind), conf: num(s.confidence), corrected: s.corrected === true, marked: s.marked === true,
          outcome: TD.OUTCOMES.indexOf(s.outcome) < 0 ? 'missing' : s.outcome, swing: swing ? num(s.swing_dps) : null, snap: num(s.snap_s), height: num(s.height_deg), roll: num(s.roll_deg), bpm: num(s.bpm), run: num(s.run_mps), depth: num(s.depth_m), x: seen ? x : null, y: seen ? y : null
        };
      })
    };
  }

  TD.row = function (raw, at) { return session(raw, at, { sessions: 0, strokes: 0 }); };
  TD.answers = function (a, at, ids) { return a && typeof a === 'object' ? { at: at, ids: ids, miss: a.miss || null, fatigue: a.fatigue || null, trials: list(a.trials).filter(Boolean) } : null; };
  TD.measures = function (s, name) { return s.devices && s.devices.length ? s.devices.some(function (d) { return d.channels.some(function (c) { return c.name === name; }); }) : null; };
  TD.filmOnly = function (s) { return !s.strokes.length && TD.measures(s, 'rotation') === false && TD.measures(s, 'acceleration') === false; };

  TD.read = function (src, name) {
    var at, data, skip = { sessions: 0, strokes: 0 };
    if (!src || !src.trim()) throw fail('empty');
    if (/^(PK\u0003|%PDF|bplist)/.test(src) || src.slice(0, 200).indexOf('\u0000') >= 0) throw fail('binary');
    try { data = JSON.parse(src.replace(/^\ufeff/, '')); } catch (e) { throw fail(/^\s*[[{]/.test(src.replace(/^\ufeff/, '')) ? 'json' : 'binary'); }
    if (!data || typeof data !== 'object' || data.kind !== 'tennis-tracking-export') throw fail('kind');
    if (num(data.schema) == null) throw fail('schema');
    if (data.schema > TD.SCHEMA) throw fail('version', { theirs: data.schema, ours: TD.SCHEMA });
    if (!Array.isArray(data.sessions)) throw fail('schema');
    if (!data.sessions.length) throw fail('none');
    at = Date.parse(data.exported_at) || 0;
    var ss = data.sessions.map(function (s) { return session(s, at, skip); }).filter(Boolean);
    if (!ss.length) throw fail('broken');
    return { name: name || '', at: at, source: text(data.source), synthetic: data.synthetic === true, sessions: ss, skipped: skip,
      answers: TD.answers(data.answers, at, data.sessions.map(function (s) { return s && s.session_id; }).filter(Boolean)) };
  };
  TD.open = function (file) {
    if (!file.size) return Promise.reject(fail('empty'));
    if (file.size > 4e8) return Promise.reject(fail('size'));
    return file.slice(0, 64).text().then(function (head) {
      if (!/^\ufeff?\s*[[{]/.test(head)) throw fail(head.trim() ? 'binary' : 'empty');          // video, zip, ảnh: khỏi đọc cả file
      return file.text();
    }, function () { throw fail('unreadable'); }).then(function (s) { return TD.read(s, file.name); });
  };

  /** Trùng session_id thì bản xuất sau thắng; answers lấy ở lần xuất mới nhất có answers. */
  TD.merge = function (box, file) {
    var r = { added: 0, updated: 0, same: 0, put: [] };
    file.sessions.forEach(function (s) {
      var old = box.sessions.get(s.id);
      if (old && old.at >= s.at) { r.same++; return; }
      if (old) r.updated++; else r.added++;
      box.sessions.set(s.id, s); r.put.push(s);
    });
    if (file.answers && (!box.answers || file.answers.at >= box.answers.at)) { box.answers = file.answers; r.answers = true; }
    return r;
  };
  /** File có answers là file mọi buổi. Buổi xuất trước đó mà không có trong file: đã xoá trong app, hoặc app chưa đọc được. */
  TD.gone = function (box) {
    var a = box.answers;
    return a && a.ids ? TD.sorted(box).filter(function (s) { return s.at <= a.at && a.ids.indexOf(s.id) < 0; }) : [];
  };
  TD.sorted = function (box) { return Array.from(box.sessions.values()).sort(function (a, b) { return a.start - b.start || (a.id < b.id ? -1 : 1); }); };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
