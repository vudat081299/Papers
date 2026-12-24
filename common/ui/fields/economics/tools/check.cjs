#!/usr/bin/env node
/* Bài tự kiểm phần tính của bộ Economics: so với số tính tay. Chạy: node common/ui/fields/economics/tools/check.cjs */
'use strict';
let E; global.Kit = { define: (_, f) => { E = f(); } };
require('../js/calc.js');
let n = 0, bad = 0;
function eq(name, got, want, tol = 1e-6) {
  n++;
  if (!(got === want || Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)))) { bad++; console.log('SAI  ' + name + ': ra ' + got + ', phải là ' + want); }
}
const all = (tag, r, w) => Object.keys(w).forEach((k) => eq(tag + ' ' + k, r[k], w[k]));

/* Cung, cầu. P = 12 − 0.5Q, P = 2 + 0.5Q: 10 = Q, P = 7; CS = PS = ½·10·5 = 25 */
const D = { intercept: 12, slope: -.5 }, S = { intercept: 2, slope: .5 };
const mk = (policy, shift) => E.market({ demand: D, supply: S, policy, shift });
all('tự do', mk(), { Q: 10, P: 7, cs: 25, ps: 25, dwl: 0, gov: 0, total: 50 });
/* Thuế 2: 12 − 0.5Q − (2 + 0.5Q) = 2 → Q 8, người mua trả 8, người bán nhận 6, thu 16, CS = PS = ½·8·4 = 16, DWL = ½·2·2 = 2 */
all('thuế', mk({ kind: 'tax', amount: 2 }), { Q: 8, buyers: 8, sellers: 6, gov: 16, cs: 16, ps: 16, dwl: 2, total: 48 });
all('trợ cấp', mk({ kind: 'subsidy', amount: 2 }), { Q: 12, buyers: 6, sellers: 8, gov: -24, cs: 36, ps: 36, dwl: 2, total: 48 });
/* Trần 5: Qs 6, Qd 14; CS = 7·6 − ¼·36 = 33, PS = ½·6·3 = 9, DWL = ½·(9 − 5)·4 = 8. Sàn 9: đối xứng */
all('trần', mk({ kind: 'ceiling', amount: 5 }), { Q: 6, Qd: 14, Qs: 6, cs: 33, ps: 9, dwl: 8, binding: true });
all('sàn', mk({ kind: 'floor', amount: 9 }), { Q: 6, Qd: 6, Qs: 14, cs: 9, ps: 33, dwl: 8, binding: true });
all('trần trên giá cân bằng', mk({ kind: 'ceiling', amount: 8 }), { Q: 10, P: 7, dwl: 0, binding: false });
all('sàn dưới giá cân bằng', mk({ kind: 'floor', amount: 6 }), { Q: 10, P: 7, dwl: 0, binding: false });
/* Cầu dịch phải 4: P = 14 − 0.5Q → Q 12, P 8. Cung dịch trái 4: P = 4 + 0.5Q → Q 8, P 8 */
all('cầu dịch', mk(null, { demand: 4 }), { Q: 12, P: 8 }); all('cung dịch', mk(null, { supply: -4 }), { Q: 8, P: 8 });
/* Cung dưới 0: P = 10 − Q, P = −2 + Q → Q 6, P 4; PS = 4·2 + ½·4·4 = 16, CS = 18 */
all('cung âm', E.market({ demand: { intercept: 10, slope: -1 }, supply: { intercept: -2, slope: 1 } }), { Q: 6, P: 4, cs: 18, ps: 16 });
/* Cung nằm ngang ở 4, cầu 10 − Q, thuế 2: người mua chịu hết. Q 4, giá 6, thu 8, CS 8, PS 0, DWL 2 */
all('cung co giãn hoàn toàn', E.market({ demand: { intercept: 10, slope: -1 }, supply: { intercept: 4, slope: 0 }, policy: { kind: 'tax', amount: 2 } }), { Q: 4, buyers: 6, sellers: 4, gov: 8, cs: 8, ps: 0, dwl: 2 });
/* Hai điểm: qua (0, 12), (24, 0) là đúng đường cầu trên. Độ co giãn cầu tại (10, 7): −2·0.7 = −1.4, cung: 1.4 */
all('hai điểm', E.market({ demand: { points: [[0, 12], [24, 0]] }, supply: { points: [[0, 2], [10, 7]] } }), { Q: 10, P: 7 });
eq('co giãn cầu', mk().elastic.demand, -1.4); eq('co giãn cung', mk().elastic.supply, 1.4);
eq('thuế bóp chết thị trường', mk({ kind: 'tax', amount: 12 }).Q, 0); eq('DWL khi ấy là cả 50', mk({ kind: 'tax', amount: 12 }).dwl, 50);
/* Thu, chi, thặng dư, tổn thất luôn cộng lại bằng thặng dư của thị trường tự do */
['tax', 'subsidy', 'ceiling', 'floor'].forEach((kind) => { for (let a = 0; a <= 11; a += .5) { const r = mk({ kind, amount: a }); eq(kind + ' ' + a + ' cộng lại', r.total + r.dwl, 50); } });

