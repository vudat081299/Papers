#!/usr/bin/env python3
"""Kiểm số của pages/the-art-of-doing-science-and-engineering.html: chữ ở pages/data/…json, luật của hình ở pages/js/…-<hình>.js.

Trang nói nhiều con số tính lại được: người say đi ngẫu nhiên (√(2n/π), 0,2n), phép tính
"90% nhà khoa học còn sống", ví dụ mã Hamming (7,4) của chương 12 và câu tự kiểm lật bit 5,
trung bình và entropy của thang chấm, và hình học n chiều (thể tích quả cầu, lớp vỏ, góc
đường chéo, nghịch lý bốn hình tròn). Script tính lại từng số và đòi JSON có đúng chuỗi ấy.

Script cũng kiểm luật trong JS của các hình: hằng số người say (n = 400, p = 0.6), quy tắc nhóm
kiểm `(i & k)`, từ mã gửi đi và từ nhận được, công thức lớp vỏ, bán kính quả cầu giữa và các cột của nó.

Giới hạn đã biết: số trong lời văn được ghim bằng cách đòi một cụm chữ có mặt; cụm lặp lại hai
nơi thì sửa lệch một nơi vẫn xanh.

Chạy:  python3 pages/tools/verify-the-art-of-doing-science-and-engineering.py
Exit code: 1 nếu có phép kiểm không khớp.
"""
import json
import math
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent.parent
NAME = 'the-art-of-doing-science-and-engineering'

fails = []
checks = 0
JS = ''      # mọi file JS của trang
ROWS = []    # hàng của mọi bảng
TEXT = ''    # mọi chữ trong JSON, đã bỏ dấu cú pháp trong dòng


def num(x, d=2):
    """Số viết theo lối của trang: chấm thập phân, phẩy phân nhóm nghìn."""
    return f'{x:,.{d}f}'


def need(label, text, expect=None):
    global checks
    checks += 1
    if text not in TEXT:
        fails.append(f'{label}: không thấy "{text}"' + (f' (tính được: {expect})' if expect is not None else ''))


def claim(label, ok, why=''):
    global checks
    checks += 1
    if not ok:
        fails.append(f'{label}: {why or "luật trong bài không đúng"}')


# ── Mục 1: người say, tính nhẩm 17 năm ─────────────────────────────────────────
def run_walk():
    n, p = 400, 0.6
    claim('walk · hằng số JS', 'WALK = { n: 400, pDir: 0.6' in JS, 'JS phải chạy n = 400, p = 0.6 như lời văn')
    e_free = math.sqrt(2 * n / math.pi)  # E|S_n| ≈ √(2n/π) cho bước ±1 công bằng
    need('walk · không hướng', f'√(2n/π) ≈ {round(e_free)} bước', e_free)
    drift = (2 * p - 1) * n               # E S_n = n(2p − 1); |S_n| ≈ S_n vì lệch xa 0
    need('walk · có hướng', f'0.2n = {round(drift)} bước', drift)
    claim('walk · hệ số 0.2', abs((2 * p - 1) - 0.2) < 1e-12)
    need('walk · gấp năm', 'gấp năm lần')
    need('walk · lời dưới hình', f'({round(drift)} so với {round(e_free)} bước)')
    claim('walk · gấp năm đúng', round(drift / e_free) == 5, f'tỉ số {drift / e_free:.2f}')
    L = 17 * math.log2(10)
    need('17 năm · log₂10', 'log₂10 ≈ 17 × 3.32 ≈ 56 năm', L)
    claim('17 năm · 90% còn sống', abs((1 - 2 ** (-L / 17)) - 0.9) < 1e-9)


# ── Mục 4: mã Hamming (7,4) ───────────────────────────────────────────────────
def encode(data):
    w = [0] * 8
    for pos, b in zip((3, 5, 6, 7), data):
        w[pos] = b
    for k in (1, 2, 4):
        w[k] = sum(w[i] for i in range(1, 8) if i & k and i != k) % 2
    return w[1:]


