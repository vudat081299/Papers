#!/usr/bin/env python3
"""Tính lại mọi số của trang philosophy-political-economy: ví dụ xưởng may (mục 4), các hình viz-water, viz-circuit, viz-day, viz-profit-rate, viz-timeline.
So với chữ trong pages/data/philosophy-political-economy-{en,vi}.json và các hằng số trong pages/js/. Chạy: python3 pages/tools/verify-philosophy-political-economy.py"""
import json, math, re, sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
count, fails = 0, []


def ok(cond, what):
    global count
    count += 1
    if not cond:
        fails.append(what)


def near(got, want, tol, what):
    ok(abs(got - want) <= tol, f'{what}: tính ra {got:.4f}, trang ghi {want}')


def walk(v):
    if isinstance(v, dict):
        yield v
        v = list(v.values())
    if isinstance(v, list):
        for x in v:
            yield from walk(x)


DOC = {l: json.loads((PAGES / f'data/philosophy-political-economy-{l}.json').read_text()) for l in ('en', 'vi')}
ID = {l: {b['id']: b for b in walk(DOC[l]) if 'id' in b} for l in DOC}
RAW = {l: json.dumps(DOC[l], ensure_ascii=False).replace('\\\\$', '$').replace('{,}', ',') for l in DOC}
JS = {n: (PAGES / f'js/philosophy-political-economy-{n}.js').read_text() for n in ('water', 'circuit', 'day', 'profit-rate')}


def fig(name, *want):
    """Các chữ phải có trong khối hình, ở cả hai ngôn ngữ."""
    for l in DOC:
        if name not in ID[l]:
            ok(False, f'{l}: thiếu hình {name}')
            continue
        body = json.dumps(ID[l][name], ensure_ascii=False).replace('\\\\$', '$')
        for w in want:
            ok(w in body, f'{l} {name}: thiếu "{w}"')


# ---------- 1. viz-water ----------
ICE, WATER, STEAM, MELT = 2.11, 4.18, 2.00, 334
def boil(kpa):                                   # phương trình Antoine của nước, 1–100 °C (mmHg)
    return 1730.63 / (8.07131 - math.log10(kpa * 760 / 101.325)) - 233.426
def pressure(h):                                 # khí quyển tiêu chuẩn
    return 101.325 * (1 - 2.25577e-5 * h) ** 5.25588
def nodes(tb, L):
    e1 = 20 * ICE; e2 = e1 + MELT; e3 = e2 + WATER * tb; e4 = e3 + L
    return e1, e2, e3, e4, e4 + STEAM * (120 - tb)
def temp(q, tb, L):
    e = nodes(tb, L)
    if q <= e[0]: return -20 + q / ICE, None
    if q < e[1]: return 0, (q - e[0]) / MELT
    if q <= e[2]: return (q - e[1]) / WATER, None
    if q < e[3]: return tb, (q - e[2]) / L
    return tb + (q - e[3]) / STEAM, None


PLACES = [(0, 100, 2256, (42.2, 376.2, 794.2, 3050.2, 3090.2)), (1500, 95, 2269, (42.2, 376.2, 773.3, 3042.3, 3092.3)), (3143, 89.6, 2283, (42.2, 376.2, 750.7, 3033.7, 3094.5))]
for h, tb, L, table in PLACES:
    near(boil(pressure(h)), tb, .15, f'điểm sôi ở {h} m')
    near(2256 + 2.55 * (100 - tb), L, .8, f'nhiệt hoá hơi ở {h} m')
    for got, want in zip(nodes(tb, L), table):
        near(got, want, .051, f'mốc nhiệt ở {h} m')
ok('[[100, 2256], [95, 2269], [89.6, 2283]]' in JS['water'] and 'ICE = 2.11, WATER = 4.18, STEAM = 2, MELT = 334, MAX = 3090' in JS['water'], 'hằng số trong philosophy-political-economy-water.js')
for q, t, share in [(200, 0, 47), (500, 29.6, None), (750, 89.4, None), (1500, 100, 31), (3000, 100, 98)]:
    got = temp(q, 100, 2256)
    near(got[0], t, .051, f'nhiệt độ ở {q} kJ')
    ok((got[1] is None) if share is None else round(got[1] * 100) == share, f'phần đã đổi thể ở {q} kJ')
ok(2256 / (100 * WATER) > 5 and 100 * WATER == 418, 'sôi tốn hơn năm lần đun nóng')
fig('viz-water', '2,256', '418 kJ', '29.6 °C', '42 kJ', '376 kJ', '794 kJ', '3,050 kJ', '500 kJ')

# ---------- 2. Xưởng của An ----------
def work(H=8, n=4, c_hour=15, new=10):
    c, v = c_hour * H, new * n
    s = new * H - v
    return c, v, s, c + v + s, s / v, s / (c + v)


CASES = {  # tên: (tính, c, v, s, sản phẩm, s/v %, p' %)
    'ngày 4 giờ': (work(4), 60, 40, 0, 100, 0, 0), 'gốc': (work(), 120, 40, 40, 200, 100, 25.0),
    'tuyệt đối 10 giờ': (work(10), 150, 40, 60, 250, 150, 31.6), 'ngày 12 giờ': (work(12), 180, 40, 80, 300, 200, 36.4),
    'g = 1.25': (work(8, 3.2), 120, 32, 48, 200, 150, 31.6), 'tương đối g = 2': (work(8, 2), 120, 20, 60, 200, 300, 42.9), 'cả hai': (work(10, 2), 150, 20, 80, 250, 400, 47.1)}
for name, (got, *want) in CASES.items():
    for g, w, k in zip(got, want, ('c', 'v', 's', 'sản phẩm', 's/v', "p'")):
        near(g * (100 if k in ('s/v', "p'") else 1), w, .051, f'{name}, {k}')
