#!/usr/bin/env python3
"""Kiểm số liệu của pages/tennis-tracking.html, tính lại bằng cách khác với JS của trang.

  A. MỘT CÚ: hai điểm ảnh → mét → 1.19 m, 2.4 m/s (viz-pipeline), qua ma trận góc máy trong tennis-tracking-core.js.
  B. HOMOGRAPHY: 12 giao điểm thấy được; dồn điểm về phía xa thì hỏng, trải ra thì vững (viz-homography).
  C. TỐC ĐỘ: sai số trước và sau khi làm mượt (viz-kalman), tỷ lệ đứng / chạy (viz-movement), từ tennis-tracking-measured.js.
  D. THỐNG KÊ: báo oan của so thẳng và cách của app (viz-confound); xác suất hoán vị tính đúng (viz-permutation).
  E. CỘNG DỒN: sai số vị trí ½at² (biểu đồ ở mục drift); số mẫu của hai đường (viz-live).
  F. APP: parameter của mạng, các tham số mục Inside the app và Training khớp với config.py, train.py, train_scan.py.
  G. WEB: hai buổi của người không đổi lệch nhau bao nhiêu (viz-history); đường cổ tay của 88 cú thật: độ tản theo cách canh, hai nhóm (viz-swing).
  I. MỘT CÚ VÍ DỤ: bảng What one stroke holds là một cú có thật trong mùa dựng (tennis-dashboard-sample.json).
  H. CHỖ ĐẶT MÁY: số của viz-place khớp bảng trong SPEC.md, và cùng cỡ với một mô phỏng viết riêng.

Phần mô phỏng dùng hạt giống khác JS nên so trong khoảng cho phép. Chạy: python3 pages/tools/verify-tennis-tracking.py. Mã thoát 1 nếu sai.
"""
import base64
import json
import math
import random
import re
import statistics
import subprocess
import sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
RAW = (PAGES / 'data' / 'tennis-tracking.json').read_text(encoding='utf-8')
JS = {n: (PAGES / 'js' / f'tennis-tracking-{n}.js').read_text(encoding='utf-8') for n in ('core', 'measured', 'confound', 'permutation', 'place')}
fails, checks = [], 0


def ok(cond, msg):
    global checks
    checks += 1
    if not cond:
        fails.append(msg)


def near(got, want, tol, what):
    ok(abs(got - want) <= tol, f'{what}: tính ra {got:.4g}, trang ghi {want:g}')


def has(s):
    ok(s in RAW, f'thiếu chuỗi trong trang: {s!r}')


def block(test, tree=None):
    """Khối đầu tiên của trang hợp với `test`, ở bất cứ mục nào, nên dời mục không làm hỏng phép kiểm."""
    tree = json.loads(RAW)['blocks'] if tree is None else tree
    if isinstance(tree, dict) and test(tree):
        return tree
    for b in tree.values() if isinstance(tree, dict) else tree if isinstance(tree, list) else ():
        found = block(test, b)
        if found:
            return found
    return None


def quantile(a, q):
    a = sorted(a)
    i = (len(a) - 1) * q
    j = int(i)
    return a[j] + (a[min(j + 1, len(a) - 1)] - a[j]) * (i - j)


def solve(a, b):
    n = len(a)
    m = [list(r) + [v] for r, v in zip(a, b)]
    for i in range(n):
        k = max(range(i, n), key=lambda r: abs(m[r][i]))
        if abs(m[k][i]) < 1e-14:
            return None
        m[i], m[k] = m[k], m[i]
        for j in range(i + 1, n):
            f = m[j][i] / m[i][i]
            m[j] = [x - f * y for x, y in zip(m[j], m[i])]
    x = [0.0] * n
    for i in reversed(range(n)):
        x[i] = (m[i][n] - sum(m[i][j] * x[j] for j in range(i + 1, n))) / m[i][i]
    return x


def project(h, x, y):
    w = h[2][0] * x + h[2][1] * y + h[2][2]
    return (h[0][0] * x + h[0][1] * y + h[0][2]) / w, (h[1][0] * x + h[1][1] * y + h[1][2]) / w


def unproject(h, u, v):
    a = [[h[0][0] - u * h[2][0], h[0][1] - u * h[2][1]], [h[1][0] - v * h[2][0], h[1][1] - v * h[2][1]]]
    return solve(a, [u * h[2][2] - h[0][2], v * h[2][2] - h[1][2]])


# ---------------------------------------------------------------- A. một cú
CAM = json.loads(re.search(r'T\.CAMERA = (\[\[.*?\]\]);', JS['core']).group(1))
a, b = unproject(CAM, 778, 561), unproject(CAM, 469, 554)
for got, want in zip(a + b, (25.06, 10.56, 25.49, 9.45)):
    near(got, want, 0.006, 'vị trí chân')
