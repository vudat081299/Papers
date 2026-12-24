#!/usr/bin/env python3
"""Sinh oracle.json: số đối chiếu cho check.cjs, tính bằng sympy, mpmath, scipy (độc lập với mã JS).
Chạy: pip install sympy scipy; python3 common/ui/fields/calculus/tools/oracle.py
Mỗi hàm viết hai lần: cú pháp của bộ Calculus (cột 1) và cú pháp sympy (cột 2)."""
import json, os
import mpmath as mp
import numpy as np
from sympy import *
from scipy.integrate import quad, solve_ivp, trapezoid, simpson

x, y = symbols('x y', real=True)
mp.mp.dps = 30
out = {}


def fl(v):
    v = complex(N(v, 25))
    return float(v.real) if abs(v.imag) < 1e-18 else None


def ext(v):
    if v is oo: return 'inf'
    if v is -oo: return '-inf'
    return fl(v)


# --- Đạo hàm: giá trị f, f', f'' tại vài điểm trong miền xác định
F = [
    ('x^3 - 3x + 1', 'x**3-3*x+1', [-2.3, .4, 1.7]), ('(x^2+1)/(x-1)', '(x**2+1)/(x-1)', [-1.5, .3, 4]), ('x^2 e^-x', 'x**2*exp(-x)', [-1, .5, 3]),
    ('sin(x)/x', 'sin(x)/x', [-2, .5, 7]), ('sin^2 x cos x', 'sin(x)**2*cos(x)', [-1, .3, 2]), ('tan(2x)', 'tan(2*x)', [.2, -.4, 1]), ('ln(x)/x', 'log(x)/x', [.3, 2, 9]),
    ('x^x', 'x**x', [.4, 1.3, 2.2]), ('sqrt(x^2+1)-x', 'sqrt(x**2+1)-x', [-3, 0.1, 5]), ('e^(-x^2/2)/sqrt(2pi)', 'exp(-x**2/2)/sqrt(2*pi)', [-1.2, .7, 2]),
    ('arctan(3x)', 'atan(3*x)', [-1, .2, 2]), ('arcsin(x/2)', 'asin(x/2)', [-1.5, .4, 1.2]), ('arccos(x^2)', 'acos(x**2)', [-.6, .3, .8]), ('x sqrt(4-x^2)', 'x*sqrt(4-x**2)', [-1.5, .4, 1.9]),
    ('(x^2+1)^5', '(x**2+1)**5', [-1.1, .3, 1.4]), ('2^x + x*3^-x', '2**x+x*3**(-x)', [-1, .5, 2]), ('log(x^2+1)', 'log(x**2+1,10)', [-2, .5, 3]), ('log_2(x)', 'log(x,2)', [.5, 3, 8]),
    ('1/(1+e^-x)', '1/(1+exp(-x))', [-2, .1, 3]), ('sinh x cosh x', 'sinh(x)*cosh(x)', [-1, .2, 1.5]), ('tanh(x^2)', 'tanh(x**2)', [-1, .4, 1.3]), ('cbrt(x)', 'sign(x)*Abs(x)**Rational(1,3)', [.5, 2, 9]),
    ('root(4; x^2+1)', '(x**2+1)**Rational(1,4)', [-1, .3, 2]), ('x^(5/3)', 'x**Rational(5,3)', [.2, 1.1, 3]), ('ln|x^2-4|', 'log(Abs(x**2-4))', [-3, .5, 5]), ('|x-1| + |x+2|', 'Abs(x-1)+Abs(x+2)', [-3, 0, 2]),
    ('sin(cos(tan x))', 'sin(cos(tan(x)))', [-.4, .3, 1]), ('x/(x^2-1)^3', 'x/(x**2-1)**3', [-2, .4, 1.5]), ('sec x', 'sec(x)', [-1, .5, 1.2]), ('cot x + csc x', 'cot(x)+csc(x)', [.4, 1, 2]),
    ('0,5x^4 - 1.25x^2', 'x**4/2-Rational(5,4)*x**2', [-1, .3, 2]), ('(3x-1)^4 (2x+5)^3', '(3*x-1)**4*(2*x+5)**3', [-1, .3, 1]), ('e^x sin(3x)', 'exp(x)*sin(3*x)', [-1, .3, 2]), ('arsinh x', 'asinh(x)', [-1, .5, 2]),
    ('artanh(x/2)', 'atanh(x/2)', [-1, .5, 1.6]), ('√(1+√x)', 'sqrt(1+sqrt(x))', [.3, 1, 4]), ('x³·ln²(x)', 'x**3*log(x)**2', [.4, 1.5, 3]), ('(sin x)^x', 'sin(x)**x', [.5, 1, 2]), ('-x^2/(2-3x)', '-x**2/(2-3*x)', [-1, .2, 3]),
    ('1/2x', 'x/2', [1, 2]), ('2sin x cos x - sin 2x + x', 'x', [.3, 2]), ('e^(sin x)·ln(2+cos x)', 'exp(sin(x))*log(2+cos(x))', [-1, .5, 2]),
]
out['deriv'] = []
for s, t, pts in F:
    f = sympify(t, locals={'x': x})
    d = [f, diff(f, x), diff(f, x, 2)]
    out['deriv'].append([s, [[p] + [fl(g.subs(x, Rational(str(p))).doit()) for g in d] for p in pts]])