def syndrome(word):
    s = 0
    for k in (1, 2, 4):
        if sum(word[i - 1] for i in range(1, 8) if i & k) % 2:
            s |= k
    return s


def bits(w):
    return ''.join(map(str, w))


def run_hamming():
    sent = encode([1, 0, 0, 1])
    need('ham · từ mã của 1001', bits(sent), bits(sent))
    claim('ham · từ mã là 0011001', bits(sent) == '0011001')
    recv = sent[:]
    recv[5] ^= 1
    need('ham · nhận', bits(recv))
    s = syndrome(recv)
    claim('ham · hội chứng = 6', s == 6, f'tính được {s}')
    need('ham · đọc 110', f'được {s:03b}, tức {s}: lật bit {s}')
    cover = {k: [i for i in range(1, 8) if i & k] for k in (1, 2, 4)}
    need('ham · nhóm kiểm 1', '(' + ', '.join(map(str, cover[1])) + ')')
    need('ham · nhóm kiểm 2', '(' + ', '.join(map(str, cover[2])) + ')')
    need('ham · nhóm kiểm 4', '(' + ', '.join(map(str, cover[4])) + ')')
    # Mọi lỗi đơn đều đọc ra đúng vị trí.
    for pos in range(1, 8):
        w = sent[:]
        w[pos - 1] ^= 1
        claim(f'ham · lỗi ở bit {pos}', syndrome(w) == pos)
    claim('ham · 2^r = n + 1', 2 ** 3 == 7 + 1)
    # Câu tự kiểm: lật bit 5.
    q = sent[:]
    q[4] ^= 1
    need('ham · tự kiểm nhận', 'Nhận ' + bits(q))
    claim('ham · tự kiểm hội chứng', syndrome(q) == 5)
    need('ham · tự kiểm đọc', f'Đọc {syndrome(q):03b} = 5')
    # Luật trong JS.
    claim('ham · JS SENT', 'var SENT = [0, 0, 1, 1, 0, 0, 1]' in JS)
    claim('ham · JS recv', 'recv = [0, 0, 1, 1, 0, 1, 1];' in JS)
    claim('ham · JS quy tắc nhóm', 'if (i & k) par ^= w[i - 1];' in JS)


# ── Mục 9: thang chấm ─────────────────────────────────────────────────────────
def run_scale():
    claim('scale · trung bình', (6 + 2) / 2 == 4)
    claim('scale · JS điểm', 'MINE = 2, YOURS = 6, MID = 5' in JS)
    need('scale · lời', 'Điểm trung bình của hai người là 4')
    need('scale · 10 mức', f'log₂10 ≈ {num(math.log2(10), 2)} bit', math.log2(10))
    need('scale · 3 mức', f'log₂3 ≈ {num(math.log2(3), 2)} bit', math.log2(3))


# ── Mục 11: n chiều ───────────────────────────────────────────────────────────
def ball(n):
    return math.pi ** (n / 2) / math.gamma(n / 2 + 1)


def shell(n, e):
    return 1 - (1 - e) ** n


