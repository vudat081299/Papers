#!/usr/bin/env node
/* fields/chemistry/tools/check.cjs — kiểm dữ liệu và phần tính của bộ Chemistry, không cần trình duyệt.
   node common/ui/fields/chemistry/tools/check.cjs   (thoát mã 1 khi có chỗ sai)
   Kiểm: 118 nguyên tố, cấu hình electron, ngoại lệ n + ℓ, ion, công thức, cân bằng phương trình, hoá trị và điện tích của phân tử, pH chuẩn độ, mã GHS,
   và mọi khối JSON trong kits/chemistry.html, kits/data/chemistry.json, ví dụ trong README.md. */
'use strict';
const fs = require('fs'), path = require('path'), here = path.join(__dirname, '..'), root = path.join(here, '../../../..');
global.Kit = { define(n, f) { this[n.replace(/-(.)/g, (_, c) => c.toUpperCase())] = f(this); } };
['elements', 'chem', 'smiles', 'ghs'].forEach((f) => require(path.join(here, 'js', f + '.js')));
const E = Kit.chemElements, C = Kit.chemCore, S = Kit.chemSmiles, G = Kit.chemGhs;
let n = 0; const bad = [];
function ok(cond, msg) { n++; if (!cond) bad.push(msg); }
function near(a, b, tol, msg) { ok(Math.abs(a - b) <= tol, msg + ': ' + a + ', phải là ' + b + ' ± ' + tol); }
function run(msg, fn) { try { return fn(); } catch (e) { ok(false, msg + ': ' + (e.bad || e.stack)); return null; } }
const conf = (a) => C.byShell(a).map((x) => x[0] + 'spdf'[x[1]] + x[2]).join(' ');

/* ---- Nguyên tố ---- */
ok(E.list.length === 118, 'phải có 118 nguyên tố');
ok(new Set(E.list.map((e) => e.sym)).size === 118 && new Set(E.list.map((e) => e.name)).size === 118, 'ký hiệu, tên trùng nhau');
const NOBLE = [2, 10, 18, 36, 54, 86, 118], DOWN = [];
E.list.forEach((e, i) => {
  const a = C.shells(e.z), tag = e.sym;
  ok(e.z === i + 1, tag + ': sai thứ tự Z');
  ok(a.reduce((t, x) => t + x[2], 0) === e.z, tag + ': tổng electron khác Z');
  ok(a.every((x) => x[2] >= 1 && x[2] <= 4 * x[1] + 2 && x[1] < x[0]), tag + ': phân lớp quá sức chứa');
  ok(new Set(a.map((x) => x[0] + '.' + x[1])).size === a.length, tag + ': phân lớp lặp');
  ok(Math.max(...a.map((x) => x[0])) === e.period || e.sym === 'Pd', tag + ': n lớn nhất khác chu kì');
  ok(e.period === NOBLE.findIndex((z) => e.z <= z) + 1, tag + ': sai chu kì');
  if (e.group) { const start = [0, ...NOBLE][e.period - 1], k = e.z - start, len = NOBLE[e.period - 1] - start; ok(e.group === (e.period === 1 ? (k === 1 ? 1 : 18) : k <= 2 ? k : k - len + 18), tag + ': sai nhóm'); } else ok((e.z >= 57 && e.z <= 71) || (e.z >= 89 && e.z <= 103), tag + ': thiếu nhóm');
  ok(e.a > 0 && (e.mass[0] === '[' || Math.abs(parseFloat(e.mass) - e.a) < 1e-6), tag + ': khối lượng chữ và số khác nhau');
  if (i && e.a < E.list[i - 1].a) DOWN.push(E.list[i - 1].sym + '>' + e.sym);
  ok(e.en == null || (e.en >= .7 && e.en <= 3.98), tag + ': độ âm điện ngoài khoảng Pauling');
  ok(e.ie == null || (e.ie > 370 && e.ie < 2373), tag + ': năng lượng ion hoá ngoài khoảng');
  ok(e.r == null || (e.r >= 28 && e.r <= 260), tag + ': bán kính ngoài khoảng');
});
['Ar>K', 'Co>Ni', 'Te>I'].forEach((p) => ok(DOWN.includes(p), 'cặp đảo khối lượng ' + p + ' phải có'));
ok(DOWN.filter((p) => E.by[p.split('>')[1]].z <= 83).length === 3, 'khối lượng tới Bi chỉ đảo ở ba cặp, đang có: ' + DOWN);
const odd = E.list.filter((e) => conf(C.madelung(e.z)) !== conf(C.shells(e.z))).map((e) => e.sym).join(' ');
ok(odd === 'Cr Cu Nb Mo Ru Rh Pd Ag La Ce Gd Pt Au Ac Th Pa U Np Cm Lr', 'danh sách ngoại lệ n + ℓ: ' + odd);
[['Cr', '3d5 4s1', 6], ['Cu', '3d10 4s1', 1], ['Pd', '4d10', 0], ['Fe', '3d6 4s2', 4], ['Gd', '4f7 5d1 6s2', 8], ['O', '2s2 2p4', 2], ['N', '2s2 2p3', 3]].forEach(([s, c, u]) => {
  const e = E.by[s]; ok(e.conf.replace(/^\[\w+\]\s*/, '') === c, s + ': cấu hình ' + e.conf); ok(C.unpaired(C.shells(e.z)) === u, s + ': electron độc thân');
});
[['Fe', 2, '3d6'], ['Fe', 3, '3d5'], ['Cu', 2, '3d9'], ['Cu', 1, '3d10'], ['Zn', 2, '3d10'], ['Mn', 2, '3d5']].forEach(([s, q, c]) => ok(conf(C.ion(E.by[s].z, q)).endsWith('3s2 3p6 ' + c), s + q + '+: ' + conf(C.ion(E.by[s].z, q))));
[['Ce', 4, 'Xe'], ['Pb', 2, null], ['Na', 1, 'Ne'], ['Cl', -1, 'Ar'], ['O', -2, 'Ne'], ['Ca', 2, 'Ar'], ['Al', 3, 'Ne']].forEach(([s, q, g]) => ok(g ? conf(C.ion(E.by[s].z, q)) === conf(C.shells(E.by[g].z)) : conf(C.ion(E.by[s].z, q)).endsWith('5d10 6s2'), 'ion ' + s + ' phải giống ' + g));
[['H', 1.008], ['C', 12.011], ['O', 15.999], ['Na', 22.98976928], ['Cl', 35.45], ['Fe', 55.845], ['Zr', 91.222], ['Lu', 174.967], ['U', 238.029]].forEach(([s, m]) => near(E.by[s].a, m, .006, 'khối lượng ' + s));

