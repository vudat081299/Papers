#!/usr/bin/env python3
"""Kiểm phần đọc file và phép đếm của tennis-dashboard.html bằng Node: so với số tính tay trên mẫu nhỏ, và chạy hết file dữ liệu mẫu.
   python3 pages/tools/verify-tennis-dashboard.py     # thoát mã 1 khi có phép kiểm sai
   Phần phải bấm trong trình duyệt: verify-tennis-dashboard.cjs"""
import pathlib, subprocess, sys

JS = r'''
process.env.TZ = 'Asia/Ho_Chi_Minh';
const root = process.argv[1] + '/', TD = ['wrist', 'parse', 'stats', 'health', 'groups', 'insight', 'compare', 'advice', 'ask', 'facts', 'edits'].map(f => require(root + 'js/tennis-dashboard-' + f + '.js')).pop(), S = TD.stats, I = TD.insight, W = TD.wrist, C = TD.compare, fs = require('fs');
const shared = name => JSON.parse(fs.readFileSync(root + '../tennis-tracking/fixtures/' + name + '.json', 'utf8'));
let bad = 0, n = 0;
const near = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-4 : Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => near(x, b[i])) : JSON.stringify(a) === JSON.stringify(b);
const is = (name, got, want) => { n++; if (!near(got, want)) { bad++; console.log('SAI', name, '\n  ra  ', JSON.stringify(got), '\n  cần ', JSON.stringify(want)); } };
const code = s => { try { TD.read(s, 'x'); return 'ok'; } catch (e) { return e.code; } };
const stroke = o => Object.assign({ id: 'e' + (o.t || 0), t: 0, kind: 'forehand', model_kind: 'forehand', confidence: .9, corrected: false, marked: false, outcome: 'in', swing_dps: 1000, run_mps: 0, depth_m: 1, x: -1, y: 5, curve: null }, o);
const ses = (id, at, strokes, o) => Object.assign({ session_id: id, started_at: at, drill: ' Rally ', measures_swing: true, sync_status: 'ok', duration_s: 600, gap_s: 0, strokes, curve_from_s: -1, curve_step_s: .02, track: null, blocks: [] }, o);
const file = (sessions, o) => JSON.stringify(Object.assign({ kind: 'tennis-tracking-export', schema: 1, exported_at: '2026-12-01T00:00:00Z', source: 'iphone', synthetic: false, sessions, answers: null }, o));

/* File hỏng */
is('trống', code('  '), 'empty'); is('không phải JSON', code('PK\u0003\u0004abc'), 'binary'); is('chữ thường', code('hello'), 'binary'); is('đứt giữa chừng', code(file([ses('a', '2026-12-01T00:00:00Z', [])]).slice(0, 90)), 'json');
is('JSON khác', code('{"a":1}'), 'kind'); is('mảng', code('[1]'), 'kind'); is('thiếu schema', code(file([], { schema: undefined })), 'schema'); is('schema mới hơn', code(file([], { schema: 7 })), 'version'); is('schema 3 đọc được', code(file([ses('a', '2026-12-01T00:00:00Z', [])], { schema: 3 })), 'ok'); is('schema 2 đọc được', code(file([ses('a', '2026-12-01T00:00:00Z', [])], { schema: 2 })), 'ok');
is('sessions không phải mảng', code(file({})), 'schema'); is('không buổi nào', code(file([])), 'none'); is('mọi buổi đều thiếu', code(file([{ session_id: 'a' }, null])), 'broken'); is('có BOM', code('\ufeff' + file([ses('a', '2026-12-01T00:00:00Z', [])])), 'ok');

/* Thiếu trường, khoá lạ */
const odd = TD.read(file([{ session_id: 'a', started_at: '2026-12-01T00:00:00Z', strokes: [{ t: 5, kind: 'moonshot', extra: 1 }, { kind: 'forehand' }, null, { t: 2, outcome: 'let', x: 1 }], new_key: {} }, { session_id: 'b' }]), 'x');
is('bỏ buổi, bỏ cú', odd.skipped, { sessions: 1, strokes: 2 });
is('xếp theo giờ, trường thiếu thành trống', odd.sessions[0].strokes.map(s => [s.t, s.kind, s.outcome, s.swing, s.x]), [[2, 'unknown', 'missing', null, null], [5, 'unknown', 'missing', null, null]]);
is('Watch tay kia: bỏ tốc độ vung', TD.read(file([ses('a', '2026-12-01T00:00:00Z', [stroke({ curve: [1, 2] })], { measures_swing: false })]), 'x').sessions[0], Object.assign({}, TD.read(file([ses('a', '2026-12-01T00:00:00Z', [stroke({ swing_dps: null })], { measures_swing: false })]), 'x').sessions[0]));

/* Khối thiết bị, nhịp tim, đoạn có bóng: có, null, thiếu hẳn (file cũ) */
const dev = (kind, ...names) => ({ kind, model: null, placement: null, channels: names.map(name => ({ name, unit: null, rate_hz: null, limit: null })) }), look = o => TD.read(file([ses('a', '2026-12-01T00:00:00Z', [stroke({ bpm: 141 }), stroke({ t: 1, bpm: null })], o)]), 'x').sessions[0];
const full = look({ devices: [dev('watch', 'rotation', 'heart_rate')], heart: { t: [9, 1, 5], bpm: [150, 100, null] }, energy_kcal: 210, plays: [{ start_s: 20, end_s: 26, sure: false }, { start_s: 2, end_s: 9, sure: true }, { start_s: 5, end_s: 5 }], film_s: 90 }), old = look({});
is('nhịp tim: xếp theo giờ, bỏ số trống', full.heart, { t: [1, 9], bpm: [100, 150] }); is('nhịp tim từng cú', full.strokes.map(s => s.bpm), [141, null]); is('đoạn có bóng', full.plays, [{ from: 2, to: 9, sure: true }, { from: 20, to: 26, sure: false }]);
is('đo được, không đo được, không biết', [TD.measures(full, 'heart_rate'), TD.measures(full, 'audio'), TD.measures(old, 'audio')], [true, false, null]);
is('file cũ: mọi thứ là trống, không phải 0', [old.heart, old.kcal, old.plays, old.film, old.devices], [null, null, null, null, []]); is('null cũng vậy', look({ devices: [], heart: null, plays: null, film_s: null, energy_kcal: null }), old);
const film = TD.read(file([ses('f', '2026-12-01T00:00:00Z', [], { duration_s: null, film_s: 900, plays: [], devices: [dev('phone', 'video', 'audio')] })]), 'x').sessions[0]; is('buổi không cần Watch', [TD.filmOnly(film), film.duration, film.plays, TD.filmOnly(old)], [true, 900, [], false]);
is('dòng từ máy chủ đọc như trong file', TD.row(ses('a', '2026-12-01T00:00:00Z', []), 5).id, 'a'); is('dòng hỏng', TD.row({ session_id: 'a' }, 5), null);

/* Thể lực: số tính tay, rồi đáp án chung với app */
const H = TD.health, fit = (o, max) => H.session(TD.row(ses('h', '2026-12-01T00:00:00Z', [], o), 1), max), empty = { played: null, kcal: null, mean: null, max: null, zones: null, watch: null, video: null, seen: null };
is('khoá schema 3', [[0, 200000, 200001, -1, '5', null, undefined].map(v => look({ distance_watch_m: v }).metres), [[0, 90], [90, 90], [91, 90], [5, null], [null, 90], [undefined, 90]].map(([p, f]) => look({ film_paused_s: p, film_s: f }).paused)], [[0, 200000, null, null, null, null, null], [0, 90, null, null, null, null]]);
is('nhịp tim tối đa trong answers', [120, 230, 119, 231, 185.5, '185', null, undefined].map(v => TD.answers({ hr_max_bpm: v }, 1, []).hrMax), [120, 230, null, null, null, null, null, null]);
is('buổi không có số nào: trống hết, không phải 0', fit({ duration_s: null, gap_s: null }, 200), empty); is('buổi lưu từ bộ đọc cũ', (s => { delete s.metres; delete s.paused; return [H.session(s, 200).watch, H.total([s], 200).n.watch]; })(TD.row(ses('o', '2026-12-01T00:00:00Z', []), 1)), [null, 0]);
is('thời gian chơi: bỏ chỗ mất; không có Watch thì trừ lúc tạm dừng', [fit({ duration_s: 600, gap_s: 20, film_s: 900, film_paused_s: 100 }).played, fit({ duration_s: null, gap_s: null, film_s: 900, film_paused_s: 100 }).played, fit({ duration_s: null, gap_s: null, film_s: 900 }).played], [580, 800, 900]);
is('vùng: hai mép', [0, 99, 100, 119, 120, 140, 160, 179, 180, 200, 260].map(b => H.zone(b, 200)), [0, 0, 1, 1, 2, 3, 4, 4, 5, 5, 5]);
is('mép vùng ghi ra khớp phép chia', Array.from({ length: 111 }, (_, i) => 120 + i).filter(m => H.floors(m).some((b, i) => H.zone(b, m) !== i + 1 || H.zone(b - 1, m) !== i)), []);
const beat1 = { t: [0, 5, 40, 50], bpm: [90, 130, 185, 150] }, h1 = fit({ heart: beat1 }, 200); is('nhịp tim: chỗ đứt tính 15 giây, số cuối tính 0', [h1.mean, h1.max, h1.zones], [138.75, 185, [5, 0, 15, 0, 0, 10]]); is('không có nhịp tối đa thì không có vùng', [fit({ heart: beat1 }).zones, fit({ heart: beat1 }).mean], [null, 138.75]);
const path1 = { step_s: .5, from_s: 0, x: [0, 1.5, null, 0, 3], y: [0, 2, null, 0, 4] }; is('quãng đường theo video: chỉ giữa hai điểm liền nhau', (r => [r.video, r.seen])(fit({ track: path1 })), [7.5, 1]); is('đứng yên là 0 mét, điểm lẻ là không biết', [fit({ track: { step_s: .5, from_s: 0, x: [1, 1], y: [2, 2] } }).video, fit({ track: { step_s: .5, from_s: 0, x: [1, null], y: [2, null] } }).video], [0, null]);
const many2 = H.total([ses('a', '2026-12-01T00:00:00Z', [], { heart: beat1, energy_kcal: 100, distance_watch_m: 900 }), ses('b', '2026-12-02T00:00:00Z', [], { heart: { t: [0], bpm: [199] }, energy_kcal: null })].map(s => TD.row(s, 1)), 200);
is('nhiều buổi: trung bình trên mọi số đo, buổi thiếu không góp', [many2.mean, many2.max, many2.kcal, many2.watch, many2.video, many2.played, many2.n], [150.8, 199, 100, 900, null, 1200, { played: 2, kcal: 1, watch: 1, video: 0, heart: 2, zones: 2 }]); is('không buổi nào', H.total([], 200), Object.assign({}, empty, { n: { played: 0, kcal: 0, watch: 0, video: 0, heart: 0, zones: 0 } }));
is('7 ngày đếm lùi từ bây giờ', H.recent([{ start: 0 }, { start: 1 }, { start: 7 * 864e5 }], 7 * 864e5 + 1, 7).length, 2);
if (!fs.existsSync(root + '../tennis-tracking/fixtures/health.json')) { bad++; console.log('THIẾU tennis-tracking/fixtures/health.json: chưa so được phần Thể lực với đáp án chung. File do lệnh sinh fixture của tennis-tracking/analysis tạo.'); }
else {
  const F = shared('health'), KEYS = [['played', 'played_s'], ['kcal', 'energy_kcal'], ['mean', 'bpm_mean'], ['max', 'bpm_max'], ['zones', 'zones_s'], ['watch', 'watch_m'], ['video', 'video_m'], ['seen', 'video_seen_s']], flat = r => KEYS.map(k => r[k[0]] ?? null), theirs = r => KEYS.map(k => r[k[1]] ?? null);
  is('đáp án chung: có ca', F.cases.length > 2 && F.max.length > 0, true);
  F.cases.forEach(c => { const list = c.sessions.map((s, i) => TD.row(ses('h' + i, '2026-12-01T00:00:00Z', [], s), 1)), all = H.total(list, c.hr_max);
    list.forEach((s, i) => is('đáp án chung: ' + c.name + ', buổi ' + (i + 1), flat(H.session(s, c.hr_max)), theirs(c.expected.sessions[i])));
    is('đáp án chung: ' + c.name + ', cộng lại', flat(all), theirs(c.expected.total));
    Object.entries({ played_s: 'played', energy_kcal: 'kcal', bpm_mean: 'heart', bpm_max: 'heart', zones_s: 'zones', watch_m: 'watch', video_m: 'video', video_seen_s: 'video' }).forEach(([k, mine]) => { if (k in c.expected.total.n) is('đáp án chung: ' + c.name + ', số buổi có ' + k, all.n[mine], c.expected.total.n[k]); }); is('đáp án chung: ' + c.name + ', có đếm số buổi', Object.keys(c.expected.total.n).length > 0, true); });
  F.max.filter(m => m.birth_year == null).forEach(m => is('đáp án chung: nhịp tối đa tự gõ ' + m.own, TD.heartMax(m.own), m.expected));
}

/* Dòng trực tiếp */
TD.liveRow || require(root + 'js/tennis-dashboard-live.js');
const lv = TD.liveRow({ v: 1, session_id: 's', started_at: '2026-12-01T00:00:00Z', state: 'playing', measures_swing: true, bpm: null, count: 7, curve: { to_s: 4, step_s: .04, dps: [1, null, 3] }, strokes: [{ id: 'a', t_s: 1, at: 100, kind: null, swing_dps: 900, settled: false }, { id: 'b', t_s: 2, at: 101, kind: 'none' }, { id: 'c', t_s: 3, at: 102, kind: 'moonshot', swing_dps: null }] });
is('live: thiếu thì null, bỏ none', [lv.over, lv.bpm, lv.curve.v, lv.strokes.map(s => [s.id, s.kind, s.swing, s.settled])], [false, null, [1, null, 3], [['a', null, 900, false], ['c', 'unknown', null, true]]]);
is('live: nhịp gửi, dòng cũ là 0.2', [1, undefined, 0, 'x'].map(e => TD.liveRow({ v: 1, session_id: 's', every_s: e }).every), [1, .2, .2, .2]);
is('live: không đo tốc độ vung', [TD.liveRow({ v: 1, session_id: 's', measures_swing: false, curve: { to_s: 4, step_s: .04, dps: [1] }, strokes: [{ id: 'a', swing_dps: 5 }] })].map(x => [x.curve, x.strokes[0].swing]), [[null, null]]); is('live: bản lạ', [TD.liveRow({ v: 2, session_id: 's' }), TD.liveRow(null)], [null, null]);

/* Tab ẩn lâu rồi hiện lại: dòng cũ không được coi là đang đánh. Đồng hồ, hẹn giờ và máy chủ đều là giả */
{ const real = [globalThis.performance, setTimeout, clearTimeout], start = Date.now(), realNow = Date.now; let clock = 0, back = null, row = null;
  const at = (state, stamp) => ({ updated_at: new Date(start + stamp * 1000).toISOString(), data: { v: 1, session_id: 's', state, strokes: [] } }), served = v => ({ then: f => { if (f) f(v); return served(); } });
  Object.defineProperty(globalThis, 'performance', { value: { now: () => clock * 1000 }, configurable: true, writable: true }); Date.now = () => start + clock * 1000;
  globalThis.setTimeout = globalThis.clearTimeout = () => 0; globalThis.addEventListener = () => {}; globalThis.document = { hidden: false, addEventListener: (_, f) => { back = f; } };
  const cloud = TD.cloud; TD.cloud = { user: () => 'u', get: () => served([row]) };
  const see = (state, stamp, now) => { clock = now; row = at(state, stamp); back(); return feed.state; }, feed = TD.liveFeed({ changed: () => {} });
  row = at('playing', 0); feed.restart();
  is('live: đang đánh, rồi im', [feed.state, see('playing', 1, 1), see('playing', 1, 10), see('playing', 1, 17)], ['playing', 'playing', 'playing', 'lost']);
  is('live: ẩn rồi hiện, máy kia đã dừng từ lâu', [see('playing', 18, 18), see('playing', 40, 600)], ['playing', 'lost']);
  is('live: ẩn rồi hiện, vẫn đang đánh', see('playing', 1199, 1200), 'playing'); is('live: ẩn rồi hiện, buổi đã xong', see('over', 1300, 2000), 'over');
  TD.cloud = cloud; Date.now = realNow; [globalThis.performance, globalThis.setTimeout, globalThis.clearTimeout] = real; delete globalThis.document; delete globalThis.addEventListener; }

/* Gộp file */
const box = { sessions: new Map(), answers: null }, ans = v => ({ miss: { verdict: v }, fatigue: null, trials: [] });
const f1 = TD.read(file([ses('a', '2026-12-01T00:00:00Z', [stroke({})]), ses('b', '2026-11-01T00:00:00Z', [stroke({})])], { answers: ans('not_enough') }), '1');
const f2 = TD.read(file([ses('a', '2026-12-01T00:00:00Z', [stroke({}), stroke({ t: 1 })]), ses('c', '2026-12-03T00:00:00Z', [])], { exported_at: '2026-12-05T00:00:00Z' }), '2');
const cut = r => [r.added, r.updated, r.same];
is('gộp lần 1', cut(TD.merge(box, f1)), [2, 0, 0]); is('gộp lần 2', cut(TD.merge(box, f2)), [1, 1, 0]); is('file cũ không đè', cut(TD.merge(box, f1)), [0, 0, 2]);
is('bản mới thắng', box.sessions.get('a').strokes.length, 2); is('answers của lần xuất mới nhất có answers', box.answers.miss.verdict, 'not_enough');
TD.merge(box, TD.read(file([ses('b', '2026-11-01T00:00:00Z', [])], { exported_at: '2026-12-04T00:00:00Z', answers: ans('more_misses') }), '3')); is('answers mới hơn thắng', box.answers.miss.verdict, 'more_misses');
is('thứ tự buổi', TD.sorted(box).map(s => s.id), ['b', 'a', 'c']);

/* Buổi vắng mặt trong lần xuất mọi buổi */
const kho = { sessions: new Map(), answers: null }, day = d => '2026-12-0' + d + 'T00:00:00Z', put = (ids, d, a) => TD.merge(kho, TD.read(file(ids.map(i => ses(i, day(1), [stroke({})])), { exported_at: day(d), answers: a || null }), 'x')), gone = () => TD.gone(kho).map(s => s.id);
put(['a', 'b', 'c'], 2, ans('not_enough')); is('đủ buổi', gone(), []); put(['b', 'c'], 3, ans('not_enough')); is('vắng a', gone(), ['a']);
put(['d'], 4); is('buổi xuất sau không bị báo', gone(), ['a']); put(['b'], 5); is('xuất một buổi không báo gì thêm', gone(), ['a']);
kho.sessions.delete('a'); is('bỏ rồi thì thôi', gone(), []); put(['a'], 2); is('mở lại file cũ thì báo lại', gone(), ['a']);
const half = TD.read(file([ses('b', day(1), []), { session_id: 'z' }], { exported_at: day(6), answers: ans('x') }), 'x'); is('buổi hỏng trong file vẫn là có mặt', half.answers.ids, ['b', 'z']);
is('kho cũ chưa có danh sách buổi', TD.gone({ sessions: kho.sessions, answers: { at: 1 } }), []);

/* Của ai: mã khác nhau, hay không mã mà không trùng buổi nào, thì phải hỏi. Buổi vắng mặt chỉ nêu khi chắc cùng người */
const may = (who, ids, d, a) => TD.read(file(ids.map(i => ses(i, day(1), [stroke({})], who ? { player_id: who } : {})), { exported_at: day(d), answers: a ? ans('x') : null }), 'x'), nhà = (...files) => { const b = { sessions: new Map(), answers: null, same: [] }; files.forEach(f => TD.merge(b, f)); return b; }, vắng = b => TD.gone(b).map(s => s.id);
is('của ai: kho trống', [TD.stranger(nhà(), may('p', ['a'], 2)), TD.stranger(nhà(), may(null, ['a'], 2))], [null, null]);
is('của ai: cùng mã, khác mã', [TD.stranger(nhà(may('p', ['a'], 2)), may('p', ['b'], 3)), TD.stranger(nhà(may('p', ['a'], 2)), may('q', ['b'], 3)), TD.stranger(nhà(may('p', ['a'], 2)), may('q', ['a'], 3))], [null, 'code', 'code']);
is('của ai: không mã', [TD.stranger(nhà(may(null, ['a'], 2)), may(null, ['a', 'b'], 3)), TD.stranger(nhà(may(null, ['a'], 2)), may(null, ['b'], 3)), TD.stranger(nhà(may(null, ['a'], 2)), may('p', ['a', 'b'], 3)), TD.stranger(nhà(may('p', ['a'], 2)), may(null, ['b'], 3))], [null, 'blank', null, 'blank']);
{ const b = nhà(may('p', ['a'], 2)), f = may('q', ['b'], 3, true); TD.same(b, f); TD.merge(b, f); is('đã nói cùng một người thì nhớ', [TD.stranger(b, may('q', ['c'], 4)), TD.stranger(b, may('p', ['c'], 4)), TD.stranger(b, may('r', ['c'], 4))], [null, null, 'code']); is('khác mã thì không mời xoá', vắng(b), []); }
is('không mã, không trùng buổi: không mời xoá', vắng(nhà(may(null, ['a'], 2, true), may(null, ['b'], 3, true))), []); is('mở lại file sau vẫn không mời xoá', vắng(nhà(may(null, ['a'], 2, true), may(null, ['b'], 3, true), may(null, ['b'], 4, true))), []);
is('cùng mã: buổi đã xoá thì nêu', vắng(nhà(may('p', ['a', 'b'], 2, true), may('p', ['b'], 3, true))), ['a']);

/* Bộ đọc đổi: mở lại đúng file cũ cũng phải đọc lại */
{ const b = nhà(may(null, ['a'], 3)); b.sessions.get('a').reader = 1; is('bản đọc cũ được thay', cut(TD.merge(b, may(null, ['a'], 3))), [0, 1, 0]); b.sessions.get('a').reader = 1; is('file cũ hơn thì không', cut(TD.merge(b, may(null, ['a'], 2))), [0, 0, 1]); is('đúng bản thì để yên', cut(TD.merge(nhà(may(null, ['a'], 3)), may(null, ['a'], 3))), [0, 0, 1]); }

/* Số vô lý: bỏ buổi và nói vì sao, hoặc bỏ số ấy, không treo trang */
{ const at = '2026-12-01T00:00:00Z', f = TD.read(file([ses('a', at, [stroke({}), stroke({ t: 1e9 })]), ses('b', at, [], { duration_s: 1e12 }), ses('c', '9999-12-31T00:00:00Z', []), ses('d', at, Array(20001).fill(stroke({}))), { session_id: 'e' }]), 'x');
is('buổi bị bỏ và lý do', [f.sessions.map(s => [s.id, s.strokes.length, s.duration]), f.bad.map(b => [b.n, b.why]), f.skipped], [[['a', 1, 600]], [[2, 'long'], [3, 'date'], [4, 'many'], [5, 'broken']], { sessions: 4, strokes: 1 }]);
is('mọi buổi vô lý', code(file([ses('a', at, [], { duration_s: 1e12 })])), 'odd');
const v = look({ track: { step_s: 1e-9, from_s: 0, x: [1], y: [1] }, heart: { t: [1, 1e9], bpm: [90, 90] }, plays: [{ start_s: 1, end_s: 1e9 }], energy_kcal: 1e9, curve_step_s: 1e-9 }); is('số vô lý thành trống', [v.track, v.heart.t, v.plays, v.kcal, v.curveStep], [null, [1], [], null, .02]); }

/* Phép đếm, so với số tính tay */
is('trung vị, tứ phân vị', [.25, .5, .75].map(q => S.quantile([10, 20, 30, 40], q)), [17.5, 25, 32.5]); is('một số', S.quantile([7], .75), 7); is('rỗng', S.quantile([], .5), null);
is('Wilson 8/10', S.wilson(8, 10), [.490162, .943318]); is('Wilson 0/10', S.wilson(0, 10), [0, .277533]); is('Wilson 0/0', S.wilson(0, 0), null);
const many = (k, o) => Array.from({ length: k }, () => ({ outcome: o })), r = S.results([].concat(many(18, 'in'), many(7, 'net'), many(5, 'out'), many(4, 'unsure'), many(6, 'missing')));
is('tỉ lệ vào sân 18/30', [r.n, r.known, r.rate, r.clear], [40, 30, .6, true]); is('29 cú: chưa rõ', S.results(many(29, 'in')).clear, false);
is('dải trải bỏ ô trống', S.spread([null, 3, 1, 2]), { n: 3, q1: 1.5, mid: 2, q3: 2.5, lo: 1, hi: 3, clear: false });
is('chỗ đứng', [-.1, 0, .99, 1, 2, null].map(d => S.zone({ depth: d })), ['inside', 'near', 'near', 'mid', 'far', null]); is('chạy', [.99, 1, 2, null].map(S.movement), ['standing', 'between', 'running', null]);
is('gập nửa sân', [S.fold(-1, 2), S.fold(24.77, 2)], [[-1, 2], [-1, 8.97]]);
const tr = { step: .5, from: 0, x: [0, 1.5, NaN, 0], y: [0, 2, 0, 0] }, sp = S.speed(tr, 6); is('tốc độ chạy', [sp.v[1], sp.metres, isNaN(sp.v[2]) && isNaN(sp.v[3])], [5, 2.5, true]);
is('thấy người: 3 điểm x 0.5 s trên cả buổi 6 s', sp.seen, .25); is('điểm ngoài giờ của buổi không tính', S.speed(tr, 1).seen, 1); is('không biết buổi dài bao lâu', [S.speed(tr, null).seen, S.speed(tr, undefined).seen, S.speed(tr, 0).seen], [null, null, null]);
is('duration_s null: vẫn biết là trống', TD.read(file([ses('a', '2026-12-01T00:00:00Z', [stroke({ t: 9 })], { duration_s: null })]), 'x').sessions.map(s => [s.duration, s.recorded]), [[9, null]]);
const at = d => new Date(d + 'T12:00:00+07:00').getTime();
const cu = TD.read(file([ses('a', '2026-12-01T00:00:00Z', [[0, 10, null], [2, 20, 5], [4, 60, 7]].map((c, i) => stroke({ t: i, curve: c })))]), 'x').sessions[0]; cu.strokes.forEach(s => { s.s = cu; });
is('ngày của ô chọn ngày', [S.ymd(S.midnight('2026-12-01')), S.ymd(S.midnight('2026-12-31', 1)), S.ymd(S.midnight('2026-03-01', -1))], ['2026-12-01', '2027-01-01', '2026-02-28']);
const F = { from: at('2026-12-01'), to: null, drill: 'Rally', kinds: ['forehand'], outcomes: ['net'] };
is('lọc buổi', [S.inScope({ start: at('2026-12-02'), drill: 'Rally' }, F), S.inScope({ start: at('2026-11-02'), drill: 'Rally' }, F), S.inScope({ start: at('2026-12-02'), drill: null }, F)], [true, false, false]);
is('lọc cú', S.filter({ strokes: [{ kind: 'forehand', outcome: 'net' }, { kind: 'forehand', outcome: 'in' }, { kind: 'backhand', outcome: 'net' }] }, F).length, 1);
cu.drill = '=SUM(1), "x"'; is('CSV: dấu phẩy, ngoặc kép, công thức', S.csv(cu.strokes).split('\r\n')[1].slice(0, 48), 'a,2026-12-01T00:00:00.000Z,"\'=SUM(1), ""x""",e0,');

/* Hướng nhìn */
const flat = v => Array.from(v), zero = v => v.map(x => Math.abs(x) < 1e-6 ? 0 : x);
const see = (name, hand) => W.view(...W.VIEWS[name](hand)), at3 = [1, 2, 3];
is('nhìn từ sau lưng: phải là phải', see('behind')(...at3), [1, 3, 2]); is('từ bên phải: phía trước nằm bên phải hình', see('side', 'right')(...at3), [2, 3, -1]); is('từ bên trái', see('side', 'left')(...at3), [-2, 3, 1]); is('từ trên xuống', see('above')(...at3), [1, 2, -3]);

/* Đường cổ tay: giải nén, số đo, hướng nhìn, so với đáp án chung */
const wpack = (points, pull) => { let last = [0, 0, 0]; return Buffer.from(points.flatMap((p, k) => { const now = p.map(x => Math.round(x / .004)), step = now.map((x, c) => k ? x - last[c] : 0); last = now; return [...step.map(x => x & 255), Math.round((pull ? pull[k] : 0) / .2)]; })).toString('base64'); };
const wrists = (list, o) => { const s = TD.read(file([ses('w', '2026-12-01T00:00:00Z', list.map((q, t) => stroke(Object.assign({ t: t * 10, snap_s: 0 }, typeof q === 'object' && q ? q : { wrist: q }))), Object.assign({ wrist_from_s: -.6, wrist_step_s: .02 }, o))]), 'x').sessions[0]; s.strokes.forEach(q => { q.s = s; }); return s; };
const line = (dx, dy, dz) => Array.from({ length: 51 }, (_, k) => [dx, dy, dz].map(v => v * (k - 30))), hot = Array.from({ length: 51 }, (_, k) => k === 30 ? 20 : k === 29 || k === 31 ? 8 : 2);
const ws = wrists([wpack(line(0, .08, .06), hot), null, wpack(line(.02, .08, .06), hot), 'AAA']), w0 = W.path(ws.strokes[0]);
is('đường cổ tay: gốc ở lúc giật, mét', [w0.n, w0.zero, flat(w0.p.slice(90, 93)), flat(w0.p.slice(0, 3)), W.at(w0, .01).p], [51, 30, [0, 0, 0], [0, -2.4, -1.8], [0, .04, .03]]);
is('không có, hỏng', ws.strokes.map(q => W.has(q)), [true, false, true, false]);
is('số đo: 5 m/s, đi lên 36.87°, đoạn vào 2 m', (m => [m.speed, m.lift, m.way])(W.measure(w0)), [5, 36.869898, 2]);
is('gia tốc: lớn nhất quanh lúc giật, bỏ chỗ ở xa; không thấy giật thì lấy cả đường', [0, null].map(snap_s => +W.measure(W.path(wrists([{ wrist: wpack(line(0, .08, .06), hot.map((x, k) => k === 5 ? 40 : x)), snap_s }]).strokes[0])).pull.toFixed(1)), [20, 40]);
is('gia tốc từng cú: có trong CSV, không có đường thì trống', [ws.strokes.map(q => W.pull(q)).map(v => v && Math.round(v)), S.csv(ws.strokes).split('\r\n').slice(0, 3).map(r => r.split(',').pop())], [[20, null, 20, null], ['accel_g', '20', '']]);
is('màu đậm nhất ở chỗ giật, không phụ thuộc cú mạnh hay nhẹ', [W.heat(w0).indexOf(Math.max(...W.heat(w0))), Math.max(...W.heat(w0)), Math.max(...W.heat(W.path(wrists([wpack(line(0, .08, .06), hot.map(x => x / 2))]).strokes[0])))], [30, 1, 1]);
is('hai đường cách nhau, trung bình', [W.apart(w0, W.path(ws.strokes[2]))[0], W.mean([ws.strokes[0], ws.strokes[2]]).off[0], W.mean([ws.strokes[0], ws.strokes[2]]).count], [.6, .3, 2]);
is('nhìn đường cổ tay: phải là phải với cả hai tay', ['right', 'left'].map(hand => W.view(...W.VIEWS.behind(hand))(...at3).slice(0, 2)), [[1, 3], [1, 3]]);
is('file cũ, thiếu khuôn, Watch tay kia: không có đường', [wrists([null]).wrists, wrists([wpack(line(0, .1, 0))], { wrist_step_s: null }).wrists, wrists([wpack(line(0, .1, 0))], { measures_swing: false }).wrists], [null, null, null]);
const WF = shared('wrist'), GF = shared('groups');
is('đáp án chung: giải nén như Python', (u => [flat(u.p).map(x => +x.toFixed(4)), flat(u.pull).map(x => +x.toFixed(1))])(W.unpack(WF.pack.expected, 0)), [[0, 0, 0, 0, .508, -.008, .004, .508, -.008], [0, .2, 51]]);
is('đáp án chung: chỗ giật là chỗ nóng nhất, trong 0.02 giây', WF.cases.filter(c => c.expected.snap_s != null).map(c => { const q = W.path(wrists([c.expected.wrist]).strokes[0]), v = flat(W.heat(q)); return Math.abs(v.indexOf(Math.max(...v)) - q.zero) <= 1; }), WF.cases.filter(c => c.expected.snap_s != null).map(() => true));
const lefty = name => W.at(W.path(wrists([WF.cases.find(c => c.name === name).expected.wrist]).strokes[0]), -.2).p[0]; is('cú thuận của người thuận trái đi từ bên trái sang, của người thuận phải thì ngược lại', [lefty('a forehand') < -.05, lefty('the forehand of a left-handed player') > .05], [true, true]);
is('đáp án chung: nhóm cú', GF.cases.map(c => { let from = 0; const all = c.ends.map((to, i) => { const s = wrists(c.wrists.slice(from, to)); s.start += i * 864e5; s.id = 'g' + i; from = to; return s; }), k = TD.groups(all)[0], of = TD.groupOf(all); return [k.state, all.flatMap(s => s.strokes.map(q => (g => typeof g === 'string' ? null : g.letter)(of.get(q)))).join()]; }), GF.cases.map(c => [c.expected.state, c.expected.letters.join()]));
const hands = [['right', 1], ['left', -1]].map(([hand, side], i) => { const s = wrists(GF.cases[1].wrists.slice(0, 40), { racket_hand: hand }); s.id = hand; s.start += i; return s; }); is('nửa độ rộng của nửa giữa là số dương', TD.groups(hands).every(k => k.groups.every(g => ['speed', 'lift', 'way'].every(q => g.spread[q] > 0 && g.spread[q] < Math.abs(g.measure[q]) + 20))), true); is('hai tay không chung nhóm', TD.groups(hands).map(k => [k.hand, k.n, k.groups[0].id]).sort(), [['left', 40, 'left-forehand-A'], ['right', 40, 'right-forehand-A']]);
is('không thấy giật: để riêng, không gom', (k => [k.n, k.blind.length, k.groups[0].strokes.length + k.odd.length])(TD.groups([wrists(GF.cases[1].wrists.slice(0, 40).map((wrist, i) => ({ wrist, snap_s: i < 5 ? null : 0 })))])[0]), [40, 5, 35]);
const ramp = Array.from({ length: 101 }, (_, i) => 1000 + 20 * (i - 50)), into = (kind, snap_s) => W.turn(wrists([{ wrist: wpack(line(0, .08, .06)), curve: ramp, kind, snap_s }]).strokes[0]);
is('tốc độ xoay lúc vào bóng', [into('forehand', 0), into('overhead', 0), into('forehand', .02), into('forehand', null), into('forehand_volley', 0)], [950, 980, 970, null, null]);

/* So trong một nhóm: có khác thật thì thấy ở đúng chỗ, không có thì không nói */
const rough = (seed, low, late) => { const u = I.random(seed), z = () => u() + u() + u() - 1.5; return [...Array(12)].map((_, i) => { const own = [z(), z()].map(v => .02 * v), s = wrists([...Array(60)].map((_, j) => { const miss = u() < .4, a = .05 * z(), b = .05 * z(), old = late && j >= 40; return { outcome: miss ? 'net' : 'in', wrist: wpack(line(0, .08, .06).map((p, k) => { const t = (k - 30) * .02, f = Math.min(1, Math.abs(t) / .2); return [p[0] + f * (a + own[0]), p[1], p[2] + f * (b + own[1]) - (miss && low || old ? .1 * Math.exp(-.5 * ((t + .2) / .06) ** 2) * f : 0)]; })) }; })); s.id = 'r' + i; s.start += i * 864e5; s.drill = 'x'; return s; }); };
const same = rough(3, false), lower = rough(3, true), late = rough(4, false, true), every = l => l.flatMap(s => s.strokes);
is('cú hỏng đi thấp hơn 10 cm: thấy, đúng lúc, đúng hướng', (a => [a.grade, a.phase, Math.abs(a.at + .2) < .05, a.shift[2] < -.07 && a.shift[2] > -.12, a.lo < a.d && a.d < a.hi])(C.byResult(every(lower))), ['clear', 'into', true, true, true]);
is('không khác thì không nói', [C.byResult(every(same)).grade, C.byTime(every(same)).grade], ['none', 'none']); is('cuối buổi tay thấp hơn', (a => [a.grade, a.phase, a.shift[2] < -.07])(C.byTime(every(late))), ['clear', 'into', true]);
is('buổi này so với các buổi trước', [C.bySession(every(same), same[11]).verdict, C.bySession(every(same.slice(0, 11).concat(lower.slice(11).map(s => (s.strokes.forEach(q => { q.outcome = 'in'; }), s)))), same[1]).verdict], ['usual', 'not_enough']);

/* Phần trang tự tính (insight) */
is('Student hai phía', [I.tail(2.570582, 5), I.tail(12.7062, 1), I.critical(.05, 10), I.critical(.001, 12)], [.05, .05, 2.228139, 4.317791]);
const pool = I.pool([{ d: .1, w: 1 }, { d: .2, w: 1 }, { d: .3, w: 1 }, { d: 9, w: 0 }]); is('gộp ba buổi: như t một mẫu', [pool.d, pool.lo, pool.hi, pool.p, pool.sessions, pool.same], [.2, -.0484138, .4484138, .0741799, 3, 3]);
is('độ dốc trong từng nhóm', I.slope([{ g: 1, x: 0, y: 0 }, { g: 1, x: 1, y: 1 }, { g: 2, x: 5, y: 0 }, { g: 2, x: 7, y: 0 }, { g: 3, x: 1, y: 1 }]), { d: .2, w: 2.5, n: 4 }); is('x không đổi: không nói gì', I.slope([{ g: 1, x: 2, y: 0 }, { g: 1, x: 2, y: 1 }]).w, 0);
is('độ dốc sau khi trừ phần theo giờ', [I.slope([[0, 0, 0], [1, 1, 1], [2, 0, 2], [3, 1, 3]].map(([t, z, y]) => ({ g: 0, x: t + z, y, by: [t] }))).d, I.slope([[0, 0, 0], [1, 1, 2], [2, 0, 2], [3, 1, 4]].map(([t, z, y]) => ({ g: 0, x: z, y, by: [t] }))).d, I.slope([{ g: 0, x: 0, y: 0, by: [null] }, { g: 0, x: 1, y: 1, by: [null] }]).d], [0, 1, 1]);
is('khoảng của tỉ lệ không hỏng khi số cú vào làm tròn vượt số cú', [S.wilson(52, 50), S.wilson(-1, 50)], [S.wilson(50, 50), S.wilson(0, 50)]);
is('BQ6 khớp đáp án chung', shared('unusual').cases.map(c => I.unusual(c.value, c.noise, c.history).verdict), shared('unusual').cases.map(c => c.expected));
const row = (id, day, list, o) => { const s = TD.read(file([ses(id, day, list.map(l => stroke(l)), o)]), 'x').sessions[0]; s.strokes.forEach(q => { q.s = s; }); return s; }, times = (n, gap, out) => Array.from({ length: n }, (_, i) => ({ t: i * gap, outcome: out(i) }));
const play = row('p', '2026-12-01T00:00:00Z', [[0, 'in'], [3, 'in'], [6, 'net'], [9, 'in'], [20, 'in'], [25, 'in'], [30.1, 'out']].map(([t, outcome]) => ({ t, outcome })));
is('pha: cách quá 5 giây hoặc vừa hỏng thì sang pha mới', I.rallies(play).map(r => [r.strokes.length, r.end]), [[3, 'net'], [1, null], [2, null], [1, 'out']]);
is('bóng mớm: hỏng xong có bóng ngay', [I.fed(row('f', '2026-12-01T00:00:00Z', times(40, 3, i => i % 3 ? 'in' : 'net'))), I.fed(row('f', '2026-12-01T00:00:00Z', times(40, 9, i => i % 3 ? 'in' : 'net'))), I.fed(play)], [true, false, null]);
is('buổi mớm bóng: chỉ cắt theo giờ', I.rallies(row('f', '2026-12-01T00:00:00Z', times(40, 3, i => i % 3 ? 'in' : 'net'))).length, 1);
const ys = Array.from({ length: 40 }, (_, i) => i % 8 < 6 ? 5 : 9), moved = row('m', '2026-12-01T00:00:00Z', times(80, 4, () => 'in'), { track: { step_s: 2, from_s: 0, x: Array(160).fill(-1), y: Array.from({ length: 160 }, (_, i) => i % 2 ? ys[(i - 1) / 2 % 40] : 2) } }), home = I.home([moved]);
is('chỗ hay đứng chờ: trung vị ở nửa chừng hai cú', home, [-1, 5]); is('về kịp trong 1.5 m', [I.recoveries(moved, home).length, I.recoveries(moved, home).filter(q => q.back).length], [79, 60]);
is('nửa sân xa: không dùng', I.recoveries(Object.assign({}, moved, { track: Object.assign({}, moved.track, { x: moved.track.x.map(() => 20) }) }), home), []);
const dated = (i, share) => row('d' + i, new Date(Date.UTC(2026, 0, 1 + i * 6)).toISOString(), times(40, 9, k => k < 40 * share ? 'in' : 'net')), year = [...Array(12)].map((_, i) => dated(i, i < 7 ? .5 + .05 * (i % 2) : .8 + .05 * (i % 2)));
const mon = I.ask('month', year); is('tháng này so với trước: 0.83 trừ 0.521, mỗi buổi kéo về mức chung bằng năm cú', [mon.now, mon.before, mon.raw, mon.d, mon.grade], [5, 7, .83 - 3.65 / 7, (.83 - 3.65 / 7) * 40 / 45, 'hint']);
const hist = I.history(year[11], year); is('một buổi so với các buổi trước', [hist[0].id, hist[0].past.length, hist[0].above, hist[0].now.value, hist[1].verdict], ['in', 11, 9, .85, 'usual']); is('dưới 10 buổi trước: chưa nói', I.history(year[9], year)[0].verdict, 'not_enough');
is('dưới 30 cú: không so', I.history(play, [play]).filter(h => h.verdict !== 'thin'), []);
const level = (i, share) => row('v' + i, new Date(Date.UTC(2026, 0, 1 + i * 6)).toISOString(), times(40, 9, k => k < 40 * share ? 'in' : 'net')), calm = [...Array(12)].map((_, i) => level(i, i < 11 ? .5 + .05 * (i % 2) : .65)), low = calm.slice(0, 11).concat(level(11, .4));
is('cao nhất, thấp nhất tới nay mà còn trong khoảng thường gặp', [calm, low].map(q => { const h = I.history(q[11], q)[0]; return [h.verdict, h.above]; }), [['best', 11], ['worst', 0]]);
const sure = [...Array(12)].map((_, i) => level(i, i < 11 ? [.7, .8, .85][i % 3] : 1)); is('người vào sân nhiều vẫn được báo tốt hơn: mốc trên dưới 100%', (h => [h.verdict, h.high < 1])(I.history(sure[11], sure)[0]), ['better', true]);

/* Lời khuyên: như Python, dùng chung với iPhone (fixtures/advice.json) */
const advice = shared('advice'), told = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : Array.isArray(b) ? Array.isArray(a) && a.length === b.length && b.every((x, i) => told(a[i], x)) : a && b && typeof a === 'object' ? Object.keys(b).every(k => told(a[k], b[k])) : a === b;
is('vùng đứng khớp đáp án chung', advice.zones.map(z => S.zone({ depth: z.depth_m })), advice.zones.map(z => z.expected));
advice.cases.forEach(c => {
  const ids = {}, of = new Map(), can = new Set(), ss = c.sessions.map((q, i) => { const s = { id: 's' + i, hand: q.hand }; s.strokes = q.id.map((id, j) => { const w = q.way[j], o = { s, i: j, id, t: q.t[j], kind: q.kind[j], depth: q.depth_m[j], run: q.run_mps[j], outcome: q.outcome[j] || 'missing', filmed: q.filmed ? q.filmed[j] : undefined, marked: q.marked[j] }; if (q.can_watch[j]) can.add(o); of.set(o, w === 'odd' ? w : w ? ids[w] || (ids[w] = { id: w }) : null); return o; }); return s; });
  const ways = { of, split: s => { const w = of.get(s); return w && w.id ? w : null; } }, A = TD.advice, lost = A.lost(ss, ways), last = ss[ss.length - 1], next = A.next(lost), flat = q => q && Object.assign({}, q, { way: q.way && q.way.id }), want = c.expected;
  const got = { lost: Object.assign({}, lost, { top: flat(lost.top) }), next: flat(next), review: A.review(last, lost, ss, s => can.has(s), ways).map(r => [r.s.id, r.reason]), rates: A.rates(last) };
  is('lời khuyên, ' + c.name, Object.keys(want).filter(k => !told(got[k], want[k])), []);
});

/* Chạy thì hỏng, về cuối đuối dần, vùng đứng: như Python, dùng chung với iPhone (fixtures/questions.json). Từ ca thứ hai file chỉ ghi cột khác ca đầu. Nhóm cú và tốc độ lúc vào bóng lấy từ cột của ca; nhóm cú có đáp án riêng ở groups.json. */
const realWays = TD.ways, realTurn = W.turn, alike = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) : Array.isArray(b) ? Array.isArray(a) && a.length === b.length && b.every((x, i) => alike(a[i], x)) : b && typeof b === 'object' ? !!a && Object.keys(b).every(k => alike(a[k], b[k])) : (a ?? null) === b;
const mark = (at, a, b) => Object.keys(b).filter(k => !alike(a[k], b[k])).map(k => at + '.' + k);
shared('questions').cases.forEach((c, _, cases) => {
  const of = new Map(), turns = new Map(), made = new Map(), states = new Map(c.states.map(k => [k.hand + k.kind, k])), group = (hand, kind, letter) => { const id = hand + '-' + kind + '-' + letter; if (!made.has(id)) made.set(id, { id, letter, hand, kind }); return made.get(id); };
  const list = c.sessions.map((q, n) => { q = Object.assign({}, cases[0].sessions[n], q); const s = { id: String(n + 10), start: q.started_at_ms, hand: q.hand, drill: q.drill, swing: true }; s.strokes = q.t.map((t, i) => { const k = { s, i, t, kind: q.kind[i], outcome: q.outcome[i] || 'missing', filmed: q.filmed[i], depth: q.depth_m[i], y: q.depth_m[i] == null ? null : 5, run: q.run_mps[i] }, g = q.group[i]; if (g) of.set(k, g === 'odd' || g === 'blind' ? g : group(q.hand, k.kind, g)); turns.set(k, q.turn_dps[i]); return k; }); return s; });
  const state = g => states.get(g.hand + g.kind)?.state, named = (k, yes) => { const g = of.get(k); return g && g.id && yes(state(g)) ? g : null; }, kinds = c.states.map(k => ({ hand: k.hand, kind: k.kind, state: k.state, groups: [group(k.hand, k.kind, k.usual)] })), ORDER = ['none', 'unsure', 'few', 'one', 'split'];
  TD.ways = () => ({ kinds, of, split: k => named(k, x => x === 'split'), way: k => named(k, x => x !== 'few'), stratum: k => { const g = of.get(k); return I.hand(k) + k.kind + (g ? g.letter || g : ''); },
    state: (kind, hand) => kinds.filter(k => k.kind === kind && (!hand || k.hand === hand)).reduce((a, k) => a == null || ORDER.indexOf(k.state) < ORDER.indexOf(a) ? k.state : a, null) || 'none' }); W.turn = k => turns.get(k);
  const run = I.ask('chase', list, {}), late = I.ask('tired', list, {}), spots = I.spots(list); TD.ways = realWays; W.turn = realTurn;
  const e = c.expected, wrong = mark('chase', Object.assign({}, run, run.plot, { n: run.n }), e.chase).concat(mark('tired', Object.assign({}, late, late.plot, { n: late.n, tests: late.tests || 0 }), e.tired));
  if (spots.length !== e.places.length) wrong.push('places'); e.places.forEach(p => { const k = spots.find(q => q.hand === p.hand && q.kind === p.kind); if (!k || k.why !== p.why) wrong.push('places ' + p.hand + ' ' + p.kind + ' why'); p.zones.forEach((z, i) => { if (!k || !alike(k.zones[i], z)) wrong.push('places ' + p.hand + ' ' + p.kind + ' ' + z.zone); }); });
  is('đáp án chung, ' + c.name, wrong, []);
});

/* Sửa cú ở trang: phủ lên buổi mà không đổi buổi gốc */
const EX = TD.edits, orig = TD.row(ses('e', '2026-12-01T00:00:00Z', [stroke({ id: 'a', t: 1 }), stroke({ id: 'b', t: 2, outcome: 'net', kind: 'backhand', corrected: true }), stroke({ id: 'c', t: 3, model_kind: null, corrected: true, outcome: null }), stroke({ id: 'd', t: 3.2, model_kind: 'none', corrected: true })]), 1);
const mend = (id, field, value, t) => ({ session_id: 'e', stroke_id: id, field, value, t_s: t ?? 0 }), copyOf = JSON.stringify(orig), seenOf = (...list) => EX.lay(orig, list).strokes.map(s => [s.kind, s.outcome, s.corrected]), plain = seenOf(), swap = (i, v) => plain.map((s, j) => j === i ? v : s);
is('sửa kết quả', seenOf(mend('a', 'outcome', 'out')), swap(0, ['forehand', 'out', false])); is('bỏ kết quả', seenOf(mend('b', 'outcome', null)), swap(1, ['backhand', 'missing', true])); is('sửa loại', seenOf(mend('a', 'kind', 'overhead')), swap(0, ['overhead', 'in', true]));
is('về loại app đoán', seenOf(mend('b', 'kind', null)), swap(1, ['forehand', 'net', false])); is('cú tự thêm, cú app không coi là cú đánh: không có loại nào để về', [seenOf(mend('c', 'kind', null)), seenOf(mend('d', 'kind', null))], [plain, plain]);
is('trường lạ, giá trị lạ: để yên', seenOf(mend('a', 'depth', 'far'), mend('a', 'kind', 'none'), mend('a', 'kind', 'unknown'), mend('a', 'outcome', 'let')), plain);
is('mã cú đổi: tìm theo giờ, dưới 0.25 giây; cú có bản sửa gọi đúng mã thì không nhận thêm', [seenOf(mend('x', 'outcome', 'out', 1.2)), seenOf(mend('x', 'outcome', 'out', 1.25)), seenOf(mend('c', 'outcome', 'in', 3), mend('x', 'outcome', 'out', 3.05))], [swap(0, ['forehand', 'out', false]), plain, plain.map((s, j) => j === 2 ? ['forehand', 'in', true] : j === 3 ? ['forehand', 'out', true] : s)]);
is('buổi gốc còn nguyên', JSON.stringify(orig), copyOf); const twice = EX.lay(orig, [mend('a', 'outcome', 'out'), mend('a', 'kind', 'backhand')]), inRate = s => S.results(s.strokes);
is('đếm cú khác buổi gốc; sửa thành đúng như cũ thì không tính', [twice.edited, EX.lay(orig, [mend('a', 'outcome', 'in')]).edited, EX.lay(orig, [mend('a', 'outcome', 'in')]).strokes[0].was], [1, 0, undefined]); is('tỉ lệ vào sân đổi đúng một cú', [inRate(orig).in - inRate(twice).in, inRate(orig).known - inRate(twice).known], [1, 0]);
is('mỗi lần phủ là một khoá mới cho kết quả đã tính', EX.lay(orig, []).rev !== EX.lay(orig, []).rev, true);
is('was lấy từ buổi gốc, không từ bản đã phủ', [EX.row('e', twice.strokes[0].was, 'outcome', 'net'), EX.row('e', orig.strokes[2], 'outcome', 'in').was], [{ session_id: 'e', stroke_id: 'a', field: 'outcome', value: 'net', was: 'in', t_s: 1 }, null]); is('Undo trả về như buổi gốc', [EX.back(twice.strokes[0]), EX.back(EX.lay(orig, [mend('b', 'kind', null), mend('b', 'outcome', null)]).strokes[1])], [[['kind', null], ['outcome', 'in']], [['kind', 'backhand'], ['outcome', 'net']]]);

/* Tám câu */
const N = 24, face = (seed, chance, more) => { const u = I.random(seed), z = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(6.283185 * u()); return [...Array(N)].map((_, i) => { const s = { id: 'q' + i, hand: 'right', start: Date.UTC(2026, 0, 1 + 3 * i), drill: i % 3 === 2 ? 'Match' : 'Rally', swing: true, strokes: [], track: null }; let t = 0;
  for (let j = 0; j < 90; j++) { const q = { s, i: j, t, kind: 'forehand', depth: 1 + .5 * z(), y: 5, run: u() < .5 ? .5 : 2.5, z: z(), snap: 0, height: 0 }; q.way = u() < (more && more.share ? more.share(q, i) : .25) ? 'B' : 'A'; q.turn = (q.way === 'B' ? 600 : 1000) * Math.exp(.12 * q.z + (more && more.soft ? more.soft(i) : 0)); q.outcome = u() < chance(q, i) ? 'net' : 'in'; s.strokes.push(q); t += 16; } return s; }); };
const kept = { groups: TD.groups, groupOf: TD.groupOf, turn: W.turn, path: W.path, measure: W.measure }; let clearCut = 'split';
const lettersOf = new WeakMap(); TD.groups = ss => { if (!lettersOf.has(ss)) lettersOf.set(ss, [{ hand: 'right', kind: 'forehand', state: clearCut, n: 90 * N, odd: [], blind: [], groups: ['A', 'B'].map(l => ({ id: 'right-forehand-' + l, letter: l, hand: 'right', kind: 'forehand', name: [], strokes: ss.flatMap(s => s.strokes.filter(q => q.way === l)) })) }]); return lettersOf.get(ss); };
TD.groupOf = ss => new Map(TD.groups(ss)[0].groups.flatMap(g => g.strokes.map(q => [q, g]))); W.turn = q => q.turn; W.path = q => q; W.measure = q => ({ speed: q.turn / 120, lift: 10 + q.z, way: 1 + .1 * q.z });
const asks = (id, ss, o) => { const a = I.ask(id, ss, o); return [a.grade, a.d == null ? 0 : Math.sign(a.d)]; };
const cutter = face(1, q => q.way === 'B' ? .12 : .32); is('kiểu cắt nhẹ ít hỏng: thấy ở câu kiểu, không đổ cho sức vung', [asks('ways', cutter)[0], I.ask('ways', cutter).top.way.letter, asks('power', cutter)[0]], ['clear', 'B', 'none']);
is('đánh thêm cú cắt tháng này: không phải khá lên', (a => [a.grade, a.mix > .03, Math.abs(a.d) < .05])(I.ask('month', face(2, q => q.way === 'B' ? .1 : .35, { share: (q, i) => i >= 14 ? .55 : .15 }))), ['none', true, true]);
is('vung nhẹ đi tháng này nên đỡ hỏng: phần ấy tách riêng', (a => [a.grade, a.effort > .04, a.softer.hi < 0])(I.ask('month', face(3, (q, i) => 1 / (1 + Math.exp(1.1 - .7 * (q.z - (i >= 14 ? 1.2 : 0)))), { soft: i => i >= 14 ? -.144 : 0 }))), ['none', true, true]);
const parts = a => [a.parts.style.grade === 'none', a.parts.same.grade === 'none'];
is('chạy: hỏng vì đổi kiểu', parts(I.ask('chase', face(4, q => q.way === 'B' ? .5 : .15, { share: q => q.run > 2 ? .6 : .1 }))), [false, true]); is('chạy: cùng kiểu vẫn hỏng hơn', parts(I.ask('chase', face(5, q => q.run > 2 ? .45 : .2))), [true, false]);
const apart = k => I.ask('chase', face(8, () => .3, { share: (q, i) => i < k ? .5 : q.run > 2 ? 1 : 0 })); is('cùng một kiểu ở cả hai bên chỉ có ở hai buổi thì không chia đôi, ba buổi thì chia', [2, 3].map(k => (a => [a.grade !== 'few', a.parts && a.parts.same.sessions])(apart(k))), [[true, null], [true, 3]]);
is('khoảng vượt ±1 thì bỏ cả hai đầu, mức chắc như cũ', [[-.2, .9], [-1.01, .5], [.1, 1.01], [-1, 1]].map(([lo, hi]) => { const r = I.bounded({ d: .1, lo, hi, p: .2 }); return [r.lo, r.hi, r.p]; }).concat([(r => [r.lo, r.hi, r.p])(I.bounded({ d: .1, lo: -.4, hi: .2, p: .2 }, 2.8))]), [[-.2, .9, .2], [null, null, .2], [null, null, .2], [-1, 1, .2], [null, null, .2]]);
is('vung nhẹ dần trong buổi', (a => [a.grade !== 'none', a.measure, a.d < 0])(I.ask('tired', (ss => { ss.forEach(s => s.strokes.forEach(q => { q.turn *= Math.exp(-.05 * q.t / 600); })); return ss; })(face(6, () => .25)))), [true, 'turn', true]);
const since = Date.UTC(2026, 0, 1 + 3 * 12), fixed = where => I.ask('change', face(7, () => .25, { share: (q, i) => i >= 12 && where(i) ? .05 : .4 }), { change: { since } });
is('cú đang sửa: tập đổi, trận giữ được hay không', [fixed(() => true), fixed(i => i % 3 !== 2)].map(a => [a.grade !== 'none', a.measure.id, a.held]), [[true, 'share', true], [true, 'share', false]]); is('chưa chọn ngày: hỏi ngày, vẫn đưa số đo', (a => [a.why, a.early, a.plot.measures.length > 3])(I.ask('change', cutter)), ['since', true, true]);
clearCut = 'unsure'; is('kiểu chưa tách rõ: không bao giờ là đủ chắc, và nói ra', (a => [a.grade, a.mixed])(I.ask('ways', face(1, q => q.way === 'B' ? .12 : .32))), ['hint', 'unsure']);
clearCut = 'few'; is('chưa đủ cú để biết kiểu: không so sức vung', I.ask('power', face(1, q => q.way === 'B' ? .12 : .32)).why, 'ways'); Object.assign(TD, { groups: kept.groups, groupOf: kept.groupOf }); Object.assign(W, { turn: kept.turn, path: kept.path, measure: kept.measure });
is('chưa có kết quả thì câu không cần kết quả đứng trước', I.order({ lost: { grade: 'few' }, change: { early: true }, ways: { early: true } }).slice(0, 3), ['ways', 'change', 'lost']);
is('có đường cổ tay mà chưa ghi kết quả: báo thiếu kết quả', [wrists([wpack(line(0, .08, .06))]), wrists([null])].map(s => { s.strokes.forEach(q => { q.s = s; q.outcome = 'missing'; }); return I.ask('path', [s]).why; }), ['results', 'wrist']);
is('thiếu dữ liệu: nói thiếu gì, không đoán', I.ASK.map(id => { const a = I.ask(id, [play]); return [a.grade, a.why != null]; }), I.ASK.map(() => ['few', true]));
is('không buổi nào', I.ASK.map(id => I.ask(id, []).grade), I.ASK.map(() => 'few'));

/* File mẫu của trang: đọc hết, số cú khớp với đếm thẳng trên JSON */
const raw = fs.readFileSync(root + 'data/tennis-dashboard-sample.json', 'utf8'), J = JSON.parse(raw), D = TD.read(raw, 's'), all = D.sessions.flatMap(s => s.strokes), J2 = J.sessions.flatMap(s => s.strokes);
is('mẫu: không bỏ gì', D.skipped, { sessions: 0, strokes: 0 }); is('mẫu: buổi, cú', [D.sessions.length, all.length], [J.sessions.length, J2.length]); is('mẫu: có answers và là dữ liệu dựng sẵn', [!!D.answers, D.synthetic], [true, true]);
is('mẫu: vào sân', S.results(all).in, J2.filter(s => s.outcome === 'in').length); is('mẫu: có vị trí', all.filter(s => s.x != null).length, J2.filter(s => s.x != null).length);
is('mẫu: phần thời gian thấy người', D.sessions.map(s => s.track && S.speed(s.track, s.recorded).seen), J.sessions.map(s => s.track && s.track.x.filter((x, i) => x != null && s.track.from_s + i * s.track.step_s < s.duration_s).length * s.track.step_s / s.duration_s));
D.sessions.forEach(s => s.strokes.forEach(q => { q.s = s; })); const said = () => JSON.stringify(I.ASK.map(id => { const a = I.ask(id, D.sessions); return [id, a.grade, a.p]; })); is('mẫu: mở lại vẫn cùng câu trả lời', said(), said());
const s0 = D.sessions[0]; is('mẫu: đường cong giữ nguyên', Array.from(s0.curves.v.subarray(0, 101)), J.sessions[0].strokes[0].curve.map(v => v == null ? -1 : v));

/* Cùng bộ mẫu, làm hỏng từng thứ một: câu trả lời phải nói đúng thiếu gì, và chỉ đếm cú có góp vào phép so */
const changed = edit => { const d = JSON.parse(raw); edit(d); const list = TD.read(JSON.stringify(d), 'm').sessions; list.forEach(s => s.strokes.forEach(q => { q.s = s; })); return list; }, sum = (list, key) => list.reduce((a, q) => a + q[key], 0);
const month30 = { change: { since: D.sessions[D.sessions.length - 1].start - 30 * 864e5 } }, reasons = (list, o) => ['lost', 'ways', 'change', 'chase', 'month', 'power', 'tired'].map(id => I.ask(id, list, o).why);
const usedWays = I.ask('ways', D.sessions), usedChange = I.ask('change', D.sessions, month30), topPoints = usedChange.plot.measures[0].points.filter(q => q.context === 'practice' && usedChange.plot.measures[0].points.some(x => x.context === 'practice' && x.block === q.block && x.late !== q.late));
is('dựa trên N cú: chỉ loại cú đem so', usedWays.n <= sum(usedWays.plot.kinds.filter(k => k.kind === usedWays.top.kind)[0].ways.map(w => ({ n: w.known.length })), 'n'), true); is('dựa trên N cú: chỉ buổi tập cùng bài có đủ hai bên', [usedChange.n, usedChange.sessions], [sum(topPoints, 'n'), topPoints.length]);
const older = changed(d => { const old = JSON.parse(JSON.stringify(d.sessions)); old.forEach(q => { q.session_id = 'o' + q.session_id; q.started_at = new Date(Date.parse(q.started_at) - 200 * 864e5).toISOString(); }); d.sessions = old.concat(d.sessions); });
is('dựa trên N cú: tháng này không đếm cú trước 120 ngày', [I.ask('month', older).n, I.ask('month', older).sessions], [I.ask('month', D.sessions).n, I.ask('month', D.sessions).sessions]);
is('chỗ đứng và lời khuyên dùng cùng các buổi', sum(I.spots(older), 'n'), sum(TD.advice.recent(older).map(q => ({ n: I.known(q).filter(k => (k.kind === 'forehand' || k.kind === 'backhand') && k.depth != null && k.y != null).length })), 'n'));
const drop = part => { const u = I.random(9); return changed(d => d.sessions.forEach(q => q.strokes.forEach(k => { if (k.outcome === 'in' && u() < part) k.outcome = null; }))); }, partly = drop(.5);
is('chấm dở: nói là chấm dở, không ghi tỉ lệ', [reasons(partly, month30), I.spots(partly).every(k => k.why === 'scored' && k.rate === null && k.cells.every(c => c.rate === null && !c.bold))], [['scored', 'scored', null, 'scored', 'scored', 'scored', null], true]);
const someHalf = (half, full) => { const u = I.random(9); return changed(d => { d.sessions = d.sessions.slice(0, half + full); d.sessions.forEach((q, i) => i < half && q.strokes.forEach(k => { if (k.outcome === 'in' && u() < .9) k.outcome = null; })); }); };
is('chấm dở: chỉ khi không ít hơn số buổi chấm đủ', [[3, 2], [3, 3], [3, 8], [2, 0]].map(([h, f]) => I.halfScored(someHalf(h, f), TD.KINDS)), [true, true, false, false]);
is('lời khuyên đã nói tới loại cú nào thì hình có tỉ lệ của loại ấy', [0, .05, .1, .15, .2, .25, .3, .4].map(drop).filter(list => { const a = TD.advice.lost(list); return (a.grade === 'clear' || a.grade === 'hint') && I.spots(list).some(k => k.kind === a.top.kind && k.why); }).length, 0);
const unnamed = changed(d => d.sessions.forEach(q => { q.drill = null; })); is('không đặt tên bài: bảo đặt tên', ['change', 'month', 'tired'].map(id => I.ask(id, unnamed, month30).why), ['drill', 'drill', 'drill']);
const huge = changed(d => { const q = d.sessions[d.sessions.length - 1], list = Array.from({ length: 1501 }, (_, i) => Object.assign({}, q.strokes[i % q.strokes.length], { id: 'x' + i, t: i * 5, wrist: null, snap_s: null })); d.sessions = [Object.assign(q, { strokes: list, duration_s: 7600 })]; }); is('buổi trên 1500 cú: không bảo cập nhật app', ['ways', 'change', 'power'].map(id => I.ask(id, huge, month30).why), ['long', 'long', 'long']);
const twoHands = changed(d => d.sessions.forEach((q, i) => { if (i % 2) q.racket_hand = q.watch_wrist = 'left'; })), rowsOf = I.ask('month', twoHands).plot.rows;
is('hai tay: không gộp, và biết phải ghi tay', [I.ask('month', twoHands).hands, I.ask('month', D.sessions).hands, rowsOf.every(r => r.points.every(q => q.session.hand === r.hand)), I.spots(twoHands).map(k => k.hand + ' ' + k.kind)], [true, false, true, ['right forehand', 'right backhand', 'left forehand', 'left backhand']]);
const silent = changed(d => d.sessions.forEach(q => q.strokes.forEach(k => { k.outcome = null; }))); is('chưa chấm kết quả vẫn so được đường cổ tay', (list => list.some(r => r.id === 'path') && !list.some(r => r.id === 'in'))(I.unlike(silent.filter(q => q.drill === 'Thuận tay chéo sân').pop(), silent).rows), true);
is('sửa cú: một bên dưới sáu buổi thì chỉ là gợi ý; vào trận có mức riêng', [usedChange.plot.measures[0].thin, usedChange.p < I.CLEAR, usedChange.grade, usedChange.held, usedChange.match.grade], [true, true, 'hint', false, 'hint']);

/* Hai bộ mẫu: đúng như thiết kế */
const count = list => list.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {}), sizeOf = name => fs.statSync(root + 'data/tennis-dashboard-' + name + '.json').size, wrong = (list, bad) => list.filter(bad).length;
const last30 = { change: { since: D.sessions[D.sessions.length - 1].start - 30 * 864e5 }, trials: D.answers.trials }, held = I.ask('change', D.sessions, last30);
is('mẫu dựng sẵn: mức của tám câu', I.ASK.map(id => id + ' ' + I.ask(id, D.sessions, last30).grade), ['lost clear', 'ways hint', 'change hint', 'chase hint', 'month hint', 'trial clear', 'power none', 'tired none']); is('mẫu dựng sẵn: tập đã đổi, trận thì chưa', [held.measure.id, held.held], ['share', false]);
{ const best = TD.advice.next(I.ask('lost', D.sessions)), first = D.sessions.findIndex((s, i) => TD.advice.next(TD.advice.lost(D.sessions.slice(0, i + 1))).do === 'cell'), t = I.ask('trial', D.sessions, last30), mine = D.sessions.filter(s => (s.blocks || []).some(b => b.trial === t.trial.id)), deep = arm => S.quantile(mine.flatMap(s => s.blocks.filter(b => b.trial === t.trial.id && b.arm === arm).flatMap(b => s.strokes.filter(q => q.t >= b.from && q.t <= b.to && q.depth != null).map(q => q.depth))), .5);
is('mẫu dựng sẵn: phiên thử là đúng lời khuyên, bắt đầu sau khi lời khuyên hiện ra, cách mới đứng gần vạch hơn nửa mét', [best.try, t.trial.title, t.trial.verdict, t.trial.done, D.sessions.indexOf(mine[0]) > first, deep('old') - deep('new') > .5], ['closer', 'Đứng gần vạch hơn', 'works', 30, true, true]); }
/* Chỉ tính ở các mốc: đã qua mốc thì buổi mới không làm đổi câu trả lời, và trước mốc đầu thì chưa kết luận */
{ const marks = list => { const l = I.looked(list.map((n, i) => ({ n, start: i })), s => s.n); return [l.at, l.have, l.next, l.sessions.length, l.until]; };
is('mốc 240, 480, 960, rồi thêm 960; cần ba buổi', [[], [100, 100], [300, 300], [100, 100, 100], [100, 100, 100, 100], Array(5).fill(100), Array(11).fill(100), Array(30).fill(100)].map(marks), [[0, 0, 240, 0, null], [0, 200, 240, 2, null], [0, 600, 240, 2, null], [300, 300, 480, 3, 2], [300, 400, 480, 3, 2], [500, 500, 960, 5, 4], [1000, 1100, 1920, 10, 9], [2900, 3000, 3840, 29, 28]]);
const by = n => { const a = I.ask('lost', D.sessions.slice(0, n)); return [a.grade, a.top && a.top.key, a.d && Math.round(a.d * 100), a.look.at]; }, runs = [...Array(D.sessions.length)].map((_, i) => by(i + 1)).filter(a => a[0] === 'clear' || a[0] === 'hint'), ats = [...new Set(runs.map(a => a[3]))];
is('mẫu: lời khuyên chỉ đổi ở mốc, không bị rút lại giữa hai mốc', [ats.length, ats.every(at => new Set(runs.filter(a => a[3] === at).map(a => JSON.stringify(a))).size === 1)], [2, true]);
const early = I.ask('lost', D.sessions.slice(0, 7)); is('chưa đủ cú khác với không có gì khác', [early.grade, early.why, early.need, TD.advice.next(early).do, I.waits({ grade: 'none' }, { at: 960, have: 960 })], ['few', 'strokes', 960 - early.look.have, 'record', false]); }
is('mẫu dựng sẵn: ô hay hỏng nhất có viền đậm', I.spots(D.sessions).flatMap(k => k.cells.filter(c => c.bold && c.d > 0).map(c => k.kind + ' ' + c.zone)).every(c => c === 'backhand mid'), true);
const lost = I.ask('lost', D.sessions).top, bent = I.ask('path', D.sessions); is('mẫu dựng sẵn: đúng chỗ đã cài', [lost.kind, lost.zone, bent.kind, Math.abs(bent.at + .12) < .05, bent.shift[2] < 0, bent.d > .03 && bent.d < .09], ['backhand', 'mid', 'forehand', true, true, true]);
const worst = I.ask('lost', D.sessions), cell = worst.plot.total; is('chỗ hỏng nhất: con số nói ra nhỏ hơn số thô, nằm trong khoảng', [worst.d < lost.rate - (cell.k - lost.k) / (cell.n - lost.n), worst.lo <= worst.d && worst.d < worst.hi, bent.lo < bent.d && bent.d < bent.hi], [true, true, true]);
is('mẫu dựng sẵn: các bài', count(D.sessions.map(s => s.drill || 'none')), { 'Thuận tay chéo sân': 17, 'Đấu tập': 8, 'Bóng mớm': 2, 'Giao bóng': 3, none: 2 }); is('mẫu dựng sẵn: Watch tay kia, không cần Watch', [D.sessions.filter(s => s.strokes.length && !s.wrists).length, D.sessions.filter(TD.filmOnly).length], [1, 1]);
is('mẫu dựng sẵn: hai kiểu thuận tay, hai kiểu trái tay, giao bóng một kiểu', TD.groups(D.sessions).filter(k => k.n > 200).map(k => [k.kind, k.state, k.groups.length]), [['forehand', 'split', 2], ['backhand', 'split', 2], ['overhead', 'one', 1]]);
is('mẫu dựng sẵn: bóng mớm; một buổi có dưới mười cú hỏng nên chưa biết', D.sessions.filter(s => s.drill === 'Bóng mớm').map(I.fed), [true, null]); is('mẫu dựng sẵn: không bài nào khác bị coi là bóng mớm', D.sessions.filter(s => I.fed(s) === true).length, 1);
const cross = D.sessions.filter(s => s.drill === 'Thuận tay chéo sân'); is('mẫu dựng sẵn: buổi chéo sân thứ ba từ cuối kém hẳn', I.history(cross[14], D.sessions).filter(r => r.id === 'in' && r.kind === 'forehand')[0].verdict, 'worse');
/* Đỉnh tốc độ vung: công thức BQ6 của app (SessionComparison.swift), tính lại ở đây bằng cách khác */
{ const mid = v => { v = v.slice().sort((a, b) => a - b); return (v[v.length - 1 >> 1] + v[v.length >> 1]) / 2; }, quart = (v, q) => { v = v.slice().sort((a, b) => a - b); const p = q * (v.length - 1), i = Math.floor(p); return v[i] + (p - i) * ((v[i + 1] ?? v[i]) - v[i]); };
const speeds = (s, kind) => s.strokes.filter(q => q.kind === kind && q.swing != null).map(q => q.swing);
const app = (now, kind) => { const own = speeds(now, kind), past = D.sessions.filter(s => s.drill === now.drill && s.start < now.start).map(s => speeds(s, kind)).filter(v => v.length >= 30), mids = past.map(mid), N = past.reduce((n, v) => n + v.length, 0); if (own.length < 30) return null; if (!now.drill || past.length < 10) return [mid(own), 'not_enough'];
  const c = mid(mids), band = Math.max(3 * 1.4826 * mid(mids.map(m => Math.abs(m - c))), 2 * 1.2533 * (quart(own, .75) - quart(own, .25)) / 1.349 * Math.sqrt(1 / own.length + 1 / N)), d = mid(own) - c; return [mid(own), d > band ? 'high' : d < -band ? 'low' : 'usual']; };
const page = (now, kind) => { const r = I.history(now, D.sessions).filter(r => r.id === 'peak' && r.kind === kind)[0]; return r ? [r.now.value, r.verdict === 'most' || r.verdict === 'least' ? 'usual' : r.verdict] : null; }, both = of => D.sessions.flatMap(s => ['forehand', 'backhand'].map(k => of(s, k)));
is('đỉnh tốc độ vung: cùng số, cùng kết luận với công thức của app ở mọi buổi', both(page), both(app)); is('mẫu dựng sẵn: buổi cuối vung nhanh hơn hẳn', page(D.sessions[D.sessions.length - 1], 'forehand'), [1513, 'high']); }
is('mẫu dựng sẵn: chạy không quá 6 m/s', wrong(D.sessions.filter(s => s.track), s => S.speed(s.track, s.recorded).v.some(v => v > 6)), 0); is('mẫu dựng sẵn: thử nghiệm', J.answers.trials.map(t => t.verdict).sort(), ['not_enough', 'works']);
const rawReal = fs.readFileSync(root + 'data/tennis-dashboard-real.json', 'utf8'), JR = JSON.parse(rawReal), R = TD.read(rawReal, 'r'), hits = JR.sessions.flatMap(s => s.strokes);
is('cú thật: không bỏ gì, không phải dựng sẵn', [R.skipped, R.synthetic, R.answers, R.sessions.length], [{ sessions: 0, strokes: 0 }, false, null, 8]);
is('cú thật: không bịa', [wrong(hits, s => ['outcome', 'x', 'y', 'run_mps', 'depth_m', 'bpm', 'confidence'].some(k => s[k] !== null)), wrong(JR.sessions, s => ['track', 'heart', 'plays', 'energy_kcal', 'film_s', 'sync_status', 'gap_s'].some(k => s[k] !== null) || s.synthetic || s.blocks.length)], [0, 0]);
is('cú thật: ghi nguồn, ghi không phải Apple Watch', wrong(JR.sessions, s => !/Not an Apple Watch.*CC BY 4\.0/.test(s.devices[0].note)), 0);
is('hai bộ: đường cổ tay dài 272, tốc độ là đỉnh đường cong', [...J2, ...hits].filter(s => s.wrist !== null && s.wrist.length !== 272 || s.curve !== null && (s.curve.length !== 101 || Math.abs(s.curve[50] - s.swing_dps) > .1 * s.swing_dps)).length, 0); is('hai bộ: gần như cú nào cũng có đường', [J2, hits].map(list => wrong(list.filter(s => s.swing_dps !== null), s => !s.wrist) < .03 * list.length), [true, true]);
const worn = kind => W.watch(R.sessions.flatMap(s => s.strokes.filter(k => k.kind === kind))), say = w => [w.face, w.crown, w.top].map(W.side);
is('đồng hồ của cú thật: cú thuận, giao bóng mỗi loại gần như một hướng', ['forehand', 'overhead'].map(k => (w => [w.steady, w.off < 25, ...say(w)])(worn(k))), [[true, true, 'Down', 'Right', 'Backward'], [true, true, 'Backward', 'Up', 'Left']]);
is('đồng hồ: ít cú thì không vẽ, mỗi cú một hướng thì không có hướng chung, hai phía thì nói cả hai', (up => [W.watch(up.slice(0, 7)), W.watch(up).off, W.watch(up.map((k, i) => i % 2 ? k : { face: [0, 0, -1], top: [1, 0, 0] }).slice(0, 9)).steady, W.side([.6, 0, -.8])])(Array(9).fill({ face: [0, 0, 1], top: [0, 1, 0] })), [null, 0, false, 'Down and right']);
is('cỡ file dưới trần', [sizeOf('sample') < 4.2e6, sizeOf('real') < 1e6], [true, true]);

/* Khung trang: file script có thật và không file nào bị bỏ quên; loại cú không trùng màu hỏng, màu vào; thử nghiệm chưa xong không lộ cách mới */
const page = fs.readFileSync(root + 'tennis-dashboard.html', 'utf8'), linked = [...page.matchAll(/js\/(tennis-dashboard-[\w-]+\.js)/g)].map(m => m[1]), onDisk = fs.readdirSync(root + 'js').filter(f => /^tennis-dashboard-/.test(f));
is('script trong trang có thật', linked.filter(f => !onDisk.includes(f)), []); is('không file script nào bỏ quên', onDisk.filter(f => !linked.includes(f) && !fs.readFileSync(root + 'js/tennis-dashboard-main.js', 'utf8').includes(f) && !onDisk.some(g => g !== f && fs.readFileSync(root + 'js/' + g, 'utf8').includes(f + "'"))), []);
const kinds = fs.readFileSync(root + 'js/tennis-dashboard-draw.js', 'utf8').match(/U\.KIND = \{[\s\S]*?\n  \}/)[0]; is('màu loại cú khác nhau, không dùng màu hỏng', (c => [new Set(c).size === c.length, c.some(x => /^c[12]$/.test(x))])([...kinds.matchAll(/color: '([^']+)'/g)].map(m => m[1])), [true, false]);
is('lượt của thử nghiệm chưa xong chỉ ghi trial', /not_enough/.test(fs.readFileSync(root + 'js/tennis-dashboard-timeline.js', 'utf8')), true);

/* Lời: mọi khoá JS gọi đều có trong JSON */
const T = JSON.parse(fs.readFileSync(root + 'data/tennis-dashboard.json', 'utf8')).texts, SAMPLE_KEYS = ['button', 'chip', 'credit', 'file', 'id', 'license', 'note'];
is('hai nút mẫu', T.samples.map(a => [a.id, Object.keys(a).sort(), fs.existsSync(root + 'data/' + a.file)]), ['made', 'real'].map(id => [id, id === 'real' ? SAMPLE_KEYS.concat('days', 'unknown').sort() : SAMPLE_KEYS, true]));
const src = fs.readdirSync(root + 'js').filter(f => /^tennis-dashboard-/.test(f)).map(f => fs.readFileSync(root + 'js/' + f, 'utf8')).join('\n');
is('khoá lời thiếu', [...new Set([...src.matchAll(/\bT\.([a-z]\w+)/g)].map(m => m[1]))].filter(k => !(k in T) && k !== 'errors'), []);
is('lời không dùng', Object.keys(T).filter(k => !new RegExp('\\bT\\.' + k + '\\b').test(src)), []);

/* Nối máy chủ, giả bằng hàm: mạng chậm thì xin ít buổi lại chứ không hỏi mãi một lô; phiên bị từ chối thì nói lý do. Ở cuối vì phải chờ. */
(async () => {
  const quiet = () => {}, load = f => require(root + 'js/tennis-dashboard-' + f + '.js'), info = console.info; console.info = quiet;
  Object.assign(globalThis, { window: globalThis, addEventListener: quiet, document: { hidden: false, addEventListener: quiet, currentScript: { src: 'http://x/js/a.js' } } });
  TD.kept = { load: async () => null, clear: async () => {}, save: async () => {}, drop: async () => {}, edits: async () => {} };
  /* Đồng hồ giả: một lượt tải n buổi mất n * each giây, quá hạn của trang thì hỏng như khi fetch bị huỷ. Chạy tới khi đủ buổi hay hết 1 giờ giả. */
  const clock = Date.now, wait = setTimeout; let now = 0;
  const slow = async (count, each) => { const ids = Array.from({ length: count }, (_, i) => 's' + i), asks = []; now = 1e12; document.hidden = false; TD.cloud = { user: () => ({ id: 'u' }), get: async (path, limit = 30e3) => {
    if (/^(answers|stroke_edits)/.test(path)) return []; if (!path.includes('in.(')) return ids.map(id => ({ session_id: id, hash: 'h' }));
    const want = path.match(/in\.\((.*)\)/)[1].split(','); asks.push(want.length); now += Math.min(limit, want.length * each * 1e3); if (want.length * each * 1e3 > limit) throw Object.assign(new Error('x'), { code: 'offline' });
    return want.map(id => ({ session_id: id, hash: 'h', updated_at: '2026-12-01T00:00:00Z', data: ses(id, '2026-12-01T00:00:00Z', []) })); } };
    Date.now = () => now; globalThis.setTimeout = (f, ms) => wait(() => { now += ms || 0; f(); }, 0);
    const me = TD.sync({ changed: quiet, state: quiet }); await me.restart(); while (me.box.sessions.size < count && now < 1e12 + 36e5) await new Promise(ok => wait(ok, 0));
    document.hidden = true; Date.now = clock; globalThis.setTimeout = wait; return { got: me.box.sessions.size, error: me.error, asks, minutes: (now - 1e12) / 6e4 }; };
  load('cloud-sync');
  is('mạng thường: mỗi lượt tám buổi', (r => [r.got, r.error, r.asks])(await slow(20, .1)), [20, null, [8, 8, 4]]);
  is('mạng chậm, 10 giây một buổi: tải đủ 20 buổi, lượt sau xin ít đi', (r => [r.got, r.asks[0], Math.max(...r.asks.slice(3)) <= 2, r.minutes < 6])(await slow(20, 10)), [20, 8, true, true]);
  is('rất chậm, 50 giây một buổi: hỏng rồi chia đôi, vẫn đủ', (r => [r.got, r.asks.slice(0, 3)])(await slow(6, 50)), [6, [6, 3, 1]]);
  is('một buổi cũng không tải nổi: báo mất mạng', (r => [r.got, r.error, r.asks.slice(-1)])(await slow(5, 999)), [0, 'offline', [1]]);

  /* Sửa cú: thứ tự gửi, lỗi, câu trả lời cũ về muộn, iPhone lấy xong. srv là máy chủ giả; gates giữ từng lần ghi cho tới khi thả. */
  const pause = () => new Promise(ok => wait(ok, 0)), many = async k => { for (let i = 0; i < k; i++) await pause(); }, srv = { rows: [], hash: 'h1', outcome: 'in', table: true, log: [], gates: [] };
  TD.kept.edits = async rows => { srv.kept = rows; }; document.hidden = false;
  TD.cloud = { user: () => ({ id: 'u' }), put: (table, keys, row) => new Promise((ok, no) => srv.gates.push(e => { if (e) return no(Object.assign(new Error('x'), { code: e })); srv.rows = srv.rows.filter(r => r.stroke_id + r.field !== row.stroke_id + row.field).concat(row); srv.log.push(row.value); ok(null); })), get: async path => {
    srv.asks = (srv.asks || []).concat(path.split('?')[0] + (path.includes('in.(') ? ' data' : '')); if (path.startsWith('answers')) return []; if (path.startsWith('stroke_edits')) { if (!srv.table) throw Object.assign(new Error('x'), { code: 'PGRST205', status: 404 }); const now = srv.rows.slice(); if (srv.late) await srv.late; return now; }
    return [Object.assign({ session_id: 'e', hash: srv.hash }, path.includes('in.(') ? { updated_at: '2026-12-01T00:00:00Z', data: ses('e', '2026-12-01T00:00:00Z', [stroke({ id: 'a', t: 1, outcome: srv.outcome })]) } : {})]; } };
  let told = []; const copy = TD.sync({ changed: () => { copy.box.sessions.forEach(s => s.strokes.forEach(q => { q.s = s; })); told.push(copy.box.sessions.get('e').strokes[0].outcome); }, state: quiet }), cell = () => copy.box.sessions.get('e').strokes[0], set = v => copy.edit(cell(), 'outcome', v).then(() => 'ok', e => e.code), poll = async () => { copy.hurry(false); copy.hurry(true); await many(12); };
  await copy.restart(); await many(6); is('hỏi bản sửa trước, buổi sau', [srv.asks.slice(0, 3), copy.canEdit, cell().outcome], [['stroke_edits', 'sessions', 'sessions data'], true, 'in']);
  const one = set('net'); await many(3); const two = set('out'); is('hiện ngay', [cell().outcome, copy.editing(cell())], ['out', true]); await many(3); const third = set('unsure'); is('mỗi cú chỉ gửi một lần một lúc', srv.gates.length, 1); srv.gates.shift()(); await many(4); srv.gates.shift()(); await many(4);
  is('sửa liền nhau: tới đúng thứ tự, bỏ giá trị chưa kịp gửi mà đã đổi', [srv.log, await one, await two, await third, cell().outcome, copy.editing(cell()), copy.box.sessions.get('e').edited], [['net', 'unsure'], 'ok', 'ok', 'ok', 'unsure', false, 1]); is('nhớ bản sửa đã gửi cho lần mở sau', (await many(3), srv.kept.map(r => r.value)), ['unsure']);
  const lost = set('in'); await many(3); srv.gates.shift()('offline'); is('lỗi mạng: về giá trị đã lưu gần nhất', [await lost, cell().outcome], ['offline', 'unsure']);
  let free; srv.late = new Promise(ok => { free = ok; }); poll(); await many(3); const quick = set('out'); await many(3); srv.gates.shift()(); await quick; free(); srv.late = null; await many(8); is('câu trả lời hỏi trước khi lưu, về sau khi lưu: không đè', cell().outcome, 'out');
  await poll(); told = []; srv.hash = 'h2'; srv.outcome = 'out'; await poll(); srv.rows = []; await poll(); is('iPhone gửi buổi rồi đánh dấu đã lấy: không nháy giá trị cũ', [[...new Set(told)], cell().outcome, copy.box.sessions.get('e').edited], [['out'], 'out', undefined]);
  srv.hash = 'h3'; srv.outcome = 'net'; await poll(); is('đã lấy rồi thì theo giá trị trong buổi', cell().outcome, 'net');
  srv.table = false; srv.hash = 'h4'; srv.outcome = 'in'; await copy.restart(); await many(8); is('máy chủ chưa có bảng: buổi vẫn tới, không sửa được, không báo lỗi', [cell().outcome, copy.canEdit, copy.error], ['in', false, null]); document.hidden = true; copy.hurry(false);

  const kept = { 'tennis-dashboard-account': JSON.stringify({ access: 'a', refresh: 'r', until: 0, id: 'u', email: 'a@example.com' }) }, heard = [];
  Object.assign(globalThis, { location: { origin: 'http://x', pathname: '/', hash: '' }, localStorage: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, removeItem: k => { delete kept[k]; } }, fetch: async u => String(u).includes('tennis-cloud.json') ? { ok: true, json: async () => ({ url: 'http://s', key: 'k' }) } : { ok: false, status: 400, text: async () => '{"error_code":"refresh_token_not_found"}' } });
  load('cloud'); await TD.cloud.ready(); TD.cloud.on(why => heard.push(why ?? null)); const code = await TD.cloud.get('sessions').catch(e => e.code);
  is('máy chủ không nhận phiên: báo lý do', [code, heard, TD.cloud.user()], ['signed_out', ['signed_out'], null]);
  kept['tennis-dashboard-account'] = JSON.stringify({ access: 'a', refresh: 'r', until: Date.now() + 1e9, id: 'u', email: 'a@example.com' });
  delete require.cache[require.resolve(root + 'js/tennis-dashboard-cloud.js')]; load('cloud'); await TD.cloud.ready(); heard.length = 0; TD.cloud.on(why => heard.push(why ?? null)); await TD.cloud.signOut(); is('tự bấm Sign out: không có lý do', heard, [null]);
  console.info = info; console.log(bad ? bad + ' phép kiểm sai' : n + ' phép kiểm đúng');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
'''
root = pathlib.Path(__file__).resolve().parents[1]
sys.exit(subprocess.run(["node", "-e", JS, str(root)]).returncode)
