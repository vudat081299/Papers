#!/usr/bin/env node
/* Bài tự kiểm phần tính của bộ Physics: so với số tính tay hoặc nghiệm đóng. Chạy: node common/ui/fields/physics/tools/check.cjs */
'use strict';
let P; global.Kit = { define: (_, f) => { P = f(); } };
require('../js/calc.js');
let n = 0, bad = 0;
function eq(name, got, want, tol = 1e-6) {
  n++;
  const ok = got === want || Math.abs(got - want) <= tol * Math.max(1, Math.abs(want));
  if (!ok) { bad++; console.log('SAI  ' + name + ': ra ' + got + ', phải là ' + want); }
}
const F = (r, s) => r.forces.find((f) => f.symbol === s);

/* Lực. 4 kg, dốc 30°, g = 9.8: mg = 39.2; mg sin30 = 19.6; N = mg cos30 = 33.948; μs = 0.7 giữ được (23.76 > 19.6); μk = 0.2 trượt, a = 9.8(0.5 − 0.2·0.86603) = 3.2026 */
const inc = (o) => P.forces({ mass: 4, incline: 30, forces: [{ symbol: 'W', kind: 'weight' }, { symbol: 'N', kind: 'normal' }, Object.assign({ symbol: 'f', kind: 'friction' }, o)] });
let r = inc({ static: .7, kinetic: .5 });
eq('mg', F(r, 'W').mag, 39.2); eq('Wx', F(r, 'W').x, -19.6); eq('N', F(r, 'N').mag, 33.948196, 1e-5); eq('ma sát nghỉ', F(r, 'f').x, 19.6); eq('đứng yên', r.net.mag, 0); eq('state', r.state, 'rest');
r = inc({ static: .3, kinetic: .2 });
eq('ma sát trượt', F(r, 'f').mag, 6.789639, 1e-5); eq('a trượt', r.a, 3.20259, 1e-5); eq('chiều', r.net.x < 0, true); eq('state', r.state, 'slides');
eq('đang đi lên: ma sát xuống dốc', inc({ kinetic: .2, moving: 1 }).net.x, -26.389639, 1e-5);
/* Kéo 50 N chếch 37° (sin 0.60182, cos 0.79864) thùng 10 kg: N = 98 − 30.0908 = 67.9092 */
r = P.forces({ mass: 10, forces: [{ symbol: 'W', kind: 'weight' }, { symbol: 'N', kind: 'normal' }, { symbol: 'F', magnitude: 50, angle: 37 }, { symbol: 'f', kind: 'friction', mu: .25 }] });
eq('N khi kéo chếch', F(r, 'N').mag, 67.90925, 1e-5); eq('ΣF kéo chếch', r.net.x, 39.93178 - 16.97731, 1e-5);
/* Hai dây 30° treo 100 N: T = 100/(2 sin30) = 100. Dây 30° và 45°: T1 = 100 cos45/sin75 = 73.205, T2 = 100 cos30/sin75 = 89.658 */
const hang = (a, b) => P.forces({ forces: [{ symbol: 'T1', magnitude: '?', angle: 180 - a }, { symbol: 'T2', magnitude: '?', angle: b }, { symbol: 'W', magnitude: 100, angle: -90 }] });
eq('T dây 30/30', F(hang(30, 30), 'T1').mag, 100); eq('T1 dây 30/45', F(hang(30, 45), 'T1').mag, 73.20508, 1e-6); eq('T2 dây 30/45', F(hang(30, 45), 'T2').mag, 89.65755, 1e-6); eq('cân bằng', hang(30, 45).net.mag, 0);

/* Dây kéo chếch 20° giữ khối 4 kg trên dốc nhẵn 30°: T = 19.6/cos20 = 20.857894; N = 33.948196 − 19.6·tan20 = 26.814380 */
r = P.forces({ mass: 4, incline: 30, forces: [{ symbol: 'W', kind: 'weight' }, { symbol: 'N', kind: 'normal' }, { symbol: 'T', magnitude: '?', angle: 20 }] });
eq('T có mặt đỡ', F(r, 'T').mag, 20.857894, 1e-6); eq('N có dây kéo', F(r, 'N').mag, 26.814380, 1e-6); eq('cân bằng có mặt đỡ', r.net.mag, 0);
eq('một dây chếch không treo được vật', P.forces({ mass: 2, forces: [{ kind: 'weight' }, { magnitude: '?', angle: 45 }] }).solved, false);
eq('chỉ cho static thì kinetic bằng nó', F(inc({ static: .3 }), 'f').mag, .3 * 33.948196, 1e-5); eq('đang lên dốc: chiều trượt', inc({ kinetic: .2, moving: 1 }).dir, 1);
eq('lực rất nhỏ không bị làm tròn về 0', P.forces({ mass: 2e-9, forces: [{ kind: 'weight' }, { magnitude: 1.5e-8, angle: 90 }] }).net.mag, 4.6e-9, 1e-15);
eq('nhấc khỏi mặt', P.forces({ mass: 1, forces: [{ kind: 'weight' }, { kind: 'normal' }, { magnitude: 20, angle: 90 }] }).state, 'lifts');

