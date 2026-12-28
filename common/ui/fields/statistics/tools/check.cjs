#!/usr/bin/env node
/* So phần tính của bộ Statistics với scipy.stats (tools/reference.json, sinh bằng tools/reference.py) và với số trong sách. Chạy: node common/ui/fields/statistics/tools/check.cjs
   -v: in sai số lớn nhất của từng phân phối. Sai số tương đối, trừ chỗ giá trị chuẩn quá nhỏ (dưới 1e-290). */
'use strict';
let C; global.Kit = { define: (_, f) => { C = f(); } };
require('../js/calc.js');
const ref = require('./reference.json'), verbose = process.argv.includes('-v');
let n = 0, bad = 0;
const val = (v) => (v === null ? NaN : +(v === 'inf' ? Infinity : v === '-inf' ? -Infinity : v));
function err(got, want) { want = val(want); if (Object.is(got, want) || got === want) return 0; if (Math.abs(want) < 1e-290) return Math.abs(got) < 1e-280 ? 0 : 1; return Math.abs(got - want) / Math.abs(want); }
function eq(name, got, want, tol = 1e-10) { n++; const e = err(got, want); if (!(e <= tol)) { bad++; console.log(`SAI  ${name}: ra ${got}, phải là ${want} (lệch ${e.toExponential(1)})`); } return e; }

let worst = { e: 0 };
const per = {};
for (const r of ref.dist) {
  const d = C.dist(r.d, r.q), tag = r.d + ' ' + JSON.stringify(r.q);
  const mark = (what, e) => { const k = r.d; per[k] = per[k] || {}; if (!(per[k][what] >= e)) per[k][what] = e; if (e > worst.e) worst = { e, at: tag + ' ' + what }; };
  if (r.mean !== null && !(r.d === 't' && r.q.df <= 1)) eq(tag + ' mean', d.mean, r.mean, 1e-10);
  if (r.sd !== null && !(r.d === 'f' && r.q.df2 <= 2)) eq(tag + ' sd', d.sd, r.sd, 1e-10);
  for (const [x, f, lo, hi] of r.x) {
    mark('f', eq(`${tag} f(${x})`, d.f(x), f, 1e-9));
    const t = d.tails(x);
    mark('cdf', eq(`${tag} P(X ≤ ${x})`, t[0], lo, 1e-9)); if (r.d !== 'uniform' || r.q.max - x > 1e-6) mark('sf', eq(`${tag} P(X > ${x})`, t[1], hi, 1e-9));   // uniform: b − x sát 0, chính x đã làm tròn
  }
  /* Tính ngược: đuôi của phân vị phải trả đúng xác suất đã hỏi (phân phối liên tục) */
  if (!d.discrete && r.d !== 'uniform') for (const p of [1e-200, 1e-100, 1e-30, 1e-12, 1e-6, .001, .03, .2, .5]) { const a = d.inv(p), b = d.inv(1 - p, p), roomy = r.d !== 'beta'; if (a > 1e-290 || a < 0) mark('ngược', eq(`${tag} P(X ≤ inv(${p}))`, d.tails(a)[0], p, 1e-9)); if (roomy && b < 1e290) mark('ngược', eq(`${tag} P(X > inv(1 − ${p}))`, d.tails(b)[1], p, 1e-9)); }
  for (const [side, p, x] of r.inv) mark('inv', eq(`${tag} ${side} = ${p}`, side === 'p' ? d.inv(p) : d.inv(1 - p, p), x, 1e-9));
}
console.log(`Phân phối: ${ref.dist.length} bộ tham số, đuôi tới 1e-250. Lệch tương đối lớn nhất so với scipy ${ref.scipy}: ${worst.e.toExponential(1)} ở ${worst.at}`);
if (verbose) for (const k in per) console.log('  ' + k.padEnd(15) + Object.entries(per[k]).map(([a, b]) => a + ' ' + b.toExponential(1)).join('   '));

