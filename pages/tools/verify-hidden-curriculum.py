#!/usr/bin/env python3
"""Kiểm khuôn và số liệu của pages/hidden-curriculum.html.

  A. KHUÔN: 12 phần, số mục chạy liền, link mang số khớp số của đích, link trong trang có đích, mỗi mục có một ô Rule;
     73 thẻ mô hình đủ ô; id của hai danh sách tick còn nguyên (localStorage hc-audit-v1, hc-plan-v1 dùng các id ấy).
  B. DỮ LIỆU: chuỗi lợi suất 1928–2025 trong data/hidden-curriculum-returns.json đủ dài, vài năm khớp nguồn.
  C. CON SỐ: tính lại rồi đòi đúng chuỗi ấy trong mục chứa nó.
  D. MÔ HÌNH: hằng số và công thức then chốt trong js/hidden-curriculum-*.js còn nguyên; chạy lại giải đấu sáu chiến lược.

Chạy: python3 pages/tools/verify-hidden-curriculum.py. Mã thoát 1 nếu có điều không khớp. Không cần mạng.
"""
import json
import math
import re
import statistics
import sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
DOC = json.loads((PAGES / 'data' / 'hidden-curriculum.json').read_text(encoding='utf-8'))
RET = json.loads((PAGES / 'data' / 'hidden-curriculum-returns.json').read_text(encoding='utf-8'))
fails, checks = [], 0


def ok(cond, msg):
    global checks
    checks += 1
    if not cond:
        fails.append(msg)


def walk(n):
    yield n
    for c in n.values() if isinstance(n, dict) else n if isinstance(n, list) else ():
        yield from walk(c)


def strings(n):
    return [x for x in walk(n) if isinstance(x, str)]


def plain(n):
    """Chữ hiển thị: bỏ dấu đậm, nghiêng, địa chỉ link; ô bảng cách nhau một dấu cách."""
    s = ' '.join(strings(n))
    s = re.sub(r'\{[^|{}]*\|([^{}]*)\}', r'\1', s)
    s = re.sub(r'\]\([^)]*\)', '', s).replace('[', '').replace('**', '').replace('*', '')
    return re.sub(r'\s+', ' ', s)


def f(x, d=2):
    return f'{x:,.{d}f}'


OBJ = [x for x in walk(DOC) if isinstance(x, dict)]
IDS = [x['id'] for x in OBJ if isinstance(x.get('id'), str)]
SEC = {x['id']: x for x in OBJ if x.get('type') == 'section'}
TEXT = {k: plain(v) for k, v in SEC.items()}


def has(sid, *xs):
    """Mọi chuỗi xs có mặt trong mục sid."""
    for x in xs:
        ok(x in TEXT[sid], f'{sid}: không thấy "{x}"')