/* Ném xiên. 20 m/s, 30°, g = 10: T = 2, H = 5, R = 34.641. Ném ngang 10 m/s từ 20 m: T = 2, R = 20. 45°: R = v²/g */
r = P.shot({ speed: 20, angle: 30, g: 10 });
eq('T', r.T, 2); eq('H', r.H, 5); eq('R', r.R, 34.641016, 1e-6); eq('vy lúc chạm', r.at(2).vy, -10); eq('đỉnh', r.at(r.tH).y, 5);
r = P.shot({ speed: 10, angle: 0, height: 20, g: 10 }); eq('ném ngang T', r.T, 2); eq('ném ngang R', r.R, 20); eq('ném ngang H', r.H, 20);
eq('45°', P.shot({ speed: 14, angle: 45 }).R, 20); eq('góc phụ nhau', P.shot({ speed: 15, angle: 25 }).R, P.shot({ speed: 15, angle: 65 }).R); eq('90°', P.shot({ speed: 9.8, angle: 90 }).R, 0);

/* Mạch. 12 V, 4 Ω nối tiếp (6 ∥ 12 = 4 Ω): I = 1.5, V song song = 6, I6 = 1, I12 = 0.5, P = 18 */
const c1 = () => ({ battery: { emf: 12 }, circuit: { series: [{ R: 4 }, { parallel: [{ R: 6 }, { R: 12 }] }] } });
r = P.circuit(c1());
eq('Rtd', r.R, 8); eq('I', r.I, 1.5); eq('V4', r.leaves[0].V, 6); eq('I6', r.leaves[1].I, 1); eq('I12', r.leaves[2].I, .5); eq('ΣP', P.sum(r.leaves.map((l) => l.P)), 18); eq('P nguồn', r.P, 18);
/* Pin 9 V trong 1 Ω, tải 8 Ω: I = 1, U = 8 */
r = P.circuit({ battery: { emf: 9, internal: 1 }, circuit: { R: 8 } }); eq('I pin thật', r.I, 1); eq('U hai cực', r.U, 8);
/* Khoá mở: I = 0, cả áp nằm ở khoá. Vôn kế song song không đổi dòng. */
r = P.circuit({ battery: { emf: 6 }, circuit: { series: [{ type: 'switch', closed: false }, { R: 3 }] } }); eq('khoá mở', r.I, 0); eq('áp ở khoá', r.leaves[0].V, 6); eq('áp ở R', r.leaves[1].V, 0);
r = P.circuit({ battery: { emf: 6 }, circuit: { series: [{ type: 'ammeter' }, { parallel: [{ R: 3 }, { type: 'voltmeter' }] }] } }); eq('ampe kế', r.leaves[0].I, 2); eq('vôn kế', r.leaves[2].V, 6); eq('dòng qua vôn kế', r.leaves[2].I, 0);
/* Khoá đóng nối tắt bóng: bóng không có dòng. Không còn điện trở nào: đoản mạch. */
r = P.circuit({ battery: { emf: 6 }, circuit: { series: [{ R: 2 }, { parallel: [{ R: 4 }, { type: 'switch' }] }] } }); eq('nối tắt I', r.I, 3); eq('bóng bị tắt', r.leaves[1].I, 0); eq('dòng qua khoá', r.leaves[2].I, 3);
eq('đoản mạch', P.circuit({ battery: { emf: 6 }, circuit: { type: 'switch' } }).short, true);