/* PPF. Đường thẳng 36 vải, 30 rượu: một vải = 30/36 rượu. Cung elip 10 × 10 tại x = 6: y 8, chi phí = x/y = 0.75 */
let f = E.frontier({ max: [36, 30] }); eq('thẳng y', f.y(18), 15); eq('thẳng cost', f.cost(18), 30 / 36);
f = E.frontier({ max: [10, 10], bow: 2 }); eq('elip y', f.y(6), 8); eq('elip cost', f.cost(6), .75); eq('trong', E.standing(f, 5, 5), 'in'); eq('trên', E.standing(f, 6, 8), 'on'); eq('ngoài', E.standing(f, 8, 8), 'out'); eq('ngoài X', E.standing(f, 11, 0), 'out');
f = E.frontier({ points: [[0, 15], [1, 14], [2, 12], [3, 9], [4, 5], [5, 0]] }); eq('điểm y', f.y(2.5), 10.5); eq('điểm cost', f.cost(2), 3); eq('điểm cost đầu', f.cost(0), 1); eq('hết đường', isNaN(f.cost(5)), true); eq('thêm súng từ 2 bơ: 1 bơ cho 2 khẩu', f.back(2), .5); eq('thêm súng từ 5 bơ', f.back(5), .2); eq('hết súng', isNaN(f.back(0)), true);
f = E.frontier({ max: [10, 10], bow: 2 }, [2, 1]); eq('tăng trưởng', f.y(12), 8);

/* Ricardo, mỗi nước 3,600 công: Anh 36 vải / 30 rượu, Bồ Đào Nha 40 / 45. Chi phí một vải 0.8333 và 1.125 rượu. Giữ 38 vải: Anh làm cả 36, Bồ Đào Nha 2 → rượu 45·(1 − 2/40) = 42.75 thay vì 37.5 */
{ const en = E.frontier({ max: [36, 30] }), pt = E.frontier({ max: [40, 45] }); eq('vải Anh', en.cost(0), 100 / 120); eq('vải Bồ', pt.cost(0), 90 / 80); eq('chia việc', E.specialise([en, pt], 38).join(), '36,2'); eq('rượu trước', en.y(18) + pt.y(20), 37.5); eq('rượu sau', en.y(36) + pt.y(2), 42.75); }

/* Hãng. TC = 120 + 12Q − 0.9Q² + 0.04Q³. MC(20) = 12 − 36 + 48 = 24, AVC(20) = 10, ATC(20) = 16: giá 24 → Q 20, lãi 160 */
const cost = { fixed: 120, linear: 12, quadratic: -.9, cubic: .04 }, C = (price) => E.firm({ cost, price });
eq('TC(20)', C(24).tc(20), 320); eq('Q', C(24).Q, 20); eq('ATC', C(24).atc(20), 16); eq('lãi', C(24).best, 160); eq('state lãi', C(24).state, 'profit');
/* Giá 12: Q 15, ATC 15.5, lỗ 52.5 < 120 nên vẫn chạy. Đáy AVC: Q 11.25, 6.9375; giá 6 thì đóng, lỗ đúng phần cố định */
eq('Q giá 12', C(12).Q, 15); eq('lỗ', C(12).best, -52.5); eq('state lỗ', C(12).state, 'loss'); eq('đáy AVC', C(12).minAvc, 6.9375); eq('Q đáy AVC', C(12).qAvc, 11.25); eq('đóng cửa', C(6).Q, 0); eq('lỗ khi đóng', C(6).best, -120); eq('state đóng', C(6).state, 'shut');
eq('đáy ATC: MC = ATC', C(12).mc(C(12).qAtc), C(12).minAtc); eq('giá = đáy ATC thì hoà', C(C(12).minAtc).best, 0, 1e-6); eq('state hoà', C(C(12).minAtc).state, 'break-even');
for (let q = .5; q <= 40; q += .5) eq('không Q nào lãi hơn ' + q, C(24).profit(q) <= 160 + 1e-9, true);
/* Độc quyền: P = 40 − Q, TC = 48 + 4Q + ½Q². MR 40 − 2Q = MC 4 + Q → Q 12, P 28, ATC 14, lãi 168; P = MC ở Q 18; DWL = ½·(28 − 16)·6 = 36 */
all('độc quyền', E.firm({ cost: { fixed: 48, linear: 4, quadratic: .5 }, demand: { intercept: 40, slope: -1 } }), { Q: 12, P: 28, best: 168, comp: 18, dwl: 36, state: 'profit' });