# --- Giới hạn
z = Symbol('x')
L = [('sin(x)/x', 'sin(x)/x', 0, '+'), ('(1-cos x)/x^2', '(1-cos(x))/x**2', 0, '-'), ('x(sqrt(x^2+1)-x)', 'x*(sqrt(x**2+1)-x)', oo, '-'), ('x ln x', 'x*log(x)', 0, '+'), ('ln(x)/x', 'log(x)/x', oo, '-'),
     ('x^5 e^-x', 'x**5*exp(-x)', oo, '-'), ('(1+1/x)^x', '(1+1/x)**x', oo, '-'), ('(1+2/x)^(3x)', '(1+2/x)**(3*x)', oo, '-'), ('e^x/x^3', 'exp(x)/x**3', oo, '-'), ('1/(x-2)^3', '1/(x-2)**3', 2, '-'), ('1/(x-2)^3', '1/(x-2)**3', 2, '+'),
     ('arctan x', 'atan(x)', -oo, '+'), ('x^x', 'x**x', 0, '+'), ('ln(ln x)', 'log(log(x))', oo, '-'), ('1/ln x', '1/log(x)', oo, '-'), ('(sqrt(x+1)-1)/x', '(sqrt(x+1)-1)/x', 0, '+'), ('(cbrt(x)-1)/(x-1)', '(x**Rational(1,3)-1)/(x-1)', 1, '+'),
     ('tan x', 'tan(x)', pi / 2, '-'), ('e^(1/x)', 'exp(1/x)', 0, '-'), ('e^(1/x)', 'exp(1/x)', 0, '+'), ('(x^3-8)/(x-2)', '(x**3-8)/(x-2)', 2, '+'), ('(e^x-1-x)/x^2', '(exp(x)-1-x)/x**2', 0, '+'), ('x^(1/x)', 'x**(1/x)', oo, '-'),
     ('(x-sin x)/x^3', '(x-sin(x))/x**3', 0, '+'), ('(ln x)^2/x', 'log(x)**2/x', oo, '-'), ('ln(1+e^x)-x', 'log(1+exp(x))-x', oo, '-'), ('ln(1+e^x)/x', 'log(1+exp(x))/x', oo, '-'), ('(3x^2-1)/(2x^2+x)', '(3*x**2-1)/(2*x**2+x)', -oo, '+'),
     ('(x^3+1)/(x^2-1)', '(x**3+1)/(x**2-1)', -1, '+'), ('sqrt(x^2+x)-x', 'sqrt(x**2+x)-x', oo, '-'), ('sqrt(x^2+x)+x', 'sqrt(x**2+x)+x', -oo, '+'), ('(tan x-sin x)/x^3', '(tan(x)-sin(x))/x**3', 0, '-'), ('(1-x)/ln x', '(1-x)/log(x)', 1, '+'),
     ('sqrt(x) ln x', 'sqrt(x)*log(x)', 0, '+'), ('arccos(x)/sqrt(1-x)', 'acos(x)/sqrt(1-x)', 1, '-'), ('(2^x-1)/x', '(2**x-1)/x', 0, '+'), ('x/sqrt(x^2+1)', 'x/sqrt(x**2+1)', -oo, '+'), ('(cos x)^(1/x^2)', 'cos(x)**(1/x**2)', 0, '+'),
     ('ln(x)/(x^2-1)', 'log(x)/(x**2-1)', 1, '-'), ('x^2 e^(1/x^2)', 'x**2*exp(1/x**2)', 0, '+'), ('sinh(x)/e^x', 'sinh(x)/exp(x)', oo, '-'), ('(x sin x)/(1-cos x)', 'x*sin(x)/(1-cos(x))', 0, '+')]
