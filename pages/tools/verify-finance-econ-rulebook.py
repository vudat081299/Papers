#!/usr/bin/env python3
"""Kiểm số của pages/finance-econ-rulebook.html: tính lại từ dữ kiện gốc rồi tìm đúng chuỗi ấy trong JSON nội dung, JSON quy tắc và JS của hình.
Chạy: python3 pages/tools/verify-finance-econ-rulebook.py   (thoát mã 1 khi có chỗ lệch)"""
import json, math, re, sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
NAME = 'finance-econ-rulebook'
DOC = json.loads((PAGES / 'data' / f'{NAME}.json').read_text(encoding='utf-8'))
RULES = json.loads((PAGES / 'data' / f'{NAME}-rules.json').read_text(encoding='utf-8'))
JS = {p.stem[len(NAME) + 1:]: p.read_text(encoding='utf-8') for p in (PAGES / 'js').glob(f'{NAME}-*.js')}
fails, count = [], 0


def strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from strings(v)
    elif isinstance(x, list):
        for v in x:
            yield from strings(v)


def blocks(x):
    if isinstance(x, dict):
        if 'type' in x:
            yield x
        for v in x.values():
            yield from blocks(v)
    elif isinstance(x, list):
        for v in x:
            yield from blocks(v)


ALL = list(blocks(DOC))
BY_ID = {b['id']: b for b in ALL if b.get('id')}
TEXT = {k: '\n'.join(strings(b)) for k, b in BY_ID.items()}
RULE = {r['id']: r for g in RULES['groups'] for r in g['rules']}
RTEXT = {k: '\n'.join(strings(r)) for k, r in RULE.items()}


def ok(cond, msg):
    global count
    count += 1
    if not cond:
        fails.append(msg)


def has(where, *texts):
    body = TEXT.get(where) or RTEXT.get(where) or ''
    for t in texts:
        ok(t in body, f'#{where}: không thấy "{t}"')


def js(name, *texts):
    for t in texts:
        ok(t in JS[name], f'{NAME}-{name}.js: không thấy "{t}"')


def num(x, d=0):
    s = f'{abs(x):,.{d}f}'
    return ('−' if x < 0 and float(f'{x:.{d}f}') else '') + s


def pct(x, d=0):
    return ('+' if float(f'{x:.{d}f}') > 0 else '') + num(x, d) + '%'


def chart(title):
    return next(b for b in ALL if b['type'] == 'chart' and b['title'] == title)


# ---------- 1. Dữ kiện của ngày chốt số ----------
CENTRAL, BANK_BUY, BANK, FREE = 25701, 25740, 26150, 26290
XAU, OZ = 3641, 37.5 / 31.1034768
SJC_BUY, SJC, RING_BUY, RING = 131.5, 135.5, 126, 130.5
DEP, INF, PE, ASK, HOLD, FEE = 6.5, 4.44, 10.3, 6, 3, .8
RENT, MORT, BAD = 3.4, 11, (1498.28 - 1007.09) / 1498.28

# ---------- 2. Kinh tế và lãi suất ----------
flows = BY_ID['viz-loop']['data']['flows']
for s in ('Households', 'Firms', 'Government', 'Banks', 'Rest of world'):
    ok(sum(f['value'] for f in flows if f['to'] == s) == sum(f['value'] for f in flows if f['from'] == s), f'viz-loop: {s} thu khác chi')
ok(20 - 12 + 18 - 23 - 3 == 0, 'ba túi không cộng về 0')
has('a1-vong-tien', num(100 / .3) + ' triệu', num(100 / .6), num(100 / .1), '+8', '−5', '−3', num(572.49 - 564.68, 2) + ' tỷ USD')
has('a2-laisuat-thuc', num(100 / .06), num(100 / .07), '−' + num((1 - .06 / .07) * 100) + '%', '−14%', 'B mất ' + num((1 - .02 / .03) * 100) + '%', num(100 / .02))
ok(round(108 / 1.06) == 102, '108 / 1.06')
has('a4-vietnam', num(475 / 514 * 100) + '% GDP')


def lag_path(L, k):
    x = [1.0]
    for t in range(48):
        x.append(max(-6, min(6, x[t] - k * (x[t - L] if t >= L else 0))))
    return x


def lag(L, k):
    return max(abs(v) for v in lag_path(L, k)[37:])


ok(lag(0, .25) < .05, 'độ trễ 0 phải tắt hẳn')
ok(.05 <= lag(4, .25) < .5, 'độ trễ 4, 0.25 phải lặng dần')
ok(lag(7, .6) >= 2, 'độ trễ 7, 0.6 phải mất kiểm soát')
# Nhãn "không có chu kỳ" chỉ dành cho đường không xuống dưới 0; ngưỡng −.02 phải trùng JS.
ok('Math.min.apply(null, X) > -.02' in JS['policy-lag'], 'ngưỡng chu kỳ của viz-lag')
ok(min(lag_path(0, .05)) > 0 and lag(0, .05) > .05, 'trễ 0, 0.05: về chậm, không chu kỳ')
ok(min(lag_path(1, .6)) < -.02, 'trễ 1, 0.6 đã có chu kỳ')
# Trần vốn ngắn hạn cho vay dài hạn: 40% từ 1/7/2026 (Thông tư 25/2026), bảng công cụ và khối chi tiết phải cùng số.
WHOLE = '\n'.join(strings(DOC))
ok('cho vay dài hạn tối đa 40%' in WHOLE and 'cho vay trung và dài hạn tối đa 40%' in WHOLE, 'trần vốn ngắn hạn 40%')

