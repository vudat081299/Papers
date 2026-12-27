#!/usr/bin/env node
/* verify-rubik-playground-logic.cjs — kiểm phần tính của pages/rubik-playground.html (engine, scoring, decision, experiment, batch) bằng Node, không cần trình duyệt.
     node pages/tools/verify-rubik-playground-logic.cjs            # -v: in từng mục
   Đối chiếu bảng xoay với một mô hình độc lập: verify-rubik-playground.py (tự gọi file này). Giao diện: verify-rubik-playground-ui.cjs. */
'use strict';
const assert = require('assert'), path = require('path');
for (const f of ['engine', 'scoring', 'decision', 'experiment']) require(path.join(__dirname, '../js/rubik-playground-' + f + '.js'));
const { engine: E, scoring: S, decision: D, random: R, Experiment, batch: B } = globalThis.RubikLab;
const verbose = process.argv.includes('-v');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; if (verbose) console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + e.message.split('\n').slice(0, 6).join('\n      ')); } }
const eq = assert.deepStrictEqual, ok = assert.ok, arr = x => Array.from(x);
const ids = () => Uint8Array.from({ length: 54 }, (_, i) => i);
const CENTERS = [4, 13, 22, 31, 40, 49], names = E.MOVES.map(m => m.name);
const counts = s => [1, 2, 3, 4, 5, 6].map(v => arr(s).filter(x => x === v).length);
const plain = S.create({}), scramble = (seed, n) => E.applyAll(E.solved(), E.shuffle(n || 25, R.seed(seed)).moves);
/* Một mặt viết thành 9 số, đặt vào mặt U; các mặt khác để nguyên. */
const faceState = nine => { const s = E.solved(); nine.forEach((v, i) => { s[i] = v; }); return s; };

/* Viên góc, cạnh: các ô có cùng toạ độ viên. Tính lại ở đây từ quy ước nhìn mặt, không lấy từ engine. */
const POS = { U: (r, c) => [c - 1, 1, r - 1], R: (r, c) => [1, 1 - r, 1 - c], F: (r, c) => [c - 1, 1 - r, 1], D: (r, c) => [c - 1, -1, 1 - r], L: (r, c) => [-1, 1 - r, c - 1], B: (r, c) => [1 - c, 1 - r, -1] };
const pieces = new Map();
'URFDLB'.split('').forEach((f, fi) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const k = POS[f](r, c).join(); pieces.set(k, (pieces.get(k) || []).concat(fi * 9 + r * 3 + c)); } });
const groups = [...pieces.values()].map(g => g.slice().sort((a, b) => a - b).join()).sort();

