#!/usr/bin/env python3
"""Kiểm khuôn và số liệu của pages/books-in-brief.html.

  A. KHUÔN: mười hai cuốn nằm trong bốn phần; mỗi cuốn có số "Cuốn n" khớp thứ tự, tác giả, ý chính một dòng ≤ 110 ký tự,
     đủ các ô Luận điểm → Ý chính (3–7 ý) → Mô hình tư duy → Đọc bản đầy đủ khi → Phản biện (hai ô cuối: một câu lộ ra, còn lại gập); id trang khác trỏ tới phải còn.
  B. CON SỐ TRONG BÀI: tính lại rồi đòi đúng chuỗi ấy trong pages/data/books-in-brief.json.
  C. MÔ HÌNH: hằng số và công thức then chốt trong pages/js/books-in-brief-*.js còn nguyên.

Chạy: python3 pages/tools/verify-books-in-brief.py. Mã thoát 1 nếu có điều không khớp. Không cần mạng.
"""
import json
import math
import re
import sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
RAW = (PAGES / 'data' / 'books-in-brief.json').read_text(encoding='utf-8')
DOC = json.loads(RAW)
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


TEXT = '\n'.join(x for x in walk(DOC) if isinstance(x, str))
IDS = {x['id'] for x in walk(DOC) if isinstance(x, dict) and isinstance(x.get('id'), str)}


def has(s):
    ok(s in TEXT, f'thiếu chuỗi trong trang: {s!r}')


def num(x, d):
    return f'{x:,.{d}f}'


# ---------------------------------------------------------------- A. khuôn
parts = [b for b in DOC['blocks'] if isinstance(b, dict) and b['type'] == 'part']
ok([p['id'] for p in parts] == ['g-mind', 'g-people', 'g-evidence', 'g-world'], 'bốn phần sai id hoặc sai thứ tự')
units = [s for p in parts for s in p['blocks'] if s['type'] == 'section']
ok(len(units) == 12, f'cần 12 cuốn, có {len(units)}')


def slot_labels(u):
    return [i['label'] if isinstance(i, dict) else i[0] for b in u['blocks'] if isinstance(b, dict) and b['type'] == 'slots' for i in b['items']]


for i, u in enumerate(units, 1):
    uid, bl = u['id'], u['blocks']
    ok(re.match(rf'Cuốn {i} · .+ · .*\d', bl[0]['text']) is not None, f'{uid}: dòng "Cuốn {i} · tác giả · năm" sai')
    ok(len(bl[1]['text']) <= 110, f'{uid}: ý chính một dòng dài hơn 110 ký tự')
    ok(slot_labels(u) == ['Luận điểm', 'Mô hình tư duy', 'Đọc bản đầy đủ khi', 'Phản biện'], f'{uid}: các ô đang là {slot_labels(u)}')
    ok(any(isinstance(b, dict) and b['type'] == 'h3' and b['text'] == 'Ý chính' for b in bl), f'{uid}: thiếu mục Ý chính')
    for lab in ('Đọc bản đầy đủ khi', 'Phản biện'):
        v = next((i[1] if isinstance(i, list) else i['blocks']) for b in bl if isinstance(b, dict) and b['type'] == 'slots' for i in b['items'] if (i[0] if isinstance(i, list) else i['label']) == lab)
        ok(isinstance(v, list) and len(v) == 2 and isinstance(v[0], str) and v[1].get('type') == 'details', f'{uid}: ô {lab} phải là một câu lộ ra và một khối gập')
    ideas = [b for b in bl if isinstance(b, dict) and b['type'] == 'entry']
    ok(3 <= len(ideas) <= 7 and [e['no'] for e in ideas] == [str(k + 1) for k in range(len(ideas))], f'{uid}: Ý chính phải có 3–7 ý, đánh số liền nhau')