/* Trò chơi. Hai người tù (năm tù, dấu âm): khai là chiến lược trội, Nash (khai, khai), im lặng cả hai tốt hơn cho cả hai */
let g = E.game({ payoffs: [[[-1, -1], [-10, 0]], [[0, -10], [-5, -5]]] });
eq('Nash', JSON.stringify(g.nash), '[[1,1]]'); eq('trội hàng', g.domRow, 1); eq('trội cột', g.domCol, 1); eq('tốt hơn', JSON.stringify(g.better), '[[0,0]]'); eq('không có hỗn hợp', g.mixed, null);
/* Hẹn hò (2,1) (0,0) (0,0) (1,2): hai Nash, hỗn hợp p = 2/3, q = 1/3, mỗi người 2/3 */
g = E.game({ payoffs: [[[2, 1], [0, 0]], [[0, 0], [1, 2]]] }); eq('hai Nash', JSON.stringify(g.nash), '[[0,0],[1,1]]'); eq('p', g.mixed.p, 2 / 3); eq('q', g.mixed.q, 1 / 3); eq('lợi ích', g.mixed.row, 2 / 3); eq('lợi ích 2', g.mixed.col, 2 / 3); eq('không trội', g.domRow, -1);
/* Đá phạt đền 58, 95 / 93, 70: thủ môn trái 25/60, người đá trái 23/60, tỉ lệ vào 79.583 */
g = E.game({ payoffs: [[[58, 42], [95, 5]], [[93, 7], [70, 30]]] }); eq('không Nash thuần', g.nash.length, 0); eq('kicker', g.mixed.p, 23 / 60); eq('keeper', g.mixed.q, 25 / 60); eq('giá trị', g.mixed.row, 79.583333); eq('tổng 100', g.mixed.row + g.mixed.col, 100);
/* Oẳn tù tì: không Nash thuần, 3 × 3 nên không tính hỗn hợp. */
g = E.game({ payoffs: [[[0, 0], [-1, 1], [1, -1]], [[1, -1], [0, 0], [-1, 1]], [[-1, 1], [1, -1], [0, 0]]] }); eq('RPS', g.nash.length, 0); eq('RPS mixed', g.mixed, null);

/* Lorenz. Đều: 0. Một người giữ hết trong 5: 1 − 1/5 = 0.8. 1, 2, 3, 4: Gini 0.25. Thuế 40 % chia đều: Gini còn 60 % */
eq('đều', E.lorenz({ shares: [20, 20, 20, 20, 20] }).gini, 0); eq('một người', E.lorenz({ values: [0, 0, 0, 0, 9] }).gini, .8); eq('1234', E.lorenz({ values: [4, 1, 3, 2] }).gini, .25); eq('thuế chia đều', E.lorenz({ values: [1, 2, 3, 4] }, .4).gini, .15);
/* Mỹ 2022: 3.0 8.2 14.0 22.5 52.1 (tổng 99.8). ΣL giữa các mốc: 1 − 2·Σ/5 */
let l = E.lorenz({ shares: [3, 8.2, 14, 22.5, 52.1] }); const L = [0, 3, 11.2, 25.2, 47.7, 99.8].map((v) => v / 99.8);
eq('Mỹ', l.gini, 1 - (L[0] + 2 * (L[1] + L[2] + L[3] + L[4]) + L[5]) / 5); eq('L(0.5)', l.at(.5), (11.2 + 7) / 99.8); eq('L(1)', l.at(1), 1); eq('L(0)', l.at(0), 0);

/* Báo cáo: 500 − 300 = 200; − (80 + 45) = 75; − 15 = 60 */
let s = E.statement({ periods: ['a'], lines: [{ label: 'Revenue', values: [500] }, { label: 'COGS', values: [-300] }, { total: 'Gross' }, { label: 'Opex', items: [{ label: 'x', values: [-80] }, { label: 'y', values: [-45] }] }, { total: 'Operating' }, { label: 'Tax', values: [-15] }, { total: 'Net' }] });
const val = (k) => s.rows.find((r) => r.label === k).values[0]; eq('gộp', val('Gross'), 200); eq('nhóm', val('Opex'), -125); eq('hoạt động', val('Operating'), 75); eq('ròng', val('Net'), 60); eq('dòng góp vào', s.rows[2].feeds.join(), '0,1'); eq('không lộ dòng con', s.rows[6].feeds.join(), '0,1,3');
eq('thác nước: y từ 120 xuống 75', s.rows[5].from + ',' + s.rows[5].to, '120,75'); eq('thác nước: tổng từ 0', s.rows[6].from + ',' + s.rows[6].to, '0,75');
s = E.statement({ periods: ['a', 'b'], sides: [{ label: 'A', items: [{ label: 'x', values: [70, 80] }, { label: 'y', values: [30, 30] }] }, { label: 'L', items: [{ label: 'z', items: [{ label: 'w', values: [60, 60] }] }, { label: 'e', values: [40, 45] }] }] }); eq('hai vế', s.diff.join(), '0,5');