console.log('engine');
test('54 sticker, mỗi giá trị 9 lần', () => { eq(E.solved().length, 54); eq(counts(E.solved()), [9, 9, 9, 9, 9, 9]); ok(E.isFull(E.solved())); });
test('đủ 18 hành động, thứ tự cố định', () => eq(names, "U U' U2 R R' R2 F F' F2 D D' D2 L L' L2 B B' B2".split(' ')));
test('mỗi phép xoay dời đúng 20 ô ngoài tâm: 8 của mặt ấy, 12 của bốn mặt kề', () => E.MOVES.forEach(m => {
  const moved = arr(E.applyMove(ids(), m)).map((v, i) => (v === i ? -1 : i)).filter(i => i >= 0);
  eq(moved.length, 20, m.name); eq(moved.filter(i => Math.floor(i / 9) === m.face).length, 8, m.name);
  const sides = [0, 0, 0, 0, 0, 0]; moved.forEach(i => sides[Math.floor(i / 9)]++);
  eq(sides.slice().sort(), [0, 3, 3, 3, 3, 8], m.name);
  CENTERS.forEach(c => ok(!moved.includes(c), m.name));
  eq(arr(E.applyMove(ids(), m)).sort((a, b) => a - b), arr(ids()));
}));
test('90° bốn lần, 180° hai lần, move rồi inverse: trở về cũ', () => E.MOVES.forEach(m => {
  eq(E.applyAll(ids(), Array(m.quarter === 2 ? 2 : 4).fill(m.name)), ids(), m.name);
  eq(E.applyAll(ids(), [m.name, m.inverse]), ids(), m.name);
}));
test('X2 = X X, X\' = X X X', () => 'URFDLB'.split('').forEach(f => { eq(E.applyAll(ids(), [f, f]), E.applyMove(ids(), f + '2')); eq(E.applyAll(ids(), [f, f, f]), E.applyMove(ids(), f + "'")); }));
test('26 viên: 8 góc, 12 cạnh, 6 tâm; sticker cùng viên không rời nhau qua 300 bước', () => {
  eq([3, 2, 1].map(n => [...pieces.values()].filter(g => g.length === n).length), [8, 12, 6]);
  let s = ids();
  E.shuffle(300, R.seed('pieces')).moves.forEach(m => {
    s = E.applyMove(s, m);
    eq([...pieces.values()].map(g => g.map(i => s[i]).sort((a, b) => a - b).join()).sort(), groups);
  });
});
test('chuỗi xáo rồi chuỗi ngược: trở về hoàn chỉnh (200 chuỗi)', () => { for (let i = 0; i < 200; i++) { const m = E.shuffle(25, R.seed('inv' + i)).moves; ok(!E.isFull(E.applyAll(E.solved(), m))); eq(E.applyAll(ids(), m.concat(E.inverse(m))), ids()); } });
test('10,000 phép xoay ngẫu nhiên: tâm đứng yên, mỗi giá trị 9 lần', () => { let s = E.solved(), r = R.seed('long'); for (let i = 0; i < 10000; i++) { const d = R.below(r, 18); r = d.rng; s = E.applyMove(s, E.MOVES[d.value]); if (i % 50 === 0) { eq(counts(s), [9, 9, 9, 9, 9, 9]); eq(CENTERS.map(c => s[c]), [1, 2, 3, 4, 5, 6]); } } });
test('bậc đã biết của vài chuỗi: R U = 105, R U R\' U\' = 6, R2 U2 = 6', () => [['R U', 105], ["R U R' U'", 6], ['R2 U2', 6]].forEach(([t, n]) => { let s = ids(), k = 0; do { s = E.applyAll(s, E.parse(t)); k++; } while (E.key(s) !== E.key(ids())); eq(k, n, t); }));
test('applyMove không sửa trạng thái đầu vào', () => { const s = scramble('m'), k = E.key(s); E.MOVES.forEach(m => E.applyMove(s, m)); eq(E.key(s), k); });
test('xáo: đúng số bước, không hai lần liền một mặt, cùng seed cùng chuỗi, đủ 18 nước', () => { const m = E.shuffle(5000, R.seed(7)).moves; eq(m.length, 5000); m.forEach((x, i) => ok(!i || x[0] !== m[i - 1][0])); eq(new Set(m).size, 18); eq(E.shuffle(25, R.seed(7)).moves, m.slice(0, 25)); });