/* Quang. f = 10: d = 30 → 15, m −0.5; d = 5 → −10, m 2; phân kì d = 10 → −5, m 0.5; gương lõm f 20, d 30 → 60, m −2; gương lồi f 20, d 20 → −10, m 0.5 */
const im = (k, f, d, di, m) => { const i = P.image(k, f, d); eq(k + ' di', i.di, di); eq(k + ' m', i.m, m); };
im('converging-lens', 10, 30, 15, -.5); im('converging-lens', 10, 5, -10, 2); im('converging-lens', 10, 20, 20, -1); im('diverging-lens', 10, 10, -5, .5); im('concave-mirror', 20, 30, 60, -2); im('convex-mirror', 20, 20, -10, .5);
eq('vật ở tiêu điểm', P.image('converging-lens', 10, 10).far, true);

/* Chuyển động. 0 → 3 m/s² trong 4 s: v 12, x 24; đều 5 s: x 84; hãm −4 trong 3 s: v 0, x 102 */
let m = P.motion({ segments: [{ a: 3, duration: 4 }, { a: 0, duration: 5 }, { a: -4, duration: 3 }] });
eq('v(4)', m.at(4).v, 12); eq('x(4)', m.at(4).x, 24); eq('x(9)', m.at(9).x, 84); eq('x(12)', m.at(12).x, 102); eq('v(12)', m.at(12).v, 0); eq('a(12)', m.at(12).a, -4); eq('a(4)', m.at(4).a, 0);
/* Tung đứng 14.7 m/s: đỉnh lúc 1.5 s, cao 11.025 */
m = P.motion({ v0: 14.7, segments: [{ a: -9.8, duration: 3 }] }); eq('lúc đổi chiều', m.turns[0], 1.5); eq('cao nhất', m.at(1.5).x, 11.025); eq('về chỗ cũ', m.at(3).x, 0);
/* Xe đi đều 20 m/s, xe cảnh sát a = 4 xuất phát lúc 0: gặp lúc t = 10 s, x = 200 */
const A = P.motion({ segments: [{ v: 20, duration: 12 }] }), B = P.motion({ segments: [{ a: 4, duration: 12 }] });
eq('gặp nhau', P.meet(A, B, 12).join(), '0,10'); eq('chỗ gặp', B.at(10).x, 200);
/* Khởi hành trễ 2 s, đuổi 6 m/s với 4 m/s: gặp lúc 6 s */
eq('đuổi kịp', P.meet(P.motion({ segments: [{ v: 4, duration: 10 }] }), P.motion({ segments: [{ v: 0, duration: 2 }, { v: 6, duration: 8 }] }), 10).map((t) => +t.toFixed(6)).join(), '0,6');

/* Sóng. Hai sóng ngược chiều: 2A sin(kx) cos(ωt), nút ở bội số λ/2; ngược pha cùng chiều: tắt; 90°: A√2 */
const w = (o) => Object.assign({ amplitude: 1, wavelength: 4, frequency: .5 }, o);
let W = [w(), w({ direction: -1 })];
eq('sóng dừng', P.wave.sum(W, 1, .25), 2 * Math.sin(Math.PI / 2) * Math.cos(Math.PI / 4)); eq('nút', P.wave.envelope(W, 2), 0, 1e-9); eq('bụng', P.wave.envelope(W, 1), 2);
eq('ngược pha', P.wave.envelope([w(), w({ phase: 180 })], .7), 0, 1e-9); eq('lệch 90°', P.wave.envelope([w(), w({ phase: 90 })], 3), Math.SQRT2);
eq('đi một λ trong một T', P.wave.y(w(), .3 + 4, 2), P.wave.y(w(), .3, 0)); eq('chiều +x', P.wave.y(w(), 1 + .5 * 4 * .1, .1), 1);
for (const x of [0, .4, 1.3]) for (const W2 of [W, [w(), w({ phase: 50, amplitude: .6, direction: -1 })]]) { let top = 0; for (let t = 0; t < 2; t += .001) top = Math.max(top, Math.abs(P.wave.sum(W2, x, t))); eq('đường bao = cực đại theo t', P.wave.envelope(W2, x), top, 1e-4); }

