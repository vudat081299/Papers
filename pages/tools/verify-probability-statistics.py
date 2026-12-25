#!/usr/bin/env python3
"""Kiểm phép tính, danh mục và trạng thái biên của các mô phỏng. Cần Node.js trong PATH."""

import json
import subprocess
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
LABS = (PAGES / 'js/probability-statistics-labs.js').read_text(encoding='utf-8')
labs = LABS[LABS.index('/* labs:start */'):LABS.index('/* labs:end */')]
data = json.loads((PAGES / 'data/probability-statistics.json').read_text(encoding='utf-8'))
CHECKS = r"""
const assert = require('node:assert/strict');

const chapters = PS_LESSONS;
const lessons = chapters.flatMap(chapter => chapter.lessons);
assert.deepEqual(lessons.map(lesson => lesson.id).sort(), Object.keys(labs).sort());
// Lesson text may hold math as $…$; formula entries and formulas[].tex are TeX alone.
const MATH_SPLIT = /(\$[^$]+\$)/;
// Ước độ dài đọc được: bỏ lệnh TeX, giữ chữ và số.
const plainText = text => String(text).split(MATH_SPLIT).map(part => /^\$[^$]+\$$/.test(part)
  ? part.slice(1, -1).replace(/\\(?:dfrac|frac|tfrac|sqrt|hat|bar|text|operatorname|mathrm|left|right)/g, '').replace(/\\[A-Za-z]+/g, '•').replace(/[{}\\]/g, '') : part).join('');
const DIACRITIC = /[À-ɏḀ-ỿ]/u;
function checkTex(tex, where) {
  assert.ok(!tex.includes('$'), where + ': TeX chứa $: ' + tex);
  let depth = 0;
  for (const char of tex.replace(/\\[{}]/g, '')) {
    depth += char === '{' ? 1 : char === '}' ? -1 : 0;
    assert.ok(depth >= 0, where + ': ngoặc nhọn lệch: ' + tex);
  }
  assert.equal(depth, 0, where + ': ngoặc nhọn lệch: ' + tex);
  // A bare % starts a TeX comment and hides the rest of the formula.
  assert.doesNotMatch(tex, /(^|[^\\])%/, where + ': % phải viết \\%: ' + tex);
  // Words go in \text{…}: a bare Vietnamese letter in math is set as an italic variable.
  const bare = tex.replace(/\\(?:text|mathrm|operatorname)\{[^{}]*\}/g, '');
  assert.doesNotMatch(bare, DIACRITIC, where + ': chữ tiếng Việt ngoài \\text{}: ' + tex);
}
function checkText(text, where) {
  assert.equal((text.match(/\$/g) || []).length % 2, 0, where + ': $ lẻ: ' + text);
  for (const part of text.split(MATH_SPLIT)) if (/^\$[^$]+\$$/.test(part)) checkTex(part.slice(1, -1), where);
}
const TEXT_FIELDS = ['brief', 'line', 'problem', 'explain', 'example', 'read', 'try', 'use', 'question', 'answer'];
for (const lesson of lessons) {
  // A text field is a string or a list of strings.
  const filled = value => (Array.isArray(value) ? value.length && value.every(filled) : typeof value === 'string' && value.trim());
  for (const field of ['name', 'vi', ...TEXT_FIELDS]) assert.ok(filled(lesson[field]), lesson.id + ' ' + field);
  assert.ok(filled(lesson.formula), lesson.id + ' formula');
  assert.ok(Array.isArray(lesson.concepts) && lesson.concepts.length, lesson.id + ' concepts');
  assert.ok(Array.isArray(lesson.formulas) && lesson.formulas.length, lesson.id + ' formulas');
  for (const { term, text } of lesson.concepts) assert.ok(filled(term) && filled(text), lesson.id + ' concepts');
  for (const { tex, text } of lesson.formulas) assert.ok(filled(tex) && filled(text), lesson.id + ' formulas');
  assert.equal(lesson.detail, undefined, lesson.id + ': detail đã tách thành concepts và formulas');
  for (const tex of [].concat(lesson.formula, lesson.formulas.map(f => f.tex))) checkTex(tex, lesson.id);
  const texts = [];
  for (const field of TEXT_FIELDS) for (const text of [].concat(lesson[field])) texts.push([field, text]);
  for (const { term, text } of lesson.concepts) for (const t of [term].concat(text)) texts.push(['concepts', t]);
  for (const { text } of lesson.formulas) for (const t of [].concat(text)) texts.push(['formulas', t]);
  for (const [field, text] of texts) checkText(text, lesson.id + ' ' + field);
  // The outside view stays short: context and key idea fit in a glance.
  assert.ok(plainText(lesson.brief).length <= 200, lesson.id + ' brief dài ' + plainText(lesson.brief).length);
  assert.ok(plainText(lesson.line).length <= 180, lesson.id + ' line dài ' + plainText(lesson.line).length);
  // No sentence is printed twice: the detail panel adds to the outside view, never repeats it.
  const sentences = new Map();
  for (const [field, text] of texts) {
    if (field === 'question') continue;
    for (const sentence of plainText(text).split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 30)) {
      assert.ok(!sentences.has(sentence) || sentences.get(sentence) === field, lesson.id + ': câu lặp ở ' + sentences.get(sentence) + ' và ' + field + ': ' + sentence);
      sentences.set(sentence, field);
    }
  }
}
function near(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' != ' + expected);
}
assert.deepEqual(binomial(2, .5), [.25, .5, .25]);
assert.deepEqual(binomial(2, 0), [1, 0, 0]);
assert.deepEqual(binomial(2, 1), [0, 0, 1]);
near(sum(binomial(32, .99)), 1);
near(bayesCounts(.001, .05).precision, 90 / (90 + 4995));
near(cdf(1) - cdf(-1), .682689492, 2e-7);
near(cdf(-3.5), .000232629, 8e-8);
near(critical95, 1.959963985, 2e-6);
near(pearson([[-1, 1], [0, 0], [1, 1]]), 0);
near(acf([1, -1, 1, -1], 1), -.75);
assert.deepEqual(boxSummary([0, 1, 2, 3, 4, 5, 6, 17]), {
  q1: 1.75, median: 3.5, q3: 5.25, iqr: 3.5, low: 0, high: 6, out: [17]
});
assert.deepEqual(histogram([0, 1, 2, 3, 4], 0, 4, 2), [[0, 2, 2], [2, 4, 3]]);
near(twoSidedP(0), 1);
near(twoSidedP(2), .045500264, 2e-7);
near(twoSidedP(-2), twoSidedP(2));
near(testPower(0, 100), .05);
near(testPower(.7, 4), .288141765, 2e-6);
assert.deepEqual([relativeLikelihood(0, 20, 0), relativeLikelihood(6, 20, .3), relativeLikelihood(20, 20, 1)], [1, 1, 1]);
near(relativeLikelihood(1, 2, .2), .64);
assert.deepEqual(confusion([[.8, true], [.8, false], [.2, true], [.1, false]], .8),
  {tp: 1, fp: 1, fn: 1, tn: 1, recall: .5, fpr: .5, precision: .5});
assert.ok(Number.isNaN(confusion([[.8, true], [.9, false]], 1).precision));
const interval = abInterval(500, 1.4);
assert.deepEqual([interval.conversionsA, interval.conversionsB], [50, 57]);
near(interval.delta, .014);
near(interval.low, -.024307545, 2e-6);
near(interval.high, .052307545, 2e-6);

const messages = [];
function finite(values) {
  for (const value of values) assert.ok(Number.isFinite(value), String(value));
}
const context = {
  scale() {}, beginPath() {}, moveTo(...args) { finite(args); }, lineTo(...args) { finite(args); },
  arc(...args) { finite(args); }, fillRect(...args) { finite(args); }, rect(...args) { finite(args); },
  fillText(label, ...args) {
    finite(args);
    assert.doesNotMatch(String(label), /NaN|Infinity|undefined/);
    messages.push(String(label));
  },
  // Rough text metrics: enough to place the bar or hat of x̄ / p̂ at a finite position.
  measureText: label => ({ width: 7 * String(label).length, actualBoundingBoxAscent: 8 }),
  strokeText(label, ...args) { finite(args); },
  fill() {}, stroke() {}, closePath() {}, setLineDash() {}, save() {}, restore() {}, clip() {}
};
globalThis.window = { devicePixelRatio: 1 };

const canvasAt = width => ({ getContext: () => context, clientWidth: width, clientHeight: 280 });
const sample = (id, patch = {}) => {
  const lab = labs[id];
  const defaults = Object.fromEntries(lab.controls.map(spec => [spec.key, spec.value]));
  return Object.fromEntries(lab.render(graphics(canvasAt(258)), { ...defaults, ...patch }));
};
assert.equal(sample('binomial', {n: 1, p: .5})['Cột cao nhất'], 'k = 0 và 1 · 50.0%');
assert.equal(sample('conditional-probability', {mode: 'all'})['Xác suất'], '16.0%');
assert.equal(sample('conditional-probability', {mode: 'folder'})['Xác suất'], '50.0%');
assert.equal(sample('conditional-probability', {mode: 'spam'})['Xác suất'], '75.0%');
// Random variables, EDA and sampling labs: the numbers the lesson text quotes.
assert.equal(sample('pdf-cdf')['F(x) = P(X ≤ x)'], '0.8413');
assert.equal(sample('pdf-cdf', {cutoff: 25})['F(x) = P(X ≤ x)'], '0.1587');
near(erlangTail(3, 2), 5 * Math.exp(-2));
assert.equal(sample('continuous-families')['P(X > 10 phút)'], '13.5%');
assert.equal(sample('continuous-families', {family: 'uniform'})['P(X > 10 phút)'], '0.0%');
assert.equal(sample('continuous-families', {family: 'gamma'})['P(X > 10 phút)'], '67.7%');
assert.equal(sample('continuous-families', {family: 'gamma', shape: 1})['P(X > 10 phút)'], '13.5%');
assert.equal(sample('transformation', {transform: 'z'})['Độ lệch (skewness)'], sample('transformation')['Độ lệch (skewness)']);
assert.equal(sample('transformation', {transform: 'log'})['Độ lệch (skewness)'], '0.04');
assert.equal(sample('joint-distributions')['P(Y = 1 | X = 1)'], '24 / 40 = 60.0%');
assert.equal(sample('joint-distributions', {mode: 'marginal'})['P(Y = 1)'], '36 / 100 = 36.0%');
assert.equal(sample('joint-distributions', {rate: .2})['P(Y = 1)'], '20 / 100 = 20.0%');
assert.equal(sample('covariance')['Cov(X, Y)'], '2.619');
assert.equal(sample('covariance', {unit: '100'})['Cov(X, Y)'], '26.194');
assert.equal(sample('covariance', {unit: '100'})['Pearson r'], sample('covariance', {unit: '4'})['Pearson r']);
assert.equal(sample('sum-of-variables', {relation: 'independent'})['Var(X + Y)'], '5.83');
assert.equal(sample('sum-of-variables', {relation: 'same'})['Var(X + Y)'], '11.67');
near(referenceCutoff('student', 4), 2.776445105, 2e-6);
near(referenceCutoff('student', 9), 2.262157163, 2e-6);
near(referenceCutoff('chi', 4), 9.487729037, 1e-6);
near(referenceCutoff('f', 4), 3.478049691, 2e-6);
assert.equal(sample('histogram-kde')['Số đỉnh của KDE'], 2);
assert.equal(sample('histogram-kde', {bandwidth: 2})['Số đỉnh của KDE'], 1);
assert.equal(sample('box-plot')['Hàng rào trên A'], '28.5 phút');
assert.equal(sample('box-plot')['Ngoài hàng rào A'], 1);
assert.equal(sample('box-plot', {extreme: 62})['Median A'], '14.0 phút');
assert.equal(sample('box-plot', {extreme: 28})['Ngoài hàng rào A'], 0);
assert.equal(sample('scatter-correlation', {shape: 'curve'})['Pearson r'], '0.00');
assert.equal(sample('correlation-heatmap')['r(Giờ tự học, Điểm thi)'], '0.73');
assert.equal(sample('lag-plot', {shape: 'seasonal', lag: 12})['ACF mẫu (12)'], '0.85');
assert.equal(sample('lag-plot', {shape: 'seasonal', lag: 6})['ACF mẫu (6)'], '−0.88');
assert.deepEqual(contourDescent(.7, 1)[1].map(v => +v.toFixed(9)), [.7, -3.5]);
assert.equal(sample('contour-plot', {rho: .7})['Số bước để J < 0.01'], 11);
assert.equal(sample('contour-plot', {rho: 0})['Số bước để J < 0.01'], 1);
assert.equal(sample('sampling-distribution', {n: 9})['SE = 8/√n'], '2.67 cm');
assert.equal(sample('central-limit-theorem', {n: 4})['Độ lệch (skewness) lý thuyết'], '1.00');
assert.equal(sample('estimator-properties', {n: 2})['MSE x̄ / MSE 0.6·x̄'], '0.500 / 0.340');
assert.equal(sample('estimator-properties', {n: 4})['MSE x̄ / MSE 0.6·x̄'], '0.250 / 0.250');
assert.equal(sample('roc-pr', {threshold: 1}).Precision, 'Không xác định');
assert.equal(sample('roc-pr', {threshold: 0, balance: '49'}).Precision, '2.0%');
assert.equal(sample('statistical-power', {delta: .7, n: 100}).Power, '>99.9%');
assert.equal(sample('statistical-power')['n cần cho power 80%'], '65');
assert.equal(sample('statistical-power', {n: 65}).Power, '80.6%');
assert.equal(sample('likelihood')['Tỷ số hai xác suất'], '0.193');
assert.equal(sample('proportion-interval')['Wilson 95%'], '0.0% → 7.1%');
assert.equal(sample('hypothesis-test')['p-value hai phía'], '0.0455');
assert.equal(sample('hypothesis-test', {alpha: '1'})['Kết luận'], 'Chưa bác bỏ H₀');
assert.equal(sample('type-errors')['β (Type II)'], '19.6%');
const paired = sample('t-tests', {mode: 'paired'});
assert.deepEqual([paired['t = chênh lệch / SE'], paired['p hai phía'], paired['Cùng dữ liệu, bỏ ghép cặp (Welch)']], ['2.39', '0.0356', 'SE 11.4 · p 0.2329']);
assert.equal(sample('two-proportions')['p hai phía'], '0.2343');
const table = sample('chi-square-fisher');
assert.deepEqual([table['p theo χ²(1)'], table['p Fisher chính xác']], ['0.1596', '0.3498']);
assert.equal(sample('normality-checks')['χ² (df = 5)'], '13.40');
assert.equal(sample('anova')['F (2, 39)'], '5.20');
assert.deepEqual(['Cực đoan ít nhất bằng vậy', 'p hai phía'].map(key => sample('permutation-rank')[key]), [34, '0.1349']);
assert.equal(sample('multiple-testing')['Thô / Bonferroni / BH'], '3 / 1 / 2');
assert.equal(sample('multiple-testing', {mode: 'raw', m: 60})['Đúng / báo động sai'], '3 / 2');
assert.equal(sample('confounding')['B − A gộp'], '−10.75 đpt');
assert.equal(sample('confounding', {share: .55})['B − A gộp'], '+5.00 đpt');
assert.equal(sample('experiment-design')['Chỉ kiểm ở lần cuối'], '4.9%');
assert.equal(sample('ab-test')['Khoảng 95%'], '−0.16 đến 2.96 đpt');
assert.match(sample('ab-test', {n: 10000})['Đọc khoảng'], /^B tốt hơn, chưa chắc vượt 1 đpt/);
assert.equal(sample('test-selection', {scenario: 'small'})['Phép kiểm'], 'Fisher’s exact test');
messages.length = 0;
sample('law-of-large-numbers', {n: 10});
assert.ok(messages.includes('Số lần tung') && messages.every(label => label !== '2.5' && label !== '7.5'));


near(studentP(2.228138852, 10), .05, 2e-8);
near(studentPDF(0, 1), 1 / Math.PI, 2e-8);
near(betaCDF(.5, 2, 2), .5, 2e-8);
near(betaCDF(.4, 2, 1), .16, 2e-8);
near(betaQuantile(.975, 1, 1), .975, 2e-8);
near(sum(range(31, k => hyperMass(30, 8, 15, k))), 1, 2e-8);
near(hyperMass(30, 8, 30, 8), 1);
near(contingency(1, 9, 11, 3).fisher, .002759456, 2e-8);
near(contingency(2, 8, 2, 8).chi, 0);
near(wilsonBounds(0, 50)[0], 0);
near(wilsonBounds(0, 50)[1], .0713476, 2e-6);
near(twoProportionTest(800, 96, 96).z, 0);
near(anovaSummary([[0, 1, 2], [1, 2, 3], [2, 3, 4]]).p, .125);
assert.deepEqual(crossingThresholds([.001, .012, .04, .7], .05), {raw: 3, bonf: 2, bh: 2});
near(kaplanMeier([1, 2, 2, 4], 2).survival, .25);
assert.equal(kaplanMeier([1, 2, 2, 4], 2).censored, 1);
assert.equal(sample('confusion-matrix', {threshold: 1, balance: '49'}).Accuracy, '98.0%');
assert.equal(sample('confusion-matrix', {threshold: 1, balance: '49'}).Precision, 'Không xác định');
assert.equal(sample('confusion-matrix', {threshold: 0, balance: '49'}).Specificity, '0.0%');

assert.equal(sample('waiting-counts', {p: .2, r: 1})['P(K = 3)'], '12.8%');
assert.equal(sample('waiting-counts', {p: .2, r: 1})['Ngoài khung (K > 21)'], '0.9%');
assert.equal(sample('waiting-counts', {p: .5, r: 4})['P(K = 3)'], '0.0%');

// Chapter 1 and the probability chapter: the numbers the lesson text quotes.
assert.equal(sample('sampling-bias')['Tỷ lệ thật'], '23.0%');
assert.equal(sample('sampling-bias')['Mẫu tiến tới'], '27.8%');
assert.equal(sample('sampling-bias', {design: 'representative'})['Mẫu tiến tới'], '23.0%');
assert.deepEqual(sample('descriptive-statistics'), {Mean: '19.00', Median: '16.00', 'Sample SD': '9.93', IQR: '6.00'});
assert.deepEqual(sample('descriptive-statistics', {extreme: 100}), {Mean: '24.50', Median: '16.00', 'Sample SD': '26.81', IQR: '6.00'});
assert.equal(sample('ecdf').Ngưỡng, '365 giây');
assert.equal(sample('ecdf')['Khách chờ ≤ ngưỡng'], '76 / 80');
assert.equal(sample('ecdf', {q: 50}).Ngưỡng, '132 giây');
assert.equal(sample('distribution-moments')['Phần của tổng z⁴ do một điểm'], '32.0%');
assert.equal(sample('distribution-moments', {outlier: 13})['Phần của tổng z⁴ do một điểm'], '98.1%');
{
  // MAR: adjusting by class recovers the true mean; MNAR: it does not.
  const mar = missingSummary('mar', .75);
  const mnar = missingSummary('mnar', .75);
  assert.ok(mar.kept - mar.full > 4 && Math.abs(mar.adjusted - mar.full) < .5);
  assert.ok(mnar.adjusted - mnar.full > 3);
  assert.ok(Math.abs(missingSummary('mcar', .75).kept - mar.full) < .5);
  // The default (MAR) shows the two class means the blue line averages, as the text cites them.
  assert.equal(sample('missing-data')['Phiếu thu được A / B'], '147 / 32');
  assert.equal(sample('missing-data')['Mean A / B từ phiếu thu được'], '68.9 / 52.9');
  assert.equal(sample('missing-data', {mechanism: 'mnar'})['Mean A / B từ phiếu thu được'], '71.4 / 57.3');
}
assert.equal(sample('event-algebra', {operation: 'or'})['Số email'], '28 / 100');
assert.equal(sample('event-algebra', {operation: 'and'})['Số email'], '12 / 100');
assert.equal(sample('event-algebra', {operation: 'not'})['Số email'], '84 / 100');
assert.equal(sample('event-algebra', {operation: 'fOnly'})['Số email'], '12 / 100');
assert.equal(sample('combinatorics')['Có thứ tự P(n, k)'], '60');
assert.equal(sample('combinatorics')['Không thứ tự C(n, k)'], '10');
assert.equal(sample('combinatorics', {n: 7, k: 4})['Có thứ tự P(n, k)'], '840');
assert.equal(sample('combinatorics', {n: 3, k: 4})['Không thứ tự C(n, k)'], '1');
assert.equal(sample('independence')['Kết luận'], 'Độc lập');
assert.deepEqual([sample('independence', {relation: 'exclusive'})['P(A ∩ B)'], sample('independence', {relation: 'exclusive'})['P(A) · P(B)']], ['0.0%', '7.5%']);
assert.equal(sample('independence', {relation: 'exclusive'})['Kết luận'], 'Phụ thuộc');
assert.equal(sample('total-probability')['P(spam)'], '16.0%');
assert.equal(sample('total-probability')['P(người lạ | spam)'], '62.5%');
assert.equal(sample('bayes')['P(bệnh | dương tính)'], '1.8%');
assert.equal(sample('bayes')['Dương tính thật : giả'], '90 : 4,995');
assert.equal(sample('bayes', {prevalence: 5})['P(bệnh | dương tính)'], '48.6%');

// Random variables chapter.
assert.equal(sample('random-variable')['Var(X)'], '0.2275');
assert.equal(sample('binomial')['Cột cao nhất'], 'k = 4 · 23.7%');
assert.equal(sample('expectation-variance')['P(K trong dải)'], '57.6%');
assert.equal(sample('expectation-variance')['Phương sai Var(K)'], '3.50');
assert.deepEqual([sample('hypergeometric')['SD không trả lại'], sample('hypergeometric')['SD có trả lại']], ['1.23', '1.71']);
assert.equal(sample('hypergeometric', {n: 30})['SD không trả lại'], '0.00');
assert.equal(sample('poisson')['P(K = 0)'], '1.8%');
assert.equal(sample('poisson')['P(K > 6)'], '11.1%');
assert.equal(sample('normal-distribution', {band: '2'})['Diện tích tô'], '95.45%');
assert.equal(sample('normal-distribution')['P(X > 180 cm)'], '7.7%');
assert.equal(sample('sum-of-variables', {relation: 'independent'})['Cov(X, Y)'], '0.00');
assert.equal(sample('validation-resampling', {mode: 'kfold', fold: 4}).Validation, 9);
assert.equal(sample('validation-resampling', {mode: 'kfold', fold: 1})['Train lấy từ tương lai'], 27);
assert.equal(sample('validation-resampling', {mode: 'time', fold: 1})['Không dùng'], 18);
assert.equal(sample('validation-resampling', {mode: 'time', fold: 3})['Train lấy từ tương lai'], 0);
assert.equal(sample('posterior-beta', {}).Posterior, 'Beta(9, 5)');
assert.equal(sample('logistic-regression', {})['MLE: b / w'], '−6.69 / 0.96');
assert.equal(sample('roc-pr', {})['AUC ROC'], '0.899');
assert.equal(sample('roc-pr', {balance: '49'})['AUC ROC'], '0.899');
assert.equal(sample('roc-pr', {balance: '49'}).Precision, '8.5%');
assert.equal(sample('calibration', {})['Độ lệch TB theo cỡ nhóm (ECE)'], '15.8%');
assert.equal(sample('classification-case', {})['Chi phí thấp nhất'], '239');
assert.equal(sample('classification-case', {})['Ngưỡng rẻ nhất'], '0.58');
assert.equal(sample('classification-case', {falseNegativeCost: 1})['Ngưỡng rẻ nhất'], '0.79');
assert.equal(sample('probability-inequalities', {kind: 'markov', k: 2})['Cận trên'], '50.0%');
assert.equal(sample('probability-inequalities', {kind: 'chebyshev', k: 2})['Cận trên'], '25.0%');
assert.equal(sample('probability-inequalities', {kind: 'chebyshev', k: 2})['Phân phối mũ'], '5.0%');
assert.equal(sample('markov-chain', {})['P(mưa) dừng'], '40.0%');
assert.equal(sample('survival-analysis', {})['Trung vị giữ gói: Kaplan–Meier / cách sai'], '7 tháng / 4 tháng');
assert.equal(sample('survival-analysis', {cutoff: 6})['S tại mốc dừng (Kaplan–Meier)'], '58.3%');
assert.ok(lessons.some(lesson => lesson.id === 'confusion-matrix' && lesson.focus));
assert.ok(lessons.every(lesson => typeof lesson.focus === 'boolean'));
// Số của lab phải đúng, và phải có trong chữ của bài (p-value 4 chữ số thì được viết 3): sửa một bên mà quên bên kia thì báo.
function cited(id, patch, key, expected) {
  const where = id + ' ' + JSON.stringify(patch) + ' ' + key;
  assert.equal(sample(id, patch)[key], expected, where);
  const words = JSON.stringify(lessons.find(lesson => lesson.id === id)).replaceAll('{,}', ',');
  const quoted = new Set(words.match(/−?\d[\d,]*(?:\.\d+)?/g).map(n => n.replace(/,$/, '')));
  for (const n of String(expected).match(/−?\d[\d,]*(?:\.\d+)?/g)) {
    const digits = (n.split('.')[1] || '').length;
    const shorter = digits === 4 ? number(+n.replace('−', '-').replaceAll(',', ''), digits - 1) : n;
    assert.ok(quoted.has(n) || quoted.has(shorter), where + ': chữ của bài không có số ' + n);
  }
}
// Chương 1–3 (dữ liệu, xác suất, biến ngẫu nhiên): số mà mục "try" trích; ngưỡng đối chiếu với scipy.
for (const [id, patch, key, expected] of [
  ['sampling-bias', {n: 2000}, 'Ước lượng từ mẫu', '26.7%'],
  ['sampling-bias', {n: 2000, design: 'representative'}, 'Ước lượng từ mẫu', '22.5%'],
  ['descriptive-statistics', {extreme: 23}, 'Sample SD', '4.47'],
  ['ecdf', {q: 90}, 'Ngưỡng', '266 giây'], ['ecdf', {q: 97}, 'Ngưỡng', '371 giây'], ['ecdf', {q: 98}, 'Ngưỡng', '435 giây'],
  ['distribution-moments', {}, 'Skewness', '0.24 (bỏ điểm: 0.02)'],
  ['distribution-moments', {}, 'Excess kurtosis', '0.38 (bỏ điểm: −0.34)'],
  ['distribution-moments', {outlier: 13}, 'Excess kurtosis', '39.31 (bỏ điểm: −0.34)'],
  ['distribution-moments', {outlier: 13}, 'Skewness', '4.27 (bỏ điểm: 0.02)'], ['distribution-moments', {outlier: 2}, 'Phần của tổng z⁴ do một điểm', '2.9%'],
  ['distribution-moments', {}, 'Phần của tổng z⁴ do một điểm', '32.0%'],
  ['distribution-moments', {shape: 'skew', outlier: 0}, 'Skewness', '2.74 (bỏ điểm: 2.74)'],
  ['missing-data', {mechanism: 'mcar'}, 'Phiếu bị thiếu', '51.5%'],
  ['missing-data', {mechanism: 'mnar'}, 'Mean điều chỉnh theo lớp', '64.3'],
  ['bayes', {prevalence: 1}, 'P(bệnh | dương tính)', '15.4%'], ['bayes', {falseRate: 1}, 'P(bệnh | dương tính)', '8.3%'],
  ['binomial', {p: .5}, 'Cột cao nhất', 'k = 6 · 22.6%'], ['binomial', {n: 32}, 'Cột cao nhất', 'k = 11 · 14.7%'],
  ['expectation-variance', {p: .1}, 'P(K trong dải)', '61.3%'], ['expectation-variance', {n: 32}, 'P(K trong dải)', '62.3%'],
  ['waiting-counts', {r: 3}, 'P(K = 3)', '1.6%'], ['waiting-counts', {p: .5}, 'P(K = 3)', '12.5%'],
  ['hypergeometric', {n: 5}, 'SD không trả lại', '0.92'], ['hypergeometric', {n: 25}, 'SD có trả lại', '2.21'],
  ['poisson', {lambda: 2}, 'P(K > 6)', '0.5%'], ['poisson', {lambda: 6}, 'P(K > 6)', '39.4%'],
  ['normal-distribution', {sigma: 10}, 'P(X > 180 cm)', '15.9%'], ['normal-distribution', {mu: 175}, 'P(X > 180 cm)', '23.8%'],
  ['pdf-cdf', {cutoff: 45}, 'F(x) = P(X ≤ x)', '0.9987'],
  ['reference-distributions', {df: 2}, 'Ngưỡng cắt 5%', '4.303'], ['reference-distributions', {df: 30}, 'Ngưỡng cắt 5%', '2.042']
]) cited(id, patch, key, expected);
assert.equal(sample('reference-distributions', {family: 'chi', df: 3})['Ngưỡng cắt 5%'], '7.815');
assert.equal(sample('scatter-correlation', {shape: 'negative'})['Độ dốc đường thẳng'], '−3.10 / °C');
for (const [df, cut] of [[2, 5.991464547], [5, 11.070497694], [20, 31.410432844], [32, 46.194259520]]) near(referenceCutoff('chi', df), cut, 1e-6);
// Chương 4–6 (EDA, ước lượng, kiểm định): số mà mục "try" trích, đã đối chiếu với scipy, statsmodels.
for (const [id, patch, key, expected] of [
  ['histogram-kde', {bandwidth: .15}, 'Số đỉnh của KDE', 5], ['histogram-kde', {bandwidth: 1.2}, 'Số đỉnh của KDE', 1],
  ['histogram-kde', {shape: 'skew'}, 'Số đỉnh của KDE', 2], ['histogram-kde', {shape: 'skew', bandwidth: .6}, 'Số đỉnh của KDE', 1],
  ['box-plot', {extreme: 62}, 'Mean A', '17.3 phút'], ['box-plot', {extreme: 14}, 'Hàng rào trên A', '26.0 phút'],
  ['scatter-correlation', {shape: 'positive'}, 'Pearson r', '0.90'],
  ['correlation-heatmap', {strength: 0}, 'r(Giờ tự học, Điểm thi)', '0.07'],
  ['lag-plot', {lag: 3}, 'ACF mẫu (3)', '0.00'], ['lag-plot', {lag: 24}, 'ACF mẫu (24)', '0.78'], ['lag-plot', {lag: 24}, 'Pearson r của các cặp', '0.91'],
  ['lag-plot', {shape: 'ar', lag: 2}, 'ACF mẫu (2)', '0.46'], ['lag-plot', {shape: 'ar', lag: 5}, 'ACF mẫu (5)', '0.11'],
  ['qq-plot', {}, 'Lớn nhất: theo đường', '2.23'], ['qq-plot', {shape: 'skew'}, 'Lớn nhất: mẫu', '4.61'], ['qq-plot', {shape: 'tails'}, 'Nhỏ nhất: mẫu', '−3.55'],
  ['contour-plot', {rho: .88}, 'Số bước để J < 0.01', 30], ['contour-plot', {rho: -.7}, 'Số bước để J < 0.01', 12],
  ['law-of-large-numbers', {}, 'Mặt ngửa', '129 / 250'], ['law-of-large-numbers', {n: 1200}, 'Mặt ngửa', '600 / 1,200'], ['law-of-large-numbers', {p: .2}, 'Mặt ngửa', '53 / 250'],
  ['sampling-distribution', {}, 'SD đo được của 660 trung bình', '2.73 cm'], ['central-limit-theorem', {}, 'Ngoài vùng vẽ', 15],
  ['estimator-properties', {method: 'shrink', n: 80}, 'MSE lý thuyết', '0.165'],
  ['likelihood', {guess: 20}, 'Tỷ số hai xác suất', '0.569'], ['likelihood', {successes: 0, guess: 10}, 'Tỷ số hai xác suất', '0.122'],
  ['likelihood', {successes: 15}, 'Tỷ số hai xác suất', '0.073'],
  ['confidence-interval', {}, 'Khoảng chứa μ', '30 / 32'], ['confidence-interval', {level: '99'}, 'Nửa độ rộng z·σ/√n', '0.644 g'], ['confidence-interval', {level: '80'}, 'Khoảng chứa μ', '25 / 32'],
  ['proportion-interval', {n: 10}, 'Wilson 95%', '0.0% → 27.8%'], ['proportion-interval', {goal: 2}, 'Wald 95%', '−1.9% → 5.9%'], ['proportion-interval', {n: 200, goal: 10}, 'Wilson 95%', '6.6% → 14.9%'],
  ['prediction-interval', {}, 'PI 95%', '247.64 → 251.72 g'], ['prediction-interval', {n: 100}, 'CI 95%', '249.90 → 250.29 g'],
  ['bootstrap', {}, 'Khoảng bootstrap 95%', '69.7 → 112.7 nghìn đ'], ['bootstrap', {statistic: 'median'}, 'Khoảng bootstrap 95%', '60.0 → 96.0 nghìn đ'],
  ['hypothesis-test', {z: 1.5}, 'p-value hai phía', '0.1336'], ['hypothesis-test', {z: 2.6}, 'p-value hai phía', '0.0093'],
  ...[[{alpha: 1}, '43.1%'], [{alpha: 2}, '32.8%'], [{alpha: 3}, '26.8%'], [{alpha: 10}, '11.2%'], [{effect: 1}, '74.0%'], [{effect: 3.5}, '3.2%']].map(([patch, beta]) => ['type-errors', patch, 'β (Type II)', beta]),
  ['statistical-power', {n: 100}, 'Power', '93.8%'], ['statistical-power', {delta: .2}, 'Power', '24.4%'], ['statistical-power', {delta: .2}, 'n cần cho power 80%', '197'],
  ['t-tests', {}, 'p hai phía', '0.2890'], ['t-tests', {mode: 'one'}, 'p hai phía', '0.1832'], ['t-tests', {delta: 30}, 'p hai phía', '0.0164'],
  ['two-proportions', {n: 2000}, 'p hai phía', '0.0600'], ['two-proportions', {n: 3200}, 'p hai phía', '0.0174'],
  ['chi-square-fisher', {m: 4}, 'p Fisher chính xác', '0.6001'], ['chi-square-fisher', {shift: 8}, 'p Fisher chính xác', '0.0007'],
  ['chi-square-fisher', {m: 2, shift: 6}, 'p theo χ²(1)', '0.0467'], ['chi-square-fisher', {m: 2, shift: 6}, 'p Fisher chính xác', '0.0958'],
  ['normality-checks', {}, 'p xấp xỉ', '0.0199'], ['normality-checks', {shift: 0, spread: 1.5}, 'p xấp xỉ', '0.7000'], ['normality-checks', {shift: 0, spread: 2}, 'p xấp xỉ', '0.0074'],
  ['anova', {}, 'p', '0.0099'], ['anova', {delta: 0}, 'p', '0.8883'], ['anova', {delta: 50}, 'F (2, 39)', '19.48'], ['anova', {delta: 10}, 'p', '0.3601'],
  ['permutation-rank', {mode: 'rank'}, 'Cực đoan ít nhất bằng vậy', 32], ['permutation-rank', {delta: 3}, 'Cực đoan ít nhất bằng vậy', 6],
  ['permutation-rank', {delta: 5}, 'p hai phía', '0.0079'], ['permutation-rank', {delta: 0}, 'Cực đoan ít nhất bằng vậy', 92],
  ['multiple-testing', {m: 60}, 'Thô / Bonferroni / BH', '5 / 0 / 0'], ['multiple-testing', {alpha: 10}, 'Thô / Bonferroni / BH', '3 / 2 / 3'],
  ['confounding', {share: .66}, 'B − A gộp', '+0.05 đpt'], ['confounding', {share: 0}, 'B − A gộp', '+29.75 đpt'],
  ...[[1, '4.3%'], [4, '13.4%'], [8, '17.9%'], [14, '22.0%'], [20, '24.0%']].map(([looks, rate]) => ['experiment-design', {looks}, 'Báo động sai khi xem ' + looks + ' lần', rate]),
  ['experiment-design', {looks: 14}, 'Chỉ kiểm ở lần cuối', '4.8%'],
  ['ab-test', {n: 10000}, 'Khoảng 95%', '0.54 đến 2.26 đpt'], ['ab-test', {delta: 3}, 'Khoảng 95%', '1.39 đến 4.61 đpt'], ['ab-test', {n: 10000, delta: 0}, 'Khoảng 95%', '−0.83 đến 0.83 đpt']
]) cited(id, patch, key, expected);
{
  // Bài normality-checks: 60 gói, SD thật 1.5 thì χ² 6 khoảng bỏ sót khoảng 4 trong 10 lần.
  const random = rng(1), edges = range(5, i => inverseNormal((i + 1) / 6));
  const missed = mean(range(2000, () => {
    const counts = range(6, () => 0);
    for (let i = 0; i < 60; i++) { const x = 1.5 * normal(random); counts[edges.filter(edge => x > edge).length]++; }
    return +(sum(counts.map(c => (c - 10) ** 2 / 10)) <= 11.0705);
  }));
  near(missed, .38, .05);
}
// Chương 7–9 (Bayes, máy học, nâng cao): số mà bài trích, đã đối chiếu với scipy, statsmodels, scikit-learn.
for (const [id, patch, key, expected] of [
  ['posterior-beta', {}, 'Credible interval 95%', '0.386 → 0.861'], ['posterior-beta', {n: 0}, 'Credible interval 95%', '0.094 → 0.906'],
  ['posterior-beta', {n: 100}, 'Credible interval 95%', '0.601 → 0.777'],
  ['posterior-beta', {a: 14}, 'Posterior mean', '0.808'], ['posterior-beta', {a: 14, n: 100}, 'Posterior mean', '0.724'],
  ['bayes-prediction', {}, 'P(≥ 8 khách thích): Beta–Binomial / Binomial', '11.9% / 5.7%'],
  ['bayes-prediction', {seen: 0}, 'P(≥ 8 khách thích): Beta–Binomial / Binomial', '19.2% / 5.7%'],
  ['bayes-prediction', {seen: 0}, 'SD Beta–Binomial / Binomial', '2.86 / 1.70'], ['bayes-prediction', {seen: 200}, 'SD Beta–Binomial / Binomial', '1.74 / 1.70'],
  ['regression-residuals', {}, 'R²', '0.513'], ['regression-residuals', {curvature: 0}, 'R²', '0.953'], ['regression-residuals', {curvature: 1.1}, 'R²', '0.313'],
  ['regression-residuals', {}, 'Phần dư TB: lạnh nhất / giữa / nóng nhất', '2.53 / −2.31 / 2.40'],
  ['logistic-regression', {}, 'Log loss đường đang chỉnh', '0.305'], ['logistic-regression', {}, 'Log loss nhỏ nhất (MLE)', '0.277'],
  ['logistic-regression', {slope: -.6, intercept: 4}, 'Điểm bị phạt nặng', '38 / 62'],
  ['information-measures', {}, 'KL(P‖Q)', '0.339'], ['information-measures', {prediction: .5}, 'KL(P‖Q)', '0.082'],
  ['information-measures', {prediction: .1}, 'KL(P‖Q)', '0.154'], ['information-measures', {prediction: .99}, 'Cross-entropy H(P, Q)', '3.227'],
  ...[[1, '4.96'], [2, '3.86'], [3, '3.68'], [4, '3.80'], [5, '3.98'], [20, '10.64']].map(([k, total]) => ['bias-variance-ml', {k}, 'Sai số kỳ vọng ≈ tổng ba phần', total]),
  ['confusion-matrix', {}, 'F1', '47.7%'], ['confusion-matrix', {threshold: .7}, 'Precision', '59.1%'], ['confusion-matrix', {threshold: .3}, 'Accuracy', '56.4%'],
  ['calibration', {}, 'Brier score', '0.221'], ['calibration', {mode: 'balanced'}, 'Độ lệch TB theo cỡ nhóm (ECE)', '3.4%'],
  ['calibration', {mode: 'under'}, 'Độ lệch TB theo cỡ nhóm (ECE)', '7.7%'],
  ['pca', {}, 'Góc PC1 so với trục X', '69.0°'], ['pca', {}, 'Phương sai giải thích bởi PC1', '92.2%'], ['pca', {scale: 1}, 'Góc PC1 so với trục X', '50.9°'],
  ['pca', {scale: .3}, 'Góc PC1 so với trục X', '14.9°'], ['pca', {standard: 'yes'}, 'Phương sai giải thích bởi PC1', '86.2%'],
  ['classification-case', {falseNegativeCost: 20}, 'Ngưỡng rẻ nhất', '0.38'], ['classification-case', {falseNegativeCost: 45}, 'Ngưỡng rẻ nhất', '0.31'],
  ['classification-case', {falseNegativeCost: 9}, 'Ngưỡng rẻ nhất', '0.49 → 0.51'],
  ['probability-inequalities', {k: 4}, 'Cận gấp xác suất thật', '13.6 lần'],
  ['moment-generating-functions', {n: 6}, 'M của X (t) = M một khách (t)^n', '3.992'], ['moment-generating-functions', {t: -1}, 'M của X (t) = M một khách (t)^n', '0.417'],
  ['monte-carlo', {}, 'Trong cung', '393 / 500'], ['monte-carlo', {n: 2000}, 'π ước lượng = 4 × tỷ lệ', '3.1340'],
  ['time-series', {}, 'Mean nửa đầu / nửa sau', '11.19 / 13.03'], ['time-series', {mode: '1'}, 'Mean nửa đầu / nửa sau', '0.08 / 0.02'],
  ['time-series', {mode: '12'}, 'Mean nửa đầu / nửa sau', '0.68 / 0.59'], ['time-series', {trend: 0}, 'Mean nửa đầu / nửa sau', '10.17 / 9.90'],
  ['markov-chain', {start: 1}, 'P(mưa) sau 24 ngày', '40.1%'], ['markov-chain', {a: .9, b: .8}, 'P(mưa) dừng', '52.9%'],
  ['survival-analysis', {}, 'S tại mốc dừng (Kaplan–Meier)', '41.7%'], ['survival-analysis', {cutoff: 20}, 'Trung vị giữ gói: Kaplan–Meier / cách sai', '7 tháng / 7 tháng']
]) cited(id, patch, key, expected);
let variants = 0;
for (const [id, {controls, render}] of Object.entries(labs)) {
  const defaultState = Object.fromEntries(controls.map(spec => [spec.key, spec.value]));
  const states = [defaultState];
  for (const spec of controls) {
    const choices = spec.type === 'slider' ? [spec.min, spec.max] :
      spec.type === 'select' ? Object.keys(spec.choices) : [defaultState.seed + 2789];
    for (const choice of choices) states.push({...defaultState, [spec.key]: choice});
  }
  const axisCases = controls.map(spec => spec.type === 'slider' ? [spec.min, spec.max] :
    spec.type === 'select' ? Object.keys(spec.choices) : [spec.value]);
  function combine(i, state) {
    if (i === controls.length) {
      states.push(state);
      return;
    }
    for (const option of axisCases[i]) combine(i + 1, {...state, [controls[i].key]: option});
  }
  combine(0, {});
  for (const width of [258, 850]) {
    for (const state of states) {
      messages.length = 0;
      const metrics = render(graphics(canvasAt(width)), state);
      assert.ok(metrics.length, id);
      for (const [key, value] of metrics) {
        assert.ok(key && value !== undefined, id);
        assert.doesNotMatch(String(value), /NaN|Infinity|undefined/, id);
      }
      variants++;
    }
  }
}
console.log('verify-probability-statistics: ' + lessons.length + ' bài, ' + variants + ' lượt vẽ mô phỏng, OK.');
"""

if __name__ == '__main__':
    # The catalogue goes in through stdin: as an environment variable it outgrows the 128 KB limit.
    lessons = 'const PS_LESSONS = ' + json.dumps(data['chapters'], ensure_ascii=False) + ';\n'
    texts = 'const T = ' + json.dumps(data['texts'], ensure_ascii=False) + ';\n'
    raise SystemExit(subprocess.run(['node', '-'], input=texts + labs + lessons + CHECKS, text=True).returncode)