console.log('scoring');
test('hoàn chỉnh 48, mỗi mặt 8', () => { eq(plain.total(E.solved()), 48); eq([plain.max, plain.maxFace], [48, 8]); for (let f = 0; f < 6; f++) eq(plain.face(E.solved(), f), 8); });
test('ba ví dụ trong đề: 8, 5, 8', () => { eq(plain.face(faceState([1, 1, 1, 1, 1, 1, 1, 1, 1]), 0), 8); eq(plain.face(faceState([1, 1, 2, 1, 1, 2, 3, 3, 2]), 0), 5); eq(plain.face(faceState([2, 2, 2, 2, 1, 2, 2, 2, 2]), 0), 8); });
test('ô tâm không ảnh hưởng', () => { for (let v = 1; v <= 6; v++) { const s = scramble('c'), t = s.slice(); CENTERS.forEach(c => { t[c] = v; }); eq(plain.total(t), plain.total(s)); } });
/* Lập lại danh sách cặp từ luật (kề ngang, dọc, thêm chéo; không cặp nào có ô giữa), không dùng danh sách của trang. */
function pairs(diagonal) { const out = []; for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) { const dr = Math.abs(Math.floor(a / 3) - Math.floor(b / 3)), dc = Math.abs(a % 3 - b % 3); if ((dr + dc === 1 || (diagonal && dr === 1 && dc === 1)) && a !== 4 && b !== 4) out.push([a, b]); } return out; }
test('hai bộ luật khớp với danh sách cặp lập độc lập; điểm tối đa 48, 72; không cặp nào có ô giữa', () => {
  eq([false, true].map(diagonal => S.create({ diagonal }).max), [48, 72]);
  for (const diagonal of [false, true]) { const P = pairs(diagonal), sc = S.create({ diagonal }); eq(sc.maxFace, P.length); ok(!sc.pairs.flat().some(i => CENTERS.includes(i))); for (let i = 0; i < 300; i++) { const s = scramble('p' + i); for (let f = 0; f < 6; f++) eq(sc.face(s, f), P.filter(([a, b]) => s[f * 9 + a] === s[f * 9 + b]).length); } }
});
test('gain: đúng bằng điểm sau khi xoay trừ điểm trước (18 nước, 300 khối, hai bộ luật)', () => { for (const diagonal of [false, true]) { const sc = S.create({ diagonal }); for (let i = 0; i < 300; i++) { const s = scramble('g' + i, i % 30 + 1); E.MOVES.forEach(m => eq(sc.gain(s, m), sc.total(E.applyMove(s, m)) - sc.total(s))); } } });
test('mặc định: cặp chéo, cặp khác mặt, cặp đếm hai lần đều không tính', () => {
  eq(plain.face(faceState([1, 2, 1, 2, 5, 2, 1, 2, 1]), 0), 0);                  // chỉ giống nhau theo đường chéo
  const s = Uint8Array.from({ length: 54 }, (_, i) => i + 1); eq(plain.total(s), 0); s[7] = s[19] = 99; eq(plain.total(s), 0);   // U8 và F2 kề nhau qua mép khối
  s[1] = s[0]; eq(plain.total(s), 1);
});
test('full: 8 ô ngoài cùng số, ô giữa mang số nào cũng được; khối full khi và chỉ khi 48 điểm', () => {
  ok(E.isFaceFull(faceState([2, 2, 2, 2, 1, 2, 2, 2, 2]), 0)); [0, 1, 2, 3, 5, 6, 7, 8].forEach(i => { const s = E.solved(); s[i] = 9; ok(!E.isFaceFull(s, 0)); ok(!E.isFull(s)); eq(E.fullFaces(s), 5); });
  const dots = E.applyAll(E.solved(), E.parse("U D' R L' F B' U D'")); ok(E.isFull(dots)); eq(E.fullFaces(dots), 6); eq(plain.total(dots), 48); ok(CENTERS.every(c => dots[c] !== dots[c - 1]));
  for (let i = 0; i < 2000; i++) { const s = scramble('fu' + i, i % 4 + 1), t = s.slice(); eq(E.isFull(s), plain.total(s) === 48); CENTERS.forEach(c => { t[c] = 0; }); eq([E.isFull(t), E.fullFaces(t), plain.total(t)], [E.isFull(s), E.fullFaces(s), plain.total(s)]); }
});

