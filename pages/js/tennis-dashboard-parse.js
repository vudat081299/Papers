/* pages/js/tennis-dashboard-parse.js — đọc file xuất của Tennis Tracking (tennis-tracking/docs/SPEC.md, mục 7), kiểm, gói gọn, gộp nhiều file.
   TD.read(chữ, tên) → {name, at, source, synthetic, sessions, answers, skipped: {sessions, strokes}}; hỏng thì ném Error có .code: empty, binary, json, kind, schema, version, none, broken.
   TD.open(File) → Promise của kết quả trên. TD.merge(kho, file) → {added, updated, same}; kho = {sessions: Map, answers}. TD.gone(kho) → các buổi vắng mặt trong lần xuất mọi buổi mới nhất. Không đụng DOM, chạy được bằng Node. */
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
  function track(t) {
    if (!t || !Array.isArray(t.x) || !Array.isArray(t.y) || !(num(t.step_s) > 0)) return null;
    var n = Math.min(t.x.length, t.y.length), x = new Float32Array(n), y = new Float32Array(n), any = false;
    for (var i = 0; i < n; i++) { var a = num(t.x[i]), b = num(t.y[i]), ok = a != null && b != null; x[i] = ok ? a : NaN; y[i] = ok ? b : NaN; any = any || ok; }
    return any ? { step: t.step_s, from: num(t.from_s) || 0, x: x, y: y } : null;
  }

  function session(raw, at, skip) {
    var start = raw && typeof raw === 'object' ? Date.parse(raw.started_at) : NaN;
    if (!raw || !text(raw.session_id) || isNaN(start) || !Array.isArray(raw.strokes)) { skip.sessions++; return null; }
    var good = raw.strokes.filter(function (s) { return s && typeof s === 'object' && num(s.t) != null && s.kind !== 'none'; });
    skip.strokes += raw.strokes.length - good.length;
    good.sort(function (a, b) { return a.t - b.t; });
    var swing = raw.measures_swing !== false, last = good.length ? good[good.length - 1].t : 0;
    return {
      id: raw.session_id, start: start, drill: text(raw.drill), hand: text(raw.racket_hand), wrist: text(raw.watch_wrist), watch: text(raw.watch_model), phone: text(raw.phone_model),
      synthetic: raw.synthetic === true, duration: Math.max(num(raw.duration_s) || 0, last), recorded: num(raw.duration_s), gap: num(raw.gap_s) || 0, swing: swing, sync: SYNC.indexOf(raw.sync_status) < 0 ? null : raw.sync_status,
      at: at, curves: swing ? curves(good) : null, curveFrom: num(raw.curve_from_s) == null ? -1 : raw.curve_from_s, curveStep: num(raw.curve_step_s) || .02, track: track(raw.track),
      blocks: list(raw.blocks).filter(function (b) { return b && num(b.start_s) != null && num(b.end_s) != null; }).map(function (b) { return { trial: text(b.trial_id), drill: text(b.drill), arm: text(b.arm), from: b.start_s, to: b.end_s }; }),
      strokes: good.map(function (s, i) {
        var x = num(s.x), y = num(s.y), seen = x != null && y != null;
        return {
          i: i, id: String(s.id == null ? i : s.id), t: s.t, kind: TD.KINDS.indexOf(s.kind) < 0 ? 'unknown' : s.kind, model: text(s.model_kind), conf: num(s.confidence), corrected: s.corrected === true, marked: s.marked === true,
          outcome: TD.OUTCOMES.indexOf(s.outcome) < 0 ? 'missing' : s.outcome, swing: swing ? num(s.swing_dps) : null, run: num(s.run_mps), depth: num(s.depth_m), x: seen ? x : null, y: seen ? y : null
        };
      })
    };
  }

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
    var a = data.answers && typeof data.answers === 'object' ? data.answers : null;
    return { name: name || '', at: at, source: text(data.source), synthetic: data.synthetic === true, sessions: ss, skipped: skip,
      answers: a && { at: at, ids: data.sessions.map(function (s) { return s && s.session_id; }).filter(Boolean), miss: a.miss || null, fatigue: a.fatigue || null, trials: list(a.trials).filter(Boolean) } };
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