for f in [*PAGES.glob('*.html'), *PAGES.glob('data/*.json')]:
    for frag in re.findall(r'books-in-brief\.html#([\w-]+)', f.read_text(encoding='utf-8')):
        ok(frag in RAW, f'{f.name} trỏ tới books-in-brief.html#{frag}, id ấy không còn')
for b in ['kahneman', 'galef', 'manson', 'cialdini', 'haidt', 'sagan', 'tetlock', 'rosling', 'diamond', 'acemoglu']:
    ok(b in IDS, f'mất id #{b}')

# ---------------------------------------------------------------- B. con số
rows = [r for t in walk(DOC) if isinstance(t, dict) and t.get('type') == 'table' for r in t.get('rows', [])]


def cells(r):
    return [str(c.get('text', '')) if isinstance(c, dict) else str(c) for c in (r.get('cells', []) if isinstance(r, dict) else r)]


# Bảng Brier: một phía (p − o)², hai phía gấp đôi.
for p, o, one, two in [(0.7, 1, '0.09', '0.18'), (0.7, 0, '0.49', '0.98'), (0.5, 0, '0.25', '0.5'), (1.0, 0, '1', '2')]:
    b1 = (p - o) ** 2
    ok(abs(b1 - float(one)) < 1e-9 and abs(2 * b1 - float(two)) < 1e-9, f'bảng Brier sai ở dòng p={p}')
    ok(any(cells(r)[-2:] == [one, two] for r in rows), f'bảng Brier thiếu dòng {one} · {two}')
# Báo mưa: mười ngày mưa ba.
has(f'chẳng giúp ai biết hôm nào mang áo mưa: {num(2 * (3 * 0.7 ** 2 + 7 * 0.3 ** 2) / 10, 2)} điểm')
has(f'10% cho bảy hôm nắng được {num(2 * (3 * 0.2 ** 2 + 7 * 0.1 ** 2) / 10, 2)}')
# Tỉ lệ nền: 1% của 13.8 triệu lao động nông nghiệp so với 84 nghìn giảng viên.
farm = round(13.8e6 * 0.01 / 1000)
ok(farm > 84, 'ví dụ tỉ lệ nền không còn đúng chiều')
has(f'là đã có {farm} nghìn người, đông hơn toàn bộ giảng viên')
chart = {t['title']: t for t in walk(DOC) if isinstance(t, dict) and t.get('type') == 'chart'}
ok([r[1] for r in chart['Ai đông hơn?']['rows']] == [farm, 84], 'biểu đồ "Ai đông hơn?" lệch phép tính tỉ lệ nền')
# Bảng Brier để lộ: chỉ cột thang 0–2, phải khớp bảng đủ.
ok(any(isinstance(t, dict) and t.get('type') == 'table' and [cells(r) for r in t.get('rows', [])] == [
    ['Nói 70%, chuyện xảy ra', '0.18'], ['Nói 70%, chuyện không xảy ra', '0.98'], ['Nói 50% mọi lần', '0.5'], ['Nói chắc 100%, và trượt', '2']]
    for t in walk(DOC)), 'bảng Brier để lộ sai số')
# Tetlock: đúng 7/10 thì 70% là tốt nhất, 90% ngang 50%.
brier = {c: 2 * (0.7 * (1 - c / 100) ** 2 + 0.3 * (c / 100) ** 2) for c in range(50, 101, 5)}
ok(min(brier, key=brier.get) == 70 and abs(brier[90] - brier[50]) < 1e-9, 'câu "Điều cần thấy" của Tetlock không còn đúng')
has('đúng 7 trên 10 lần thì nói 70% là được điểm tốt nhất. Nói 90% cũng tệ như nói 50% mọi lần.')
# Cialdini: đếm phiếu độc lập ở mức 70% và 55%; dòng thác ở mức 55%.


def vote(p):
    return sum(math.comb(100, k) * p ** k * (1 - p) ** (100 - k) * (1 if k < 50 else 0.5) for k in range(51))