console.log('decision');
const rule = o => Object.assign({}, D.DEFAULT_RULES, o), ctx = o => Object.assign({ rules: D.DEFAULT_RULES, scorer: plain, rng: 1, lastMove: null, plan: [], seen: () => false }, o);
/* Viết lại cách nhìn trước theo kiểu liệt kê thẳng mọi đường, chấm khối cuối bằng total. Trả điểm cuối cao nhất và số nước của đường ngắn nhất tới khối full. */
function brute(state, first, depth) {
  let reach = -1, len = 0;
  (function go(s, m, k) { const t = E.applyMove(s, m); if (k === depth || E.isFull(t)) { const v = plain.total(t); if (v > reach || (v === reach && k < len)) { reach = v; len = k; } return; } E.MOVES.forEach(n => { if (n.name !== m.inverse) go(t, n, k + 1); }); })(state, first, 1);
  return [reach, len];
}
test('mặc định: nhìn trước 3 nước, đi 1 nước, dừng khi 6 mặt full', () => eq(D.DEFAULT_RULES, { depth: 3, commit: 'first', diagonal: false, allowSameFace: true, allowRepeat: true, allowDecrease: true, tie: 'random', stop: 'all-faces' }));
test('hiệu điểm A3 − A0 của cả 18 nước đầu khớp với liệt kê thẳng mọi đường; nước chọn có hiệu cao nhất', () => { for (let i = 0; i < 24; i++) { const s = scramble('d' + i, [25, 2, 3, 4][i % 4]), depth = i < 16 ? 3 : i % 2 + 1, k = E.key(s), a0 = plain.total(s), d = D.decide(s, ctx({ rng: i, rules: rule({ depth }) })), all = E.MOVES.map(m => brute(s, m, depth)), top = Math.max(...all.map(a => a[0])), short = Math.min(...all.filter(a => a[0] === top).map(a => a[1]));
  eq(d.candidates.map(c => c.move), names); eq(d.candidates.map(c => [c.reach, c.path.length]), all); eq(d.candidates.map(c => c.gain), all.map(a => a[0] - a0)); eq(E.key(s), k);
  d.candidates.forEach(c => { eq(c.path[0], c.move); eq(plain.total(E.applyAll(s, c.path)), c.reach); c.path.forEach((m, j) => ok(!j || m !== E.move(c.path[j - 1]).inverse)); eq(c.score, plain.total(c.state)); eq(c.delta, c.score - a0); });
  eq(d.best.map(c => c.move), names.filter((_, j) => all[j][0] === top && all[j][1] === short)); ok(d.best.includes(d.chosen)); } });
test('cấm xoay ngược nước vừa đi: đúng một nước bị loại, dù nó cho điểm cao nhất', () => {
  for (const m of E.MOVES) { const d = D.decide(E.applyMove(scramble('x'), m), ctx({ lastMove: m.name })); eq(d.candidates.filter(c => c.blocked).map(c => [c.move, c.blocked]), [[m.inverse, 'reverse']]); }
  const d = D.decide(E.applyMove(E.solved(), 'R'), ctx({ lastMove: 'R', rules: rule({ depth: 1 }) })); eq(d.candidates.find(c => c.move === "R'").reach, 48); ok(d.chosen.move !== "R'"); eq(D.decide(E.solved(), ctx()).candidates.filter(c => c.blocked).length, 0);
});
test('khối cách full 1, 2, 3 nước: đi đúng đường ngắn nhất tới full', () => { for (let n = 1; n <= 3; n++) for (let i = 0; i < 40; i++) { let s = scramble('sh' + i, n), k = 0, last = null; while (!E.isFull(s)) { const c = D.decide(s, ctx({ rng: i, lastMove: last })).chosen; ok(c.path.length <= n - k); s = c.state; last = c.move; k++; } ok(k <= n); } });
test('phá hoà: first lấy phương án đầu; random rút đều trong nhóm tốt nhất', () => {
  const one = rule({ depth: 1 }), d = D.decide(E.solved(), ctx({ rules: rule({ depth: 1, tie: 'first' }) })); eq(d.chosen.move, d.best[0].move); eq(d.rng, 1);
  const n = d.best.length, seen = {}; ok(n > 1); let rng = 5;
  for (let i = 0; i < 6000; i++) { const x = D.decide(E.solved(), ctx({ rng, rules: one })); rng = x.rng; seen[x.chosen.move] = (seen[x.chosen.move] || 0) + 1; }
  eq(Object.keys(seen).sort(), d.best.map(c => c.move).sort()); Object.values(seen).forEach(v => ok(Math.abs(v - 6000 / n) < 5 * Math.sqrt(6000 / n), JSON.stringify(seen)));
});
test('ba ràng buộc tuỳ chọn chỉ loại đúng thứ của nó', () => {
  const s = scramble('x'), seenKey = E.key(E.applyMove(s, 'F2')), out = (o, c) => D.decide(s, ctx(Object.assign({ rules: rule(o) }, c))).candidates.filter(x => x.blocked).map(x => x.move);
  eq(out({ allowSameFace: false }, { lastMove: 'R' }), ['R', "R'", 'R2']); D.decide(s, ctx({ rules: rule({ allowSameFace: false }) })).candidates.forEach(c => c.path.forEach((m, j) => ok(!j || m[0] !== c.path[j - 1][0])));
  eq(out({ allowRepeat: false }, { seen: k => k === seenKey }), ['F2']);
  const none = D.decide(E.solved(), ctx({ rules: rule({ allowDecrease: false }) })); eq(none.chosen, null); eq(none.candidates.length, 18);
});
test('đang đi dở đường đã chọn: theo đúng nước kế, không rút số; nước ấy bị chặn thì chọn lại', () => {
  const s = scramble('pl'), d = D.decide(s, ctx({ plan: ['L2', 'U'], rng: 7 })); eq([d.chosen.move, d.following, d.plan, d.rng], ['L2', true, ['U'], 7]);
  const r = D.decide(s, ctx({ plan: ['L2', 'U'], rng: 7, rules: rule({ commit: 'path', allowRepeat: false }), seen: k => k === E.key(E.applyMove(s, 'L2')) })); eq(r.following, false); ok(r.chosen.move !== 'L2'); eq(r.plan, r.chosen.path.slice(1));
});

