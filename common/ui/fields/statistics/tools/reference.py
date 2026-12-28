#!/usr/bin/env python3
"""Sinh tools/reference.json bằng scipy: số chuẩn để tools/check.cjs so. Chạy khi thêm phân phối, kiểm định: python3 reference.py (cần scipy)."""
import json, math, os
import numpy as np
from scipy import stats as st, special as sp

def g(v): return None if v is None or math.isnan(v) else (repr(float(v)) if math.isinf(v) else float(v))
D = {
  'normal': (lambda mean, sd: st.norm(mean, sd), [dict(mean=0, sd=1), dict(mean=170, sd=6.5), dict(mean=-3, sd=1e-3)]),
  't': (lambda df: st.t(df), [dict(df=v) for v in (.5, 1, 2, 3, 9, 17.776, 30, 99, 101, 1000, 1e5)]),
  'chi2': (lambda df: st.chi2(df), [dict(df=v) for v in (.5, 1, 2, 4, 9, 50, 300, 1e4)]),
  'f': (lambda df1, df2: st.f(df1, df2), [dict(df1=a, df2=b) for a, b in ((1, 1), (1, 10), (2, 27), (3, 20), (5, 2), (40, 60), (120, 1000), (7.5, 3e4))]),
  'binomial': (lambda n, p: st.binom(n, p), [dict(n=n, p=p) for n, p in ((1, .3), (10, .5), (20, .05), (100, .37), (1000, .001), (5000, .5), (100000, .2), (12, 0), (12, 1))]),
  'poisson': (lambda mean: st.poisson(mean), [dict(mean=v) for v in (.01, .61, 4, 30, 1000, 2e4)]),
  'geometric': (lambda p: st.geom(p), [dict(p=v) for v in (.001, .2, .75, 1)]),
  'negbinomial': (lambda r, p: st.nbinom(r, p, loc=r), [dict(r=r, p=p) for r, p in ((1, .2), (3, .4), (20, .05), (400, .9))]),
  'hypergeometric': (lambda N, K, n: st.hypergeom(N, K, n), [dict(N=N, K=K, n=n) for N, K, n in ((8, 4, 4), (50, 12, 10), (52, 13, 5), (1000, 990, 300), (20000, 700, 1500))]),
  'exponential': (lambda rate: st.expon(scale=1 / rate), [dict(rate=v) for v in (.01, 1, 40)]),
  'uniform': (lambda min, max: st.uniform(min, max - min), [dict(min=0, max=1), dict(min=-7, max=12.5)]),
  'gamma': (lambda shape, rate: st.gamma(shape, scale=1 / rate), [dict(shape=a, rate=r) for a, r in ((.1, 1), (1, 2), (3, .5), (80, 4), (5000, 1))]),
  'beta': (lambda a, b: st.beta(a, b), [dict(a=a, b=b) for a, b in ((.5, .5), (1, 1), (3, 5), (438, 544), (1, 40), (2000, 3), (.05, 9))]),
  'lognormal': (lambda mu, sigma: st.lognorm(sigma, scale=math.exp(mu)), [dict(mu=0, sigma=.5), dict(mu=3, sigma=1.4)]),
}
TAIL = [1e-250, 1e-100, 1e-40, 1e-15, 1e-8, 1e-4, .001, .005, .01, .025, .05, .1, .25, .4, .5]
out = {'dist': [], 'scipy': __import__('scipy').__version__}
for name, (make, params) in D.items():
    disc = name in ('binomial', 'poisson', 'geometric', 'negbinomial', 'hypergeometric')
    for q in params:
        d = make(**q); xs = set(); inv = []
        for p in TAIL:
            for side, x in (('p', d.ppf(p)), ('q', d.isf(p))):
                if not math.isfinite(x): continue
                xs.add(float(x))
                # phân vị của scipy ở đuôi xa đôi khi không trả đúng xác suất đã hỏi (F, t, beta): bỏ những điểm ấy, check.cjs tự kiểm bằng cách tính ngược lại
                back = float(d.cdf(x) if side == 'p' else d.sf(x))
                if p >= (1e-15 if disc else 1e-100) and p != .5 and (x > d.support()[0] or not disc) and (abs(back - p) <= 1e-10 * p or disc and p >= 1e-8): inv.append([side, p, float(x)])
        rows = [[x, g(d.pmf(x) if disc else d.pdf(x)), g(d.cdf(x)), g(d.sf(x))] for x in sorted(xs) if name != 't' or min(d.cdf(x), d.sf(x)) > 0]   # đuôi t: scipy tràn số thành 0
        out['dist'].append({'d': name, 'q': q, 'mean': g(float(d.mean())), 'sd': g(float(d.std())), 'x': rows, 'inv': inv})

