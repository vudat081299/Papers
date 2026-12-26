#!/usr/bin/env python3
"""Kiểm số liệu của pages/thesis-decision.html.

  A. HÌNH: tính lại sMAPE của tuần mẫu, hạng của bảy dự báo VN1, hai phần chi phí của việc bỏ ngày hết hàng từ số trong pages/js/.
  B. CHỮ: các con số trong pages/data/thesis-decision.json phải khớp với kết quả tính lại.
  C. LỊCH: khối nào cũng từ thứ Hai tới Chủ nhật, không chồng nhau trong một cột; ngày ghi trên khối nằm trong khối ấy.

Chạy: python3 pages/tools/verify-thesis-decision.py. Mã thoát 1 nếu có điều không khớp. Không cần mạng.
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
DOC = json.loads((PAGES / 'data' / 'thesis-decision.json').read_text(encoding='utf-8'))
JS = {n: (PAGES / 'js' / f'thesis-decision-{n}.js').read_text(encoding='utf-8') for n in ('zero-day', 'libraries', 'stockout', 'plan')}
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


VIZ = {b['id']: b for b in walk(DOC) if isinstance(b, dict) and b.get('type') == 'viz'}


def text_of(n):
    return '\n'.join(x for x in walk(n) if isinstance(x, str))


ALL = text_of(DOC)


def has(where, s):
    ok(s in where, f'thiếu chuỗi: {s!r}')


def signed(x):
    return f'{x:+.1f}%'.replace('-', '−')


# ---------------------------------------------------------------- A. tuần mẫu
def nums(name):
    return [int(v) for v in re.search(rf'\b{name} = \[([\d, ]+)\]', JS['zero-day']).group(1).split(',')]


SELL, LAST, Q, P = (nums(n) for n in ('SELL', 'LAST', 'Q', 'P'))


def week(order, qty, zero):
    w = [0] * 7
    for d in order[:7 - zero]:
        w[d] = qty[d]
    return w


def smape(y, f, drop):
    e = [None if a + b == 0 else 200 * abs(a - b) / (a + b) for a, b in zip(y, f)]
    use = [x for x in e if x is not None] if drop else [x or 0 for x in e]
    return sum(use) / len(use)


flips = []
for zero in range(7):
    y, a = week(SELL, Q, zero), week(LAST, P, zero)
    win = ['A' if smape(y, a, d) < smape(y, [1] * 7, d) else 'B' for d in (False, True)]
    if win[0] != win[1]:
        flips.append(zero)
ok(flips == [5, 6], f'người thắng đổi ở số ngày bán 0: {flips}, trang ghi "từ 5 ngày"')
y, a = week(SELL, Q, 5), week(LAST, P, 5)
alt = text_of(VIZ['viz-zero-day']['alt'])
has(alt, 'bán ' + ', '.join(map(str, y)))
has(alt, 'Đoán lặp ra ' + ', '.join(map(str, a)))
for f, d in ((a, False), (a, True), ([1] * 7, False)):
    has(alt, f'{smape(y, f, d):.1f}%')

# ---------------------------------------------------------------- A. ba thư viện
LIBS = {m[0]: [float(v) for v in m[1].split(',')] for m in re.findall(r"\['(\w+)', \[([\d., ]+)\]\]", JS['libraries'])}
ok(list(LIBS) == ['torchmetrics', 'utilsforecast', 'darts'], f'thư viện trong hình: {list(LIBS)}')
RANK = {k: [1 + sum(u < v for u in l) for v in l] for k, l in LIBS.items()}
alt = text_of(VIZ['viz-libraries']['alt'])
for i, name in enumerate(['Đội 1', 'Đội 2', 'Đội 3', 'Đội 4', 'Đội 5', 'đoán lặp tuần cuối', 'trung bình 12 tuần']):
    has(alt, f"{name} là {', '.join(str(RANK[k][i]) for k in LIBS)}")
ok(all(RANK[k][5] == 1 for k in ('utilsforecast', 'darts')) and RANK['torchmetrics'][5] == 6, 'đoán lặp phải đứng thứ 6, 1, 1')

# ---------------------------------------------------------------- A. hai phần chi phí
T3 = r'\[(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\]'
DATA, cells = {}, 0
for key in ('ban7', 'ban9', 'con7', 'con9'):
    block = re.search(rf'{key}: \[(.*?)\n    \]', JS['stockout'], re.S).group(1)
    rows = re.findall(rf'all: {T3}, few: {T3}, wrong: {T3}', block)
    DATA[key] = [{p: tuple(map(float, r[i:i + 3])) for p, i in (('all', 0), ('few', 3), ('wrong', 6))} for r in rows]
    ok(len(rows) == 6, f'{key}: cần 6 hàng, có {len(rows)}')
for key, rows in DATA.items():
    for i, r in enumerate(rows):
        ok(abs(r['all'][0] - r['few'][0] - r['wrong'][0]) < .16, f'{key} hàng {i}: tổng không bằng hai phần cộng lại')
        ok(all(v[1] <= v[0] <= v[2] for v in r.values()), f'{key} hàng {i}: số nằm ngoài khoảng tin cậy')
        ok(r['few'][1] > 0, f'{key} hàng {i}: phần do ít ngày không dương rõ')
alt = text_of(VIZ['viz-stockout']['alt'])
for name, i in (('SES bản 1', 0), ('ARIMA bản 2', 1), ('LightGBM bản 1', 2), ('LSTM bản 1', 4)):
    r = DATA['ban9'][i]
    has(alt, f"{name} {signed(r['few'][0])} và {signed(r['wrong'][0])}")
for i in (3, 5):
    r = DATA['ban9'][i]
    has(alt, f"bản 2 {signed(r['few'][0])} và {signed(r['wrong'][0])}")
for p in ('few', 'wrong'):
    v = [r[p][0] for r in DATA['con9']]
    has(alt, f'từ {signed(min(v))} đến {signed(max(v))}')

# ---------------------------------------------------------------- B. ba bộ dữ liệu, khả năng ra bài
def table(first_head):
    t = [b for b in walk(DOC) if isinstance(b, dict) and b.get('type') == 'table' and b['head'][0] == first_head]
    ok(len(t) == 1, f'cần đúng một bảng có cột đầu {first_head!r}, có {len(t)}')
    return [r['cells'] if isinstance(r, dict) else r for r in t[0]['rows']]


sets = table('Dataset')
for r in sets:
    for cell in r[2:]:
        ok(sum(int(v) for v in re.findall(r'(?:hơn|thua|chưa rõ) (\d+)', cell)) == 9, f'{r[0]}: ô {cell!r} không đủ 9 bản')
    ok(r[3].strip('*') == 'thua 9', f'{r[0]}: kiểu 0% phải là thua cả 9')
has(ALL, f'cả {9 * len(sets)} lượt')
flips = sum(int(v) for r in sets for v in re.findall(r'hơn (\d+)', r[4]))   # kiểu 0% luôn nói thua, nên lật = kiểu bỏ nói hơn
has(ALL, f'{flips} trong {9 * len(sets)} lượt')
odds = {r[0].strip('*'): [int(v.strip('*%')) for v in r[1:]] for r in table('Scenario')}
main, slow = odds['Vừa sức'], odds['Vừa sức, không hội nghị nào lùi hạn']
ok(all(0 < two < one < 100 for one, two in odds.values()), f'bảng khả năng: {odds}')
tl = re.search(r'khoảng (\d+)–(\d+)%; viết chậm thì chỉ khoảng (\d+)%', text_of(DOC['blocks'][1]))
ok(tl and int(tl[1]) <= slow[0] <= main[0] <= int(tl[2]), f'khung tóm tắt: khoảng khả năng không chứa {slow[0]}% và {main[0]}%')
ok(tl and int(tl[3]) == odds['Viết chậm, bài còn yếu'][0], 'khung tóm tắt: con số viết chậm khác bảng khả năng')

# ---------------------------------------------------------------- C. lịch
blocks = re.findall(r"\[([123]), '([\d-]+)', '([\d-]+)', '(\w+)', '(\w+)'\]", JS['plan'])
branch = {n: JS['plan'].index(f'var {n} = ') for n in ('ALWAYS', 'A', 'B')}
TX, seen = VIZ['viz-plan']['texts'], {}
for col, s, e, kind, key in blocks:
    s, e = date.fromisoformat(s), date.fromisoformat(e)
    ok(s.weekday() == 0 and e.weekday() == 6, f'lịch, khối {key}: {s} đến {e} không trọn tuần')
    ok(bool(TX.get(key)), f'lịch, khối {key}: chưa có chữ')
    if kind == 'key':
        for d, m in re.findall(r'(\d+)/(\d+)', TX[key]):
            ok(s <= date(2027, int(m), int(d)) <= e, f'lịch, khối {key}: ngày {d}/{m} ngoài tuần {s} đến {e}')
    seen.setdefault(key, []).append((int(col), s, e))
always = JS['plan'][branch['ALWAYS']:branch['A']]
for name in ('yes', 'no'):
    line = ''.join(re.findall(rf'{name}: \[(.*?\])\]', JS['plan'][branch['A']:]))
    use = re.findall(r"\[([123]), '([\d-]+)', '([\d-]+)'", always + line)
    for c in '123':
        spans = sorted((s, e) for col, s, e in use if col == c)
        ok(all(p[1] < q[0] for p, q in zip(spans, spans[1:])), f'lịch ({name}), cột {c}: có khối chồng nhau')

if fails:
    print(f'verify-thesis-decision: {len(fails)} lỗi trên {checks} phép kiểm')
    for f in fails:
        print('  -', f)
    sys.exit(1)
print(f'verify-thesis-decision: OK, {checks} phép kiểm.')