dist = math.dist(a, b)
near(dist, 1.19, 0.01, 'quãng đường')
near(dist / 0.5, 2.4, 0.05, 'tốc độ chạy')
near(b[0] - 23.77, 1.7, 0.05, 'độ sâu')
near(812.40 + 3.21, 815.61, 1e-6, 'giờ trên video')

# ---------------------------------------------------------------- B. homography
L, W, S = 23.77, 10.97, 1.372
pts = [(x, y) for x in (0, L) for y in (0, S, W - S, W)] + [(L / 2 + d, y) for d in (-6.4, 6.4) for y in (S, W / 2, W - S)]
seen = [p for p in pts if CAM[2][0] * p[0] + CAM[2][1] * p[1] + CAM[2][2] > 0
        and 0 < project(CAM, *p)[0] < 1920 and 0 < project(CAM, *p)[1] < 1080]
ok(len(seen) == 12, f'cần 12 giao điểm thấy được, có {len(seen)}')


def fit(img, court):
    """Bình phương nhỏ nhất; toạ độ đổi về cỡ ~1 trước để ổn định."""
    a, y = [], []
    for (u, v), (x, z) in zip(img, court):
        u, v, x, z = (u - 960) / 960, (v - 540) / 960, x / 12 - 1, z / 5.5 - 1
        a += [[u, v, 1, 0, 0, 0, -x * u, -x * v], [0, 0, 0, u, v, 1, -z * u, -z * v]]
        y += [x, z]
    n = range(8)
    h = solve([[sum(r[i] * r[j] for r in a) for j in n] for i in n], [sum(r[i] * t for r, t in zip(a, y)) for i in n])

    def to(u, v):
        u, v = (u - 960) / 960, (v - 540) / 960
        w = h[6] * u + h[7] * v + 1
        return ((h[0] * u + h[1] * v + h[2]) / w + 1) * 12, ((h[3] * u + h[4] * v + h[5]) / w + 1) * 5.5
    return h and to


rnd = random.Random(1)
player = (25.49, 9.45)
far = sorted(seen, key=lambda p: (p[0], p[1]))


def tap_error(ids, tries=400):
    out = []
    for _ in range(tries):
        to = fit([[c + rnd.gauss(0, 2) for c in project(CAM, *p)] for p in ids], ids)
        out.append(min(1e6, math.dist(to(*project(CAM, *player)), player)) if to else 1e6)
    return quantile(out, 0.5), quantile(out, 0.95)


m12, p12 = tap_error(seen)
near(m12, 0.05, 0.02, '12 điểm, mức giữa')
near(p12, 0.12, 0.04, '12 điểm, p95')
m8, p8 = tap_error(far[:8])
ok(m8 > 1, f'8 điểm dồn về phía xa phải lệch hàng mét, ra {m8:.2f}')
near_side = [p for p in seen if p[0] == L]
ok(len(near_side) >= 2, 'phải thấy ít nhất hai giao điểm trên vạch cuối gần máy')
m8s, p8s = tap_error([p for p in seen if p[0] == L or p[0] == 0] + [(L / 2 + 6.4, S), (L / 2 + 6.4, W - S)][:max(0, 8 - len(near_side) - 4)])
ok(m8s < 0.15, f'điểm trải đều phải lệch dưới 15 cm, ra {m8s:.2f}')
has('mức giữa / p95')

# ---------------------------------------------------------------- H. hai chỗ đặt iPhone
FOOT, FLAT = 0.025, 8      # phần chiều cao người, hoặc điểm ảnh: hai cách của SPEC