# ── A. Khuôn ──
def part_a():
    parts = [x for x in DOC['blocks'] if isinstance(x, dict) and x.get('type') == 'part']
    ok(len(parts) == 12, f'có {len(parts)} phần, cần 12')
    num = {}
    for i, p in enumerate(parts, 1):
        for j, s in enumerate(p['blocks'], 1):
            ok(s['title'].startswith(f'{i}.{j} '), f'{s["id"]}: tiêu đề phải bắt đầu bằng {i}.{j}')
    for k, s in SEC.items():
        m = re.match(r'(\d+\.\d+) ', s['title'])
        if m:
            num[k] = m[1]
            rules = [x for x in walk(s) if isinstance(x, dict) and x.get('label') == 'Rule']
            ok(len(rules) == 1 or k in ('s-cach', 's-tusoat', 's-lotrinh', 's-tomtat', 's-nguon', 's-muoihai'), f'{k}: có {len(rules)} ô Rule')
    ok(len(num) == 66, f'có {len(num)} mục đánh số, cần 66')
    ok(len(IDS) == len(set(IDS)), 'id trùng: ' + ', '.join(sorted({x for x in IDS if IDS.count(x) > 1})))
    for label, to in re.findall(r'\[([^\]]*)\]\(#([^)]+)\)', '\n'.join(strings(DOC))):
        ok(to in IDS, f'link #{to} không có đích')
        if re.fullmatch(r'\d+\.\d+', label):
            ok(num.get(to) == label, f'link [{label}] trỏ tới #{to}, mục ấy mang số {num.get(to)}')
    cards = [x for x in OBJ if str(x.get('id', '')).startswith('m-')]
    ok(len(cards) == 73, f'có {len(cards)} thẻ mô hình, cần 73')
    for c in cards:
        ok(len(next(b for b in c['blocks'] if isinstance(b, dict))['items']) == 7, f'{c["id"]}: thiếu ô')
    au = [f'au-{g}{i}' for g, ns in (('kt', (1, 2, 3, 4, 5)), ('cn', (1, 2, 3, 5)), ('xh', (1, 2, 3, 4, 5)), ('vh', (4, 5, 6)), ('kd', (1, 2, 4, 5)), ('ql', (1, 2, 3, 4, 5)), ('gd', (1, 2, 3, 4, 5))) for i in ns]
    pl = [f'pl-{g}{i}' for g, n in (('a', 8), ('b', 8), ('c', 7)) for i in range(1, n + 1)]
    ok(len(au) == 31 and len(pl) == 23, 'số ô tick')
    for i in au + pl:
        ok(i in IDS, f'mất id ô tick {i}')


# ── B. Dữ liệu ──
def series(asset, real):
    out = []
    for y in range(RET['goldStart'] + 1 if asset == 'gold' else 1928, 2026):
        g = RET['gold']
        r = g[y - 1970] / g[y - 1971] - 1 if asset == 'gold' else RET[asset][y - 1928] / 100
        out.append((y, (1 + r) / (1 + RET['cpi'][y - 1928] / 100) - 1 if real else r))
    return out


def windows(s, h):
    return [(s[i][0], math.prod(1 + r for _, r in s[i:i + h]) ** (1 / h) - 1) for i in range(len(s) - h + 1)]


def part_b():
    for k, n in (('sp', 98), ('bill', 98), ('cpi', 98), ('gold', 56)):
        ok(len(RET[k]) == n, f'{k}: {len(RET[k])} số, cần {n}')
    for k, y, v in (('sp', 1931, -43.84), ('sp', 2008, -36.55), ('bill', 1981, 14.04), ('cpi', 1979, 13.29)):
        ok(RET[k][y - 1928] == v, f'{k} {y} phải là {v}')


# ── C. Con số ──
def coin():
    up, dn = lambda q: 1 + .5 * q, lambda q: 1 - .4 * q
    g = lambda q: .5 * math.log(up(q)) + .5 * math.log(dn(q))
    lose = lambda q, T: sum(math.comb(T, k) for k in range(T + 1) if k * math.log(up(q)) + (T - k) * math.log(dn(q)) < -1e-12) / 2 ** T
    has('s-dongxu', f'×{1.05 ** 100:.1f}', f'×{math.exp(100 * g(1)):.4f}', f'{100 * lose(1, 100):.1f}%', f'×{math.exp(100 * g(.25)):.2f}', f'×{math.exp(100 * g(.125)):.2f}',
        f'từ {100 * lose(.25, 100):.1f}% xuống {100 * lose(.125, 100):.1f}%', f'{100 * (math.exp(g(.125)) - 1):.2f}% so với {100 * (math.exp(g(.25)) - 1):.2f}%')
    ok(abs(g(.5)) < 1e-12 and max(range(1001), key=lambda i: g(i / 1000)) == 250, 'mức Kelly 25%, mức hoà 50%')
    ok(f'{.9 ** 50:.4f}' == '0.0052', 'quiz 1: 0.9^50')


