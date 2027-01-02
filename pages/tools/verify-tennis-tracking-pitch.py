#!/usr/bin/env python3
"""Kiểm số liệu của pages/tennis-tracking-pitch.html.

  A. TIỀN: tính lại phần còn lại của một gói Player, ví dụ 100 người, và các phép so giá.
  B. NGUỒN: F1 khớp với tennis-tracking/docs/REPORT.md; biểu đồ trái tay khớp với trang Tennis Tracking.

Chạy: python3 pages/tools/verify-tennis-tracking-pitch.py. Mã thoát 1 nếu có điều không khớp. Không cần mạng.
"""
import json
import re
import sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
DOC = json.loads((PAGES / 'data' / 'tennis-tracking-pitch.json').read_text(encoding='utf-8'))
MAIN = json.loads((PAGES / 'data' / 'tennis-tracking.json').read_text(encoding='utf-8'))
REPORT = (PAGES.parent / 'tennis-tracking' / 'docs' / 'REPORT.md').read_text(encoding='utf-8')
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


def table(doc, head):
    return next(b for b in walk(doc) if isinstance(b, dict) and b.get('type') == 'table' and b['head'][0] == head)


def chart(doc):
    return next(b for b in walk(doc) if isinstance(b, dict) and b.get('type') == 'chart'
                and b['title'].startswith('Backhands missed, by where'))


def cells(row):
    return row['cells'] if isinstance(row, dict) else row


def money(s):
    """'−90,000đ' → -90000"""
    return int(re.sub(r'[^\d-]', '', s.replace('−', '-')))


ALL = '\n'.join(x for x in walk(DOC) if isinstance(x, str))


def has(s):
    ok(s in ALL, f'thiếu chuỗi: {s!r}')


# A. TIỀN
FX, DEV_FEE_USD, PLAYERS = 26_000, 99, 100
rows = [[money(c) for c in cells(r)[1:]] for r in table(DOC, 'Per player')['rows']]
price = rows[0][0]
for col, name in enumerate(('năm đầu', 'năm gia hạn')):
    ok(rows[0][col] == price, f'giá gói {name}')
    ok(rows[1][col] == -price * 15 // 100, f'Apple 15% {name}')
    ok(sum(r[col] for r in rows[:-1]) == rows[-1][col], f'phần còn lại {name}')
ok(rows[2][0] == -price * 20 // 100, 'hoa hồng giới thiệu 20%')
plan = [cells(r) for r in table(DOC, 'Plan')['rows']]
ok(money(plan[1][3]) == price, 'giá Player ở hai bảng khác nhau')
gross, fee = PLAYERS * rows[-1][0], DEV_FEE_USD * FX
for n in (gross, fee, gross - fee):
    has(f'{n:,}đ')
ok([round(price / p) for p in (350_000, 200_000)] == [2, 3], '2–3 giờ học')
has('khoảng 2–3 giờ học')
ok(round(20_000_000 * 12 / rows[-1][0], -1) == 690, 'số người trả tiền để đủ công một người')
has('khoảng 690 người')
has(f'{95.99 * FX / 1e6:.1f} triệu đồng/năm')
has(f'{FX:,}đ/USD')

# B. NGUỒN
for stroke, f1 in table(DOC, 'Stroke')['rows']:
    line = next(x for x in REPORT.splitlines() if x.startswith(f'| {stroke} |'))   # bảng đầu: tay cầm vợt
    ok(line.split('|')[5].strip() == f1, f'F1 {stroke}')
ok(chart(DOC)['rows'] == chart(MAIN)['rows'], 'biểu đồ trái tay khác trang Tennis Tracking')

print('\n'.join('✗ ' + f for f in fails) or f'✓ tennis-tracking-pitch: {checks} phép kiểm khớp')
sys.exit(bool(fails))