def place(at, aim, flat=False, tries=60):
    """Phần chiều cao người, phần sân bên kia thấy được, sai số theo chiều dọc sân: mức giữa và p95 (m)."""
    flat_way = math.hypot(aim[0] - at[0], aim[1] - at[1])
    turn, tip, f = math.atan2(aim[1] - at[1], aim[0] - at[0]), math.atan2(at[2] - aim[2], flat_way), 960 / math.tan(math.radians(34))

    def see(x, y, z=0.0):
        dx, dy, dz = x - at[0], y - at[1], z - at[2]
        ahead, right = dx * math.cos(turn) + dy * math.sin(turn), dx * math.sin(turn) - dy * math.cos(turn)
        far, down = ahead * math.cos(tip) - dz * math.sin(tip), -ahead * math.sin(tip) - dz * math.cos(tip)
        return 960 + f * right / far, 540 + f * down / far, far

    def inside(*p):
        u, v, far = see(*p)
        return far > 0.5 and 0 < u < 1920 and 0 < v < 1080

    marks, area = [p for p in pts if inside(*p)], [(-3 + i / 2, 1 + j) for i in range(10) for j in range(10)]
    whole = [p for p in area if inside(*p) and inside(*p, 1.75)]
    size = {p: see(*p)[1] - see(*p, 1.75)[1] for p in whole}
    beyond = [(L / 2 * (1 + (i + 0.5) / 10), S + (j + 0.5) * (W - 2 * S) / 10) for i in range(10) for j in range(10)]
    out = []
    for _ in range(tries):
        to = fit([[c + rnd.gauss(0, 2) for c in see(*p)[:2]] for p in marks], marks)
        for p in whole:
            out.append(abs(to(*(c + rnd.gauss(0, FLAT if flat else FOOT * size[p]) for c in see(*p)[:2]))[0] - p[0]))
    return quantile(size.values(), 0.5) / 1080, sum(inside(*p) for p in beyond) / 100, quantile(out, 0.5), quantile(out, 0.95)


SPEC = (PAGES.parent / 'tennis-tracking' / 'docs' / 'SPEC.md').read_text(encoding='utf-8')
SETUPS = re.findall(r"place: '(\w+)', high: ([\d.]+), mid: '([^']+)', p95: '([^']+)', zone: '([^']+)'", JS['place'])
ok(len(SETUPS) == 4, 'viz-place phải có bốn chỗ đặt')
for where, high, mid, p95, zone in SETUPS:
    name = f"{'Sau góc' if where == 'corner' else 'Cột lưới'}, {high} m, 1×"
    ok(f'| {name} | {mid} | {p95} | {zone} |' in SPEC, f'{name}: khác bảng trong SPEC.md')
    has(f'sai {mid} m')
    has(f'p95 {p95} m')
    at, aim = ((-6, 0, float(high)), (4, 5.5, 0.8)) if where == 'corner' else ((L / 2, -0.9, float(high)), (0, 5.6, 0.6))
    # Mô phỏng riêng ở đây đặt máy, chọn chỗ đứng hơi khác bản của app: chỉ đòi cùng cỡ.
    runs, (low, *top) = [place(at, aim, flat) for flat in (False, True)], map(float, mid.split('–'))
    ok(0.6 * low <= min(r[2] for r in runs) and max(r[2] for r in runs) <= 1.6 * top[-1], f'{name}: mức giữa tính ra {runs[0][2]:.2f}, {runs[1][2]:.2f}, trang ghi {mid}')
    ok((runs[0][1] > 0.99) == (where == 'corner'), f'{name}: thấy sân bên kia')

# ---------------------------------------------------------------- C. tốc độ
rows = json.loads(re.search(r'"?rows"?:\s*(\[\[.*?\]\])', JS['measured'], re.S).group(1))
R = [r for r in rows if r[0] <= 21.6 and len(r) == 5]
t = [r[0] for r in R]


def smooth(z, sr=0.15, sa=3.0):
    """Cùng bài toán với Kalman + RTS nhưng giải một lần: cực tiểu tổng bình phương trên mọi vị trí và vận tốc."""
    n = len(z)
    size = 2 * n
    A = [[0.0] * size for _ in range(size)]
    B = [0.0] * size

    def add(coef, y, w):
        for i, ci in coef:
            B[i] += w * ci * y
            for j, cj in coef:
                A[i][j] += w * ci * cj
    add([(0, 1)], z[0], 1 / sr ** 2)
    add([(1, 1)], 0, 1 / 4)
    for i in range(n):
        add([(2 * i, 1)], z[i], 1 / sr ** 2)
        if i:
            d = t[i] - t[i - 1]
            q = sa * sa
            # nhiễu quá trình hạng một: g = (d²/2, d); thêm phần tử nhỏ để nghịch đảo được
            q11, q12, q22 = q * d ** 4 / 4 + 1e-7, q * d ** 3 / 2, q * d * d + 1e-7
            det = q11 * q22 - q12 * q12
            e1 = [(2 * i, 1), (2 * i - 2, -1), (2 * i - 1, -d)]
            e2 = [(2 * i + 1, 1), (2 * i - 1, -1)]
            for ea, eb, w in ((e1, e1, q22 / det), (e1, e2, -q12 / det), (e2, e1, -q12 / det), (e2, e2, q11 / det)):
                for i1, c1 in ea:
                    for i2, c2 in eb:
                        A[i1][i2] += w * c1 * c2
    # khử theo dải (nửa bề rộng 3)
    for i in range(size):
        for j in range(i + 1, min(size, i + 4)):
            f = A[j][i] / A[i][i]
            for k in range(i, min(size, i + 4)):
                A[j][k] -= f * A[i][k]
            B[j] -= f * B[i]
    x = [0.0] * size
    for i in reversed(range(size)):
        x[i] = (B[i] - sum(A[i][j] * x[j] for j in range(i + 1, min(size, i + 4)))) / A[i][i]
    return x[::2]