out['limit'] = [[s, ext(a), 1 if d == '+' else -1, ext(limit(sympify(t), z, a, d))] for s, t, a, d in L]

# --- Bảng biến thiên: điểm dừng, giá trị, dấu f' giữa các điểm chia
V = [('x^3 - 3x + 1', 'x**3-3*x+1', None), ('-x^4 + 2x^2 + 3', '-x**4+2*x**2+3', None), ('(x^2+1)/(x-1)', '(x**2+1)/(x-1)', None), ('x/(x^2+1)', 'x/(x**2+1)', None), ('x^5 - 5x^3 + 4x', 'x**5-5*x**3+4*x', None), ('(2x+1)/(x-1)', '(2*x+1)/(x-1)', None),
     ('x^3 - 2x + 5', 'x**3-2*x+5', None), ('(x^2-2x)/(x^2+x+1)', '(x**2-2*x)/(x**2+x+1)', None), ('x^4 - 4x^3', 'x**4-4*x**3', None), ('x^3 (x-2)^2', 'x**3*(x-2)**2', None), ('x^2 e^x', 'x**2*exp(x)', None), ('x e^(-x^2/2)', 'x*exp(-x**2/2)', None),
     ('x + 4/x', 'x+4/x', None), ('x - 2sin x', 'x-2*sin(x)', (0, 2 * pi)), ('sin x + cos x', 'sin(x)+cos(x)', (0, 2 * pi)), ('x sqrt(4-x^2)', 'x*sqrt(4-x**2)', (-2, 2)), ('sin 2x + 2 sin x', 'sin(2*x)+2*sin(x)', (0, 2 * pi)), ('x^3 - x^2 - 7x + 1', 'x**3-x**2-7*x+1', None),
     ('x^6 - 7x^2 + 2', 'x**6-7*x**2+2', None), ('ln(x)/x^2', 'log(x)/x**2', (0, oo))]
out['variation'] = []
for s, t, D in V:
    f = sympify(t, locals={'x': x}); d = together(diff(f, x)); dom = Interval(*D) if D else S.Reals
    if t == 'sin(2*x)+2*sin(x)': st = [pi / 3, pi, 5 * pi / 3]
    elif s == 'x^6 - 7x^2 + 2': st = [-(Rational(7, 3)) ** Rational(1, 4), 0, (Rational(7, 3)) ** Rational(1, 4)]
    else: st = sorted(set(q for q in solveset(numer(d), x, dom)), key=lambda q: N(q)) if not D or D[1] != oo else [sqrt(E)]
    st = [q for q in st if N(denom(d).subs(x, q)) != 0]
    out['variation'].append([s, [ext(sympify(D[0])), ext(sympify(D[1]))] if D else None, [[fl(q), fl(f.subs(x, q)), int(sign(N(diff(f, x, 2).subs(x, q)))) if abs(N(diff(f, x, 2).subs(x, q))) > 1e-9 else 0] for q in st]])