/* ---- Công thức, phương trình ---- */
[['H2SO4', 98.072], ['Ca(OH)2', 74.09], ['CuSO4.5H2O', 249.68], ['C6H12O6', 180.156], ['Al2(SO4)3', 342.13], ['K4[Fe(CN)6]', 368.35]].forEach(([f, m]) => run(f, () => near(C.mass(C.parse(f).counts), m, .06, 'khối lượng mol ' + f)));
[['SO4^2-', -2], ['NH4^+', 1], ['Fe^3+', 3], ['e^-', -1]].forEach(([f, q]) => run(f, () => ok(C.parse(f).charge === q, f + ': điện tích')));
function balanced(eq, k) {
  const all = eq.left.concat(eq.right), t = {};
  all.forEach((s, i) => { const g = i < eq.left.length ? 1 : -1; Object.keys(s.counts).forEach((x) => { t[x] = (t[x] || 0) + g * k[i] * s.counts[x]; }); t.q = (t.q || 0) + g * k[i] * s.charge; });
  return Object.keys(t).every((x) => t[x] === 0);
}
[['H2 + O2 -> H2O', [2, 1, 2]], ['C3H8 + O2 -> CO2 + H2O', [1, 5, 3, 4]], ['N2 + H2 <=> NH3', [1, 3, 2]], ['Fe + O2 -> Fe2O3', [4, 3, 2]], ['CaCO3 + HCl -> CaCl2 + CO2 + H2O', [1, 2, 1, 1, 1]],
  ['Al(OH)3 + H2SO4 -> Al2(SO4)3 + H2O', [2, 3, 1, 6]], ['MnO4^- + Fe^2+ + H^+ -> Mn^2+ + Fe^3+ + H2O', [1, 5, 8, 1, 5, 4]], ['K2Cr2O7 + HCl -> KCl + CrCl3 + Cl2 + H2O', [1, 14, 2, 2, 3, 7]],
  ['Cu + HNO3 -> Cu(NO3)2 + NO + H2O', [3, 8, 3, 2, 4]], ['Zn -> Zn^2+ + e^-', [1, 1, 2]]].forEach(([s, want]) => run(s, () => {
  const eq = C.equation(s), b = C.balance(eq); ok(String(b.n) === String(want), s + ': ' + JSON.stringify(b)); ok(b.n && balanced(eq, b.n), s + ': chưa bảo toàn');
}));
ok(String(C.balance(C.equation('CH2=CH2 + H2 -> CH3-CH3')).n) === '1,1,1' && String(C.balance(C.equation('H2 + O2 = H2O')).n) === '2,1,2', 'liên kết viết rõ, dấu = làm mũi tên');
['Fe3+ + Cl^- -> FeCl3', 'H2+O2 -> H2O', '1/2 O2 + H2 -> H2O', 'CO(k) + O2 -> CO2', 'Cl- + Na -> NaCl'].forEach((s) => { let t = false; try { C.equation(s); } catch (e) { t = !!e.bad; } ok(t, '"' + s + '" phải báo lỗi'); });
ok(C.balance(C.equation('H2 -> O2')).error === 'none', 'H2 -> O2 phải báo không cân bằng được');

