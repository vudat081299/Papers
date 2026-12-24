/* Tự kiểm phép tính niên đại (js/years.js). Chạy: node common/ui/fields/history/years.test.cjs */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
let Y;
new Function('Kit', fs.readFileSync(path.join(__dirname, 'js/years.js'), 'utf8'))({ define: (n, f) => { Y = f({}); } });
let n = 0;
const eq = (got, want, what) => { n++; assert.deepStrictEqual(got, want, what); };

// Không có năm 0
eq(Y.parse(0), null); eq(Y.parse('0'), null); eq(Y.parse('0000-05-01'), null);
eq(Y.toAstro(-1), 0); eq(Y.toAstro(1), 1); eq(Y.fromAstro(0), -1); eq(Y.fromAstro(-43), -44);
for (let y = -3000; y <= 2100; y++) if (y) eq(Y.fromAstro(Y.toAstro(y)), y);
eq(Y.between(-1, 1).years, 1, '1 BCE → 1 CE là một năm');
eq(Y.between(-44, 476).years, 519);                                  // ám sát Caesar → Romulus Augustulus bị phế
eq(Y.between(-179, 938).years, 1116);
eq(Y.between('-63-09-23', '14-08-19').years, 75, 'Augustus thọ 75 tuổi');
eq(Y.between(1010, 1945).years, 935); eq(Y.between(1945, 1010).years, 935);
eq(Y.between('-218', '-202').years, 16);
// Ngày
eq(Y.between('1788-12-22', '1789-01-30').days, 39); eq(Y.between('1914-06-28', '1914-08-04').days, 37);
eq(Y.between('1939-09-01', '1945-09-02'), { years: 6, days: 2193, exact: true });
eq(Y.between('1900-02-28', '1900-03-01').days, 1, '1900 không nhuận'); eq(Y.between('2000-02-28', '2000-03-01').days, 2);
eq(Y.between('1500-02-28', '1500-03-01').days, 2, '1500 nhuận theo lịch Julius');
eq(Y.between('1582-10-04', '1789-07-14').days, null, 'hai lịch khác nhau: không trừ ngày');
eq(Y.distance('1788-12-22', '1789-01-30'), '39 days'); eq(Y.distance(-44, 1789), '1,832 years'); eq(Y.distance('c. 1450', 1517), 'about 67 years'); eq(Y.distance(1, 2), '1 year');
eq(Y.parse('1789-02-30'), null); eq(Y.parse('1789-13'), null); eq(Y.parse('abc'), null); eq(Y.parse('1500-02-29').d, 29); eq(Y.parse('1900-02-29'), null);
// Thế kỷ
[[1, 1], [100, 1], [101, 2], [938, 10], [1000, 10], [1001, 11], [1789, 18], [1900, 19], [1901, 20], [2000, 20], [2001, 21], [-1, -1], [-100, -1], [-101, -2], [-218, -3], [-509, -6]].forEach(([y, c]) => eq(Y.century(y), c, y + ''));
eq(Y.centuryName(938), '10th century'); eq(Y.centuryName(-218), '3rd century BCE'); eq(Y.centuryName(1150), '12th century'); eq(Y.centuryName(2001), '21st century'); eq(Y.centuryName(150), '2nd century');
// Tuổi
eq(Y.age('-69-01', '-30-08'), { min: 39, max: 39 }); eq(Y.age('-63-09-23', '14-08-19'), { min: 75, max: 75 });
eq(Y.ageText(1380, 1400), '19–20'); eq(Y.ageText('1769-08-15', '1804-12-02'), '35'); eq(Y.ageText('c. 1254', 1295), 'about 41'); eq(Y.age(1300, 1300), { min: 0, max: 0 });
// Can chi
[[1789, 'Kỷ Dậu'], [938, 'Mậu Tuất'], [1010, 'Canh Tuất'], [1945, 'Ất Dậu'], [1968, 'Mậu Thân'], [2024, 'Giáp Thìn'], [4, 'Giáp Tý'], [40, 'Canh Tý'], [1, 'Tân Dậu'], [-1, 'Canh Thân'], [-221, 'Canh Thìn']].forEach(([y, s]) => eq(Y.canChi(y), s, y + ''));
// Chữ
eq(Y.fmt('1789-01-30'), '30 Jan 1789'); eq(Y.fmt('-44-03-15'), '15 Mar 44 BCE'); eq(Y.fmt('44 BCE'), '44 BCE'); eq(Y.fmt('~1450'), 'c. 1450'); eq(Y.fmt(79, true), '79 CE');
eq(Y.range(-202, 9, true), '202 BCE – 9 CE'); eq(Y.range(-264, -241), '264–241 BCE'); eq(Y.range(1407, 1427), '1407–1427'); eq(Y.range(-27, 476, true), '27 BCE – 476 CE');
// Vạch chia: đúng chỗ, tăng dần, mốc chuyển là năm 1
const tk = Y.ticks(Y.toAstro(-500), Y.toAstro(500), 6, true);
eq(tk.map((x) => x.text), ['400 BCE', '200 BCE', '1 CE', '200 CE', '400 CE']); eq(tk[2].t, 1); eq(tk[1].t, -199);
eq(Y.ticks(1788.9, 1789.12, 8).every((x) => x.t >= 1788.9 && x.t <= 1789.12), true);
for (const [a, b] of [[-3000, 2000], [900, 1500], [1914, 1915], [1914.4, 1914.7], [1.0, 3.5]]) for (const k of [3, 6, 10]) {
  const t = Y.ticks(a, b, k); eq(t.every((x, i) => !i || x.t > t[i - 1].t), true, a + ' ' + b + ' ' + k); eq(t.length > 0 && t.length <= k + 3, true, a + ' ' + b + ' ' + k + ': ' + t.length);
}
console.log('years.js: ' + n + ' phép kiểm đạt');