console.log('experiment');
const snap = x => { const e = x.current(); return JSON.stringify([x.cursor, arr(e.state), e, x.stop(), (x.next() || {}).move, x.diagnose()]); };
const run = (x, n) => { let k = 0; while (k < n && x.step()) k++; return k; };
const make = (seed, rules, steps) => { const x = new Experiment(rules); x.shuffle(seed, steps || 25); return x; };
test('shuffle: 25 nước, thống kê về 0, bước xáo không tính vào bước giải', () => { const x = make('a'); run(x, 9); x.shuffle('b', 25); eq(x.last.moves.length, 25); eq(E.key(x.current().state), E.key(E.applyAll(E.solved(), x.last.moves))); const e = x.current(); eq([x.cursor, x.entries.length, e.unique, e.repeated, e.up, e.same, e.down, e.best], [0, 1, 1, 0, 0, 0, 0, e.score]); });
test('step: đúng một bước, đúng nước đã báo trước', () => { const x = make('s'); for (let i = 0; i < 200; i++) { const n = x.next(), b = x.current(); if (!n) break; ok(x.step()); eq(x.current().move, n.move); eq(E.key(x.current().state), E.key(E.applyMove(b.state, n.move))); eq(x.cursor, i + 1); } });
test('undo, redo: khôi phục đủ trạng thái, thống kê, rng; bước tới sau undo trùng lần chạy cũ', () => {
  const x = make('u'), shots = [snap(x)]; for (let i = 0; i < 60 && x.step(); i++) shots.push(snap(x));
  for (let i = shots.length - 2; i >= 0; i--) { ok(x.undo()); eq(snap(x), shots[i]); } ok(!x.undo());
  for (let i = 1; i <= 30; i++) { ok(x.redo()); eq(snap(x), shots[i]); } for (let i = 31; i < shots.length; i++) { ok(x.step()); eq(snap(x), shots[i]); } ok(!x.redo());
  const y = make('u'); run(y, 60); eq(snap(y), shots[shots.length - 1]);
});
test('restart: đúng khối sau lần xáo gần nhất, kể cả sau Reset; tái lập đúng đường đi, hoặc rút dãy phá hoà mới', () => {
  const x = make('r'), k = x.current().key; run(x, 40); const path = x.entries.map(e => e.move).join(' ');
  x.restart(); eq(x.current().key, k); eq(x.cursor, 0); run(x, 40); eq(x.entries.map(e => e.move).join(' '), path);
  x.reset(); ok(E.isFull(x.current().state)); x.restart(); eq(x.current().key, k);
  x.restart(true); eq(x.current().key, k); run(x, 40); assert.notStrictEqual(x.entries.map(e => e.move).join(' '), path);
});
test('thống kê khớp với đếm lại từ lịch sử', () => { const x = make('st', { tie: 'first' }); run(x, 120); const es = x.entries, e = x.current(), d = es.slice(1).map((v, i) => v.score - es[i].score); eq([e.up, e.same, e.down], [d.filter(v => v > 0).length, d.filter(v => v === 0).length, d.filter(v => v < 0).length]); eq(e.best, Math.max(...es.map(v => v.score))); eq(e.unique, new Set(es.map(v => v.key)).size); eq(e.unique + e.repeated, es.length); });
test('dừng khi cả 6 mặt full, không xoay tiếp được', () => { let n = 0; for (let i = 0; i < 40; i++) { const x = make('one' + i, {}, 1); run(x, 50); if (x.stop() === 'all-faces') { n++; const c = x.cursor; ok(!x.step()); eq(x.cursor, c); eq(x.next(), null); ok(E.isFull(x.current().state)); } } ok(n > 0); });
test('điều kiện dừng: 6 mặt full luôn dừng, kể cả khi ô giữa lệch số; any-face chỉ khi được chọn', () => {
  const at = (stop, text) => { const x = new Experiment({ stop }), m = E.parse(text); x.last = { seed: 'q', steps: m.length, moves: m, state: E.applyAll(E.solved(), m) }; x.restart(); return x.stop(); }, dots = "U D' R L' F B' U D'";
  eq(['all-faces', 'any-face'].map(s => at(s, dots)), ['all-faces', 'all-faces']); eq(['all-faces', 'any-face'].map(s => at(s, 'U')), [null, 'any-face']); eq(at('any-face', "U R F2 L D' B"), null); eq(new Experiment().stop(), 'all-faces');
});
test('không bước nào xoay ngược bước trước, qua mọi bộ luật', () => { for (const rules of [{}, { depth: 1 }, { depth: 2 }, { commit: 'path' }, { tie: 'first' }]) for (let i = 0; i < 6; i++) { const x = make('nr' + i, rules); run(x, 60); x.entries.forEach((e, j) => ok(j < 2 || e.move !== E.move(x.entries[j - 1].move).inverse)); } });
test('A2 luôn khác A0: hai nước liền chỉ về chỗ cũ khi nước sau là nước ngược, và nước ấy bị cấm', () => {
  for (const a of E.MOVES) for (const b of E.MOVES) eq(E.key(E.applyAll(ids(), [a.name, b.name])) === E.key(ids()), b.name === a.inverse, a.name + ' ' + b.name);
  for (let i = 0; i < 30; i++) {
    const x = make('two' + i, {}, [25, 5][i % 2]); run(x, 60);
    x.entries.forEach((e, j) => {
      ok(j < 2 || e.key !== x.entries[j - 2].key); if (!e.path) return;
      const s = [x.entries[j - 1].state]; e.path.forEach(m => s.push(E.applyMove(s[s.length - 1], m)));
      s.forEach((v, k) => ok(k < 2 || E.key(v) !== E.key(s[k - 2])));
    });
  }
});
test('đi hết đường: cứ ba nước lại chọn một lần, điểm cuối đường đúng như đã tính', () => { for (let i = 0; i < 12; i++) { const x = make('pa' + i, { commit: 'path' }); run(x, 45); x.entries.slice(1).forEach((e, j) => { eq(e.following, j % 3 !== 0); if (!e.following) { eq(x.entries.slice(j + 1, j + 4).map(v => v.move), e.path.slice(0, x.entries.length - 1 - j)); if (x.entries[j + 3]) eq(x.entries[j + 3].score, e.reach); } }); } });
test('đổi luật chọn: chạy lại trên cùng khối; chỉ đổi điều kiện dừng: giữ lịch sử', () => { const x = make('rule'), k = x.current().key; run(x, 12); eq(x.setRules({ stop: 'any-face' }), false); eq(x.entries.length, 13); eq(x.setRules({ diagonal: true }), true); eq([x.entries.length, x.current().key, x.scorer.max], [1, k, 72]); run(x, 5); eq(x.setRules({ depth: 2 }), true); eq(x.entries.length, 1); });
test('dò vòng lặp: luật xác định thì chu kỳ báo ra lặp lại mãi', () => {
  let n = 0;
  for (let i = 0; i < 24; i++) for (const extra of [{}, { depth: 1 }, { commit: 'path' }]) { const x = make('cy' + i, Object.assign({ tie: 'first' }, extra)); let c = null; for (let k = 0; k < 400 && !c && x.step(); k++) c = x.diagnose().cycle; if (!c) continue; n++; const at = x.cursor; run(x, 3 * c.period); for (let k = at; k < x.entries.length; k++) eq(x.entries[k].key, x.entries[k - c.period].key); }
  ok(n > 50, n + ' chu kỳ');
});
test('dò vòng lặp: phá hoà ngẫu nhiên thì chỉ kết luận khi cả vòng không có lượt hoà', () => {
  let open = 0, sure = 0;
  for (let i = 0; i < 60; i++) { const x = make('rc' + i, { depth: i % 3 + 1 }); for (let k = 0; k < 100 && x.step(); k++) { const d = x.diagnose(); if (!d.repeat) continue; eq(E.key(x.entries[d.repeat.step].state), x.current().key); eq(E.applyAll(x.entries[d.repeat.step].state, d.repeat.moves), x.current().state); eq(d.repeat.gap, d.repeat.moves.length); eq(d.repeat.count, x.entries.slice(0, x.cursor + 1).filter(e => e.key === x.current().key).length); if (d.cycle) { sure++; ok(x.entries.slice(d.cycle.from + 1, x.cursor + 1).every(e => e.ties === 1)); const at = x.cursor, p = d.cycle.period; run(x, 2 * p); for (let j = at; j < x.entries.length; j++) eq(x.entries[j].key, x.entries[j - p].key); break; } else open++; } }
  ok(open > 0, 'không gặp ca mở'); if (verbose) console.log(`    ${open} lần lặp chưa kết luận, ${sure} vòng chắc chắn`);
});