def speed(X, Y):
    out = []
    for i, v in enumerate(t):
        g = v - 0.5
        if g < t[0]:
            continue
        j = max(k for k in range(len(t)) if t[k] <= g + 1e-9)
        k = (g - t[j]) / (t[j + 1] - t[j])
        out.append(math.hypot(X[i] - X[j] - (X[j + 1] - X[j]) * k, Y[i] - Y[j] - (Y[j + 1] - Y[j]) * k) / 0.5)
    return out


col = [[r[i] for r in R] for i in range(5)]
ref = speed(col[1], col[2])


def mean3(z):
    return [sum(w) / len(w) for w in (z[max(0, i - 1):i + 2] for i in range(len(z)))]


for name, f, med, p95 in (('không làm mượt', list, 0.18, 0.71), ('trung bình ba', mean3, 0.13, 0.44), ('Kalman', smooth, 0.10, 0.36)):
    e = [abs(x - y) for x, y in zip(speed(f(col[3]), f(col[4])), ref)]
    near(quantile(e, 0.5), med, 0.007, f'{name}, sai số mức giữa')
    near(quantile(e, 0.95), p95, 0.012, f'{name}, sai số p95')
has('0.18 m/s ở mức giữa, 0.71 m/s ở p95')
has('0.13 và 0.44')
has('0.10 và 0.36')

mv = [math.dist(rows[i][1:3], rows[i - 3][1:3]) / 0.6 for i in range(3, len(rows)) if len(rows[i]) > 1 and len(rows[i - 3]) > 1]
share = [round(100 * sum(lo <= v < hi for v in mv) / len(mv)) for lo, hi in ((0, 1), (1, 2), (2, 99))]
has(f'{len(mv)} lần đo tốc độ')
has(f'{share[0]}% dưới 1 m/s, {share[1]}% ở giữa, {share[2]}% từ 2 m/s trở lên; nhanh nhất {max(mv):.1f} m/s')

# ---------------------------------------------------------------- D. thống kê
DEPTH = float(re.search(r'DEPTH = ([\d.]+)', JS['confound']).group(1))
BASE = math.log(0.2 / 0.8)


# |t| lớn hơn ngưỡng này thì p < 0.05 hai phía, theo số bậc tự do (bảng Student); ở giữa thì nội suy theo 1/df.
T_TABLE = [(3, 3.1824), (4, 2.7764), (5, 2.5706), (6, 2.4469)]


def t_limit(df):
    for (a, x), (b, y) in zip(T_TABLE, T_TABLE[1:]):
        if a <= df <= b:
            return y + (x - y) * (1 / df - 1 / b) / (1 / a - 1 / b)
    raise ValueError(df)


def session_slope(rows3):
    """Hệ số của chạy trong phép khớp 1 + chạy + sâu, giải thẳng cả ba; trọng số là nghịch đảo phương sai của nó."""
    h = [[sum(a[i] * a[j] for a in ((1.0, run, d) for run, d, _ in rows3)) for j in range(3)] for i in range(3)]
    g = [sum(y * (1.0, run, d)[i] for run, d, y in rows3) for i in range(3)]
    return solve(h, g)[1], 1 / solve(h, [0.0, 1.0, 0.0])[1]


players = random.Random(2)      # riêng, để sửa phần này không làm đổi các phép thử sau


def blamed(depth, run_effect, gap, tries=500):
    raw = adj = 0
    for _ in range(tries):
        data = []
        for _ in range(6):
            data.append([])
            for _ in range(100):
                r = float(players.random() < 0.3)
                d = players.gauss(0, 1) + gap * r
                data[-1].append((r, d, float(players.random() < 1 / (1 + math.exp(-(BASE + depth * d + run_effect * r))))))
        every = sum(data, [])
        n1 = sum(q[0] for q in every)
        p1 = sum(q[2] for q in every if q[0]) / n1
        p0 = sum(q[2] for q in every if not q[0]) / (len(every) - n1)
        raw += p1 - p0 > 1.96 * math.sqrt(p1 * (1 - p1) / n1 + p0 * (1 - p0) / (len(every) - n1))
        parts = [session_slope(s) for s in data]
        total = sum(w for _, w in parts)
        mean = sum(d * w for d, w in parts) / total
        se = math.sqrt(sum((w * (d - mean)) ** 2 for d, w in parts) * 6 / 5) / total
        adj += mean / se > t_limit(total ** 2 / sum(w * w for _, w in parts) - 1)
    return 100 * raw / tries, 100 * adj / tries