let wt = 0;
ref.tests.forEach((t) => {
  const r = C.test(t.d), tag = t.d.test + ' ' + (t.d.tail || ''), e = [eq(tag + ' statistic', r.value, t.value), eq(tag + ' p', r.p, t.p, 1e-9)];
  if (t.df) t.df.forEach((v, i) => e.push(eq(tag + ' df', r.df[i], v)));
  if (t.ci) t.ci.forEach((v, i) => e.push(eq(tag + ' ci', r.ci[i], v, 1e-9)));
  if (t.fisher != null) e.push(eq(tag + ' Fisher', r.fisher, t.fisher, 1e-9));
  if (t.effect != null) e.push(eq(tag + ' effect', r.effect[1], t.effect));
  if (t.expected) t.expected.forEach((q, i) => q.forEach((v, j) => e.push(eq(tag + ' expected', r.expected[i][j], v))));
  wt = Math.max(wt, ...e);
});
ref.prop.forEach((q) => C.wilson(q.k, q.n, q.conf).forEach((v, i) => { n++; if (Math.abs(v - q.wilson[i]) > 1e-12) { bad++; console.log('SAI  Wilson', q, v); } }));
ref.scores.forEach((q) => C.scores(q.n).forEach((v, i) => { n++; if (Math.abs(v - q.z[i]) > 1e-12) { bad++; console.log('SAI  Q–Q', q.n, i, v); } }));
console.log(`Giá trị tới hạn: ${ref.critical.length} ca trái, phải, giữa, hai đuôi`);
console.log(`Kiểm định: ${ref.tests.length} bộ, lệch lớn nhất ${wt.toExponential(1)}`);

/* Số trong sách, tài liệu của R */
const near = (name, got, want, d) => { n++; if (Math.abs(got - want) > .5001 * 10 ** -d) { bad++; console.log(`SAI  ${name}: ra ${got}, sách ghi ${want}`); } };
near('z 0.975', C.z.inv(.975), 1.96, 2); near('t 9, 0.975', C.dist('t', { df: 9 }).inv(.975), 2.262, 3); near('χ² 1, 0.95', C.dist('chi2', { df: 1 }).inv(.95), 3.841, 3); near('F 2, 27, 0.95', C.dist('f', { df1: 2, df2: 27 }).inv(.95), 3.35, 2);
near('Lady tasting tea', C.dist('hypergeometric', { N: 8, K: 4, n: 4 }).P('right', 4), 1 / 70, 12);
near('Placenta previa 2.5%', C.dist('beta', { a: 438, b: 544 }).inv(.025), .415, 3); near('Placenta previa 97.5%', C.dist('beta', { a: 438, b: 544 }).inv(.975), .477, 3);
/* Laplace: 241,945 bé gái, 251,527 bé trai; P(θ ≥ 0.5) = 1.15e-42 (Gelman và cộng sự, BDA) */
near('Laplace', C.dist('beta', { a: 241946, b: 251528 }).tails(.5)[1] * 1e42, 1.15, 2);

/* cut: xác suất → ngưỡng → xác suất. Rời rạc: ngưỡng phải là ngưỡng sát nhất */
[['normal', {}], ['t', { df: 3 }], ['chi2', { df: 5 }], ['f', { df1: 4, df2: 9 }], ['beta', { a: 2, b: 7 }], ['uniform', { min: 2, max: 5 }]].forEach(([k, q]) => { const d = C.dist(k, q); ['left', 'right', 'between', 'outside'].forEach((s) => [.001, .05, .3, .9].forEach((p) => { const c = d.cut(s, p); eq(`cut ${k} ${s} ${p}`, d.P(s, c[0], c[1]), p, 1e-9); })); });
[['binomial', { n: 20, p: .3 }], ['poisson', { mean: 6 }], ['hypergeometric', { N: 60, K: 20, n: 15 }], ['geometric', { p: .3 }], ['negbinomial', { r: 4, p: .5 }]].forEach(([k, q]) => { const d = C.dist(k, q); [.01, .05, .3].forEach((p) => {
  const ok = (name, v) => { n++; if (!v) { bad++; console.log('SAI  cut', k, name, p); } };
  let c = d.cut('left', p)[1]; ok('left', d.P('left', 0, c) <= p + 1e-12 && d.P('left', 0, c + 1) > p);
  c = d.cut('right', p)[0]; ok('right', d.P('right', c) <= p + 1e-12 && d.P('right', c - 1) > p);
  c = d.cut('outside', p); ok('outside', d.P('outside', c[0], c[1]) <= p + 1e-12 && d.P('left', 0, c[0] + 1) > p / 2 && d.P('right', c[1] - 1) > p / 2);
  c = d.cut('between', 1 - p); ok('between', d.P('between', c[0], c[1]) >= 1 - p - 1e-12); }); });
