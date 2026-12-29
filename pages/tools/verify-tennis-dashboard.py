#!/usr/bin/env python3
"""Kiểm phần đọc file và phép đếm của tennis-dashboard.html bằng Node: so với số tính tay trên mẫu nhỏ, và chạy hết file dữ liệu mẫu.
   python3 pages/tools/verify-tennis-dashboard.py     # thoát mã 1 khi có phép kiểm sai"""
import pathlib, subprocess, sys

JS = r'''
process.env.TZ = 'Asia/Ho_Chi_Minh';
const root = process.argv[1] + '/', TD = (require(root + 'js/tennis-dashboard-arm.js'), require(root + 'js/tennis-dashboard-parse.js')), S = require(root + 'js/tennis-dashboard-stats.js').stats, I = require(root + 'js/tennis-dashboard-insight.js').insight, A = TD.arm, fs = require('fs');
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

/* Hướng cẳng tay: giải nén, hệ trục, hướng nhìn */
const pack = (...deg) => Buffer.from(Int8Array.from(deg.map(d => Math.round(d / 1.40625))).buffer).toString('base64'), arms = (list, o) => { const s = TD.read(file([ses('a', '2026-12-01T00:00:00Z', list.map((arm, t) => stroke({ t, arm })), Object.assign({ arm_from_s: -.6, arm_step_s: .02 }, o))]), 'x').sessions[0]; s.strokes.forEach(q => { q.s = s; }); return s; }, flat = v => Array.from(v), zero = v => v.map(x => Math.abs(x) < 1e-6 ? 0 : x);
const ar = arms([pack(-90, 0, 0, 0, 0, 90), null, pack(0, 90, 0, 90, 0, 0), 'x']), p0 = A.path(ar.strokes[0]);
is('cẳng tay sang phải, mu bàn tay ngửa; rồi ra trước, lăn 90° thì mu sang phải', [zero(flat(p0.hand)), zero(flat(p0.back))], [[1, 0, 0, 0, 1, 0], [0, 0, 1, 1, 0, 0]]);
is('cú không có, cú hỏng: null', ar.strokes.map(q => A.has(q)), [true, false, true, false]); is('thẳng lên trời', zero(flat(A.path(ar.strokes[2]).hand.slice(0, 3))), [0, 0, 1]);
is('file cũ, thiếu khuôn, Watch tay kia', [arms([null]).arms, arms([pack(0, 0, 0, 0, 0, 0)], { arm_step_s: null }).arms, arms([pack(0, 0, 0, 0, 0, 0)], { measures_swing: false }).arms], [null, null, null]);
is('giữa hai điểm', A.at(p0, -.59).hand, [Math.SQRT1_2, Math.SQRT1_2, 0]); is('lệch nhau', A.apart(p0, A.path(ar.strokes[2])), [90, 90]);
const mean = A.mean([ar.strokes[0], ar.strokes[2]]); is('trung bình', [zero(flat(mean.hand.slice(0, 3))), mean.count], [[Math.SQRT1_2, 0, Math.SQRT1_2], 2]);
const see = (name, hand) => A.view(...A.VIEWS[name](hand)), at3 = [1, 2, 3];
is('nhìn từ sau lưng: phải là phải', see('behind')(...at3), [1, 3, 2]); is('từ bên phải: phía trước nằm bên phải hình', see('side', 'right')(...at3), [2, 3, -1]); is('từ bên trái', see('side', 'left')(...at3), [-2, 3, 1]); is('từ trên xuống', see('above')(...at3), [1, 2, -3]);
is('đáp án chung với Python: đủ điểm, vectơ đơn vị, vuông góc', shared('arm').cases.filter(c => c.expected).map(c => { const v = A.path(arms([c.expected]).strokes[0]); let worst = 0; for (let k = 0; k < v.n; k++) { const h = v.hand.slice(3 * k, 3 * k + 3), b = v.back.slice(3 * k, 3 * k + 3); worst = Math.max(worst, Math.abs(Math.hypot(...h) - 1), Math.abs(Math.hypot(...b) - 1), Math.abs(h[0] * b[0] + h[1] * b[1] + h[2] * b[2])); } return [v.n, worst < 1e-5]; }), [[51, true], [51, true], [51, true]]);

/* Phần trang tự tính (insight) */
is('Student hai phía', [I.tail(2.570582, 5), I.tail(12.7062, 1), I.critical(.05, 10), I.critical(.001, 12)], [.05, .05, 2.228139, 4.317791]);
const pool = I.pool([{ d: .1, w: 1 }, { d: .2, w: 1 }, { d: .3, w: 1 }, { d: 9, w: 0 }]); is('gộp ba buổi: như t một mẫu', [pool.d, pool.lo, pool.hi, pool.p, pool.sessions, pool.same], [.2, -.0484138, .4484138, .0741799, 3, 3]);
is('độ dốc trong từng nhóm', I.slope([{ g: 1, x: 0, y: 0 }, { g: 1, x: 1, y: 1 }, { g: 2, x: 5, y: 0 }, { g: 2, x: 7, y: 0 }]), { d: .2, w: 2.5 }); is('x không đổi: không nói gì', I.slope([{ g: 1, x: 2, y: 0 }, { g: 1, x: 2, y: 1 }]).w, 0);
is('độ dốc sau khi trừ phần theo giờ', [I.slope([[0, 0, 0], [1, 1, 1], [2, 0, 2], [3, 1, 3]].map(([t, z, y]) => ({ g: 0, x: t + z, y, by: [t] }))).d, I.slope([[0, 0, 0], [1, 1, 2], [2, 0, 2], [3, 1, 4]].map(([t, z, y]) => ({ g: 0, x: z, y, by: [t] }))).d, I.slope([{ g: 0, x: 0, y: 0, by: [null] }, { g: 0, x: 1, y: 1, by: [null] }]).d], [0, 1, 1]);
is('BQ6 khớp đáp án chung', shared('unusual').cases.map(c => I.unusual(c.value, c.noise, c.history).verdict), shared('unusual').cases.map(c => c.expected));
const row = (id, day, list, o) => { const s = TD.read(file([ses(id, day, list.map(l => stroke(l)), o)]), 'x').sessions[0]; s.strokes.forEach(q => { q.s = s; }); return s; }, times = (n, gap, out) => Array.from({ length: n }, (_, i) => ({ t: i * gap, outcome: out(i) }));
const play = row('p', '2026-12-01T00:00:00Z', [[0, 'in'], [3, 'in'], [6, 'net'], [9, 'in'], [20, 'in'], [25, 'in'], [30.1, 'out']].map(([t, outcome]) => ({ t, outcome })));
is('pha: cách quá 5 giây hoặc vừa hỏng thì sang pha mới', I.rallies(play).map(r => [r.strokes.length, r.end]), [[3, 'net'], [1, null], [2, null], [1, 'out']]);
is('bóng mớm: hỏng xong có bóng ngay', [I.fed(row('f', '2026-12-01T00:00:00Z', times(40, 3, i => i % 3 ? 'in' : 'net'))), I.fed(row('f', '2026-12-01T00:00:00Z', times(40, 9, i => i % 3 ? 'in' : 'net'))), I.fed(play)], [true, false, null]);
is('buổi mớm bóng: chỉ cắt theo giờ', I.rallies(row('f', '2026-12-01T00:00:00Z', times(40, 3, i => i % 3 ? 'in' : 'net'))).length, 1);
const ys = Array.from({ length: 40 }, (_, i) => i % 8 < 6 ? 5 : 9), moved = row('m', '2026-12-01T00:00:00Z', times(80, 4, () => 'in'), { track: { step_s: 2, from_s: 0, x: Array(160).fill(-1), y: Array.from({ length: 160 }, (_, i) => i % 2 ? ys[(i - 1) / 2 % 40] : 2) } }), home = I.home([moved]);
is('chỗ hay đứng chờ: trung vị ở nửa chừng hai cú', home, [-1, 5]); is('về kịp trong 1.5 m', [I.recoveries(moved, home).length, I.recoveries(moved, home).filter(q => q.back).length], [79, 60]); is('nửa sân xa: không dùng', I.place(row('x', '2026-12-01T00:00:00Z', [], { track: { step_s: 1, from_s: 0, x: [20, -1], y: [1, 1] } }), 0), null);
const dated = (i, share) => row('d' + i, new Date(Date.UTC(2026, 0, 1 + i * 6)).toISOString(), times(40, 9, k => k < 40 * share ? 'in' : 'net')), year = [...Array(12)].map((_, i) => dated(i, i < 7 ? .5 + .05 * (i % 2) : .8 + .05 * (i % 2)));
const mon = I.ask('month', year); is('tháng này so với trước: 0.83 trừ 0.521', [mon.now, mon.before, mon.d, mon.grade], [5, 7, .83 - 3.65 / 7, 'clear']);
const hist = I.history(year[11], year); is('một buổi so với các buổi trước', [hist[0].id, hist[0].past.length, hist[0].above, hist[0].now.value, hist[1].verdict], ['in', 11, 9, .85, 'usual']); is('dưới 10 buổi trước: chưa nói', I.history(year[9], year)[0].verdict, 'not_enough');
is('dưới 30 cú: không so', I.history(play, [play]).length ? I.history(play, [play])[0].verdict : 'none', 'none');
const level = (i, share) => row('v' + i, new Date(Date.UTC(2026, 0, 1 + i * 6)).toISOString(), times(40, 9, k => k < 40 * share ? 'in' : 'net')), calm = [...Array(12)].map((_, i) => level(i, i < 11 ? .5 + .05 * (i % 2) : .65)), low = calm.slice(0, 11).concat(level(11, .4));
is('cao nhất, thấp nhất tới nay mà còn trong khoảng thường gặp', [calm, low].map(q => { const h = I.history(q[11], q)[0]; return [h.verdict, h.above]; }), [['best', 11], ['worst', 0]]);
const sure = [...Array(12)].map((_, i) => level(i, i < 11 ? [.7, .8, .85][i % 3] : 1)); is('người vào sân nhiều vẫn được báo tốt hơn: mốc trên dưới 100%', (h => [h.verdict, h.high < 1])(I.history(sure[11], sure)[0]), ['better', true]);
/* Cú mở đầu pha dễ hơn, cú giữa pha như nhau: không phải "một cú hỏng kéo theo", không phải "pha dài hay hỏng". */
const easy = (seed, first, later) => { const u = I.random(seed); return [...Array(30)].map((_, i) => { let t = 0, open = true; return row('z' + i, new Date(Date.UTC(2026, 0, 1 + i * 3)).toISOString(), [...Array(100)].map(() => { const miss = u() < (open ? first : later), s = { t, outcome: miss ? 'net' : 'in' }; open = miss || u() < .2; t += open ? 12 : 3; return s; })); }); };
is('cú đầu pha dễ hơn thì không đổ cho cú hỏng trước, cũng không đổ cho pha dài', ['after', 'rally'].map(id => I.ask(id, easy(5, .12, .35)).grade), ['none', 'none']);
is('hỏng ít dần trong pha: không kết luận', (a => [a.grade, a.fewer])(I.ask('rally', easy(5, .3, .3).map(s => { I.rallies(s).forEach(r => r.strokes.forEach((q, i) => { if (i > 2) q.outcome = 'in'; })); return s; }))), ['none', true]);
is('có cẳng tay mà chưa ghi kết quả: báo thiếu kết quả', [arms([pack(0, 0, 0, 0, 0, 0)]), arms([null])].map(s => { s.strokes.forEach(q => { q.s = s; q.outcome = 'missing'; }); return I.ask('path', [s]).why; }), ['results', 'arm']);
is('thiếu dữ liệu: nói thiếu gì, không đoán', I.ASK.map(id => { const a = I.ask(id, [play]); return [a.grade, a.why != null]; }), I.ASK.map(() => ['few', true]));
is('không buổi nào', I.ASK.map(id => I.ask(id, []).grade), I.ASK.map(() => 'few'));

/* File mẫu của trang: đọc hết, số cú khớp với đếm thẳng trên JSON */
const raw = fs.readFileSync(root + 'data/tennis-dashboard-sample.json', 'utf8'), J = JSON.parse(raw), D = TD.read(raw, 's'), all = D.sessions.flatMap(s => s.strokes), J2 = J.sessions.flatMap(s => s.strokes);
is('mẫu: không bỏ gì', D.skipped, { sessions: 0, strokes: 0 }); is('mẫu: buổi, cú', [D.sessions.length, all.length], [J.sessions.length, J2.length]); is('mẫu: có answers và là dữ liệu dựng sẵn', [!!D.answers, D.synthetic], [true, true]);
is('mẫu: vào sân', S.results(all).in, J2.filter(s => s.outcome === 'in').length); is('mẫu: có vị trí', S.heat(all).n, J2.filter(s => s.x != null).length);
is('mẫu: tổng theo tuần', S.weeks(D.sessions.map(s => ({ session: s, strokes: s.strokes }))).reduce((a, b) => a + b.n, 0), J2.length);
is('mẫu: phần thời gian thấy người', D.sessions.map(s => s.track && S.speed(s.track, s.recorded).seen), J.sessions.map(s => s.track && s.track.x.filter((x, i) => x != null && s.track.from_s + i * s.track.step_s < s.duration_s).length * s.track.step_s / s.duration_s));
D.sessions.forEach(s => s.strokes.forEach(q => { q.s = s; })); const said = () => JSON.stringify(I.ASK.map(id => { const a = I.ask(id, D.sessions); return [id, a.grade, a.p]; })); is('mẫu: mở lại vẫn cùng câu trả lời', said(), said());
const s0 = D.sessions[0]; is('mẫu: đường cong giữ nguyên', Array.from(s0.curves.v.subarray(0, 101)), J.sessions[0].strokes[0].curve.map(v => v == null ? -1 : v));

/* Hai bộ mẫu: đúng như thiết kế */
const count = list => list.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {}), sizeOf = name => fs.statSync(root + 'data/tennis-dashboard-' + name + '.json').size, wrong = (list, bad) => list.filter(bad).length;
is('mẫu dựng sẵn: mức của tám câu', I.ASK.map(id => id + ' ' + I.ask(id, D.sessions).grade), ['lost clear', 'month hint', 'even none', 'speed clear', 'rally hint', 'back hint', 'after none', 'path clear']);
const lost = I.ask('lost', D.sessions).top, bent = I.ask('path', D.sessions); is('mẫu dựng sẵn: đúng chỗ đã cài', [lost.kind, lost.zone, bent.kind, Math.abs(bent.at + .12) < .05, bent.shift[2] < 0, bent.degrees > 8 && bent.degrees < 16], ['backhand', 'mid', 'forehand', true, true, true]);
const worst = I.ask('lost', D.sessions), cell = worst.plot.total; is('chỗ hỏng nhất: con số nói ra nhỏ hơn số thô, nằm trong khoảng', [worst.d < lost.rate - (cell.k - lost.k) / (cell.n - lost.n), worst.lo <= worst.d && worst.d < worst.hi, bent.low < bent.degrees && bent.degrees < bent.high], [true, true, true]);
is('mẫu dựng sẵn: các bài', count(D.sessions.map(s => s.drill || 'none')), { 'Thuận tay chéo sân': 17, 'Đấu tập': 8, 'Bóng mớm': 2, 'Giao bóng': 3, none: 2 }); is('mẫu dựng sẵn: Watch tay kia, không cần Watch', [D.sessions.filter(s => s.strokes.length && !s.arms).length, D.sessions.filter(TD.filmOnly).length], [1, 1]);
is('mẫu dựng sẵn: bóng mớm', D.sessions.filter(s => I.fed(s) === true).map(s => s.drill), ['Bóng mớm', 'Bóng mớm']);
const cross = D.sessions.filter(s => s.drill === 'Thuận tay chéo sân'); is('mẫu dựng sẵn: buổi chéo sân thứ ba từ cuối kém hẳn', I.history(cross[14], D.sessions).filter(r => r.id === 'in' && r.kind === 'forehand')[0].verdict, 'worse');
is('mẫu dựng sẵn: chạy không quá 6 m/s', wrong(D.sessions.filter(s => s.track), s => S.speed(s.track, s.recorded).v.some(v => v > 6)), 0); is('mẫu dựng sẵn: thử nghiệm', J.answers.trials.map(t => t.verdict).sort(), ['not_enough', 'works']);
const rawReal = fs.readFileSync(root + 'data/tennis-dashboard-real.json', 'utf8'), JR = JSON.parse(rawReal), R = TD.read(rawReal, 'r'), hits = JR.sessions.flatMap(s => s.strokes);
is('cú thật: không bỏ gì, không phải dựng sẵn', [R.skipped, R.synthetic, R.answers, R.sessions.length], [{ sessions: 0, strokes: 0 }, false, null, 8]);
is('cú thật: không bịa', [wrong(hits, s => ['outcome', 'x', 'y', 'run_mps', 'depth_m', 'bpm', 'confidence'].some(k => s[k] !== null)), wrong(JR.sessions, s => ['track', 'heart', 'plays', 'energy_kcal', 'film_s', 'sync_status', 'gap_s'].some(k => s[k] !== null) || s.synthetic || s.blocks.length)], [0, 0]);
is('cú thật: ghi nguồn, ghi không phải Apple Watch', wrong(JR.sessions, s => !/Not an Apple Watch.*CC BY 4\.0/.test(s.devices[0].note)), 0);
is('hai bộ: đường cẳng tay dài 204, tốc độ là đỉnh đường cong', [...J2, ...hits].filter(s => s.arm !== null && s.arm.length !== 204 || s.curve !== null && (s.curve.length !== 101 || Math.abs(s.curve[50] - s.swing_dps) > .1 * s.swing_dps)).length, 0); is('hai bộ: gần như cú nào cũng có đường', [J2, hits].map(list => wrong(list.filter(s => s.swing_dps !== null), s => !s.arm) < .03 * list.length), [true, true]);
is('cỡ file dưới trần', [sizeOf('sample') < 3.5e6, sizeOf('real') < 1e6], [true, true]);

/* Lời: mọi khoá JS gọi đều có trong JSON */
const T = JSON.parse(fs.readFileSync(root + 'data/tennis-dashboard.json', 'utf8')).texts, SAMPLE_KEYS = ['button', 'chip', 'credit', 'file', 'id', 'license', 'note'];
is('hai nút mẫu', T.samples.map(a => [a.id, Object.keys(a).sort(), fs.existsSync(root + 'data/' + a.file)]), ['made', 'real'].map(id => [id, SAMPLE_KEYS, true]));
const src = fs.readdirSync(root + 'js').filter(f => /^tennis-dashboard-/.test(f)).map(f => fs.readFileSync(root + 'js/' + f, 'utf8')).join('\n');
is('khoá lời thiếu', [...new Set([...src.matchAll(/\bT\.([a-z]\w+)/g)].map(m => m[1]))].filter(k => !(k in T) && k !== 'errors'), []);
is('lời không dùng', Object.keys(T).filter(k => !new RegExp('\\bT\\.' + k + '\\b').test(src)), []);
console.log(bad ? bad + ' phép kiểm sai' : n + ' phép kiểm đúng');
process.exit(bad ? 1 : 0);
'''
root = pathlib.Path(__file__).resolve().parents[1]
sys.exit(subprocess.run(["node", "-e", JS, str(root)]).returncode)