/* Điện. 1 nC cách 1 m: 8.98755 N/C, 8.98755 V. Lưỡng cực ±1 nC ở ±1 m, giữa: E = 2·8.98755, V = 0 */
r = P.field([{ q: 1e-9, x: 0, y: 0 }], 0, 1); eq('E', r.mag, 8.9875518); eq('chiều E', r.y > 0, true); eq('V', P.potential([{ q: 1e-9, x: 0, y: 0 }], 0, 2), 4.4937759);
const di = [{ q: 1e-9, x: -1, y: 0 }, { q: -1e-9, x: 1, y: 0 }]; eq('E giữa lưỡng cực', P.field(di, 0, 0).x, 17.9751036); eq('V giữa', P.potential(di, 0, 0), 0);
const box = { x0: -4, x1: 4, y0: -3, y1: 3 };
let L = P.fieldLines(di, { box, per: 12, r: .15 }); eq('12 đường ra khỏi +', L.filter((l) => l.from === di[0]).length, 12); eq('12 đường vào −', L.filter((l) => l.to === di[1]).length, 12);
const q2 = [{ q: 2e-9, x: -1, y: 0 }, { q: -1e-9, x: 1, y: 0 }]; L = P.fieldLines(q2, { box, per: 8, r: .15 }); eq('+2 có 16 đường', L.filter((l) => l.from === q2[0]).length, 16); eq('−1 nhận 8', L.filter((l) => l.to === q2[1]).length, 8);
L = P.fieldLines([{ q: 1e-9, x: -1, y: 0 }, { q: 1e-9, x: 1, y: 0 }], { box, per: 8, r: .15 }); eq('hai dương: không đường nào nối', L.filter((l) => l.to).length, 0);
for (const c of [[4, -1], [-5, 1], [3, -1]]) { const q = [{ q: c[0] * 1e-9, x: -1, y: 0 }, { q: c[1] * 1e-9, x: 1, y: 0 }], l = P.fieldLines(q, { box, per: 8, r: .15 }), n = (k) => l.filter((o) => o.from === k || o.to === k).length; eq('tỉ lệ đường ' + c + ', lớn', n(q[0]), 8 * Math.abs(c[0])); eq('tỉ lệ đường ' + c + ', nhỏ', n(q[1]), 8); }
eq('một âm: 8 đường vào', P.fieldLines([{ q: -1e-9, x: 0, y: 0 }], { box, per: 8, r: .15 }).length, 8);

/* Cơ năng. Dốc thẳng 10 → 0 m, không ma sát: v = √(2·9.8·10) = 14; bảo toàn; dốc 3-4-5 dài 50 m: a = 5.88, T = 4.1239 */
r = P.ride({ mass: 2, track: [[0, 30], [40, 0]] }); let z = r.S[r.S.length - 1];
eq('v chân dốc', z.v, Math.sqrt(2 * 9.8 * 30), 1e-4); eq('thời gian', r.T, Math.sqrt(2 * 50 / 5.88), 1e-3); eq('U cuối', z.U, 0); eq('quãng đường', z.d, 50, 1e-3);
r = P.ride({ mass: 2, track: [[0, 30], [40, 0]], friction: 4 }); z = r.S[r.S.length - 1]; eq('nhiệt = f·s', z.Q, 200, 1e-3); eq('K cuối', z.K, 588 - 200, 1e-3);
r = P.ride({ mass: 1, track: [[0, 5], [5, 0], [10, 5]], tmax: 12 }); const drift = Math.max(...r.S.map((s) => Math.abs(s.K + s.U + s.Q - r.E0) / r.E0)); eq('bảo toàn, máng không ma sát', drift, 0, 1e-3);
r = P.ride({ mass: 60, track: [[0, 12], [15, 2], [25, 7], [40, 0], [52, 0]], friction: 30, tmax: 60 }); eq('bảo toàn, có ma sát', Math.max(...r.S.map((s) => Math.abs(s.K + s.U + s.Q - r.E0) / r.E0)), 0, 1.5e-3);
r = P.ride({ mass: 1, track: [[0, 5], [5, 0], [10, 5]], friction: 1, tmax: 60 }); eq('cuối cùng dừng', r.end, 'rest'); z = r.S[r.S.length - 1]; eq('dừng thì K = 0', z.K, 0);
const pr = P.profile([[0, 5], [5, 0], [10, 3]]); eq('đi qua điểm', pr.h(5), 0); eq('không vọt', Math.min(...Array.from({ length: 101 }, (_, i) => pr.h(i / 10))) >= -1e-9, true); eq('độ dốc', pr.slope(7), (pr.h(7.0001) - pr.h(6.9999)) / .0002, 1e-4);

console.log(bad ? bad + ' / ' + n + ' phép so SAI' : n + ' phép so đều khớp');
process.exit(bad ? 1 : 0);