ok(8 * 12 + 8 * 3 == 120 and 8 * (12 + 3 + 10) == 200 and 120 / 40 == 3, 'vải, hao mòn máy, giá một áo 25, c/v = 3')
def firm(c, v, product):
    s = product - c - v
    return s, round(s / v * 100, 1), round(s / (c + v) * 100, 1)
ok(firm(240, 40, 16 * 25) == (120, 300, 42.9), 'một xưởng tăng gấp đôi sản lượng, bán giá cũ')
ok((16 * 15 + 80) / 16 == 20 and firm(240, 40, 16 * 20) == (40, 100, 14.3), 'mọi xưởng cùng tăng: áo còn 20')
ok(firm(135, 45, 9 * 25) == (45, 100, 25.0), 'tích luỹ 20: c 135, v 45')
ok((9 - 3) / 3 * 100 == 200, 'bài tập ngày 9 giờ')
ok(50 / 250 * 100 == 20, 'bài tập c 200, v 50')
turn = 4800 / 160
ok(turn == 30 and 300 / turn * 4800 / 160 * 40 == 12000 and 300 / 60 * 4800 / 160 * 40 == 6000, 'chu chuyển 12,000 và 6,000')
ok(4000 + 1000 + 1000 == 6000 and 2000 + 500 + 500 == 3000 and 1000 + 1000 == 2000, 'sơ đồ tái sản xuất')
ok(120 + 40 + 40 == 200 and 40 + 120 + 120 == 280 and (40 + 120) / 320 == .5 and 160 * 1.5 == 240 and 200 + 280 == 2 * 240, 'lợi nhuận bình quân')
for l in DOC:
    for w in ('42.9', '14.3', '12,000', '6,000', '4,800'):
        ok(w in RAW[l], f'{l}: trang không có số {w}')

# ---------- 3. viz-circuit, viz-day ----------
for p in range(15, 36):
    an, buyer = p, 50 - p + 25
    ok(an + buyer == 75 and (an - 25) + (buyer - 50) == 0, f'mua bán ở giá {p}')
near(25 * 1.1 - 25, 2.5, 1e-9, 'đắt thêm 10%')
ok(120 + 40 == 160 and 120 + 80 == 200 and 8 * 25 == 160 + 40, 'năm bước của viz-circuit')
fig('viz-circuit', '$75', '$2.50', '$160', '$120', '$80', '$200', '10%')
fig('viz-day', '$60', '$20', '$40', '150%', '300%', '100%')
ok('n = 4 / g, v = 10 * n, c = 15 * day, s = 10 * day - v' in JS['day'], 'công thức trong philosophy-political-economy-day.js')
ok(all(H - 4 / (1 + g / 4) >= 0 for H in range(4, 13) for g in range(5)), 'giờ thặng dư không âm')

# ---------- 4. viz-profit-rate ----------
rate = lambda q, e: e / (1 + q)
RATES = {.5: 66.7, 1: 50.0, 2: 33.3, 3: 25.0, 4: 20.0, 6: 14.3, 8: 11.1}
for q, want in RATES.items():
    near(rate(q, 100), want, .051, f"p' ở c/v = {q}")
for c in (50, 100, 200, 300, 400):               # bảng của Marx, Capital III ch. 13: v = 100, s = 100
    near(100 / (c + 100) * 100, rate(c / 100, 100), 1e-9, f'bảng của Marx, c = {c}')
near(rate(6, 175), 25, 1e-9, 'm/v 175% bù cho c/v từ 3 lên 6')
near(1.6 * rate(3, 100), 40, 1e-9, 'thặng dư trên 160'); near(1.6 * rate(6, 100), 22.86, .005, 'thặng dư trên 160 ở c/v = 6')
fig('viz-profit-rate', *(f'{v:.1f}%' for v in RATES.values()), '175%')

# ---------- 5. viz-timeline: năm và số người, hai bản như nhau ----------
if all('viz-timeline' in ID[l] for l in DOC):
    lanes = {l: ID[l]['viz-timeline']['data']['lanes'] for l in DOC}
    when = {l: [[(i.get('date'), i.get('from'), i.get('to')) for i in x['items']] for x in lanes[l]] for l in DOC}
    ok(when['en'] == when['vi'], 'mốc của hai bản khác nhau')
    ok([len(x) for x in when['en']] == [10, 10, 7, 10], '37 mốc')
    ok(1917 - 1867 == 50, 'Tư bản ra trước Cách mạng Tháng Mười năm mươi năm')
    nums = {l: [sorted(re.findall(r'\d+(?:[.,]\d+)*', re.sub(r'25 October|ngày 25 tháng 10|\d+th\b', '', i['text']))) for x in lanes[l] for i in x['items']] for l in DOC}
    ok(nums['en'] == nums['vi'], 'số trong lời của hai bản khác nhau: ' + str([p for p in zip(nums['en'], nums['vi']) if p[0] != p[1]]))
    fig('viz-timeline', '12.5', '5.7–8.7', '681,692', '400,000')
else:
    ok(False, 'thiếu viz-timeline')

# ---------- 6. viz-compare: đủ 54 ô ----------
SYS, ASK = 'liberal marx ml vn socdem hayek conserv anarch fascism'.split(), 'own rule fair decide person change'.split()
for l in DOC:
    t = ID[l].get('viz-compare', {}).get('texts', {})
    ok(all(t.get(f'{s}-{q}') for s in SYS for q in ASK) and all(t.get('name-' + s) for s in SYS) and all(t.get('q-' + q) for q in ASK), f'{l}: viz-compare thiếu ô')

print(f'{count} phép kiểm, {len(fails)} chỗ lệch')
for f in fails:
    print('✗', f)
sys.exit(bool(fails))