# Giá trị tới hạn. Liên tục: phân vị. Rời rạc: dò từng số nguyên theo định nghĩa ghi ở đầu js/calc.js, không dùng ppf.
out['critical'] = []
P = [.001, .005, .01, .02, .025, .03, .05, .1, .2, .5, .8, .95, .99]
for name, params in {'normal': [dict(mean=0, sd=1), dict(mean=170, sd=6.5)], 't': [dict(df=1), dict(df=9)], 'chi2': [dict(df=1), dict(df=4)], 'f': [dict(df1=2, df2=27)], 'gamma': [dict(shape=3, rate=.5)], 'beta': [dict(a=3, b=5)], 'exponential': [dict(rate=1)], 'lognormal': [dict(mu=0, sigma=.5)],
                     'binomial': [dict(n=20, p=.5), dict(n=20, p=.05), dict(n=100, p=.37)], 'poisson': [dict(mean=.61), dict(mean=6)], 'geometric': [dict(p=.2)], 'negbinomial': [dict(r=3, p=.4)], 'hypergeometric': [dict(N=8, K=4, n=4), dict(N=52, K=13, n=5)]}.items():
    for q in params:
        d = D[name][0](**q)
        if name in ('binomial', 'poisson', 'geometric', 'negbinomial', 'hypergeometric'):
            lo = int(d.support()[0]); X = range(lo - 1, int(min(d.support()[1], d.ppf(1 - 1e-9))) + 2); L = lambda x: float(d.cdf(x)); R = lambda x: float(d.sf(x - 1)); e = 1 + 1e-12
            down = lambda p: max(x for x in X if L(x) <= p * e); up = lambda p: min(x for x in X if R(x) <= p * e); least = lambda p: min(x for x in X if L(x) >= p / e)
        else: L = lambda x: float(d.cdf(x)); R = lambda x: float(d.sf(x)); down = least = lambda p: float(d.ppf(p)); up = lambda p: float(d.isf(p))
        for p in P:
            h = (1 - p) / 2; b = down(p); a = up(p); m = (least(h), least(1 - h)); o = (down(p / 2), up(p / 2))
            for find, u, v, pr in (('left', None, b, L(b)), ('right', a, None, R(a)), ('between', *m, 1 - (L(m[0]) - float(d.pmf(m[0])) if isinstance(m[0], int) else L(m[0])) - float(d.sf(m[1]))), ('outside', *o, L(o[0]) + R(o[1]))):
                out['critical'].append({'d': name, 'q': q, 'find': find, 'p': p, 'a': u, 'b': v, 'P': pr})

sleep1 = [.7, -1.6, -.2, -1.2, -.1, 3.4, 3.7, .8, 0, 2]; sleep2 = [1.9, .8, 1.1, .1, -.1, 4.4, 5.5, 1.6, 4.6, 3.4]
vc = [4.2, 11.5, 7.3, 5.8, 6.4, 10, 11.2, 11.2, 5.2, 7]; oj = [15.2, 21.5, 17.6, 9.7, 14.5, 10, 8.2, 9.4, 16.5, 9.7]
plant = [[4.17, 5.58, 5.18, 6.11, 4.5, 4.61, 5.17, 4.53, 5.33, 5.14], [4.81, 4.17, 4.41, 3.59, 5.87, 3.83, 6.03, 4.89, 4.32, 4.69], [6.31, 5.12, 5.54, 5.5, 5.37, 5.29, 4.92, 6.15, 5.8, 5.26]]
alt = {'two': 'two-sided', 'greater': 'greater', 'less': 'less'}
T = out['tests'] = []
def add(d, value, p, df=None, ci=None, **k): T.append(dict(d=d, value=float(value), p=float(p), df=df, ci=ci and [g(c) for c in ci], **k))
for tail in alt:
    for conf in (.95, .99):
        r = st.ttest_1samp(sleep1, .5, alternative=alt[tail]); add(dict(test='one', sample=sleep1, mu=.5, tail=tail, confidence=conf), r.statistic, r.pvalue, [r.df], r.confidence_interval(conf))
        r = st.ttest_rel(sleep2, sleep1, alternative=alt[tail]); add(dict(test='paired', before=sleep1, after=sleep2, tail=tail, confidence=conf), r.statistic, r.pvalue, [r.df], r.confidence_interval(conf))
        for eq in (False, True):
            r = st.ttest_ind(oj, vc, equal_var=eq, alternative=alt[tail]); add(dict(test='welch', groups=[oj, vc], equalVariance=eq, tail=tail, confidence=conf), r.statistic, r.pvalue, [r.df], r.confidence_interval(conf))