/* ---- Phân tử ---- */
const MAX = { H: [1], C: [4], N: [3], O: [2], F: [1], Cl: [1], Br: [1], I: [1], S: [2, 4, 6], P: [3, 5], B: [3] };
function molecule(m, tag) {
  m.atoms.forEach((a, i) => {
    const w = tag + ', nguyên tử ' + i + ' (' + a.sym + ')';
    if (MAX[a.sym]) { const v = MAX[a.sym].map((x) => (/^[NOPS]$/.test(a.sym) || /^(F|Cl|Br|I)$/.test(a.sym) ? x + a.q : x - Math.abs(a.q))); ok(v.includes(a.sum) || a.odd, w + ': ' + a.sum + ' liên kết với điện tích ' + a.q); }
    if (E.by[a.sym].group > 12) ok(S.VE(a.sym) - a.free - a.sum === a.q, w + ': điện tích hình thức sai');
    if (/^(C|N|O|F)$/.test(a.sym)) ok(a.free + 2 * a.sum <= 8, w + ': quá 8 electron');
  });
  const P = m.P || S.layout(m); let min = 9;
  P.forEach((p, i) => P.slice(0, i).forEach((q) => { min = Math.min(min, Math.hypot(p[0] - q[0], p[1] - q[1])); }));
  ok(min > .5 || P.length < 2, tag + ': hai nguyên tử đè nhau (' + min.toFixed(2) + ')');
}
[['O', 'H2O'], ['N', 'H3N'], ['O=C=O', 'CO2'], ['CC(=O)Oc1ccccc1C(=O)O', 'C9H8O4'], ['Cn1cnc2c1c(=O)n(C)c(=O)n2C', 'C8H10N4O2'], ['OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O', 'C6H12O6'], ['c1ccc2ccccc2c1', 'C10H8'], ['[nH]1cccc1', 'C4H5N'], ['O=[N+]([O-])[O-]', 'NO3'], ['OS(=O)(=O)O', 'H2O4S'], ['C[C@]12CC[C@H]3[C@@H](CCc4cc(O)ccc34)[C@@H]1CC[C@@H]2O', 'C18H24O2']]
  .forEach(([s, f]) => run(s, () => { const m = S.read(s); ok(C.hill(S.counts(m)) === f, s + ': ' + C.hill(S.counts(m)) + ', phải là ' + f); molecule(m, s); }));
/* Số vòng, và lập thể vẽ ra: dấu của nêm / gạch và cis / trans đã đối chiếu với RDKit */
[['c1ccc2[nH]ccc2c1', '5,6'], ['c1ccc2cccc2cc1', '5,7'], ['c1cc2ccc3cccc4ccc(c1)c2c34', '6,6,6,6'], ['c1cc2ccc3ccc4ccc5ccc6ccc1c7c2c3c4c5c67', '6,6,6,6,6,6,6'], ['CC1([C@@H](N2[C@H](S1)[C@@H](C2=O)N)C(=O)O)C', '4,5'], ['C1CCC2(CC1)CCCC2', '5,6']]
  .forEach(([s, r]) => run(s, () => { const m = S.read(s); ok(String(m.rings.map((x) => x.length).sort((a, b) => a - b)) === r, s + ': vòng ' + m.rings.map((x) => x.length)); molecule(m, s); const P = S.layout(m); m.bonds.forEach((b) => near(Math.hypot(P[b.a][0] - P[b.b][0], P[b.a][1] - P[b.b][1]), 1, .02, s + ': độ dài liên kết')); }));