/* Dòng tiền. −1000, 500 × 3 ở 10 %: 500·2.48685 − 1000 = 243.426; IRR 23.375 %. Gửi 1000 ở 5 % mười năm: 1628.89 */
let c = E.cash({ flows: [-1000, 500, 500, 500], rate: .1 }); eq('NPV', c.total, 243.425995); eq('IRR', c.irr, .2337519, 1e-6); eq('PV kỳ 1', c.rows[1].value, 500 / 1.1);
eq('cuối kỳ = NPV·(1+r)^T', E.cash({ flows: [-1000, 500, 500, 500], rate: .1, at: 'end' }).total, 243.425995 * 1.331, 1e-6);
eq('FV', E.cash({ flows: [1000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], rate: .05, at: 'end' }).total, 1628.894627); eq('không IRR', E.irr([100, 100]), null); eq('đổi dấu hai lần', E.irr([-100, 300, -100]), null);
eq('nhập lãi 12 lần', E.cash({ flows: [1, 0], rate: .12, compounding: 12, at: 'end' }).total, Math.pow(1.01, 12)); eq('IRR vay', E.irr([100, -110]), .1); eq('IRR 1 kỳ âm', E.irr([-100, 90]), -.1);

/* Chu chuyển: hộ nhận 100, chi 70, thuế 20, tiết kiệm 10 */
const k = E.circular(['H', 'F', 'G', 'B'], [{ from: 'F', to: 'H', value: 100 }, { from: 'H', to: 'F', value: 70 }, { from: 'H', to: 'G', value: 20 }, { from: 'H', to: 'B', value: 10 }, { from: 'G', to: 'F', value: 20 }, { from: 'B', to: 'F', value: 10 }]);
['H', 'F', 'G', 'B'].forEach((x) => eq('cân ' + x, k[x].net, 0)); eq('GDP', k.F.in, 100);

/* Cung thẳng đứng ở 30, cầu 100 − 2Q, thuế 10: Q 30, người mua vẫn trả 40, người bán nhận 30, không có DWL. Cầu thẳng đứng ở 30, cung 10 + Q: người mua chịu hết */
all('cung co giãn 0', E.market({ demand: { intercept: 100, slope: -2 }, supply: { points: [[30, 0], [30, 100]] }, policy: { kind: 'tax', amount: 10 } }), { Q: 30, buyers: 40, sellers: 30, gov: 300, cs: 900, ps: 900, dwl: 0 });
all('cầu co giãn 0', E.market({ demand: { points: [[30, 0], [30, 100]] }, supply: { intercept: 10, slope: 1 }, policy: { kind: 'tax', amount: 10 } }), { Q: 30, buyers: 50, sellers: 40, gov: 300, cs: Infinity, ps: 450, dwl: 0 });
/* Trợ cấp 2.4 cho cầu 5 − Q, cung 1 + 0.01Q: người mua trả 0, dừng ở Q 5; người bán nhận 1.05 */
all('trợ cấp tới giá 0', E.market({ demand: { intercept: 5, slope: -1 }, supply: { intercept: 1, slope: .01 }, policy: { kind: 'subsidy', amount: 2.4 } }), { Q: 5, buyers: 0, sellers: 1.05, gov: -5.25, cs: 12.5, ps: .125 });
/* Trội yếu: hàng 1 (1, 1) so với (1, 0). −1000, 2300, −1320: IRR 10 % và 20 %; −100, 150, −100: không có; −100, 200, −100: nghiệm kép 0 % */
g = E.game({ payoffs: [[[1, 1], [1, 0]], [[1, 0], [0, 0]]] }); eq('không trội chặt', g.domRow, -1); eq('trội yếu hàng', g.weakRow, 0); eq('trội yếu cột', g.weakCol, 0);
eq('hai IRR', E.irrs([-1000, 2300, -1320]).map((x) => x.toFixed(6)).join(), '0.100000,0.200000'); eq('không IRR nào', E.irrs([-100, 150, -100]).length, 0); eq('nghiệm kép', E.irrs([-100, 200, -100])[0], 0, 1e-6); eq('kỳ 0 trống', E.irrs([0, -100, 110])[0], .1);

console.log(bad ? bad + ' / ' + n + ' sai' : n + ' phép so đều khớp');
process.exit(bad ? 1 : 0);