for what, args, want in (('chỉ độ sâu', (DEPTH, 0, 1.0), (67.3, 3.1)), ('không gì ảnh hưởng', (0, 0, 1.0), (2.1, 1.6)),
                         ('chạy làm hỏng thật', (0, math.log(0.4 / 0.6) - BASE, 1.0), (99.7, 94.2)), ('chỉ độ sâu, 1.6 m', (DEPTH, 0, 1.6), (97.8, 3.4))):
    got = blamed(*args)
    for g, w, m in zip(got, want, ('so thẳng', 'cách của app')):
        near(g, w, 4 * math.sqrt(w * (100 - w) * (1 / 500 + 1 / 1000)) + 0.5, f'{what}, {m}')
for s in ('67.3% số người, cách của app 3.1%', '97.8% và 3.4%', '2.1% và 1.6%', '99.7% và 94.2%'):
    has(s)
unfair = block(lambda b: b.get('type') == 'table' and b['head'][0] == 'Simulated scenario')['rows']
ok([(r['cells'] if isinstance(r, dict) else r)[1:] for r in unfair] == [['2.1%', '1.6%'], ['**67.3%**', '**3.1%**'], ['99.7%', '94.2%']], 'why-simple: bảng phải khớp hình viz-confound')

new, old = (json.loads(re.search(n + r' = (\[[\d, ]+\])', JS['permutation']).group(1)) for n in ('NEW', 'OLD'))


def exact_p(n):
    """Đếm đúng mọi cách chia 2n lượt thành hai nhóm n."""
    v = old[:n] + new[:n]
    ways = [{0: 1}] + [{} for _ in range(n)]
    for x in v:
        for k in reversed(range(n)):
            for s, c in ways[k].items():
                ways[k + 1][s + x] = ways[k + 1].get(s + x, 0) + c
    real = abs(sum(new[:n]) - sum(old[:n]))
    return sum(c for s, c in ways[n].items() if abs(2 * s - sum(v)) >= real) / math.comb(2 * n, n)


ok(len(new) == len(old) == 13, 'cần 13 lượt mỗi cách')
near(sum(old) / 1.3, 61, 0.5, 'tỷ lệ cách cũ')
near(sum(new) / 1.3, 78, 0.5, 'tỷ lệ cách mới')
near((sum(new) - sum(old)) / 1.3, 16.9, 0.05, 'chênh lệch')
near(100 * exact_p(13), 2, 0.5, 'hoán vị, 13 lượt')
near(100 * exact_p(6), 16, 0.5, 'hoán vị, 6 lượt')
has('khoảng 2 trong 100 lần')
has('khoảng 16 trong 100')

# ---------------------------------------------------------------- E. cộng dồn, hai đường
drift = block(lambda b: b.get('type') == 'chart' and str(b.get('title')).startswith('Position error'))
for sec, err in drift['rows']:
    v = x = 0.0
    for _ in range(sec * 100):      # cộng dồn từng mẫu 100 Hz như một chiếc Watch phải làm
        v += 0.0981 * 0.01
        x += v * 0.01
    near(x, err, 0.06 + 0.0005 * sec, f'sai số vị trí sau {sec} giây')
near(math.sqrt(2 * 23.77 / 0.0981), 22, 0.05, 'giây lệch bằng chiều dài sân')
near((130 - 95) * 100, 3500, 0, 'mẫu lỡ lúc mất sóng')
has('thiếu 3,500 mẫu')
has('chừng 490 m')
# ---------------------------------------------------------------- I. một cú ví dụ
cell = {r[0].strip('*'): r[1]['text'] for r in block(lambda b: b.get('type') == 'table' and b['head'][:2] == ['Field', 'Example'])['rows']}


def shown(k):
    s = int(k['t'])
    return {'Lúc đánh': f'{s // 60} phút {s % 60} giây', 'Tốc độ vung': f"{k['swing_dps']:,} °/s", 'Nhịp tim': str(k['bpm']),
            'Loại cú': f"{ {'forehand': 'Thuận tay', 'backhand': 'Trái tay'}.get(k['kind'])}, máy chắc {k['confidence']:.0%}",
            'Chỗ đứng': f"{k['depth_m']} m sau vạch cuối", 'Tốc độ chạy': f"{k['run_mps']} m/s",
            'Kết quả': {'in': 'Vào', 'out': 'Ngoài', 'net': 'Lưới', 'unsure': 'Không rõ'}.get(k['outcome'])}