[['C/C=C/C', 0], ['C/C=C\\C', 1], ['C/C=C/1CCCCC1', null], ['C1CCCC/C1=C/C', null]].forEach(([s, cis]) => run(s, () => { const m = S.read(s), P = S.layout(m); if (cis != null) ok((Math.hypot(P[0][0] - P[3][0], P[0][1] - P[3][1]) < 2.2) === !!cis, s + ': sai cis / trans'); }));
ok(S.read('[O-]Cl(=O)(=O)=O').atoms[1].h === 0, 'ClO4⁻'); ok(S.read('[Cu+2]').atoms[0].lp === 0, 'kim loại chuyển tiếp không vẽ cặp electron'); near(S.mass(S.read('[2H]O[2H]')), 20.028, .002, 'khối lượng D2O');
['C1CCC/C=C/CC1', 'C1CC2CCC1C2'].forEach((s) => { let t = false; try { S.layout(S.read(s)); } catch (e) { t = !!e.bad; } ok(t, s + ' phải báo cần toạ độ'); });
['CC(C', 'C(C)(C)(C)(C)C', 'C1CC', 'Xx'].forEach((s) => { let t = false; try { S.read(s); } catch (e) { t = !!e.bad; } ok(t, 'SMILES hỏng "' + s + '" phải báo lỗi'); });

/* ---- Chuẩn độ: đối chiếu công thức tính tay ---- */
const HAc = { kind: 'acid', c: .1, v: 25, pKa: [4.76] }, NaOH = { c: .1 };
near(C.pH(HAc, NaOH, 0), 2.88, .01, 'pH CH3COOH 0.1 M'); near(C.pH(HAc, NaOH, 12.5), 4.76, .005, 'nửa tương đương'); near(C.pH(HAc, NaOH, 25), 8.73, .01, 'điểm tương đương CH3COOH / NaOH');
near(C.pH({ kind: 'acid', c: .1, v: 25 }, NaOH, 0), 1, .001, 'pH HCl 0.1 M'); near(C.pH({ kind: 'acid', c: .1, v: 25 }, NaOH, 25), 7, .001, 'HCl / NaOH'); near(C.pH({ kind: 'acid', c: .1, v: 25 }, NaOH, 50), 12.523, .002, 'dư NaOH');
near(C.pH({ kind: 'base', c: .1, v: 25, pKa: [9.25] }, NaOH, 0), 11.12, .01, 'pH NH3 0.1 M'); near(C.pH({ kind: 'base', c: .1, v: 25, pKa: [9.25] }, NaOH, 25), 5.28, .01, 'NH3 / HCl');

/* ---- GHS ---- */
ok(Object.keys(G.pics).length === 9 && Object.keys(G.name).length === 9 && Object.keys(G.about).length === 9, 'phải đủ chín hình đồ');
[[['H314'], 'GHS05'], [['H225', 'H319'], 'GHS02,GHS07'], [['H301', 'H315'], 'GHS06'], [['H314', 'H335'], 'GHS05,GHS07'], [['H318', 'H315'], 'GHS05'], [['H334', 'H317'], 'GHS08'], [['H272', 'H302', 'H410'], 'GHS03,GHS07,GHS09'], [['H412'], '']].forEach(([h, g]) => ok(String(G.label(h)) === g, h + ': ' + G.label(h) + ', phải là ' + g));
[[['H225', 'H319'], 'Danger'], [['H226'], 'Warning'], [['H228'], null], [['H412'], null], [['H301+H311'], 'Danger'], [['H315', 'EUH066'], 'Warning']].forEach(([h, g]) => ok(G.signal(h) === g, h + ': từ báo hiệu ' + G.signal(h)));
ok(G.say('P305+P351+P338+P310') === G.text['P305+P351+P338'] + ' ' + G.text.P310 && G.say('P999') === null, 'ghép mã P');