# ---------- 3. Tỷ giá, vàng ----------
hi, lo = CENTRAL * 1.05, CENTRAL * .95
room, fg = (hi / BANK - 1) * 100, (FREE / BANK - 1) * 100
world = XAU * 1.20565 * BANK / 1e6
ok(abs(OZ - 1.20565) < 1e-5, 'một lượng ra ounce')
has('a5-nhnn', num(CENTRAL), num(hi), num(lo), num(BANK))
has('a9-taisan', num(room, 1) + '%', num(fg, 1) + '%', num(FREE))
gs, gr = SJC - world, RING - world
has('a8-vang', num(gs, 1) + ' triệu', num(gs / world * 100, 1) + '%', num(SJC - SJC_BUY) + ' triệu')
has('R-D05', num(gr / world * 100, 1) + '%', num(gs / world * 100, 1) + '%')
has('R-I04', num(gs, 1) + ' triệu')
has('R-I06', num(fg, 1) + '%', num(room, 1) + '%')
has('R-I07', *(num(v, 1) + '%' for v in ((RING - RING_BUY) / RING * 100, (SJC - SJC_BUY) / SJC * 100, (BANK - BANK_BUY) / BANK * 100)))
has('R-C04', num(87.6 / (572.49 / 11), 1) + ' tháng')
js('fx-band', f"'Tỷ giá trung tâm (đ/USD)', {CENTRAL}", f'24400, 27000, 10, {BANK}')
js('gold', f"(USD/ounce)', {XAU}", f"(đ/USD)', {BANK}", f"(triệu)', {SJC}", f"(triệu)', {RING}")
js('round-trip', '(26150 - 25740) / 26150', '4 / 135.5', '4.5 / 130.5')

# ---------- 4. Cổ phiếu ----------
ok(6000 * 9 == 54000, 'EPS × P/E')
has('a7-chungkhoan', '−10%', num((1 - 1573.14 / 1784.49) * 100, 1) + '%', '−25%')


def sessions(x, b):
    n = 0
    while (1 - b) ** n > 1 - x + 1e-12:
        n += 1
    return n


ok(sessions(.25, .07) == 4 and sessions(.25, .15) == 2 and sessions(.2, .07) == 4, 'số phiên giảm sàn')
brk = lambda D: (1 - D / (.7 * (100 + D))) * 100
has('a7-chungkhoan', num(brk(100), 1) + '%', num(brk(150), 1) + '%')
has('quiz', num(brk(50), 1) + '%')
ok(abs((160 - 100) / 160 - .375) < 1e-9, 'margin mặc định')

# ---------- 5. Nhà, chi phí, chia tiền ----------
y = 12 * 12 / 5000 * 100
has('a9-taisan', num(.5 * MORT + .5 * DEP - y, 1) + '% mỗi năm', num(144 - .5 * 5000 * MORT / 100).replace('−', 'bù ') + ' triệu', num(y, 2))
for f, n in ((.0175, 10), (.008, 10)):
    has('a10-chiphi', num((1 - (1 - f) ** n) * 100, 1) + '%')
has('a10-chiphi', num(100 * .0475 / 2, 3) + ' triệu')
vol = lambda w, r: math.sqrt(((1 - w) * 17.6) ** 2 + (w * 15) ** 2 + 2 * w * (1 - w) * r * 17.6 * 15)
has('a11-chiatien', num(vol(.3, 0), 1) + '%', num(vol(.3, 1), 1) + '%', num(BAD * 100, 1) + '%', num(40 / .328) + ' triệu', num(30 / .328) + ' triệu')
many = lambda n: 30 * math.sqrt(1 / n + (1 - 1 / n) * .35)
rows = dict(chart('Volatility by number of stocks')['rows'])
for n in (1, 5, 10, 30):
    ok(rows[str(n)] == num(many(n), 1), f'dao động {n} mã')
ok(rows['Floor'] == num(30 * math.sqrt(.35), 1), 'sàn dao động')
end = [60 * 1.3, 40 * 1.065]
rows = {r[0]: r[1:] for r in chart('A 60/40 split drifts on its own')['rows']}
ok(rows['End of year'] == [num(v, 1) for v in end], 'cuối năm 60/40')
ok(rows['After rebalancing'] == [num(sum(end) * w, 1) for w in (.6, .4)], 'sau tái cân bằng')
has('a11-chiatien', num(end[0] / sum(end) * 100, 1) + '%', num(end[0] - .6 * sum(end), 1) + ' triệu')

