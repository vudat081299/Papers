#!/usr/bin/env python3
"""Kiểm phần đọc file và phép đếm của tennis-dashboard.html bằng Node: so với số tính tay trên mẫu nhỏ, và chạy hết file dữ liệu mẫu.
   python3 pages/tools/verify-tennis-dashboard.py     # thoát mã 1 khi có phép kiểm sai"""
import pathlib, subprocess, sys

JS = r'''
process.env.TZ = 'Asia/Ho_Chi_Minh';
const root = process.argv[1] + '/', TD = require(root + 'js/tennis-dashboard-parse.js'), S = require(root + 'js/tennis-dashboard-stats.js').stats, fs = require('fs');
let bad = 0, n = 0;
const near = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-4 : Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => near(x, b[i])) : JSON.stringify(a) === JSON.stringify(b);
const is = (name, got, want) => { n++; if (!near(got, want)) { bad++; console.log('SAI', name, '\n  ra  ', JSON.stringify(got), '\n  cần ', JSON.stringify(want)); } };
const code = s => { try { TD.read(s, 'x'); return 'ok'; } catch (e) { return e.code; } };
const stroke = o => Object.assign({ id: 'e' + (o.t || 0), t: 0, kind: 'forehand', model_kind: 'forehand', confidence: .9, corrected: false, marked: false, outcome: 'in', swing_dps: 1000, run_mps: 0, depth_m: 1, x: -1, y: 5, curve: null }, o);
const ses = (id, at, strokes, o) => Object.assign({ session_id: id, started_at: at, drill: ' Rally ', measures_swing: true, sync_status: 'ok', duration_s: 600, gap_s: 0, strokes, curve_from_s: -1, curve_step_s: .02, track: null, blocks: [] }, o);
const file = (sessions, o) => JSON.stringify(Object.assign({ kind: 'tennis-tracking-export', schema: 1, exported_at: '2026-12-01T00:00:00Z', source: 'iphone', synthetic: false, sessions, answers: null }, o));

/* File hỏng */
is('trống', code('  '), 'empty'); is('không phải JSON', code('PK\u0003\u0004abc'), 'binary'); is('chữ thường', code('hello'), 'binary'); is('đứt giữa chừng', code(file([ses('a', '2026-12-01T00:00:00Z', [])]).slice(0, 90)), 'json');
is('JSON khác', code('{"a":1}'), 'kind'); is('mảng', code('[1]'), 'kind'); is('thiếu schema', code(file([], { schema: undefined })), 'schema'); is('schema mới hơn', code(file([], { schema: 2 })), 'version');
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

/* Dòng trực tiếp */
TD.liveRow || require(root + 'js/tennis-dashboard-live.js');
const lv = TD.liveRow({ v: 1, session_id: 's', started_at: '2026-12-01T00:00:00Z', state: 'playing', measures_swing: true, bpm: null, count: 7, curve: { to_s: 4, step_s: .04, dps: [1, null, 3] }, strokes: [{ id: 'a', t_s: 1, at: 100, kind: null, swing_dps: 900, settled: false }, { id: 'b', t_s: 2, at: 101, kind: 'none' }, { id: 'c', t_s: 3, at: 102, kind: 'moonshot', swing_dps: null }] });
is('live: thiếu thì null, bỏ none', [lv.over, lv.bpm, lv.curve.v, lv.strokes.map(s => [s.id, s.kind, s.swing, s.settled])], [false, null, [1, null, 3], [['a', null, 900, false], ['c', 'unknown', null, true]]]);
is('live: không đo tốc độ vung', [TD.liveRow({ v: 1, session_id: 's', measures_swing: false, curve: { to_s: 4, step_s: .04, dps: [1] }, strokes: [{ id: 'a', swing_dps: 5 }] })].map(x => [x.curve, x.strokes[0].swing]), [[null, null]]); is('live: bản lạ', [TD.liveRow({ v: 2, session_id: 's' }), TD.liveRow(null)], [null, null]);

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

/* Phép đếm, so với số tính tay */
is('trung vị, tứ phân vị', [.25, .5, .75].map(q => S.quantile([10, 20, 30, 40], q)), [17.5, 25, 32.5]); is('một số', S.quantile([7], .75), 7); is('rỗng', S.quantile([], .5), null);
is('Wilson 8/10', S.wilson(8, 10), [.490162, .943318]); is('Wilson 0/10', S.wilson(0, 10), [0, .277533]); is('Wilson 0/0', S.wilson(0, 0), null);
const many = (k, o) => Array.from({ length: k }, () => ({ outcome: o })), r = S.results([].concat(many(18, 'in'), many(7, 'net'), many(5, 'out'), many(4, 'unsure'), many(6, 'missing')));
is('tỉ lệ vào sân 18/30', [r.n, r.known, r.rate, r.clear], [40, 30, .6, true]); is('29 cú: chưa rõ', S.results(many(29, 'in')).clear, false);
is('dải trải bỏ ô trống', S.spread([null, 3, 1, 2]), { n: 3, q1: 1.5, mid: 2, q3: 2.5, lo: 1, hi: 3, clear: false });
is('chỗ đứng', [-.1, 0, .99, 1, 2, null].map(d => S.zone({ depth: d })), ['inside', 'near', 'near', 'mid', 'far', null]); is('chạy', [.99, 1, 2, null].map(S.movement), ['standing', 'between', 'running', null]);
is('gập nửa sân', [S.fold(-1, 2), S.fold(24.77, 2)], [[-1, 2], [-1, 8.97]]);
is('ô 1 m', S.heat([{ x: -.2, y: 5.5 }, { x: -.9, y: 5.1 }, { x: .1, y: 5 }, { x: null }, { x: -9, y: 1 }]), { n: 4, without: 1, outside: 1, max: 2, cells: [{ x: -1, y: 5, n: 2 }, { x: 0, y: 5, n: 1 }] });
const tr = { step: .5, from: 0, x: [0, 1.5, NaN, 0], y: [0, 2, 0, 0] }, sp = S.speed(tr, 6); is('tốc độ chạy', [sp.v[1], sp.metres, isNaN(sp.v[2]) && isNaN(sp.v[3])], [5, 2.5, true]);
is('thấy người: 3 điểm x 0.5 s trên cả buổi 6 s', sp.seen, .25); is('điểm ngoài giờ của buổi không tính', S.speed(tr, 1).seen, 1); is('không biết buổi dài bao lâu', [S.speed(tr, null).seen, S.speed(tr, undefined).seen, S.speed(tr, 0).seen], [null, null, null]);
is('duration_s null: vẫn biết là trống', TD.read(file([ses('a', '2026-12-01T00:00:00Z', [stroke({ t: 9 })], { duration_s: null })]), 'x').sessions.map(s => [s.duration, s.recorded]), [[9, null]]);
const at = d => new Date(d + 'T12:00:00+07:00').getTime(), w = S.weeks([['2026-12-06', 3], ['2026-12-07', 2], ['2026-12-22', 1]].map(([d, k]) => ({ session: { start: at(d) }, strokes: Array.from({ length: k }, () => ({ kind: 'forehand' })) })));
is('tuần từ thứ Hai, có tuần trống', w.map(x => [new Date(x.start + 7 * 36e5).toISOString().slice(0, 10), x.n]), [['2026-11-30', 3], ['2026-12-07', 2], ['2026-12-14', 0], ['2026-12-21', 1]]);
const cu = TD.read(file([ses('a', '2026-12-01T00:00:00Z', [[0, 10, null], [2, 20, 5], [4, 60, 7]].map((c, i) => stroke({ t: i, curve: c })))]), 'x').sessions[0]; cu.strokes.forEach(s => { s.s = cu; });
is('dải đường cong', S.band(cu.strokes), { n: 3, mid: [2, 20, 6], q1: [1, 15, 5.5], q3: [3, 40, 6.5] });
const F = { from: at('2026-12-01'), to: null, drill: 'Rally', kinds: ['forehand'], outcomes: ['net'] };
is('lọc buổi', [S.inScope({ start: at('2026-12-02'), drill: 'Rally' }, F), S.inScope({ start: at('2026-11-02'), drill: 'Rally' }, F), S.inScope({ start: at('2026-12-02'), drill: null }, F)], [true, false, false]);
is('lọc cú', S.filter({ strokes: [{ kind: 'forehand', outcome: 'net' }, { kind: 'forehand', outcome: 'in' }, { kind: 'backhand', outcome: 'net' }] }, F).length, 1);
cu.drill = '=SUM(1), "x"'; is('CSV: dấu phẩy, ngoặc kép, công thức', S.csv(cu.strokes).split('\r\n')[1].slice(0, 48), 'a,2026-12-01T00:00:00.000Z,"\'=SUM(1), ""x""",e0,');

/* File mẫu của trang: đọc hết, số cú khớp với đếm thẳng trên JSON */
const raw = fs.readFileSync(root + 'data/tennis-dashboard-sample.json', 'utf8'), J = JSON.parse(raw), D = TD.read(raw, 's'), all = D.sessions.flatMap(s => s.strokes), J2 = J.sessions.flatMap(s => s.strokes);
is('mẫu: không bỏ gì', D.skipped, { sessions: 0, strokes: 0 }); is('mẫu: buổi, cú', [D.sessions.length, all.length], [J.sessions.length, J2.length]); is('mẫu: có answers và là dữ liệu dựng sẵn', [!!D.answers, D.synthetic], [true, true]);
is('mẫu: vào sân', S.results(all).in, J2.filter(s => s.outcome === 'in').length); is('mẫu: có vị trí', S.heat(all).n, J2.filter(s => s.x != null).length);
is('mẫu: tổng theo tuần', S.weeks(D.sessions.map(s => ({ session: s, strokes: s.strokes }))).reduce((a, b) => a + b.n, 0), J2.length);
is('mẫu: phần thời gian thấy người', D.sessions.map(s => S.speed(s.track, s.recorded).seen), J.sessions.map(s => s.track.x.filter((x, i) => x != null && s.track.from_s + i * s.track.step_s < s.duration_s).length * s.track.step_s / s.duration_s));
const s0 = D.sessions[0]; is('mẫu: đường cong giữ nguyên', Array.from(s0.curves.v.subarray(0, 101)), J.sessions[0].strokes[0].curve.map(v => v == null ? -1 : v));

/* Lời: mọi khoá JS gọi đều có trong JSON */
const T = JSON.parse(fs.readFileSync(root + 'data/tennis-dashboard.json', 'utf8')).texts, src = fs.readdirSync(root + 'js').filter(f => /^tennis-dashboard-/.test(f)).map(f => fs.readFileSync(root + 'js/' + f, 'utf8')).join('\n');
is('khoá lời thiếu', [...new Set([...src.matchAll(/\bT\.([a-z]\w+)/g)].map(m => m[1]))].filter(k => !(k in T) && k !== 'errors'), []);
is('lời không dùng', Object.keys(T).filter(k => !new RegExp('\\bT\\.' + k + '\\b').test(src)), []);
console.log(bad ? bad + ' phép kiểm sai' : n + ' phép kiểm đúng');
process.exit(bad ? 1 : 0);
'''
root = pathlib.Path(__file__).resolve().parents[1]
sys.exit(subprocess.run(["node", "-e", JS, str(root)]).returncode)