# --- Tích phân và tổng Riemann
I = [('x^2', 'x**2', 0, 3), ('sin x', 'sin(x)', 0, pi), ('1/x', '1/x', 1, E), ('e^(-x^2)', 'exp(-x**2)', -1, 2), ('sqrt(4-x^2)', 'sqrt(4-x**2)', -2, 2), ('1/(1+x^2)', '1/(1+x**2)', 0, 1), ('x^3 - 3x + 1', 'x**3-3*x+1', -2, 2), ('ln x', 'log(x)', 0, 1), ('1/sqrt(x)', '1/sqrt(x)', 0, 4),
     ('|x-1|', 'Abs(x-1)', -1, 3), ('x sin(5x)', 'x*sin(5*x)', 0, 6), ('sqrt(1+x^4)', 'sqrt(1+x**4)', 0, 2), ('e^x cos x', 'exp(x)*cos(x)', 0, 2), ('x ln x', 'x*log(x)', 0, 2)]
out['integral'] = []
for s, t, a, b in I:
    f = sympify(t, locals={'x': x}); v = Integral(f, (x, a, b)).evalf(20); g = lambdify(x, f, 'numpy'); a, b = float(a), float(b); R = None
    if s not in ('1/sqrt(x)', 'ln x', 'x ln x'):
        n = 8; h = (b - a) / n; X = np.linspace(a, b, n + 1); Y = np.broadcast_to(g(X), X.shape); M = np.broadcast_to(g(a + h * (np.arange(n) + .5)), (n,))
        R = [float(h * Y[:-1].sum()), float(h * Y[1:].sum()), float(h * M.sum()), float(trapezoid(Y, X)), float(simpson(Y, x=X))]
        assert abs(quad(g, a, b, limit=200)[0] - float(v)) < 1e-7 * max(1, abs(float(v)))
    out['integral'].append([s, a, b, float(v), R])

# --- Taylor
T = [('e^x', 'exp(x)', 0), ('sin x', 'sin(x)', 0), ('cos x', 'cos(x)', pi / 4), ('ln(1+x)', 'log(1+x)', 0), ('1/(1-x)', '1/(1-x)', 0), ('arctan x', 'atan(x)', 0), ('sqrt(1+x)', 'sqrt(1+x)', 0), ('e^x', 'exp(x)', 1), ('ln x', 'log(x)', 2), ('sin(x)/x', 'sin(x)/x', 0), ('tan x', 'tan(x)', 0),
     ('1/(1+x^2)', '1/(1+x**2)', 1), ('e^(-x^2)', 'exp(-x**2)', 0), ('x/(e^x-1)', 'x/(exp(x)-1)', 0), ('arcsin x', 'asin(x)', 0), ('(1+x)^(1/3)', '(1+x)**Rational(1,3)', 0), ('e^x sin x', 'exp(x)*sin(x)', 0), ('cosh x', 'cosh(x)', 0)]
out['taylor'] = []
for s, t, a in T:
    p = Poly(series(sympify(t).subs(z, z + a), z, 0, 9).removeO(), z); out['taylor'].append([s, float(a), [fl(p.coeff_monomial(z ** k)) for k in range(9)]])

# --- Phương trình vi phân: nghiệm (solve_ivp, dung sai rất nhỏ) và Euler, RK4 viết lại độc lập
O = [('x - y', lambda a, b: a - b, 0, 1, 4, .5), ('0.5y(1 - y/4)', lambda a, b: .5 * b * (1 - b / 4), 0, .5, 8, .8), ('y cos x', lambda a, b: b * np.cos(a), -2, .7, 5, .25), ('x^2 - y^2', lambda a, b: a * a - b * b, 0, 1, 3, .1), ('-2x y', lambda a, b: -2 * a * b, 1, 2, -1.5, .1), ('sin(x y)', lambda a, b: np.sin(a * b), 0, 1.5, 4, .2)]
out['ode'] = []
for s, f, a, b, c, h in O:
    r = solve_ivp(f, (a, c), [b], method='DOP853', rtol=1e-13, atol=1e-14).y[0][-1]
    res = []
    for kind in 'er':
        k = int(round(abs(c - a) / h)); u, v, q = a, b, h * np.sign(c - a)
        for i in range(k):
            k1 = f(u, v)
            if kind == 'e': v += q * k1
            else:
                k2 = f(u + q / 2, v + q * k1 / 2); k3 = f(u + q / 2, v + q * k2 / 2); k4 = f(u + q, v + q * k3); v += q / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
            u = a + (i + 1) * q
        res.append(float(v))
    out['ode'].append([s, a, b, c, h, float(r)] + res)