r = st.ttest_ind_from_stats(52.1, 8.2, 40, 48.7, 6.1, 55, equal_var=False); add(dict(test='welch', groups=[dict(n=40, mean=52.1, sd=8.2), dict(n=55, mean=48.7, sd=6.1)]), r.statistic, r.pvalue)
for O in ([[122, 203], [167, 118], [528, 178], [673, 212]], [[21, 3], [14, 10]], [[3, 1], [1, 3]], [[1200, 1300, 900], [1100, 1500, 950]]):
    r = st.chi2_contingency(O, correction=False); T.append(dict(d=dict(test='chi2', observed=O), value=float(r.statistic), p=float(r.pvalue), df=[int(r.dof)], ci=None, expected=r.expected_freq.tolist(),
        effect=float(st.contingency.association(O, method='cramer', correction=False)), **({'fisher': float(st.fisher_exact(O).pvalue)} if len(O) == 2 and len(O[0]) == 2 else {})))
E = [100, 100, 100, 100, 100, 100]; r = st.chisquare([90, 110, 105, 95, 120, 80], E); add(dict(test='chi2', observed=[90, 110, 105, 95, 120, 80]), r.statistic, r.pvalue, [5])
r = st.chisquare([315, 101, 108, 32], np.array([9, 3, 3, 1]) / 16 * 556); add(dict(test='chi2', observed=[315, 101, 108, 32], expected=[9, 3, 3, 1]), r.statistic, r.pvalue, [3])
r = st.f_oneway(*plant); add(dict(test='anova', groups=plant), r.statistic, r.pvalue, [2, 27])
for k, n in (((21, 14), (24, 24)), ((3, 9), (40, 35)), ((500, 505), (44925, 44910))):
    p = [k[i] / n[i] for i in (0, 1)]; P = sum(k) / sum(n); z = (p[0] - p[1]) / math.sqrt(P * (1 - P) * (1 / n[0] + 1 / n[1])); s = math.sqrt(sum(p[i] * (1 - p[i]) / n[i] for i in (0, 1)))
    for tail in alt:
        pv = {'two': 2 * st.norm.sf(abs(z)), 'greater': st.norm.sf(z), 'less': st.norm.cdf(z)}[tail]; c = st.norm.ppf(.975 if tail == 'two' else .95); m = p[0] - p[1]
        add(dict(test='proportions', successes=k, trials=n, tail=tail), z, pv, [], {'two': [m - c * s, m + c * s], 'greater': [m - c * s, 1], 'less': [-1, m + c * s]}[tail], fisher=float(st.fisher_exact([[k[0], n[0] - k[0]], [k[1], n[1] - k[1]]], alternative=alt[tail]).pvalue))
out['prop'] = [dict(k=k, n=n, conf=c, wilson=[float(v) for v in st.binomtest(k, n).proportion_ci(c, 'wilson')]) for k, n in ((0, 10), (3, 10), (10, 10), (437, 980)) for c in (.9, .95, .99)]
out['scores'] = [dict(n=n, z=[float(v) for v in st.norm.ppf((np.arange(1, n + 1) - (.375 if n <= 10 else .5)) / (n + 1 - 2 * (.375 if n <= 10 else .5)))]) for n in (2, 10, 11, 30)]
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reference.json'), 'w'), separators=(',', ':'), default=float)
print(sum(len(x['x']) * 3 + len(x['inv']) for x in out['dist']), 'số phân phối,', len(T), 'kiểm định')