console.log('batch');
test('mỗi lần thử trùng với thí nghiệm thủ công cùng seed', () => { for (const rules of [{}, { tie: 'first' }, { commit: 'path' }, { depth: 1 }, { diagonal: true, allowSameFace: false }, { allowRepeat: false, commit: 'path' }, { allowDecrease: false }, { stop: 'any-face' }]) for (let i = 1; i <= 6; i++) { const cfg = { trials: 15, shuffleSteps: 25, maxSteps: 80, seed: 'bt', rules: Object.assign({}, D.DEFAULT_RULES, rules) }, t = B.runTrial(cfg, i), x = make(t.seed, rules); let peak = false, blind = false; const look = () => { const g = x.diagnose().terrain; if (g) { peak = peak || g.near === 'peak'; blind = blind || g.noGain; } }; look(); for (let k = 0; k < 80 && x.step(); k++) look(); const e = x.current(); eq([t.initial, t.final, t.best, t.steps, t.repeated, t.localMax, t.noGain, t.full], [x.entries[0].score, e.score, e.best, x.cursor, e.repeated > 0, peak, blind, E.isFull(e.state)]); eq(t.scores, x.entries.map(v => v.score)); } });
test('tổng hợp: tỷ lệ, trung bình, phân phối, đường trung bình, CSV', () => {
  const cfg = { trials: 200, shuffleSteps: 5, maxSteps: 30, seed: 1, rules: D.DEFAULT_RULES }, all = B.collector(cfg), ts = []; for (let i = 1; i <= 200; i++) { const t = B.runTrial(cfg, i); ts.push(t); all.add(t); }
  const r = all.result(), mean = f => ts.reduce((a, t) => a + f(t), 0) / 200, near = (a, b) => ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b), won = ts.filter(t => t.full);
  ok(won.length > 0); near(r.summary.fullRate, won.length / 200); near(r.summary.meanFinal, mean(t => t.final)); near(r.summary.meanStepsFull, won.reduce((a, t) => a + t.steps, 0) / won.length);
  eq(r.histogram.reduce((a, b) => a + b), 200); eq(r.meanCurve.length, 31); near(r.meanCurve[0], mean(t => t.initial)); near(r.meanCurve[30], mean(t => t.final));
  const csv = B.toCsv(r.rows).trim().split('\n'); eq(csv.length, 201); eq(csv[1].split(',').length, csv[0].split(',').length); ok(csv[1].startsWith('1,1#1,'));
});

console.log(failed ? `${failed} mục sai, ${passed} mục đạt` : `${passed} mục đạt`);
process.exit(failed ? 1 : 0);