SEASON = json.loads((PAGES / 'data' / 'tennis-dashboard-sample.json').read_text(encoding='utf-8'))
ok(any(all(cell.get(n) == v for n, v in shown(k).items()) for s in SEASON['sessions'] for k in s['strokes']), 'cú ví dụ ở whole-stroke không có trong mùa dựng')
# Bao lâu có lời khuyên: bảng ở whole-when và ô gập ở web-questions phải khớp mô phỏng ghi ở SPEC.
spec = (PAGES.parent / 'tennis-tracking' / 'docs' / 'SPEC.md').read_text(encoding='utf-8')
line = next(x for x in spec.splitlines() if x.strip().startswith('- `lost`, một ô hỏng thêm 10, 21, 30'))
ok('2 (20), 17 (86), 60 (98)% với 12 buổi; 10 (58), 91 (100), 100% với 24; 51 (97), 100, 100% với 48' in line and '6 buổi: 8, 22, 54%' in line, 'mô phỏng lost trong SPEC đã đổi, sửa whole-when')
soon = block(lambda b: b.get('type') == 'table' and b['head'][0].startswith('Extra misses'))['rows']
ok([r[1:] for r in soon] == [['8%', '20%', '58%', '97%'], ['22%', '86%', '100%', '100%'], ['54%', '98%', '100%', '100%']], 'whole-when: bảng theo cỡ khác biệt')
sure = block(lambda b: b.get('type') == 'table' and b['head'][0] == 'Real difference')['rows']
ok(sure[0][1:] == ['17%', '91%', '100%'], 'web-questions: mức “đủ chắc” của một chỗ đứng')
# Cơ hội thấy “chạy thì hỏng nhiều hơn”: bảng ở Decision rules phải khớp mô phỏng ghi ở SPEC.
line = next(x for x in spec.splitlines() if x.strip().startswith('- `chase` ở từng mốc'))
ok('34 (0)% ở 240 cú / 4 buổi, 82 (12)% ở 480 / 8, 99 (72)% ở 960 / 16' in line, 'mô phỏng chase trong SPEC đã đổi, sửa Decision rules')
seen = block(lambda b: b.get('type') == 'table' and b['head'][0] == 'Usable strokes')['rows']
ok([r[2] for r in seen] == ['34%', '82%', 'gần như luôn'], 'Decision rules: cơ hội thấy khác biệt')
# Câu trả lời ví dụ của BQ4, BQ5: hai ca của đáp án chung, viết như app.
shared = {c['name']: c['expected'] for c in json.loads((PAGES.parent / 'tennis-tracking/fixtures/questions.json').read_text(encoding='utf-8'))['cases']}
run, late = shared['running is missed much more']['chase'], shared['misses more in the last minutes']['tired']
ok(run['grade'] == late['grade'] == 'clear' and late['measure'] == 'miss', 'ví dụ BQ4, BQ5: đáp án chung đã đổi mức')
has(f"khoảng {100 * run['d']:.0f} điểm phần trăm (có thể từ {100 * run['lo']:.0f} tới {100 * run['hi']:.0f}). {run['n']} cú, {run['sessions']} buổi")
has(f"tăng khoảng {100 * late['d']:.0f} điểm phần trăm (có thể từ {100 * late['lo']:.0f} tới {100 * late['hi']:.0f}). Từ phút {late['from']} đã khác hẳn 10 phút đầu. {late['n']} cú, {late['sessions']} buổi")
# ---------------------------------------------------------------- F. app
CODE = PAGES.parent / 'tennis-tracking' / 'analysis' / 'tennis_tracking'
const = {}
for name in ('config', 'train', 'train_scan'):
    for k, v in re.findall(r'^([A-Z_]+) = ([\d._e-]+)(?:\s|$)', (CODE / f'{name}.py').read_text(encoding='utf-8'), re.M):
        const[name, k] = float(v)
sizes, total = [int(const['config', 'WINDOW_CHANNELS']), 32, 64, 64], 0
for a, b in zip(sizes, sizes[1:]):
    block = a * b * 7 + b + 2 * b
    total += block
    has(f'"{block:,}"')