/* ---- Dữ liệu trong trang mẫu, bài mẫu, README ---- */
const html = fs.readFileSync(path.join(root, 'kits/chemistry.html'), 'utf8'), md = fs.readFileSync(path.join(here, 'README.md'), 'utf8'), figs = [];
function grab(s, where) { const re = /<figure class="k-viz k-chem-(\w+)[^>]*>[\s\S]*?<script type="application\/json">([\s\S]*?)<\/script>/g; let m; while ((m = re.exec(s))) figs.push([m[1], run(where + ' ' + m[1], () => JSON.parse(m[2])), where + ' #' + m[1]]); }
grab(html, 'kits/chemistry.html'); grab(md, 'README.md');
(function walk(x) { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.type === 'data-figure' && /^chem-/.test(x.name)) figs.push([x.name.slice(5), x.data, 'kits/data/chemistry.json #' + x.name]); Object.values(x).forEach(walk); } })(JSON.parse(fs.readFileSync(path.join(root, 'kits/data/chemistry.json'), 'utf8')));
const KIND = {
  periodic(d, w) { [].concat(d.highlight || [], d.select || [], Object.keys(d.notes || {})).forEach((s) => ok(E.get(s), w + ': không có nguyên tố ' + s)); },
  molecule(d, w) { (d.molecules || [d]).forEach((m) => run(w, () => { const o = m.smiles ? S.read(m.smiles) : S.fromAtoms(m); molecule(o, w + ' ' + (m.name || '')); if (m.formula) ok(C.hill(C.parse(m.formula).counts) === C.hill(S.counts(o)), w + ': "formula" ' + m.formula + ' khác ' + C.hill(S.counts(o))); (m.groups || []).forEach((g) => ok(g.atoms.every((k) => k < o.atoms.length), w + ': "groups" ngoài khoảng')); })); },
  equation(d, w) { (d.equations || [d]).forEach((q) => run(w, () => { const eq = C.equation(q.equation), b = C.balance(eq), k = b.n || eq.left.concat(eq.right).map((s) => s.n || 1); ok(balanced(eq, k), w + ': ' + q.equation + ' không cân bằng'); })); },
  electrons(d, w) { if (d.element) ok(E.get(d.element), w + ': ' + d.element); (d.species || []).forEach((s) => run(w, () => { const p = C.parse(s), z = E.by[Object.keys(p.counts)[0]].z; ok(C.ion(z, p.charge).reduce((t, x) => t + x[2], 0) === z - p.charge, w + ': số electron của ' + s); })); },
  energy(d, w) { const e = d.paths.map((p) => p.points.map((q) => (typeof q === 'number' ? q : q.e))); e.forEach((p) => { ok(p.length % 2 && p.every((v, i) => !i || (i % 2 ? v > p[i - 1] : v < p[i - 1])), w + ': đáy, đỉnh không xen kẽ'); ok(p[0] === e[0][0] && p[p.length - 1] === e[0][e[0].length - 1], w + ': hai đầu khác nhau'); }); },
  titration(d, w) { [d.analyte, d.titrant].forEach((s) => s.name && run(w, () => C.parse(s.name))); ok(d.analyte.c > 0 && d.analyte.v > 0 && d.titrant.c > 0, w + ': nồng độ'); },
  hazard(d, w) { if (d.pictograms === 'all') return; (d.substances || [d]).forEach((s) => { [].concat(s.hazards, s.precautions || []).forEach((c) => ok(c.text || G.say(c.code || c), w + ': không có câu ' + (c.code || c))); const sig = G.signal(s.hazards.map((x) => x.code || x)); ok(!sig || !s.signal || sig === s.signal, w + ': từ báo hiệu ' + s.name); if (s.formula) run(w, () => C.parse(s.formula)); if (s.cas) { const t = s.cas.replace(/-/g, ''), k = [...t.slice(0, -1)].reverse().reduce((a, c, i) => a + c * (i + 1), 0) % 10; ok(k === +t.slice(-1), w + ': số CAS ' + s.cas + ' sai chữ số kiểm tra'); } }); },
  phase() {}
};
figs.forEach(([k, d, w]) => { ok(KIND[k], w + ': loại lạ'); if (d && KIND[k]) KIND[k](d, w); });
ok(figs.length > 20, 'mới thấy ' + figs.length + ' hình mẫu');

console.log(bad.length ? bad.map((b) => '✗ ' + b).join('\n') + '\n' + bad.length + ' / ' + n + ' phép kiểm sai' : 'chemistry: ' + n + ' phép kiểm đúng, ' + figs.length + ' hình mẫu');
process.exit(bad.length ? 1 : 0);