# ---------- 6. Bảng quyết định, ví dụ 500 triệu ----------
real = DEP - INF
erp = 100 / PE - real
net = erp - .4 / HOLD - FEE
has('a12-hanhdong', pct(real, 1), pct(erp, 1), pct(net, 1), num(MORT - RENT + 2.5 / HOLD, 1) + '%', pct(gs / world * 100, 1), pct(fg, 1), num(room, 1) + '%', num(hi))
netpe = lambda p: 100 / p - real - .4 / HOLD - FEE
ok(abs(netpe(PE) - ASK) <= 1, 'P/E 10.3 phải ngang mức đòi')
ok(netpe(9.8) - ASK > 1, 'P/E 9.8 phải thành rẻ')
ok(netpe(12.6) - ASK < -1 <= netpe(12.4) - ASK, 'ngưỡng đắt 12.5')
ok(netpe(9.9) - ASK > 1 >= netpe(10.1) - ASK, 'ngưỡng rẻ 10.0')
js('signals', *(f"', {v}," for v in (DEP, INF, PE, FEE, RENT, MORT, SJC, BANK, FREE, CENTRAL)), f"', {num(world, 1)},")
rates = [r[1] for r in chart('Real return on the same 6.5% deposit')['rows']]
ok(rates == ['2.0', num(real, 2), num(DEP - 3.14, 2)], 'ba lãi thực')
for buys, final in (((100, 90, 80, 90), 100), ((100, 105, 110, 115), 115)):
    cost = len(buys) / sum(1 / p for p in buys)
    has('a12-hanhdong', num(cost, 1), pct((final / cost - 1) * 100, 1))
has('a12-hanhdong', num(150 * .065, 2) + ' triệu', num(120 * BAD, 1) + ' triệu', num(120 * (.004 / 3 + .008), 1) + ' triệu')
ok(sum(r[1] for r in chart('The resulting plan')['rows']) == 500, 'kế hoạch 500 triệu')

# ---------- 7. Quy tắc, đuôi dày, cỡ cược ----------
has('R-E01', '14%')
has('s8-dangthuc', num(1 / .06, 1) + '%', num((1 - .06 / .07) * 100, 1) + '%')
has('R-I12', num(end[0] / sum(end) * 100, 1) + '%')
has('R-I10', num(many(10), 1) + '%', num(30 * math.sqrt(.35), 1) + '%')
has('R-I02', num(real, 1) + '%/năm')
for e, p in chart('Price rise after losing 1% of supply')['rows']:
    ok(p == num(1 / float(e), 1), f'co giãn {e}')
z = 5 / 1.2
gauss = .5 * math.erfc(z / math.sqrt(2))
t = z * math.sqrt(2)
u = t / math.sqrt(4 + t * t)
fat = .5 - .75 * (u - u ** 3 / 3)
has('viz-tail', num(1 / gauss / 250) + ' năm', num(1 / fat / 250, 1) + ' năm', num(fat / gauss) + ' lần')
typ = lambda f: 100 * ((1 + .5 * f) * (1 - .4 * f)) ** 50
has('viz-kelly', num(typ(1), 2) + ' triệu', num(100 * 1.05 ** 100 / 1000, 1) + ' tỷ', num(typ(.25)) + ' triệu')
ok(max(range(0, 101, 5), key=lambda f: typ(f / 100)) == 25, 'Kelly 25%')
nums = {b['q'][0]: b['answer'] for b in ALL if b['type'] == 'numeric'}
ok(nums == {'5': 100 / 16 - (5 - 6), '6': 2500, '7': 52.4} and round(100 / (.09 - .05)) == 2500, 'đáp số ô tự tính')
pay = BY_ID['viz-run']['data']['payoffs']
ok(pay[0][0][0] > pay[1][0][0] and pay[1][1][0] > pay[0][1][0], 'rút tiền ồ ạt phải có hai cân bằng')

# ---------- 8. Cấu trúc ----------
want = dict(A=11, B=10, C=9, D=8, E=9, F=10, G=4, H=8, I=13)
for g in RULES['groups']:
    ok([r['id'] for r in g['rules']] == [f"R-{g['id']}{i:02d}" for i in range(1, want[g['id']] + 1)], f"nhóm {g['id']}: thiếu hay sai thứ tự")
ok(len(RULE) == 82 and any('82' in b.get('title', '') for b in ALL if b['type'] == 'section'), 'đủ 82 quy tắc')
ok(all(r['level'] in RULES['levels'] for r in RULE.values()), 'nhãn quy tắc')
ids = set(BY_ID) | set(RULE)
for body in [*strings(DOC), *strings(RULES)]:
    for ref in re.findall(r'\]\(#([^)]+)\)', body):
        ok(ref in ids, f'link #{ref} không có đích')
for body in strings(DOC):
    ok(not re.search(r'\d,\d{1,2}(?!\d)', re.sub(r'GARCH\(1,1\)|\]\([^)]*\)|\$[^$]*\$', '', body)), 'số kiểu dấu phẩy thập phân: ' + body[:80])

print(f'{count} phép kiểm, {len(fails)} chỗ lệch')
for f in fails:
    print('✗', f)
sys.exit(bool(fails))