def loan():
    lo, hi, pay = 0., .1, 1 / 12 + .015
    for _ in range(99):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if pay * (1 - (1 + m) ** -12) / m > 1 else (lo, m)
    has('s-no', f'{100 * lo:.2f}%/tháng', f'{1200 * lo:.1f}%/năm', f'{100 * ((1 + lo) ** 12 - 1):.1f}%/năm')


def returns():
    neg = lambda w: sum(r < 0 for _, r in w)
    a, b, c, d = windows(series('sp', True), 1), windows(series('sp', True), 20), windows(series('bill', True), 20), windows(series('gold', True), 20)
    worst = min(b, key=lambda x: x[1])
    has('s-cophieu', f'{neg(a)} trên {len(a)} năm', f'{neg(b)} trên {len(b)} khung', f'({worst[0]}–{worst[0] + 19}) vẫn +{100 * worst[1]:.2f}%/năm', f'{neg(c)} trên {len(c)} khung', f'{neg(d)} trên {len(d)} khung')
    sp = math.prod(1 + r for _, r in series('sp', False)) ** (1 / 98) - 1
    has('s-luadao', f'{100 * sp:.2f}%/năm', f'{100 * (1.03 ** 12 - 1):.1f}%', f'{100 * (1.05 ** 12 - 1):.1f}%')
    ok(math.log(2) / math.log(1.05) < 15 and (1.03 ** 12 - 1) / sp > 4, 'mô hình 9: gấp đôi trước 15 tháng, hơn bốn lần cổ phiếu')
    has('s-cophieu', f'{1.08 ** 30:.2f} lần', f'{1.07 ** 30:.2f} lần', f'{100 * (1 - (1.07 / 1.08) ** 30):.1f}%', f'{100 * (1 - (1.06 / 1.08) ** 30):.1f}%')
    real, lvl = {}, 1.
    for y in range(2025, 1969, -1):
        real[y] = RET['gold'][y - 1970] * lvl
        lvl *= 1 + RET['cpi'][y - 1928] / 100
    has('s-vang', f'giảm {100 * (1 - real[2001] / real[1980]):.0f}% tới cuối 2001', f'cuối {next(y for y in range(1981, 2026) if real[y] > real[1980])}')
    rows = next(x for x in OBJ if x.get('id') == 'fig-gold')['rows']
    ok(all(abs(v - real[y]) <= .51 for y, v in rows), 'fig-gold lệch chuỗi gốc')
    for l, v in next(x for x in OBJ if x.get('id') == 'fig-loss')['rows']:
        ok(abs(v - 100 * l / (100 - l)) < .06, f'fig-loss: {l}%')
    has('s-vang', f'{37.5 / 31.1034768:.5f} ounce', f'{100 * (1 - 117.5 / 120):.2f}%')
    ok(round(12 * math.log(120 / 117.5) / math.log(1.05)) == 5, 'vàng: khoảng 5 tháng hoà vốn')