/* open: đúng điều hình hiện ra khi khai "find" và "p" (js/distribution.js không tự tính ngưỡng). ref.critical: scipy, tìm thẳng theo định nghĩa */
for (const r of ref.critical) {
  const d = C.dist(r.d, r.q), c = d.open(r.find, { p: r.p }), tag = `open ${r.d} ${JSON.stringify(r.q)} ${r.find} ${r.p}`;
  if (r.a !== null) eq(tag + ' a', c[0], r.a, 1e-9); if (r.b !== null) eq(tag + ' b', c[1], r.b, 1e-9);
  eq(tag + ' P', d.P(r.find, c[0], c[1]), r.P, 1e-8);
}
{ const z = C.dist('normal'), is = (name, c, want) => want.forEach((v, i) => v !== null && eq('open ' + name, c[i], v, 1e-9));
  is('right a = 3', z.open('right', { a: 3 }), [3, null]); is('left b = −3', z.open('left', { b: -3 }), [null, -3]); is('between a > b', z.open('between', { a: 2, b: 1 }), [2, 2]); is('outside chỉ có a', z.open('outside', { a: 5 }), [5, 5]); is('mặc định right', z.open('right', {}), [1.6448536269514722, null]); }
/* P(a ≤ X ≤ b) của biến rời rạc gồm cả hai đầu: xúc xắc gieo 10 lần, 2 tới 4 mặt sáu */
const b10 = C.dist('binomial', { n: 10, p: 1 / 6 }); eq('between rời rạc', b10.P('between', 2, 4), b10.f(2) + b10.f(3) + b10.f(4)); eq('outside rời rạc', b10.P('outside', 1, 5), 1 - b10.f(2) - b10.f(3) - b10.f(4));

/* Power: d = 0.5, α = 0.05 hai phía, power 0.8 → 63 mỗi nhóm; một nhóm 32 (công thức (1.95996 + 0.84162)² / d²: 31.4 và 62.8) */
eq('n một nhóm', C.sampleSize(.5, .05, 'two', .8, 1), 32); eq('n hai nhóm', C.sampleSize(.5, .05, 'two', .8, 2), 63); near('power tại H0 = α', C.power(0, .05, 'two'), .05, 12); near('power', C.power(2.8, .05, 'greater'), 1 - .12394, 3);
eq('n một phía ngược chiều', C.sampleSize(-.5, .05, 'greater', .8, 1), Infinity);
/* Normal: prior N(100, 15²), một số đo 130, σ 15 → trung bình 115, sd 15/√2 */
const np = C.normalPost(100, 15, 130, 15, 1); eq('normal mean', np.mean, 115); eq('normal sd', np.sd, 15 / Math.SQRT2); eq('normal weight', np.weight, .5);

/* 1 − P tính riêng, phân vị nhanh của mô phỏng, báo lỗi khi dữ liệu sai */
const ok = (name, v) => { n++; if (!v) { bad++; console.log('SAI  ' + name); } };
const throws = (name, fn) => { let hit = false; try { fn(); } catch (e) { hit = !!e.bad; } ok(name, hit); };
eq('phần còn lại của P(Z ≤ 7)', C.dist('normal').Q('left', 0, 7), 1.279812543885835e-12, 1e-8);
for (const [k, q] of [['normal', {}], ['t', { df: 3 }], ['gamma', { shape: 2 }], ['binomial', { n: 40, p: .3 }], ['geometric', { p: .2 }]]) {
  const d = C.dist(k, q), s = C.sampler(d), a = d.inv(.2), b = d.inv(.7);
  for (const f of ['left', 'right', 'between', 'outside']) eq(k + ' P + Q ' + f, d.P(f, a, b) + d.Q(f, a, b), 1, 1e-10);
  for (const u of [1e-6, .003, .0123, .2, .5001, .77, .98, .9999]) ok(k + ' sampler ' + u, Math.abs(s(u) - d.inv(u)) <= (d.discrete ? 0 : 2e-3 * d.sd));
}
throws('tên tham số sai', () => C.dist('normal', { mu: 1 }));
throws('số đếm lẻ', () => C.test({ test: 'chi2', observed: [[12.5, 87.5], [40, 60]] }));
throws('số đếm toàn 0', () => C.test({ test: 'chi2', observed: [0, 0, 0] }));
throws('confidence 95', () => C.test({ test: 'one', sample: [1, 2, 3], confidence: 95 }));
ok('mẫu lớn không cần Fisher', C.test({ test: 'proportions', successes: [5120, 5300], trials: [100000, 100000] }).fisher === null);
console.log(bad ? `${bad} / ${n} sai` : `${n} phép so, đúng hết`); process.exit(bad ? 1 : 0);