ok(total + 64 * 6 + 6 == 45222, 'số parameter của mạng')
has('45,222')
for key, want, text in ((('config', 'STROKE_THRESHOLD_DPS'), 400, 'Ngưỡng 400 °/s; cách nhau ít nhất 0.8 giây'), (('config', 'STROKE_MIN_DISTANCE'), 0.8, None),
                        (('config', 'MIN_CONFIDENCE'), 0.6, 'Mức chắc chắn 0.6; riêng vô-lê 0.85'), (('config', 'MIN_CONFIDENCE_VOLLEY'), 0.85, None),
                        (('config', 'SCAN_STEP'), 0.1, 'Bước 0.1 giây; ngưỡng 0.5'), (('config', 'SCAN_THRESHOLD'), 0.5, None),
                        (('config', 'CLAP_WATCH_G'), 2.5, 'Watch ≥ 2.5 g; tiếng ≥ 8 lần trung vị'), (('config', 'CLAP_AUDIO_RATIO'), 8, None),
                        (('config', 'TRACK_NOISE_M'), 0.15, 'Nhiễu đo 0.15 m; gia tốc 3 m/s²'), (('config', 'TRACK_ACCEL'), 3, None),
                        (('train', 'EPOCHS'), 25, None), (('train', 'BATCH'), 64, None), (('train', 'LEARNING_RATE'), 0.002, None),
                        (('train', 'MAX_HOLD'), 7, None), (('train', 'SCALE'), 0.1, None), (('train', 'MAX_SHIFT'), 3, None),
                        (('train_scan', 'EPOCHS'), 8, None), (('train_scan', 'BATCH'), 128, None), (('train_scan', 'FOLDS'), 5, None)):
    near(const[key], want, 1e-9, ' '.join(key))
    if text:
        has(text)

# ---------------------------------------------------------------- G. web
# Hình chỉ vẽ 24 buổi của một người, nên so con số ấy với 400 người khác có cùng số buổi.
apart = []
for _ in range(400):
    rates = []
    for _ in range(24):
        p = min(1, max(0, rnd.gauss(0.75, 0.05)))
        rates.append(sum(rnd.random() < p for _ in range(60)) / 0.6)
    apart.append(sum(abs(a - b) >= 10 - 1e-9 for i, a in enumerate(rates) for b in rates[i + 1:]) / 276)
ok(quantile(apart, 0.05) <= 0.33 <= quantile(apart, 0.95), f'cặp buổi lệch từ 10 điểm (viz-history): trang ghi một phần ba, người khác {quantile(apart, 0.05):.2f}–{quantile(apart, 0.95):.2f}')

SWING = json.loads((PAGES / 'data' / 'tennis-tracking-swing.json').read_text(encoding='utf-8'))


def path(text):
    """51 điểm (mét, gốc ở điểm 30) và gia tốc (g) của một cú, theo SPEC mục 4."""
    raw, points, now = base64.b64decode(text), [], [0, 0, 0]
    for k in range(0, len(raw), 4):
        now = [v + (b + 128) % 256 - 128 for v, b in zip(now, raw[k:k + 3])]
        points.append(now)
    return [[(v - o) * 0.004 for v, o in zip(q, points[30])] for q in points], [b * 0.2 for b in raw[3::4]]


def mean(rows):
    return [[sum(v) / len(rows) for v in zip(*(r[k] for r in rows))] for k in range(51)]


def spread(rows):
    """Nửa số cú cách trung bình không quá bao nhiêu cm, từ −0.4 tới +0.2 giây, bỏ ba điểm quanh chỗ canh."""
    m = mean(rows)
    return 100 * statistics.mean(statistics.median_high(math.dist(r[k], m[k]) for r in rows) for k in range(10, 41) if abs(k - 30) > 1)


paths = {way: [path(s[way])[0] for s in SWING['strokes']] for way in ('jolt', 'peak')}
ok(len(paths['jolt']) == 88, 'viz-swing: số cú')
near(max(abs(s['snap_s']) for s in SWING['strokes']), 0.17, 0.005, 'đỉnh xoay cách lúc giật xa nhất')
near(spread(paths['jolt']), 21, 0.6, 'mọi cú, canh lúc giật (cm)')
near(spread(paths['peak']), 30, 0.6, 'mọi cú, canh đỉnh xoay (cm)')
# Nhóm: chính phép gom của trang, chạy bằng Node.
found = subprocess.run(['node', '-e', """
const root = process.argv[1] + '/', TD = ['wrist', 'parse', 'stats', 'groups'].map(f => require(root + 'js/tennis-dashboard-' + f + '.js')).pop(), d = require(root + 'data/tennis-tracking-swing.json'), by = [];
d.strokes.forEach((s, i) => (by[s.session] = by[s.session] || []).push({ id: String(i), t: i * 5, kind: 'forehand', snap_s: 0, wrist: s.jolt }));
const all = by.map((strokes, i) => { const s = TD.row({ session_id: 's' + i, started_at: '2024-01-0' + (i + 1) + 'T00:00:00Z', wrist_from_s: d.from_s, wrist_step_s: d.step_s, strokes }, 0); s.strokes.forEach(q => { q.s = s; }); return s; });
console.log(JSON.stringify(TD.groups(all)[0].groups.map(g => ({ ids: g.strokes.map(s => +s.id), measure: g.measure }))));
""", str(PAGES)], capture_output=True, text=True, check=True)
A, B = json.loads(found.stdout)
ok((len(A['ids']), len(B['ids'])) == (69, 19), 'viz-swing: hai nhóm 69 và 19 cú')
for group, speed, lift in ((A, 6.9, 32), (B, 3.5, 8)):
    near(group['measure']['speed'], speed, 0.05, 'tốc độ trước lúc giật (m/s)')
    near(group['measure']['lift'], lift, 0.5, 'tay đi lên (độ)')