def value():
    net = 12 * 11 - 40
    has('s-dinhgia', f'{12 * 12 / 40:.1f}%/năm', f'{net} triệu', f'{net / 40:.1f}%/năm', f'hụt {180 - net} triệu', f'tổng {180 + 100 + 40} triệu', f'{320 - 144} triệu bằng {(320 - 144) / 40:.1f}%')
    has('s-doanhnghiep', *(f(100 * (1 - .05 / r) / .05, 0) for r in (.2, .1, .08)), '6.5%/năm mãi mãi')
    lo, hi = 0., .5
    for _ in range(99):
        g = (lo + hi) / 2
        pv = sum((1 + g) ** (t - 1) / 1.09 ** t for t in range(1, 11)) + (1 + g) ** 10 / .06 / 1.09 ** 10
        lo, hi = (lo, g) if pv > 40 else (g, hi)
    has('s-doanhnghiep', f'khoảng {100 * lo:.1f}%/năm')
    sd = lambda r, n: 30 * math.sqrt(r + (1 - r) / n)
    for r in (0, .3, .8):
        has('s-danhmuc', ' '.join(f'{sd(r, n):.1f}%' for n in (1, 5, 10, 20)))
    has('s-danhmuc', f'{sd(.3, 10):.2f}%', f'{30 * math.sqrt(.3):.2f}%', f'{sd(.8, 10):.2f}%', f'{next(n for n in range(1, 99) if sd(.3, n) <= 33 * math.sqrt(.3))} tài sản')

    def run(seq):
        w, out = 1000., []
        for x in seq:
            w = w * (1 + x) - 60
            out.append(w)
        return out
    a, b = run((.2, .1, -.2, -.1)), run((-.1, -.2, .1, .2))
    for x, y in zip(a, b):
        has('s-danhmuc', f'{f(x, 1)} {f(y, 1)}')
    has('s-danhmuc', f(1000 * 1.2 * 1.1 * .8 * .9, 1), f(a[-1] - b[-1], 2))
    has('s-quyenchon', f'{100 * (1 - .9 ** 10):.1f}%', f'{100 * .9 ** 10:.1f}%')
    has('s-taisan', f'{100 * (1.1273 / 1.2312 - 1):.1f}%'.replace('-', '−'))


def work():
    be, cm = 60000 / 23, 23
    profit = 3000 * cm - 60000
    has('s-kinhdoanh', f'{f(math.ceil(be), 0)} đơn vị', f'khoảng {be / 30:.0f} mỗi ngày', f'{100 * (3000 - be) / 3000:.1f}%', f'{3000 * cm / profit:.2f}', f'{10 * 3000 * cm / profit:.1f}%', f'{(profit - 300 * cm) / 1000:.1f} triệu')
    hc = sum(300 * 1.04 ** (t - 1) / 1.06 ** t for t in range(1, 36))
    has('s-vonnguoi', f'{hc / 1000:.2f} tỷ', f'{100 * hc / (hc + 200):.1f}%', f'{round(hc / 100) * 10} triệu', f'{hc / 2000:.1f} lần')
    A, B = [20 * 1.03 ** n for n in range(20)], [15 * 1.1 ** n for n in range(20)]
    has('s-moitruong', f'năm thứ {next(i for i in range(20) if B[i] > A[i]) + 1}', f'năm thứ {next(i for i in range(1, 21) if sum(B[:i]) > sum(A[:i]))}', f'{A[-1]:.1f} triệu', f'{B[-1]:.1f} triệu', f'{15 * 1.1 ** 10 * 1.03 ** 9:.1f} triệu/tháng')

    def save(s, r, g):
        w = 0.
        for _ in range(10):
            w, s = w * (1 + r) + s, s * (1 + g)
        return w
    base = save(90, .05, .04)
    has('s-lamgiau', f'{base / 1000:.2f} tỷ', *(f'{w / 1000:.2f} tỷ {w - base:.0f} triệu' for w in (save(90, .1, .04), save(90, .05, .1), save(120, .05, .04))))
    r = .13 / 12
    has('s-lamgiau', f'khoảng {5250 * .7 * r / (1 - (1 + r) ** -300):.0f} triệu/tháng', f'{8.374 * 3.4:.1f} triệu/tháng')


def bayes():
    def trail(p, seq):
        o = p / (1 - p)
        for k in seq:
            o *= .95 / .5 if k else .05 / .5
        return 100 * o / (1 + o)
    has('s-bayes', f'từ {trail(.9, [1] * 10):.2f}% xuống {trail(.9, [1] * 10 + [0]):.2f}%', f'còn {trail(.5, [0]):.1f}%', f'còn {trail(.9, [0, 1, 0, 1, 0]):.1f}%')
    s, l = .05 * .7 ** 3, .95 * .5 ** 3
    has('s-bayes', f'{1.4 ** 3:.2f}', f'{100 * s / (s + l):.1f}%')


