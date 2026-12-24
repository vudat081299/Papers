#!/usr/bin/env node
/* Bài tự kiểm phần tính của bộ Calculus. Chạy: node common/ui/fields/calculus/tools/check.cjs
   oracle.json: số do sympy, mpmath, scipy tính (oracle.py sinh lại được). Phần dưới cùng: lỗi cú pháp, dạng đúng, trường hợp biên so với đáp án tính tay. */
'use strict';
global.Kit = { define: (n, f) => { Kit[n.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = f(Kit); } };
require('../js/expr.js'); require('../js/analysis.js');
const X = Kit.calcExpr, M = Kit.calcMath, D = require('./oracle.json');
let n = 0, bad = 0;
function eq(name, got, want, tol = 1e-9) {
  n++;
  const ok = got === want || typeof got === 'number' && typeof want === 'number' && Math.abs(got - want) <= tol * Math.max(1, Math.abs(want));
  if (!ok) { bad++; console.log('SAI  ' + name + ': ra ' + got + ', phải là ' + want); }
}
const num = (v) => (v === 'inf' ? Infinity : v === '-inf' ? -Infinity : v), lv = (L) => (L.k === 'num' ? L.v : L.k === 'inf' ? L.s * Infinity : L.k);
const T = (s) => X.tex(X.diff(X.parse(s)));

for (const [s, rows] of D.deriv) {
  const c = M.compile(s), d1 = X.diff(c.n), d2 = X.diff(d1), e1 = M.derivative(c.n), e2 = M.derivative(c.n, 2);
  for (const [p, f, f1, f2] of rows) {
    eq(s + ' tại ' + p, c.f(p), f); eq('dạng chuẩn ' + s, X.fn(c.n)(p), f); eq("f' " + s + ' tại ' + p, X.fn(d1)(p), f1); eq("f'' " + s + ' tại ' + p, X.fn(d2)(p), f2, 1e-8);
    eq("f' gọn " + s, X.fn(e1)(p), f1); eq("f'' gọn " + s, X.fn(e2)(p), f2, 1e-8);
  }
}
for (const [s, a, side, v] of D.limit) { const L = M.limit(M.compile(s).ast, num(a), side); eq('lim ' + s + ' tại ' + a, lv(L), num(v)); if (L.k === 'num' && L.node) eq('dạng đúng lim ' + s, X.num(L.node), num(v), 1e-12); }
for (const [s, dom, pts] of D.variation) {
  const v = M.variation(M.compile(s).ast, dom ? { lo: num(dom[0]), hi: num(dom[1]) } : {}), st = v.pts.filter((p) => p.d === 0);
  eq('số điểm dừng ' + s, st.length, pts.length);
  pts.forEach(([x, f, cc], i) => {
    const p = st[i] || {}; eq('điểm dừng ' + s, p.x, x); eq('giá trị ' + s, p.f, f); if (p.node) eq('dạng đúng x ' + s, X.num(p.node), x, 1e-12); if (p.fnode) eq('dạng đúng y ' + s, X.num(p.fnode), f, 1e-12);
    if (cc) eq('loại ' + s + ' tại ' + x, p.ext, cc > 0 ? 'min' : 'max');
  });
  const f = M.compile(s).f, h = 1e-6;   // dấu f' trong từng khoảng so với sai phân giữa
  v.ints.forEach((q, i) => { if (!q.def) return; for (const t of [.2, .5, .8]) { const x = M.mid(q.a, q.b, t), y = f(x + h) - f(x - h); if (Math.abs(y) > 1e-13 * Math.max(1, Math.abs(f(x)))) eq('dấu ' + s + ' khoảng ' + i, Math.sign(y), q.s); } });
}
for (const [s, a, b, v, R] of D.integral) {
  const c = M.compile(s); eq('∫ ' + s, M.integral(c.ast, a, b).v, v, s === '1/sqrt(x)' ? 1e-8 : 1e-10);
  if (R) ['left', 'right', 'mid', 'trap', 'simpson'].forEach((k, i) => eq('Riemann ' + k + ' ' + s, M.riemann(c.f, a, b, 8, k).sum, R[i]));
}
for (const [s, a, c] of D.taylor) { const t = M.taylor(M.compile(s).ast, a, 8); c.forEach((v, k) => eq('Taylor ' + s + ' bậc ' + k, t.c[k], v, 1e-12)); }
for (const [s, a, b, c, h, ref, eu, rk] of D.ode) {
  const f = M.compile(s, ['x', 'y']).f, end = (o) => { const p = M.ode(f, a, b, c, o); return p[p.length - 1][1]; };
  eq('ODE ' + s, end({ method: 'ref' }), ref, 1e-8); eq('Euler ' + s, end({ method: 'euler', h }), eu); eq('RK4 ' + s, end({ method: 'rk4', h }), rk);
}
for (const [s, x, y, ...w] of D.partial) { const c = M.compile(s, ['x', 'y']), p = M.fns(M.partials(c.n)); [c.f, p.x, p.y, p.xx, p.xy, p.yy].forEach((g, i) => eq('đạo hàm riêng ' + i + ' ' + s, g(x, y), w[i])); }
const byXY = (a, b) => a[0] - b[0] || a[1] - b[1];
for (const [s, w, want] of D.critical) { const r = M.critical(M.compile(s, ['x', 'y']).n, { x0: -w, x1: w, y0: -w, y1: w }).list.map((p) => [p.x, p.y, p.f, p.type]).sort(byXY); eq('số điểm dừng ' + s, r.length, want.length); want.sort(byXY).forEach((q, i) => q.forEach((v, k) => eq('điểm dừng ' + s, (r[i] || [])[k], v))); }
for (const [s, g, w, want] of D.lagrange) { const r = M.lagrange(M.compile(s, ['x', 'y']).n, M.compile(g, ['x', 'y']).n, { x0: -w, x1: w, y0: -w, y1: w }).map((p) => [p.x, p.y, p.f, p.lam]).sort(byXY); eq('số điểm Lagrange ' + s, r.length, want.length); want.sort(byXY).forEach((q, i) => q.forEach((v, k) => eq('Lagrange ' + s, (r[i] || [])[k], v, 1e-8))); }
for (const [f, g, a, b, ax, c, v] of D.volume) { const o = M.volume(M.compile(f).ast, M.compile(g || '0').ast, a, b, ax, c); eq('thể tích ' + f + ' quanh ' + ax, o.v, v, 1e-10); eq('tổng lát ' + f, o.sum(4000), v, 1e-6); }

/* Đọc chữ: hai cách viết phải ra cùng một hàm */
[['2x(x+1)', '2*x*(x+1)'], ['0,5x', 'x/2'], ['sin 2x cos x', 'sin(2x)*cos(x)'], ['sin x^2', 'sin(x^2)'], ['sin^2 x', '(sin(x))^2'], ['ln|x|', 'ln(abs(x))'], ['2|x-1||x|', '2*abs(x-1)*abs(x)'], ['-x^2', '0-(x^2)'], ['2^-x', '1/2^x'], ['2^x^2', '2^(x^2)'], ['1/2x', '(1/2)*x'],
  ['xe^x', 'x*exp(x)'], ['x²√x', 'x^(5/2)'], ['tg x', 'sin(x)/cos(x)'], ['log(100x)', '2 + ln(x)/ln(10)'], ['root(3; x)', 'cbrt(x)'], ['y = 3x', '3x'], ['f(x) = 3x', '3x'], ['πx', 'pi*x'], ['(x+1)(x-1)', 'x^2-1'], ['sin^-1(x/9)', 'arcsin(x/9)'], ['3·x − 1', '3x-1'], ['[x+1]^2', '(x+1)^2']]
  .forEach(([a, b]) => [.7, 1.9, 3.3].forEach((p) => eq('đọc ' + a, M.compile(a).f(p), M.compile(b).f(p), 1e-12)));
[['x^2 + * 3', 6], ['(x+1', 4], ['x2', 1], ['sin', 3], ['x + a', 4], ['|x', 2], ['log(2,8)', 4], ['x)', 1], ['', 0], ['x^2 if y', 7], ['2 3', 2], ['x+', 2], ['alert(1)', 0], ['x if x < 1; 2', 0], ['x = 2', 2], ['x;', null], ['constructor', 0], ['sin()', 4], ['x,5', 1]]
  .forEach(([s, at]) => { let e = null; try { X.parse(s); } catch (q) { e = q; } if (at == null) return; eq('báo lỗi "' + s + '"', !!(e && e.bad), true); eq('chỗ lỗi "' + s + '"', e && e.at, at); });
/* Miền xác định, trường hợp biên */
const at = (s, x) => M.compile(s).f(x), nan = (s, x) => eq(s + ' không xác định tại ' + x, isNaN(at(s, x)), true);
nan('1/x', 0); nan('ln x', 0); nan('ln x', -1); nan('sqrt(x)', -1); nan('x^(1/3)', -8); nan('x^-2', 0); nan('sin(x)/x', 0); nan('0^x', -1); nan('arcsin x', 2); eq('cbrt −8', at('cbrt x', -8), -2); eq('root 5', at('root(5; x)', -32), -2); eq('(−2)^3', at('x^3', -2), -8); eq('x^0', at('x^0', 0), 1);
/* Dạng đúng, TeX (tính tay) */
[['x^3 - 3x + 1', '3x^{2}-3'], ['x(12-2x)^2', '12\\left(6-x\\right)\\left(2-x\\right)'], ['(x+1)^2(x-2)', '3\\left(x+1\\right)\\left(x-1\\right)'], ['x e^-x', 'e^{-x}\\left(1-x\\right)'], ['ln(x)/x', '\\frac{1-\\ln x}{x^{2}}'], ['5', '0'], ['sqrt(x)', '\\frac{1}{2\\sqrt{x}}'], ['x|x|', null], ['0.5x^2', 'x'], ['2^x', '2^{x}\\ln 2']].forEach(([s, t]) => { if (t) eq("TeX f' " + s, T(s), t); });
eq('√12', X.tex(X.norm(X.parse('sqrt(12)'))), '2\\sqrt{3}'); eq('√(2/3)', X.tex(X.norm(X.parse('sqrt(2/3)'))), '\\frac{\\sqrt{6}}{3}'); eq('sin π/3', X.tex(X.norm(X.parse('sin(pi/3)'))), '\\frac{\\sqrt{3}}{2}'); eq('cos 7π/6', X.tex(X.norm(X.parse('cos(7pi/6)'))), '-\\frac{\\sqrt{3}}{2}');
/* Loại gián đoạn */
[['sin(x)/x', 0, 'removable'], ['x/|x|', 0, 'jump'], ['1/x^2', 0, 'infinite'], ['sin(1/x)', 0, 'oscillating'], ['x^2', 1, 'continuous'], ['sqrt(x)', 0, 'end'], ['sqrt(x)', -1, 'none'], ['floor(x)', 2, 'jump'], ['tan x', Math.PI / 2, 'infinite'], ['x^2 if x < 1; 3 - x if x >= 1', 1, 'jump'], ['x^2 if x < 1; 2 - x if x >= 1', 1, 'continuous'], ['x sin(1/x)', 0, 'removable'], ['x if x != 1; 5 if x = 1', 1, 'removable'], ['e^(1/x)', 0, 'infinite'], ['arctan(1/x)', 0, 'jump']]
  .forEach(([s, a, k]) => eq('loại ' + s, M.kind(M.compile(s).ast, a).type, k));
/* Giới hạn khó: gộp ln, tích quá lớn, mẫu đổi dấu mãi, dao động */
const lm = (s, a, d) => { const l = M.limit(M.compile(s).ast, a, d); return l.k === 'num' ? +l.v.toFixed(8) : l.k === 'inf' ? l.s * Infinity : l.k; };
[['x(ln(x+1)-ln x)', Infinity, 1], ['x^100 e^-x', Infinity, 0], ['e^x/x^100', Infinity, Infinity], ['1/(x sin x)', Infinity, 'osc'], ['sin(1/x)', 0, 'osc'], ['x sin(1/x)', 0, 0], ['ln(ln x)/ln x', Infinity, '?']].forEach(([s, a, w]) => eq('giới hạn ' + s, lm(s, a, 1), w));
/* Lồi lõm không gộp qua chỗ gãy */
[['x^2 - |x|', 2], ['x^4', 1], ['x^3', 2]].forEach(([s, n]) => eq('số khoảng lồi lõm ' + s, M.variation(M.compile(s).ast, { lo: -Infinity, hi: Infinity }).conc.length, n));
/* Tích phân suy rộng không rõ bậc vô cực; khối không bị chặn */
[['e^(1/x)', 0, 1, 'diverges'], ['1/(x ln(x))', 0, .5, 'diverges'], ['1/(x ln(x)^2)', 0, .5, 'unknown'], ['1/x', 0, 1, 'diverges']].forEach(([s, a, b, w]) => eq('∫ ' + s, M.integral(M.compile(s).ast, a, b).bad, w));
eq('miền không bị chặn', M.volume(M.compile('1/(x-1)').ast, M.compile('0').ast, 0, 4, 'x', 0).bad, 'inf');
/* Tiệm cận: đứng, ngang, xiên */
const as = (s) => M.variation(M.compile(s).ast).asym.map((a) => a.k + (a.k === 'v' ? a.x : a.k === 'h' ? a.y : a.m + '/' + a.b) + (a.side ? (a.side > 0 ? '+' : '-') : '')).join(' ');
[['(x^2+1)/(x-1)', 'v1 o1/1'], ['(2x+1)/(x-1)', 'v1 h2'], ['x^3', ''], ['e^x', 'h0-'], ['sqrt(x^2+1)', 'o-1/0- o1/0+'], ['x + 1', ''], ['1/(x^2-1)', 'v-1 v1 h0'], ['ln x', 'v0'], ['(x^2-1)/(x-1)', ''], ['arctan x', 'h' + -Math.PI / 2 + '- h' + Math.PI / 2 + '+'], ['x + ln x', 'v0']].forEach(([s, w]) => eq('tiệm cận ' + s, as(s), w));
/* Điểm uốn, lớn nhất, nhỏ nhất */
let v = M.variation(M.compile('x^3 - 3x + 1').ast, { lo: -2, hi: 3 }); eq('max đạt', v.best.max.v, 19); eq('min đạt hai chỗ', v.best.min.at.length, 2); eq('điểm uốn', v.infl[0].x, 0);
const ext = (s, o) => M.variation(M.compile(s).ast, o).pts.filter((p) => p.ext).map((p) => p.ext + p.x + ',' + p.f).join(' ');
eq('cực trị đòi liên tục', ext('x^2 if x < 1; 3 - x if x >= 1'), 'min0,0'); eq('cực đại ở chỗ nhảy khi không đòi', ext('x^2 if x < 1; 3 - x if x >= 1', { anyExt: true }), 'min0,0 max1,2');
/* Điểm vô tỉ: số thực máy tính không trúng đúng nghiệm của mẫu, của ln, của căn */
const pt = (s) => M.variation(M.compile(s).ast).pts.map((p) => (p.f == null ? p.type : +p.f.toFixed(6)) + (p.ext || '')).join(' ');
eq('ln|x²−2|', pt('ln|x^2-2|'), 'end infinite 0.693147max infinite end'); eq('∛(x²−2)', pt('cbrt(x^2-2)'), 'end 0 -1.259921min 0 end'); eq('√(x²−3)', pt('sqrt(x^2-3)'), 'end 0 0 end');
eq('(x²−2)/(x−√2)', pt('(x^2-2)/(x-sqrt(2))'), 'end removable end'); eq('đoạn nằm ngang', pt('|x|-|x-1|'), 'end -1 1 end'); eq('|u| không đổi dấu', X.tex(M.variation(M.compile('|x^2+1|').ast).d1), '2x');
v = M.variation(M.compile('x^2 if x < 1; 3 - x if x > 1; 1.5 if x = 1').ast); eq('nhảy giữa chừng, không cực trị', v.pts.filter((p) => p.ext).length, 1);
v = M.variation(M.compile('3').ast); eq('hàm hằng đạt max', v.best.max.at.length > 0 && v.best.max.v === 3 && v.best.min.at.length > 0, true); eq('hàm hằng không ghi cực trị', v.pts.filter((p) => p.ext).length, 0);
v = M.variation(M.compile('1/x').ast); eq('không có max', v.best.max.v, Infinity); v = M.variation(M.compile('x^4').ast); eq('x⁴ không có điểm uốn', v.infl.length, 0);
/* Tích phân không tồn tại */
eq('1/x qua 0', M.integral(M.compile('1/x').ast, -1, 1).bad, 'diverges'); eq('1/x² tới 0', M.integral(M.compile('1/x^2').ast, 0, 1).bad, 'diverges'); eq('ln ngoài miền', M.integral(M.compile('ln x').ast, -1, 1).bad, 'none'); eq('đảo cận', M.integral(M.compile('x').ast, 2, 0).v, -2); eq('hàm bậc thang', M.integral(M.compile('floor(x)').ast, 0, 3).v, 3);
/* Bán kính hội tụ: khoảng cách tới điểm kỳ dị phức gần nhất */
[['e^x', 0, Infinity], ['1/(1-x)', 0, 1], ['1/(1+x^2)', 0, 1], ['1/(1+x^2)', 1, Math.SQRT2], ['ln x', 2, 2], ['sin(x)/x', 0, Infinity], ['tan x', 0, Math.PI / 2], ['sqrt(x)', 4, 4], ['x/(e^x-1)', 0, 2 * Math.PI], ['1/(1+e^-x)', 0, Math.PI], ['1/(2-sin x)', 0, Math.hypot(Math.PI / 2, Math.acosh(2))], ['ln(1+e^x)', 0, Math.PI], ['1/(e^x+x)', 0, null], ['arctan x', 0, 1], ['1/(x^2-3x+2)', 0, 1], ['(x^2-1)/(x-1)', 0, Infinity], ['x^5', 2, Infinity], ['e^(-x^2)', 0, Infinity], ['tanh x', 0, Math.PI / 2]].forEach(([s, a, R]) => { const r = M.radius(M.compile(s).ast, a); if (R == null) eq('ước lượng ' + s, r.exact === false && Math.abs(r.R / .5671432904 - 1) < .02, true); else { eq('bán kính ' + s, r.R, R); eq('chắc chắn ' + s, r.exact, true); } });
eq('|x| không có Taylor tại 0', M.taylor(M.compile('|x|').ast, 0, 4), null); eq('√x không có Taylor tại 0', M.taylor(M.compile('sqrt x').ast, 0, 4), null);
/* Nghiệm nổ ở x = 1: y' = y², y(0) = 1 */
{ const p = M.ode((x, y) => y * y, 0, 1, 3, { method: 'ref', bound: 1e4 }); eq('nổ tại 1', p[p.length - 1][0], 1, 1e-3); }
/* Đường mức x² + y² = 1: mọi điểm cách gốc 1, dài 2π; 1/x không nối qua x = 0 */
{ const c = M.contour((x, y) => x * x + y * y, { x0: -2, x1: 2, y0: -2, y1: 2 }, 60, 60, 1); eq('một vòng', c.length, 1); eq('khép kín', c[0][0], c[0][c[0].length - 1]); eq('độ dài', c[0].slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - c[0][i][0], p[1] - c[0][i][1]), 0), 2 * Math.PI, 1e-3); eq('1/x', M.contour((x, y) => 1 / x, { x0: -1, x1: 1.1, y0: 0, y1: 1 }, 41, 41, 0).length, 0); }