# --- Hai biến: đạo hàm riêng, điểm dừng, Lagrange
X2 = [('x^2 + 3x y - y^2', 'x**2+3*x*y-y**2'), ('sin(x) cos(y)', 'sin(x)*cos(y)'), ('x y e^(-x^2-y^2)', 'x*y*exp(-x**2-y**2)'), ('ln(1+x^2+y^2)', 'log(1+x**2+y**2)'), ('x^3 - 3x y^2', 'x**3-3*x*y**2'), ('sqrt(x^2+2y^2+1)/(1+y^2)', 'sqrt(x**2+2*y**2+1)/(1+y**2)')]
out['partial'] = []
for s, t in X2:
    f = sympify(t, locals={'x': x, 'y': y}); P = {x: Rational(7, 10), y: -Rational(6, 5)}
    out['partial'].append([s, .7, -1.2] + [fl(g.subs(P)) for g in (f, diff(f, x), diff(f, y), diff(f, x, x), diff(f, x, y), diff(f, y, y))])
C = [('x^3 - 3x + y^2', 'x**3-3*x+y**2', 3), ('x^3 + y^3 - 3x y', 'x**3+y**3-3*x*y', 3), ('x^4 + y^4 - 4x y + 1', 'x**4+y**4-4*x*y+1', 3), ('x^2 - y^2', 'x**2-y**2', 2), ('2x^2 + y^2 - 4x + 2y', '2*x**2+y**2-4*x+2*y', 3)]
out['critical'] = []
for s, t, w in C:
    f = sympify(t, locals={'x': x, 'y': y}); H = hessian(f, (x, y)); r = []
    for q in solve([diff(f, x), diff(f, y)], [x, y], dict=True):
        h = H.subs(q); e = h.det(); r.append([fl(q[x]), fl(q[y]), fl(f.subs(q)), 'saddle' if e < 0 else 'min' if h[0, 0] > 0 else 'max'])
    out['critical'].append([s, w, sorted(r)])
G = [('x y', 'x*y', 'x^2/8 + y^2/2 - 1', 'x**2/8+y**2/2-1', 4), ('x + 2y', 'x+2*y', 'x^2 + y^2 - 5', 'x**2+y**2-5', 3), ('x^2 + y^2', 'x**2+y**2', 'x + y - 2', 'x+y-2', 3), ('x^2 y', 'x**2*y', 'x^2 + y^2 - 3', 'x**2+y**2-3', 3)]
lam = Symbol('lam', real=True)
out['lagrange'] = []
for s, t, gs, gt, w in G:
    f, g = [sympify(q, locals={'x': x, 'y': y}) for q in (t, gt)]
    r = solve([diff(f, x) - lam * diff(g, x), diff(f, y) - lam * diff(g, y), g], [x, y, lam], dict=True)
    out['lagrange'].append([s, gs, w, sorted([fl(q[x]), fl(q[y]), fl(f.subs(q)), fl(q[lam])] for q in r)])

# --- Khối tròn xoay (nghiệm đóng của sympy)
out['volume'] = [['sqrt(x)', None, 0, 4, 'x', 0, fl(pi * integrate(x, (x, 0, 4)))], ['x', 'x^2', 0, 1, 'x', 0, fl(pi * integrate(x**2 - x**4, (x, 0, 1)))], ['x', 'x^2', 0, 1, 'x', 2, fl(pi * integrate((2 - x**2)**2 - (2 - x)**2, (x, 0, 1)))],
                 ['4x - x^2', None, 0, 4, 'y', 0, fl(2 * pi * integrate(x * (4 * x - x**2), (x, 0, 4)))], ['sin x', None, 0, pi.evalf(20), 'y', 0, fl(2 * pi * integrate(x * sin(x), (x, 0, pi)))], ['x + 1', '1', 0, 2, 'y', 3, fl(2 * pi * integrate((3 - x) * x, (x, 0, 2)))]]
out['volume'] = [[float(v) if isinstance(v, Float) else v for v in r] for r in out['volume']]

json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'oracle.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print({k: len(v) for k, v in out.items()})