# ── D. Mô hình ──
def tournament(n, noise):
    state = [12345]

    def rnd():
        state[0] = (state[0] * 1664525 + 1013904223) & 0xffffffff
        return state[0] / 4294967296
    S = [lambda o: 'C', lambda o: 'D', lambda o: o[-1] if o else 'C', lambda o: 'D' if o[-2:] == ['D', 'D'] else 'C', lambda o: 'D' if 'D' in o else 'C', None]

    def play(i, o):
        if i < 5:
            return S[i](o)
        b = o[-1] if o else 'C'
        return 'D' if rnd() < .1 else b
    pay = {'CC': (3, 3), 'CD': (0, 5), 'DC': (5, 0), 'DD': (1, 1)}
    M = [[0.] * 6 for _ in range(6)]
    for _ in range(40):
        for i in range(6):
            for j in range(i, 6):
                ha, hb, sa, sb = [], [], 0, 0
                for _ in range(n):
                    x, y = play(i, hb), play(j, ha)
                    if noise and rnd() < noise:
                        x = 'D' if x == 'C' else 'C'
                    if noise and rnd() < noise:
                        y = 'D' if y == 'C' else 'C'
                    p = pay[x + y]
                    sa, sb = sa + p[0], sb + p[1]
                    ha.append(x)
                    hb.append(y)
                M[i][j] += sa / n / 40
                if i != j:
                    M[j][i] += sb / n / 40
    score = [sum(r) / 6 for r in M]
    x = [1 / 6] * 6
    for _ in range(50):
        fit = [sum(a * b for a, b in zip(r, x)) for r in M]
        avg = sum(a * b for a, b in zip(x, fit))
        x = [a * b / avg for a, b in zip(x, fit)]
    return sorted(range(6), key=lambda i: -score[i]), x


def part_d():
    one, x1 = tournament(1, 0)
    ok(one[0] == 1 and x1[1] > .99, 'một lượt: Lật lọng đứng đầu và chiếm cả quần thể')
    ok(tournament(200, 0)[0][-1] == 1, '200 lượt không nhầm: Lật lọng cuối bảng')
    ok(set(tournament(200, .02)[0][-2:]) == {1, 4}, '200 lượt nhầm 2%: Thù dai sát Lật lọng ở cuối bảng')
    for n in (50, 200):
        for z in (0, .02, .05, .1):
            ok(tournament(n, z)[0][0] == 3, f'{n} lượt, nhầm {z}: Rộng lượng phải đứng đầu')
    js = {p.stem.replace('hidden-curriculum-', ''): p.read_text(encoding='utf-8') for p in (PAGES / 'js').glob('hidden-curriculum-*.js')}
    for name, xs in {'coin': ['s = 20261004', '1 + 0.5 * f', '1 - 0.4 * f'], 'bayes': ['(1 - o.a) / (1 - o.b) : o.a / o.b'], 'time': ['/ (1 + D.cpi[y - D.start] / 100) - 1'],
                     'diversify': ['1 / k + (1 - 1 / k) * rho', 'CR = 0.8'], 'gold': ['31.1034768', 'c * 3.75'], 'break-even': ['o.F / o.cm'], 'human-capital': ['Math.pow(1 + g, t - 1) / Math.pow(1 + r, t)'],
                     'repeated-game': ['s = 12345', 'REPS = 40, GENS = 50'], 'promised-return': ['SP = .1002'], 'checklists': ["'hc-audit-v1'", "'hc-plan-v1'", "'na'"]}.items():
        for x in xs:
            ok(x in js.get(name, ''), f'js {name}: không còn "{x}"')


for fn in (part_a, part_b, coin, loan, returns, value, work, bayes, part_d):
    fn()
print(f'verify-hidden-curriculum: {checks} phép kiểm, {len(fails)} lỗi')
for x in fails:
    print('  ✗ ' + x)
sys.exit(1 if fails else 0)