/* Lời giải từng bước: dòng nào cũng phải bằng f′ (steps.js không cần trình duyệt ở phần này) */
Kit.viz = {}; Kit.calc = {}; Kit.calcExpr = X; Kit.calcMath = M; Kit.dataFigure = { module: () => ({}) }; require('../js/steps.js');
for (const [s, rows] of D.deriv.concat([['(x^2+1)/(x-1)', [[.4], [2.3]]], ['ln(x^2+1) + 4sqrt(x) - e^(-x)', [[.4], [2.3]]], ['sin(cos(3x))^2', [[.4], [2.3]]], ['x^2 e^x sin(x)', [[.4], [2.3]]], ['5', [[1]]], ['2^(3x) / 7', [[.4]]]]).filter((r) => M.compile(r[0]).ast.t !== 'case')) {
  const L = Kit.calc.derive(s), g = X.fn(M.derivative(M.compile(s).n)); if (L.length > 2) eq('đủ bước ' + s, L.done, true);
  L.forEach((l, i) => { if (l.n) for (const [p] of rows) if (isFinite(g(p))) eq('bước ' + i + ' của ' + s + ' tại ' + p, X.fn(l.n)(p), g(p), 1e-8); if (/@/.test(l.tex + l.gen + l.let)) eq('ký hiệu tạm lọt ra ở ' + s, l.tex, ''); });
}
for (const k in Kit.calc.table) for (const p of [.31, .77]) eq('bảng đạo hàm ' + k, X.fn(X.parse(Kit.calc.table[k], { vars: ['x'] }))(p), X.fn(X.diff(X.parse(k + '(x)')))(p));

console.log(bad ? bad + ' / ' + n + ' phép so SAI' : n + ' phép so đều khớp');
process.exit(bad ? 1 : 0);