has(f'khả năng đa số chọn nhầm chỉ là {num(100 * vote(0.7), 4)}%')
has(f'Ở mức 55%, dòng thác đổ nhầm quán khoảng {round(100 * 0.45 ** 2 / (0.55 ** 2 + 0.45 ** 2))}% số lần; đếm phiếu độc lập chỉ sai khoảng {round(100 * vote(0.55))}%')
# Rosling: bốn mức thu nhập.
four = [r[1] for r in chart['Phần đông ở giữa']['rows']]
has(f'Khoảng {num(four[1] + four[2], 1)} trong {num(sum(four), 2)} tỉ người ở hai mức giữa')
# Rosling: số câu đúng của tinh tinh, 5 câu, mỗi câu 1/3.
dist = [math.comb(5, k) * 2 ** (5 - k) for k in range(6)]
has('là khoảng ' + ', '.join(str(round(100 * x / 243)) for x in dist[:5]) + f' và {num(100 * dist[5] / 243, 1)}')

# ---------------------------------------------------------------- C. mô hình
JS = {f.stem.replace('books-in-brief-', ''): f.read_text(encoding='utf-8') for f in PAGES.glob('js/books-in-brief-*.js')}


def bayes(n, k):
    odds = 10 ** k / (n - 1)
    return odds / (1 + odds)


def run(gap, amp):
    d = gap / 2
    for step in range(16):
        d = max(-49, min(49, d * amp)) if step == 4 and amp > 1 else d + 0.12 * d * (1 - (d / 50) ** 2)
    return 50 + d


# Giá trị mở đầu của các mô hình.
ok(num(100 * bayes(10_000, 3), 1) == '9.1' and num(100 * bayes(10, 3), 1) == '99.1', 'Sagan: giá trị mở đầu phải là 9.1% và 99.1%')
ok([next(k for k in range(20) if bayes(10_000, k) >= t) for t in (0.5, 0.95)] == [4, 6], 'Sagan: cần 4 rồi 6 bằng chứng')
ok(abs((7 * 2 * 0.1 ** 2 + 3 * 2 * 0.9 ** 2) / 10 - 0.5) < 1e-9 and abs(2 * (0.7 * 0.3 ** 2 + 0.3 * 0.7 ** 2) - 0.42) < 1e-9, 'Tetlock: giá trị mở đầu phải là 0.50, tốt nhất 0.42')
ok(num(18 + 2000 * math.sin(math.radians(50)) / 111, 1) == '31.8', 'Diamond: nơi đến mở đầu phải là 31.8° Bắc')
ok(round(run(4, 5)) == 89 and 2 * round(run(4, 1)) - 100 == 24, 'Acemoglu: A phải dừng ở 89; không có bước ngoặt thì cách 24')
for name, line in [
    ('regression', 'a = Math.sqrt(1 - L), b = Math.sqrt(L)'),
    ('value-curve', 'var A = 0.88, LAM = 2.25;'),
    ('cascade', 'return q * q / (p * p + q * q);'),
    ('bayes', 'LR = 10,'), ('bayes', 'Math.pow(LR, k) / (NN[r] - 1)'),
    ('brier', 'pen = miss ? 2 * c * c : 2 * (1 - c) * (1 - c)'),
    ('day-length', 'var LAT0 = 18, KM_PER_DEG = 111, TILT = 23.44, H0 = -0.833'),
    ('juncture', 'var K = 0.12, T = 16, J = 4'),
    ('world-numbers', f'P = {dist}'), ('world-numbers', f'BETTER = {[sum(dist[k + 1:]) for k in range(6)]}'),
]:
    ok(line in JS.get(name, ''), f'books-in-brief-{name}.js mất dòng then chốt: {line!r}')

if fails:
    print(f'verify-books-in-brief: {len(fails)} lỗi trên {checks} phép kiểm')
    for f in fails:
        print('  -', f)
    sys.exit(1)
print(f'verify-books-in-brief: OK, {checks} phép kiểm.')