near(spread([paths['jolt'][i] for i in A['ids']]), 17, 0.6, 'nhóm A, canh lúc giật (cm)')
near(spread([paths['peak'][i] for i in A['ids']]), 27, 0.6, 'nhóm A, canh đỉnh xoay (cm)')
gaps = {k: math.dist(p, q) for k, (p, q) in enumerate(zip(*(mean([paths['jolt'][i] for i in g['ids']]) for g in (A, B)))) if 10 <= k < 30}
widest = max(gaps, key=gaps.get)
near(100 * gaps[widest], 41, 0.5, 'hai nhóm cách nhau nhiều nhất (cm)')
near((30 - widest) * 0.02, 0.18, 1e-9, 'lúc hai nhóm cách nhau nhiều nhất (giây)')
for text in ('88 cú thuận tay thật', 'tới 41 cm, ở mốc −0.18 giây', '69 cú, tay đi lên 32°, 6.9 m/s', '19 cú, tay đi gần ngang, 3.5 m/s', 'từ 17 lên 27 cm', 'khoảng 21 cm; canh ở đỉnh xoay là 30 cm', 'trễ tới 0.17 giây'):
    has(text)

# Ví dụ ở mục whole-example: cú trái tay của mùa dựng sẵn, theo chỗ đứng, chỉ buổi đã chấm ít nhất 80%.
SEASON = json.load(open(PAGES / 'data' / 'tennis-dashboard-sample.json', encoding='utf-8'))['sessions']
where = [[0, 0] for _ in range(4)]
for session in SEASON:
    hits = [s for s in session['strokes'] if s['kind'] == 'backhand']
    known = [s for s in hits if s.get('outcome') in ('in', 'net', 'out')]
    if hits and len(known) >= 0.8 * len(hits):
        for s in known:
            if s.get('depth_m') is not None:
                cell = where[min(3, max(0, math.floor(round(s['depth_m'], 2)) + 1))]
                cell[0] += 1
                cell[1] += s['outcome'] != 'in'
ok([n for n, _ in where] == [63, 262, 409, 56], f'whole-example: số cú từng chỗ đứng {where}')
ok([round(100 * k / n) for n, k in where] == [29, 21, 40, 25], 'whole-example: tỉ lệ hỏng từng chỗ đứng')
near(100 * sum(k for i, (_, k) in enumerate(where) if i != 2) / sum(n for i, (n, _) in enumerate(where) if i != 2), 23, 0.5, 'whole-example: các chỗ khác')
ok((len(SEASON), sum(len(s['strokes']) for s in SEASON)) == (32, 3163), 'whole-example: số buổi, số cú')
tried = json.load(open(PAGES / 'data' / 'tennis-dashboard-sample.json', encoding='utf-8'))['answers']['trials'][0]
arms = {'old': [0, 0], 'new': [0, 0]}
for session in SEASON:
    for b in session['blocks']:
        if b['trial_id'] == tried['trial_id'] and b['start_s'] is not None:
            got = [s['outcome'] for s in session['strokes'] if b['start_s'] <= s['t'] <= b['end_s'] and s['outcome'] in ('in', 'net', 'out')]
            arms[b['arm']][0] += got.count('in')
            arms[b['arm']][1] += len(got)
ok((tried['title'], tried['verdict'], tried['blocks_done'], arms) == ('Đứng gần vạch hơn', 'works', 30, {'old': [90, 150], 'new': [132, 150]}), f'whole-example: phiên thử {tried} {arms}')
for text in ('32 buổi, 3,163 cú', '40%, còn các chỗ khác gộp lại 23%', 'Lần lượt 63, 262, 409 và 56 cú', '60% (90 trên 150 cú)', '88% (132 trên 150)'):
    has(text)

print(f'{checks} phép kiểm, {len(fails)} sai')
for f in fails:
    print(' ✗', f)
sys.exit(bool(fails))