def run_ndim():
    peak = max(range(1, 40), key=ball)
    claim('nd · cực đại ở 5 chiều', peak == 5, f'tính được {peak}')
    need('nd · V5', f'khoảng {num(ball(5), 2)} ở năm chiều', ball(5))
    need('nd · V10', f'{num(ball(10), 2)} ở mười chiều', ball(10))
    need('nd · V20', f'{num(ball(20), 3)} ở hai mươi chiều', ball(20))
    need('nd · vỏ 10% n=3', f'{round(100 * shell(3, .1))}% ở ba chiều')
    need('nd · vỏ 10% n=10', f'{round(100 * shell(10, .1))}% ở mười chiều')
    need('nd · vỏ quả cam n=3', f'quả cam ba chiều thì mất {round(100 * shell(3, .1))}% thể tích')
    need('nd · vỏ quả cam n=10', f'Ở mười chiều thì mất {round(100 * shell(10, .1))}%.')
    need('nd · vỏ 10% n=100', f'{num(100 * shell(100, .1), 3)}% ở một trăm chiều', 100 * shell(100, .1))
    need('nd · hình vỏ 1% ở 100 chiều', f'{round(100 * shell(100, .01))} phần trăm ở 100 chiều')
    need('nd · góc 3', f'{num(math.degrees(math.acos(1 / math.sqrt(3))), 1)}° ở ba chiều')
    need('nd · góc 100', f'{num(math.degrees(math.acos(1 / math.sqrt(100))), 1)}° ở một trăm chiều')
    need('nd · bán kính giữa 2D', f'√2 − 1 ≈ {num(math.sqrt(2) - 1, 2)}')
    for n, d in ((3, 2), (4, 2), (9, 2), (10, 2)):
        claim(f'nd · bảng bán kính n={n}', any(r[0] == str(n) and r[1].startswith(num(math.sqrt(n) - 1, d)) for r in ROWS), f'bảng thiếu {num(math.sqrt(n) - 1, d)}')
    claim('nd · 9 chiều chạm hộp', math.sqrt(9) - 1 == 2)
    claim('nd · 10 chiều lòi ra', math.sqrt(10) - 1 > 2)
    need('nd · 2^10', num(2 ** 10, 0) + ' quả cầu nhỏ')
    need('nd · cos 768', f'1/√768 ≈ {num(1 / math.sqrt(768), 3)}')
    # Hình bốn hình tròn và ba điểm có nhãn trên đồ thị lớp vỏ.
    claim('nd · hình tròn giữa', 'r = Math.SQRT2 - 1' in JS)
    claim('nd · điểm có nhãn', '[3, 0.1, ' in JS and '[10, 0.1, ' in JS and '[100, 0.01, ' in JS)
    # Luật JS.
    claim('nd · JS lớp vỏ', 'return 1 - Math.pow(1 - e, n);' in JS)
    claim('nd · JS bán kính giữa', 'function middle(n) { return Math.sqrt(n) - 1; }' in JS)
    claim('nd · JS cột của hình', 'NS = [2, 3, 4, 9, 10], HALF = 2;' in JS)


# ── Mục 6, đầu trang ──────────────────────────────────────────────────────────
def run_misc():
    h = 101325 / (1000 * 9.80665)
    need('bơm · cột nước', f'chừng {num(h, 1)} m', h)
    claim('bơm · 33 feet ≈ 10 m', abs(33 * 0.3048 - 10) < 0.1)
    need('đầu trang · 432 trang (Stripe Press 2020)', '432 trang')


def strings(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, list):
        for x in o:
            yield from strings(x)
    elif isinstance(o, dict):
        for x in o.values():
            yield from strings(x)


def rows(o):
    if isinstance(o, list):
        for x in o:
            yield from rows(x)
    elif isinstance(o, dict):
        for r in o.get('rows', []):
            yield r['cells'] if isinstance(r, dict) else r
        for x in o.values():
            yield from rows(x)


def main():
    global JS, TEXT, ROWS
    data = json.loads((HERE / 'data' / f'{NAME}.json').read_text(encoding='utf-8'))
    TEXT = ' '.join(strings(data))
    TEXT = re.sub(r'\{(?:en|small|sup|sub)\|([^{}]*)\}', r'\1', TEXT).replace('**', '').replace('\\', '')
    TEXT = re.sub(r'\s+', ' ', TEXT)
    ROWS = list(rows(data))
    JS = '\n'.join(p.read_text(encoding='utf-8') for p in sorted((HERE / 'js').glob(f'{NAME}-*.js')))
    for fn in (run_walk, run_hamming, run_scale, run_ndim, run_misc):
        fn()
    if fails:
        print(f'verify-the-art-of-doing-science-and-engineering: {len(fails)}/{checks} phép kiểm KHÔNG khớp')
        for f in fails:
            print('  ✗', f)
        sys.exit(1)
    print(f'verify-the-art-of-doing-science-and-engineering: {checks}/{checks} phép kiểm khớp')


if __name__ == '__main__':
    main()
